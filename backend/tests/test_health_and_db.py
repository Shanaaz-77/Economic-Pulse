"""Tests for configuration validation, PostgreSQL health/readiness, and Alembic migrations."""

from pathlib import Path
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from pydantic import ValidationError
import pytest
from sqlalchemy import text

from app.core.config import Settings
from app.db.session import get_engine


def test_config_rejects_non_postgres_database_url():
    with pytest.raises(ValidationError):
        Settings(
            DATABASE_URL="sqlite:///./local.db",
            AUTH_SECRET_KEY="a" * 40,
        )


def test_config_rejects_short_or_placeholder_secret():
    with pytest.raises(ValidationError):
        Settings(
            DATABASE_URL="postgresql+psycopg://user:pass@127.0.0.1:5432/economic_pulse_test",
            AUTH_SECRET_KEY="short",
        )


def test_health_and_readiness_endpoints(client):
    live = client.get("/api/v1/health/live")
    assert live.status_code == 200
    assert live.json()["status"] == "alive"

    ready = client.get("/api/v1/health/ready")
    assert ready.status_code == 200
    assert ready.json()["status"] == "ready"
    assert ready.json()["database"] == "connected"

    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert health.json()["database"] == "connected"


def test_alembic_head_and_seeded_roles(db_session):
    backend_dir = Path(__file__).resolve().parents[1]
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "migrations"))
    expected_head = ScriptDirectory.from_config(cfg).get_current_head()

    engine = get_engine()
    with engine.connect() as conn:
        ctx = MigrationContext.configure(conn)
        rev = ctx.get_current_revision()
    assert rev == expected_head

    roles = db_session.execute(text("SELECT name FROM roles ORDER BY name")).scalars().all()
    assert roles == ["admin", "registered_user"]
