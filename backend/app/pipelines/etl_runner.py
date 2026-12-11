"""Phase 5.7 End-to-End ETL Pipeline Runner integrating Phases 5.3 -> 5.4 -> 5.5 -> 5.6."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Optional
import uuid

import httpx
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.pipelines.base import FetchRequest, RawArchiveWriter
from app.pipelines.orchestrator import IngestionRunResult, RawIngestionOrchestrator
from app.pipelines.provenance import ObservationLineageTrace, ProvenanceLineageService
from app.pipelines.staging import (
    RawArchiveReader,
    StagingDataQualityService,
    StagingValidationReport,
)
from app.pipelines.transformer import (
    CanonicalObservationTransformer,
    TransformationReport,
)


@dataclass(frozen=True)
class EndToEndEtlResult:
    """Consolidated report from Raw -> Staging/DQ -> Core Transformation -> Provenance."""

    ingestion: IngestionRunResult
    staging: Optional[StagingValidationReport]
    transformation: Optional[TransformationReport]
    sample_lineage: Optional[ObservationLineageTrace] = None


class EndToEndEtlPipeline:
    """Runs the complete Phase 5 ETL sequence for an official registered dataset."""

    def __init__(
        self,
        *,
        archive_root: Optional[Path] = None,
        http_client: Optional[httpx.Client] = None,
        sleeper: Optional[Callable[[float], None]] = None,
        env_getter: Optional[Callable[[str], Optional[str]]] = None,
        max_valid_year: Optional[int] = None,
    ) -> None:
        resolved_root = (archive_root or get_settings().raw_archive_path).resolve()
        self._archive_writer = RawArchiveWriter(resolved_root)
        self._archive_reader = RawArchiveReader(resolved_root)
        self._orchestrator = RawIngestionOrchestrator(
            archive_writer=self._archive_writer,
            http_client=http_client,
            sleeper=sleeper,
            env_getter=env_getter,
        )
        self._staging = StagingDataQualityService(
            archive_reader=self._archive_reader,
            max_valid_year=max_valid_year,
        )
        self._transformer = CanonicalObservationTransformer()
        self._provenance = ProvenanceLineageService(archive_root=resolved_root)

    def run(
        self,
        db: Session,
        *,
        dataset_code: str,
        request: Optional[FetchRequest] = None,
        trigger_type: str = "manual_admin",
        triggered_by_user_id: Optional[uuid.UUID] = None,
        target_period_hint: Optional[str] = None,
        idempotency_key: Optional[str] = None,
        default_vintage_tag: Optional[str] = None,
        force_new_job: bool = False,
        correlation_id: str = "-",
    ) -> EndToEndEtlResult:
        ing = self._orchestrator.ingest_dataset(
            db,
            dataset_code=dataset_code,
            request=request,
            trigger_type=trigger_type,
            triggered_by_user_id=triggered_by_user_id,
            target_period_hint=target_period_hint,
            idempotency_key=idempotency_key,
            force_new_job=force_new_job,
            correlation_id=correlation_id,
        )
        if ing.skipped_duplicate:
            return EndToEndEtlResult(
                ingestion=ing,
                staging=None,
                transformation=None,
                sample_lineage=None,
            )

        stg = self._staging.stage_and_validate_job(
            db,
            job_id=ing.job_id,
            default_vintage_tag=default_vintage_tag,
        )
        trn = self._transformer.promote_job_observations(
            db,
            job_id=ing.job_id,
        )
        sample_lineage: Optional[ObservationLineageTrace] = None
        if trn.observation_ids:
            sample_lineage = self._provenance.trace_observation(
                db,
                observation_id=trn.observation_ids[0],
                verify_archive_checksum=True,
            )
        return EndToEndEtlResult(
            ingestion=ing,
            staging=stg,
            transformation=trn,
            sample_lineage=sample_lineage,
        )
