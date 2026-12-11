"""Typed application configuration loaded from environment variables."""

from pathlib import Path
import threading
from typing import List, Optional, Tuple
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_DIR / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8-sig",
        extra="ignore",
        case_sensitive=False,
    )

    APP_ENV: str = Field(default="development")
    APP_NAME: str = Field(default="Economic Pulse API")
    LOG_LEVEL: str = Field(default="INFO")

    # Required PostgreSQL configuration (no SQLite, no hardcoded credentials)
    DATABASE_URL: str = Field(...)
    TEST_DATABASE_URL: str | None = Field(default=None)

    # Required session/HMAC secret (no hardcoded weak fallback)
    AUTH_SECRET_KEY: str = Field(..., min_length=32)
    SESSION_TTL_MINUTES: int = Field(default=720, ge=5, le=43200)
    SESSION_COOKIE_NAME: str = Field(default="ep_session")
    CSRF_COOKIE_NAME: str = Field(default="ep_csrf")
    COOKIE_SECURE: bool = Field(default=False)
    COOKIE_SAMESITE: str = Field(default="lax")

    # Verification, recovery & lockout policy
    EMAIL_VERIFICATION_TTL_MINUTES: int = Field(default=60, ge=5, le=1440)
    PASSWORD_RESET_TTL_MINUTES: int = Field(default=30, ge=5, le=240)
    MAX_FAILED_LOGIN_ATTEMPTS: int = Field(default=5, ge=3, le=20)
    LOGIN_LOCKOUT_MINUTES: int = Field(default=15, ge=1, le=1440)

    # Rate limiting
    RATE_LIMIT_WINDOW_SECONDS: int = Field(default=60, ge=10, le=3600)
    RATE_LIMIT_AUTH_MAX_REQUESTS: int = Field(default=15, ge=3, le=500)

    # CORS & Frontend base URL
    CORS_ORIGINS: str = Field(
        default="http://127.0.0.1:3000,http://localhost:3000,http://127.0.0.1:3001,http://localhost:3001"
    )
    FRONTEND_BASE_URL: str = Field(default="http://127.0.0.1:3000")

    # Email delivery
    EMAIL_MODE: str = Field(default="local_outbox")  # "local_outbox" or "smtp"
    EMAIL_FROM: str = Field(default="economicpulse.support@gmail.com")
    EMAIL_FROM_NAME: str = Field(default="Economic Pulse Support")
    DEV_OUTBOX_DIR: str = Field(default=".dev_outbox")
    RAW_ARCHIVE_DIR: str = Field(default="data_raw")
    MODEL_ARTIFACTS_DIR: str = Field(default="model_artifacts")
    SMTP_HOST: str = Field(default="smtp.gmail.com")
    SMTP_PORT: int = Field(default=587, ge=1, le=65535)
    SMTP_USERNAME: str = Field(default="economicpulse.support@gmail.com")
    SMTP_PASSWORD: str = Field(default="")
    SMTP_USE_TLS: bool = Field(default=True)
    SMTP_USE_SSL: bool = Field(default=False)
    SMTP_TIMEOUT_SECONDS: int = Field(default=15, ge=3, le=60)

    # RAG AI Assistant (defaults to local grounded extractive RAG; optional external LLM provider)
    RAG_LLM_PROVIDER: str = Field(default="extractive")  # "extractive", "gemini", or "openai"
    RAG_LLM_API_KEY: str = Field(default="")
    RAG_LLM_MODEL: str = Field(default="")
    RAG_LLM_BASE_URL: str = Field(default="")
    RAG_TOP_K: int = Field(default=5, ge=1, le=10)
    RAG_TIMEOUT_SECONDS: int = Field(default=20, ge=3, le=60)

    @field_validator("DATABASE_URL", "TEST_DATABASE_URL")
    @classmethod
    def validate_postgres_url(cls, value: str | None) -> str | None:
        if value is None:
            return None
        normalized = value.strip()
        if not (
            normalized.startswith("postgresql://")
            or normalized.startswith("postgresql+psycopg://")
        ):
            raise ValueError(
                "Only PostgreSQL database URLs (postgresql:// or postgresql+psycopg://) are permitted."
            )
        if "CHANGE_ME" in normalized:
            raise ValueError("Database URL contains placeholder credentials. Configure backend/.env.")
        return normalized

    @field_validator("AUTH_SECRET_KEY")
    @classmethod
    def validate_secret_key(cls, value: str) -> str:
        if "CHANGE_ME" in value or len(value.strip()) < 32:
            raise ValueError("AUTH_SECRET_KEY must be set to a random secret of at least 32 characters.")
        return value

    @field_validator("COOKIE_SAMESITE")
    @classmethod
    def validate_samesite(cls, value: str) -> str:
        v = value.lower().strip()
        if v not in {"lax", "strict", "none"}:
            raise ValueError("COOKIE_SAMESITE must be one of: lax, strict, none")
        return v

    @field_validator("EMAIL_MODE")
    @classmethod
    def validate_email_mode(cls, value: str) -> str:
        v = value.lower().strip()
        if v not in {"local_outbox", "smtp"}:
            raise ValueError("EMAIL_MODE must be one of: local_outbox, smtp")
        return v

    @field_validator("RAG_LLM_PROVIDER")
    @classmethod
    def validate_rag_provider(cls, value: str) -> str:
        v = value.lower().strip()
        if v not in {"extractive", "gemini", "openai"}:
            raise ValueError("RAG_LLM_PROVIDER must be one of: extractive, gemini, openai")
        return v

    @property
    def cors_origins_list(self) -> List[str]:
        origins = [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]
        if "*" in origins:
            raise ValueError("Wildcard '*' CORS origin is not allowed with credentialed sessions.")
        return origins

    @property
    def dev_outbox_path(self) -> Path:
        p = Path(self.DEV_OUTBOX_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        return p

    @property
    def raw_archive_path(self) -> Path:
        p = Path(self.RAW_ARCHIVE_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        return p

    @property
    def model_artifacts_path(self) -> Path:
        p = Path(self.MODEL_ARTIFACTS_DIR)
        if not p.is_absolute():
            p = BACKEND_DIR / p
        return p


_settings_lock = threading.Lock()
_cached_settings: Optional[Tuple[Optional[int], Settings]] = None


def _get_env_mtime_ns() -> Optional[int]:
    try:
        return ENV_FILE_PATH.stat().st_mtime_ns
    except OSError:
        return None


def get_settings() -> Settings:
    """Return Settings, automatically reloading if backend/.env changes on disk."""
    global _cached_settings
    current_mtime = _get_env_mtime_ns()
    with _settings_lock:
        if _cached_settings is None or _cached_settings[0] != current_mtime:
            _cached_settings = (current_mtime, Settings(_env_file=ENV_FILE_PATH))
        return _cached_settings[1]


def _clear_settings_cache() -> None:
    global _cached_settings
    with _settings_lock:
        _cached_settings = None


get_settings.cache_clear = _clear_settings_cache


def __getattr__(name: str):
    if name == "settings":
        return get_settings()
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
