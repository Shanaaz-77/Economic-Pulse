"""Core official data-source connector abstractions, security controls, reliability, and raw archive writer."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
import hashlib
import ipaddress
import json
import logging
from pathlib import Path
import re
import threading
import time
from typing import Any, Callable, Dict, Iterable, List, Optional, Tuple
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse

import httpx

logger = logging.getLogger("economic_pulse.connectors")

_SENSITIVE_QUERY_KEYS = frozenset(
    {
        "api-key",
        "api_key",
        "apikey",
        "token",
        "access_token",
        "auth",
        "authorization",
        "key",
        "password",
        "secret",
    }
)
_SAFE_SEGMENT_RE = re.compile(r"[^A-Za-z0-9._-]+")


class ConnectorError(Exception):
    """Base error for all connector failures."""


class ConnectorDisabledError(ConnectorError):
    """Raised when a connector is disabled by licensing, policy, or unresolved specs."""


class ConnectorConfigurationError(ConnectorError):
    """Raised when required configuration or environment credentials are missing/invalid."""


class ConnectorSecurityError(ConnectorError):
    """Raised when an external URL, path, or payload violates security constraints."""


class ConnectorRateLimitError(ConnectorError):
    """Raised when upstream HTTP 429 or local rate limiting blocks execution."""


class ConnectorHTTPError(ConnectorError):
    """Raised on upstream HTTP failure or network timeout after retries."""

    def __init__(self, message: str, *, status_code: Optional[int] = None) -> None:
        self.status_code = status_code
        super().__init__(message)


class ConnectorIntegrityError(ConnectorError):
    """Raised when payload validation, MIME/signature check, or SHA-256 verification fails."""


class ConnectorStatus(str, Enum):
    READY = "ready"
    DISABLED_RESTRICTED = "disabled_restricted"
    DISABLED_UNVERIFIED_ENDPOINT = "disabled_unverified_endpoint"
    MISSING_CREDENTIALS = "missing_credentials"
    INVALID_CONFIGURATION = "invalid_configuration"


@dataclass(frozen=True)
class AvailabilityStatus:
    available: bool
    status: ConnectorStatus
    reason: str
    institution_code: str
    dataset_code: str
    requires_credentials: bool = False
    credentials_configured: bool = True


@dataclass(frozen=True)
class ConnectorMetadata:
    institution_code: str
    dataset_code: str
    source_name: str
    supported_formats: Tuple[str, ...]
    redistribution_status: str
    base_url: str
    endpoint_verified: bool
    requires_credentials: bool = False
    credential_env_key: Optional[str] = None


@dataclass(frozen=True)
class FetchRequest:
    """Typed retrieval parameters passed to a connector."""

    endpoint_params: Dict[str, Any] = field(default_factory=dict)
    query_params: Dict[str, Any] = field(default_factory=dict)
    max_pages: int = 10
    expected_sha256: Optional[str] = None
    filename_hint: Optional[str] = None
    staged_local_path: Optional[Path] = None


@dataclass(frozen=True)
class RetrievedPage:
    page_number: int
    source_url: str  # Always redacted before storage/logging
    http_status: Optional[int]
    mime_type: str
    original_filename: str
    payload_bytes: bytes
    sha256: str
    retrieved_at: datetime
    parsed_summary: Optional[Dict[str, Any]] = None


@dataclass(frozen=True)
class ArchivedArtifact:
    artifact_path: Path
    sidecar_path: Path
    relative_uri: str
    sha256: str
    mime_type: str
    original_filename: str
    retrieval_timestamp: str
    retrieval_status: str


@dataclass(frozen=True)
class RawRetrievalResult:
    institution_code: str
    dataset_code: str
    retrieval_status: str
    pages_fetched: int
    pages: Tuple[RetrievedPage, ...]
    archived_artifacts: Tuple[ArchivedArtifact, ...] = ()
    metadata: Dict[str, Any] = field(default_factory=dict)


def redact_sensitive_url(url: str) -> str:
    """Strip secrets/API keys from URL query strings before logging or persisting metadata."""
    try:
        parsed = urlparse(url)
        if not parsed.query:
            return url
        clean_params = []
        for k, v in parse_qsl(parsed.query, keep_blank_values=True):
            if k.lower() in _SENSITIVE_QUERY_KEYS:
                clean_params.append((k, "[REDACTED]"))
            else:
                clean_params.append((k, v))
        return urlunparse(parsed._replace(query=urlencode(clean_params)))
    except Exception:
        return "[URL_REDACTION_ERROR]"


def redact_secret_text(text: str, secrets_to_mask: Iterable[Optional[str]] = ()) -> str:
    """Ensure explicit secret strings never appear in exception messages or logs."""
    sanitized = text
    for secret in secrets_to_mask:
        if secret and len(secret) >= 3:
            sanitized = sanitized.replace(secret, "[REDACTED]")
    return sanitized


def validate_external_url(
    url: str,
    *,
    allowed_hosts: Optional[Iterable[str]] = None,
) -> str:
    """Validate an external HTTPS URL, blocking non-HTTPS schemes and local/private hosts."""
    if not url or not isinstance(url, str):
        raise ConnectorSecurityError("External URL must be a non-empty string.")
    parsed = urlparse(url.strip())
    if parsed.scheme.lower() != "https":
        raise ConnectorSecurityError(
            f"Only HTTPS URLs are permitted for external data acquisition (got '{parsed.scheme}')."
        )
    host = (parsed.hostname or "").lower()
    if not host:
        raise ConnectorSecurityError("External URL must include a valid hostname.")
    if host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
        raise ConnectorSecurityError(f"Blocked loopback or local hostname '{host}'.")
    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_private or ip_obj.is_loopback or ip_obj.is_link_local or ip_obj.is_reserved:
            raise ConnectorSecurityError(f"Blocked non-public IP address '{host}'.")
    except ValueError:
        # Hostname (not a raw IP literal)
        pass

    if allowed_hosts is not None:
        normalized = {h.lower().strip() for h in allowed_hosts if h}
        if host not in normalized:
            raise ConnectorSecurityError(
                f"Hostname '{host}' is not in the connector's allowed host list."
            )
    return url.strip()


def sanitize_archive_segment(value: str) -> str:
    """Sanitize institution/dataset/filename components to prevent path traversal."""
    cleaned = _SAFE_SEGMENT_RE.sub("_", value.strip()).strip("._")
    if not cleaned or ".." in cleaned or "/" in cleaned or "\\" in cleaned:
        raise ConnectorSecurityError(f"Invalid archive path component: '{value}'.")
    return cleaned


def compute_sha256(payload: bytes) -> str:
    """Compute hex SHA-256 digest of downloaded payload bytes."""
    return hashlib.sha256(payload).hexdigest()


class ConnectorRateLimiter:
    """Thread-safe token-spacing rate limiter enforcing requests per minute."""

    def __init__(
        self,
        requests_per_minute: int = 30,
        *,
        clock: Callable[[], float] = time.monotonic,
        sleeper: Callable[[float], None] = time.sleep,
    ) -> None:
        if requests_per_minute <= 0:
            raise ValueError("requests_per_minute must be positive.")
        self._min_interval = 60.0 / float(requests_per_minute)
        self._clock = clock
        self._sleeper = sleeper
        self._lock = threading.Lock()
        self._next_allowed_at: Optional[float] = None

    def acquire(self) -> float:
        """Wait until the next request slot is permitted; returns slept seconds."""
        slept = 0.0
        with self._lock:
            now = self._clock()
            if self._next_allowed_at is not None and now < self._next_allowed_at:
                wait = self._next_allowed_at - now
                self._sleeper(wait)
                slept = wait
                now = self._clock()
            self._next_allowed_at = now + self._min_interval
        return slept


class RawArchiveWriter:
    """
    Immutable local raw data archive manager matching Phase 3/4 layout:

      <archive_root>/<INSTITUTION_CODE>/<DATASET_CODE>/<YYYY-MM-DD>/<SHA256_PREFIX>_<FILENAME>
      <archive_root>/<INSTITUTION_CODE>/<DATASET_CODE>/<YYYY-MM-DD>/<SHA256_PREFIX>_<FILENAME>.meta.json
    """

    def __init__(self, archive_root: Path) -> None:
        self._archive_root = archive_root.resolve()

    @property
    def archive_root(self) -> Path:
        return self._archive_root

    def write_artifact(
        self,
        *,
        institution_code: str,
        dataset_code: str,
        page: RetrievedPage,
        retrieval_status: str = "SUCCESS",
    ) -> ArchivedArtifact:
        inst_seg = sanitize_archive_segment(institution_code.upper())
        ds_seg = sanitize_archive_segment(dataset_code.upper())
        date_seg = page.retrieved_at.astimezone(timezone.utc).strftime("%Y-%m-%d")
        file_seg = sanitize_archive_segment(page.original_filename)
        prefix = page.sha256[:12]

        target_dir = (self._archive_root / inst_seg / ds_seg / date_seg).resolve()
        # Strict containment check prevents writing outside raw archive directory
        target_dir.relative_to(self._archive_root)
        target_dir.mkdir(parents=True, exist_ok=True)

        artifact_name = f"{prefix}_{file_seg}"
        artifact_path = (target_dir / artifact_name).resolve()
        sidecar_path = (target_dir / f"{artifact_name}.meta.json").resolve()
        artifact_path.relative_to(self._archive_root)
        sidecar_path.relative_to(self._archive_root)

        if artifact_path.exists():
            existing_hash = compute_sha256(artifact_path.read_bytes())
            if existing_hash != page.sha256:
                raise ConnectorIntegrityError(
                    f"Refusing to overwrite existing archive file '{artifact_name}' with mismatched SHA-256."
                )
        else:
            artifact_path.write_bytes(page.payload_bytes)

        sidecar_payload = {
            "source_url": redact_sensitive_url(page.source_url),
            "retrieval_timestamp": page.retrieved_at.astimezone(timezone.utc).isoformat(),
            "original_filename": file_seg,
            "mime_type": page.mime_type,
            "sha256_checksum": page.sha256,
            "byte_size": len(page.payload_bytes),
            "http_status": page.http_status,
            "dataset_identifier": dataset_code,
            "source_institution": institution_code,
            "retrieval_status": retrieval_status,
        }
        if not sidecar_path.exists():
            sidecar_path.write_text(
                json.dumps(sidecar_payload, indent=2, sort_keys=True),
                encoding="utf-8",
            )

        rel_uri = artifact_path.relative_to(self._archive_root).as_posix()
        return ArchivedArtifact(
            artifact_path=artifact_path,
            sidecar_path=sidecar_path,
            relative_uri=rel_uri,
            sha256=page.sha256,
            mime_type=page.mime_type,
            original_filename=file_seg,
            retrieval_timestamp=sidecar_payload["retrieval_timestamp"],
            retrieval_status=retrieval_status,
        )


class BaseDataConnector(ABC):
    """Abstract base class for all official Indian and international data-source connectors."""

    RETRYABLE_STATUS_CODES = frozenset({429, 500, 502, 503, 504})

    def __init__(
        self,
        *,
        metadata: ConnectorMetadata,
        is_enabled: bool = False,
        allowed_hosts: Optional[Iterable[str]] = None,
        archive_writer: Optional[RawArchiveWriter] = None,
        rate_limiter: Optional[ConnectorRateLimiter] = None,
        timeout_seconds: float = 20.0,
        max_retries: int = 3,
        backoff_base_seconds: float = 1.0,
        http_client: Optional[httpx.Client] = None,
        sleeper: Callable[[float], None] = time.sleep,
        env_getter: Optional[Callable[[str], Optional[str]]] = None,
    ) -> None:
        self._metadata = metadata
        self._is_enabled = bool(is_enabled)
        self._allowed_hosts = tuple(allowed_hosts) if allowed_hosts is not None else None
        self._archive_writer = archive_writer
        self._rate_limiter = rate_limiter or ConnectorRateLimiter(requests_per_minute=20)
        self._timeout_seconds = timeout_seconds
        self._max_retries = max_retries
        self._backoff_base_seconds = backoff_base_seconds
        self._injected_client = http_client
        self._sleeper = sleeper
        self._env_getter = env_getter

    @property
    def institution_code(self) -> str:
        return self._metadata.institution_code

    @property
    def dataset_code(self) -> str:
        return self._metadata.dataset_code

    @property
    def metadata(self) -> ConnectorMetadata:
        return self._metadata

    def _get_secret_from_env(self, env_key: Optional[str]) -> Optional[str]:
        if not env_key:
            return None
        if self._env_getter is not None:
            val = self._env_getter(env_key)
        else:
            import os

            val = os.environ.get(env_key)
        return val.strip() if isinstance(val, str) and val.strip() else None

    def check_availability(self) -> AvailabilityStatus:
        """Inspect license, endpoint verification, URL security, and credential readiness."""
        if self._metadata.redistribution_status == "COMMERCIAL_LICENSE_REQUIRED":
            return AvailabilityStatus(
                available=False,
                status=ConnectorStatus.DISABLED_RESTRICTED,
                reason="Commercial exchange/vendor license required; connector permanently disabled.",
                institution_code=self.institution_code,
                dataset_code=self.dataset_code,
            )
        if not self._is_enabled:
            return AvailabilityStatus(
                available=False,
                status=ConnectorStatus.DISABLED_RESTRICTED,
                reason=f"Connector disabled pending legal clearance or approval ({self._metadata.redistribution_status}).",
                institution_code=self.institution_code,
                dataset_code=self.dataset_code,
            )
        if not self._metadata.endpoint_verified:
            return AvailabilityStatus(
                available=False,
                status=ConnectorStatus.DISABLED_UNVERIFIED_ENDPOINT,
                reason="Official endpoint path or resource_id is unresolved; disabled until verified.",
                institution_code=self.institution_code,
                dataset_code=self.dataset_code,
            )
        try:
            validate_external_url(self._metadata.base_url, allowed_hosts=self._allowed_hosts)
        except ConnectorSecurityError as exc:
            return AvailabilityStatus(
                available=False,
                status=ConnectorStatus.INVALID_CONFIGURATION,
                reason=str(exc),
                institution_code=self.institution_code,
                dataset_code=self.dataset_code,
            )

        if self._metadata.requires_credentials:
            secret = self._get_secret_from_env(self._metadata.credential_env_key)
            if not secret:
                return AvailabilityStatus(
                    available=False,
                    status=ConnectorStatus.MISSING_CREDENTIALS,
                    reason=f"Required environment credential '{self._metadata.credential_env_key}' is not configured.",
                    institution_code=self.institution_code,
                    dataset_code=self.dataset_code,
                    requires_credentials=True,
                    credentials_configured=False,
                )

        return AvailabilityStatus(
            available=True,
            status=ConnectorStatus.READY,
            reason="Connector ready.",
            institution_code=self.institution_code,
            dataset_code=self.dataset_code,
            requires_credentials=self._metadata.requires_credentials,
            credentials_configured=True,
        )

    def _require_available(self) -> None:
        status = self.check_availability()
        if not status.available:
            if status.status == ConnectorStatus.MISSING_CREDENTIALS:
                raise ConnectorConfigurationError(status.reason)
            if status.status == ConnectorStatus.INVALID_CONFIGURATION:
                raise ConnectorSecurityError(status.reason)
            raise ConnectorDisabledError(status.reason)

    def _perform_http_request(
        self,
        method: str,
        url: str,
        *,
        params: Optional[Dict[str, Any]] = None,
        headers: Optional[Dict[str, str]] = None,
        json_body: Optional[Dict[str, Any]] = None,
        secrets_to_mask: Iterable[Optional[str]] = (),
    ) -> httpx.Response:
        """Execute HTTP request with URL validation, rate limiting, timeout, and exponential backoff."""
        validate_external_url(url, allowed_hosts=self._allowed_hosts)
        safe_url = redact_sensitive_url(url)

        def _execute(client: httpx.Client) -> httpx.Response:
            last_exc: Optional[Exception] = None
            for attempt in range(self._max_retries + 1):
                self._rate_limiter.acquire()
                try:
                    response = client.request(
                        method=method.upper(),
                        url=url,
                        params=params,
                        headers=headers,
                        json=json_body,
                    )
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_exc = exc
                    masked = redact_secret_text(str(exc), secrets_to_mask)
                    if attempt < self._max_retries:
                        delay = self._backoff_base_seconds * (2**attempt)
                        logger.warning(
                            "Transient transport failure (%s) on %s [%s/%s]; retrying in %.2fs",
                            masked,
                            safe_url,
                            attempt + 1,
                            self._max_retries + 1,
                            delay,
                        )
                        self._sleeper(delay)
                        continue
                    raise ConnectorHTTPError(
                        f"Network failure fetching {safe_url}: {masked}"
                    ) from exc

                if response.status_code in self.RETRYABLE_STATUS_CODES:
                    if attempt < self._max_retries:
                        delay = self._backoff_base_seconds * (2**attempt)
                        logger.warning(
                            "HTTP %s from %s [%s/%s]; backing off %.2fs",
                            response.status_code,
                            safe_url,
                            attempt + 1,
                            self._max_retries + 1,
                            delay,
                        )
                        self._sleeper(delay)
                        continue
                    if response.status_code == 429:
                        raise ConnectorRateLimitError(
                            f"Rate limit exceeded (HTTP 429) on {safe_url}"
                        )
                    raise ConnectorHTTPError(
                        f"Upstream error HTTP {response.status_code} on {safe_url}",
                        status_code=response.status_code,
                    )

                if response.status_code >= 400:
                    raise ConnectorHTTPError(
                        f"HTTP {response.status_code} error on {safe_url}",
                        status_code=response.status_code,
                    )

                return response

            raise ConnectorHTTPError(
                f"Exhausted retries on {safe_url}: {redact_secret_text(str(last_exc), secrets_to_mask)}"
            )

        if self._injected_client is not None:
            return _execute(self._injected_client)
        with httpx.Client(timeout=self._timeout_seconds, follow_redirects=False) as client:
            return _execute(client)

    @abstractmethod
    def _retrieve_pages(self, request: FetchRequest) -> List[RetrievedPage]:
        """Fetch raw paginated payloads without transforming domain values."""

    def fetch(
        self,
        request: Optional[FetchRequest] = None,
        *,
        write_to_archive: bool = True,
    ) -> RawRetrievalResult:
        """Validate availability, execute retrieval, verify checksums, and optionally archive raw artifacts."""
        self._require_available()
        req = request or FetchRequest()
        pages = self._retrieve_pages(req)

        if req.expected_sha256 is not None:
            expected = req.expected_sha256.lower().strip()
            for page in pages:
                if page.sha256.lower() != expected:
                    raise ConnectorIntegrityError(
                        f"SHA-256 mismatch for {self.dataset_code} page {page.page_number}."
                    )

        archived: List[ArchivedArtifact] = []
        if write_to_archive and self._archive_writer is not None:
            for page in pages:
                archived.append(
                    self._archive_writer.write_artifact(
                        institution_code=self.institution_code,
                        dataset_code=self.dataset_code,
                        page=page,
                        retrieval_status="SUCCESS",
                    )
                )

        logger.info(
            "Retrieved raw dataset payload: institution=%s dataset=%s pages=%d archived=%d",
            self.institution_code,
            self.dataset_code,
            len(pages),
            len(archived),
        )
        return RawRetrievalResult(
            institution_code=self.institution_code,
            dataset_code=self.dataset_code,
            retrieval_status="SUCCESS",
            pages_fetched=len(pages),
            pages=tuple(pages),
            archived_artifacts=tuple(archived),
            metadata={"endpoint_verified": self._metadata.endpoint_verified},
        )
