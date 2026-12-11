"""Phase 5.3 Raw Data Ingestion Orchestrator."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
import hashlib
import json
import logging
from typing import Any, Callable, Dict, List, Optional, Tuple
import uuid

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.config import get_settings
from app.db.models.core_metadata import DatasetRegistry
from app.db.models.raw_ingestion import IngestionJob, IngestionLog, RawDatasetRecord
from app.pipelines.base import (
    ConnectorConfigurationError,
    ConnectorDisabledError,
    ConnectorError,
    ConnectorIntegrityError,
    FetchRequest,
    RawArchiveWriter,
    compute_sha256,
    redact_secret_text,
    redact_sensitive_url,
)
from app.pipelines.factory import build_connector_for_dataset

logger = logging.getLogger("economic_pulse.orchestrator")


class ConcurrentIngestionJobError(ConnectorError):
    """Raised when an active pending/running ingestion job already exists for the dataset."""


class DatasetNotFoundError(ConnectorConfigurationError):
    """Raised when the requested dataset_code does not exist in core.dataset_registry."""


@dataclass(frozen=True)
class IngestionRunResult:
    """Structured result of a Phase 5.3 raw ingestion execution."""

    job_id: uuid.UUID
    dataset_code: str
    institution_code: str
    status: str
    pages_fetched: int
    raw_records_inserted: int
    raw_records_deduplicated: int
    batch_sha256: Optional[str]
    skipped_duplicate: bool = False
    raw_record_ids: Tuple[uuid.UUID, ...] = ()
    archive_uris: Tuple[str, ...] = ()
    metadata: Dict[str, Any] = field(default_factory=dict)


class RawIngestionOrchestrator:
    """
    Coordinates registry loading, connector resolution, license/availability gating,
    concurrent job prevention, immutable archiving, SHA-256 verification, and raw persistence.
    """

    def __init__(
        self,
        *,
        archive_writer: Optional[RawArchiveWriter] = None,
        http_client: Optional[httpx.Client] = None,
        sleeper: Optional[Callable[[float], None]] = None,
        env_getter: Optional[Callable[[str], Optional[str]]] = None,
    ) -> None:
        self._archive_writer = archive_writer or RawArchiveWriter(get_settings().raw_archive_path)
        self._http_client = http_client
        self._sleeper = sleeper
        self._env_getter = env_getter

    @staticmethod
    def _compute_idempotency_key(
        dataset_code: str,
        target_period_hint: Optional[str],
        request: FetchRequest,
    ) -> str:
        payload = json.dumps(
            {
                "dataset_code": dataset_code,
                "target_period_hint": target_period_hint or "",
                "endpoint_params": request.endpoint_params,
                "query_params": request.query_params,
                "max_pages": request.max_pages,
            },
            sort_keys=True,
        ).encode("utf-8")
        digest = hashlib.sha256(payload).hexdigest()[:24]
        return f"ing:{dataset_code.lower()}:{digest}"

    @staticmethod
    def _compute_batch_sha256(page_hashes: List[str]) -> Optional[str]:
        if not page_hashes:
            return None
        if len(page_hashes) == 1:
            return page_hashes[0]
        joined = "|".join(page_hashes).encode("utf-8")
        return hashlib.sha256(joined).hexdigest()

    @staticmethod
    def _build_source_record_id(dataset_code: str, request: FetchRequest, page_number: int) -> str:
        parts = [dataset_code.lower()]
        for key in sorted(request.endpoint_params.keys()):
            val = str(request.endpoint_params[key]).strip()
            if val:
                parts.append(f"{key}={val}")
        parts.append(f"p{page_number}")
        raw_id = ":".join(parts)
        return raw_id[:255]

    @staticmethod
    def _safe_json_envelope(content_type: str, payload_bytes: bytes) -> Optional[dict[str, Any]]:
        if "json" not in content_type.lower():
            return None
        try:
            decoded = json.loads(payload_bytes.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        if isinstance(decoded, dict):
            return decoded
        if isinstance(decoded, list):
            if len(decoded) >= 2 and isinstance(decoded[0], dict) and isinstance(decoded[1], list):
                return {"meta": decoded[0], "records": decoded[1]}
            return {"items": decoded}
        return {"value": decoded}

    def ingest_dataset(
        self,
        db: Session,
        *,
        dataset_code: str,
        request: Optional[FetchRequest] = None,
        trigger_type: str = "manual_admin",
        triggered_by_user_id: Optional[uuid.UUID] = None,
        target_period_hint: Optional[str] = None,
        idempotency_key: Optional[str] = None,
        force_new_job: bool = False,
        correlation_id: str = "-",
    ) -> IngestionRunResult:
        """Execute controlled raw ingestion for a registered official dataset."""
        req = request or FetchRequest()

        # 1. Load dataset, institution, and access config from Phase 5.1 registry
        dataset = db.execute(
            select(DatasetRegistry)
            .options(
                selectinload(DatasetRegistry.institution),
                selectinload(DatasetRegistry.access_config),
            )
            .where(DatasetRegistry.dataset_code == dataset_code)
        ).scalar_one_or_none()
        if dataset is None:
            raise DatasetNotFoundError(f"Dataset '{dataset_code}' is not registered.")

        institution_code = dataset.institution.code

        # 2. Prevent duplicate concurrent ingestion jobs for the same dataset & period scope
        concurrent_stmt = (
            select(IngestionJob)
            .where(
                IngestionJob.dataset_id == dataset.id,
                IngestionJob.status.in_(("pending", "running")),
            )
        )
        if target_period_hint is not None:
            concurrent_stmt = concurrent_stmt.where(
                IngestionJob.target_period_hint == target_period_hint
            )
        active_job = db.execute(concurrent_stmt).scalar_one_or_none()
        if active_job is not None:
            raise ConcurrentIngestionJobError(
                f"Active ingestion job '{active_job.id}' already {active_job.status} for {dataset_code}."
            )

        # 3. Resolve connector & check availability / licensing BEFORE opening a run job
        connector = build_connector_for_dataset(
            dataset,
            dataset.access_config,
            institution_code=institution_code,
            archive_writer=self._archive_writer,
            http_client=self._http_client,
            sleeper=self._sleeper,
            env_getter=self._env_getter,
        )
        availability = connector.check_availability()
        if not availability.available:
            if availability.status.value == "missing_credentials":
                raise ConnectorConfigurationError(availability.reason)
            raise ConnectorDisabledError(availability.reason)

        # 4. Check idempotency key deduplication
        resolved_idemp = idempotency_key or self._compute_idempotency_key(
            dataset_code, target_period_hint, req
        )
        existing_job = db.execute(
            select(IngestionJob).where(IngestionJob.idempotency_key == resolved_idemp)
        ).scalar_one_or_none()
        if existing_job is not None:
            if existing_job.status in {"completed", "partial_quarantined"} and not force_new_job:
                existing_records = db.execute(
                    select(RawDatasetRecord).where(RawDatasetRecord.job_id == existing_job.id)
                ).scalars().all()
                return IngestionRunResult(
                    job_id=existing_job.id,
                    dataset_code=dataset_code,
                    institution_code=institution_code,
                    status=existing_job.status,
                    pages_fetched=len(existing_records),
                    raw_records_inserted=0,
                    raw_records_deduplicated=len(existing_records),
                    batch_sha256=existing_job.payload_sha256,
                    skipped_duplicate=True,
                    raw_record_ids=tuple(r.id for r in existing_records),
                    archive_uris=tuple(r.raw_blob_uri for r in existing_records if r.raw_blob_uri),
                    metadata={"reason": "idempotency_key_match"},
                )
            if existing_job.status == "failed" or force_new_job:
                # Re-run attempt under same logical trigger requires unique idempotency key or updating retry slot
                resolved_idemp = f"{resolved_idemp[:96]}:r{uuid.uuid4().hex[:8]}"

        # 5. Create & commit initial 'running' job record so failure recovery retains durable audit
        job = IngestionJob(
            dataset_id=dataset.id,
            trigger_type=trigger_type,
            triggered_by_user_id=triggered_by_user_id,
            idempotency_key=resolved_idemp[:128],
            target_period_hint=target_period_hint,
            status="running",
            attempt_count=1,
            correlation_id=correlation_id[:128],
            started_at=datetime.now(timezone.utc),
        )
        db.add(job)
        db.flush()
        db.add(
            IngestionLog(
                job_id=job.id,
                level="INFO",
                stage="fetch",
                message=f"Started ingestion job for {dataset_code} ({institution_code}).",
                context_json={
                    "dataset_code": dataset_code,
                    "institution_code": institution_code,
                    "endpoint_params": req.endpoint_params,
                    "query_params": {
                        k: v for k, v in req.query_params.items() if k.lower() != "api-key"
                    },
                },
            )
        )
        db.commit()

        # 6. Execute retrieval, immutable archive write, SHA-256 verification, and raw record persistence
        try:
            retrieval = connector.fetch(req, write_to_archive=True)
            if len(retrieval.archived_artifacts) != len(retrieval.pages):
                raise ConnectorIntegrityError(
                    "Mismatch between retrieved pages and archived raw artifacts."
                )

            page_hashes: List[str] = []
            inserted_ids: List[uuid.UUID] = []
            dedup_ids: List[uuid.UUID] = []
            archive_uris: List[str] = []

            for page, artifact in zip(retrieval.pages, retrieval.archived_artifacts):
                # Re-verify archived binary bytes on disk against reported SHA-256
                disk_sha256 = compute_sha256(artifact.artifact_path.read_bytes())
                if disk_sha256 != page.sha256 or artifact.sha256 != page.sha256:
                    raise ConnectorIntegrityError(
                        f"Archive SHA-256 verification failed for {artifact.original_filename}."
                    )
                page_hashes.append(page.sha256)
                archive_uris.append(artifact.relative_uri)

                source_rec_id = self._build_source_record_id(dataset_code, req, page.page_number)
                existing_raw = db.execute(
                    select(RawDatasetRecord).where(
                        RawDatasetRecord.dataset_id == dataset.id,
                        RawDatasetRecord.source_record_id == source_rec_id,
                        RawDatasetRecord.payload_sha256 == page.sha256,
                    )
                ).scalar_one_or_none()

                if existing_raw is not None:
                    dedup_ids.append(existing_raw.id)
                    db.add(
                        IngestionLog(
                            job_id=job.id,
                            level="INFO",
                            stage="fetch",
                            message=f"Duplicate raw payload detected for {source_rec_id} (SHA-256 match); skipped insert.",
                            context_json={
                                "source_record_id": source_rec_id,
                                "payload_sha256": page.sha256,
                                "existing_raw_record_id": str(existing_raw.id),
                            },
                        )
                    )
                    continue

                raw_rec = RawDatasetRecord(
                    job_id=job.id,
                    dataset_id=dataset.id,
                    source_url=redact_sensitive_url(page.source_url)[:512],
                    source_record_id=source_rec_id,
                    http_status=page.http_status,
                    content_type=(page.mime_type or "application/octet-stream")[:64],
                    payload_sha256=page.sha256,
                    raw_payload_json=self._safe_json_envelope(
                        page.mime_type or "", page.payload_bytes
                    ),
                    raw_blob_uri=artifact.relative_uri[:512],
                    retrieved_at=page.retrieved_at,
                )
                db.add(raw_rec)
                db.flush()
                inserted_ids.append(raw_rec.id)

            batch_sha = self._compute_batch_sha256(page_hashes)
            prior_same_batch = None
            if batch_sha is not None:
                prior_same_batch = db.execute(
                    select(IngestionJob).where(
                        IngestionJob.dataset_id == dataset.id,
                        IngestionJob.id != job.id,
                        IngestionJob.payload_sha256 == batch_sha,
                        IngestionJob.status.in_(("completed", "partial_quarantined")),
                    )
                ).scalar_one_or_none()

            job.payload_sha256 = batch_sha
            job.records_fetched = len(retrieval.pages)
            job.status = "completed"
            job.finished_at = datetime.now(timezone.utc)

            is_dup_batch = len(inserted_ids) == 0 and prior_same_batch is not None
            db.add(
                IngestionLog(
                    job_id=job.id,
                    level="INFO",
                    stage="fetch",
                    message=(
                        f"Completed raw ingestion for {dataset_code}: "
                        f"pages={len(retrieval.pages)}, inserted={len(inserted_ids)}, "
                        f"deduplicated={len(dedup_ids)}."
                    ),
                    context_json={
                        "batch_sha256": batch_sha,
                        "duplicate_batch": is_dup_batch,
                        "archive_uris": archive_uris,
                    },
                )
            )
            db.commit()

            all_record_ids = tuple(inserted_ids) if inserted_ids else tuple(dedup_ids)
            return IngestionRunResult(
                job_id=job.id,
                dataset_code=dataset_code,
                institution_code=institution_code,
                status=job.status,
                pages_fetched=len(retrieval.pages),
                raw_records_inserted=len(inserted_ids),
                raw_records_deduplicated=len(dedup_ids),
                batch_sha256=batch_sha,
                skipped_duplicate=is_dup_batch,
                raw_record_ids=all_record_ids,
                archive_uris=tuple(archive_uris),
                metadata={
                    "duplicate_of_job_id": str(prior_same_batch.id) if prior_same_batch else None,
                },
            )

        except Exception as exc:
            db.rollback()
            env_secrets = []
            if dataset.access_config and dataset.access_config.credential_env_key:
                getter = self._env_getter
                if getter:
                    secret_val = getter(dataset.access_config.credential_env_key)
                    if secret_val:
                        env_secrets.append(secret_val)
            safe_msg = redact_secret_text(str(exc), env_secrets)

            failed_job = db.execute(
                select(IngestionJob).where(IngestionJob.id == job.id)
            ).scalar_one_or_none()
            if failed_job is not None:
                failed_job.status = "failed"
                failed_job.finished_at = datetime.now(timezone.utc)
                failed_job.error_summary = safe_msg[:2000]
                db.add(
                    IngestionLog(
                        job_id=failed_job.id,
                        level="ERROR",
                        stage="fetch",
                        message=f"Raw ingestion failed for {dataset_code}: {safe_msg}",
                        context_json={"exception_type": type(exc).__name__},
                    )
                )
                db.commit()
            raise
