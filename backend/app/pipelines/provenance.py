"""Phase 5.6 End-to-End Data Provenance, Versioning & Lineage Service."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import date
import json
from pathlib import Path
from typing import Any, Dict, List, Optional
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetPublication,
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    FrequencyDefinition,
    GeographicRegion,
    MethodologyVersion,
    UnitAndCurrency,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import IngestionJob, RawDatasetRecord
from app.db.models.staging_dq import DataValidationResult, StagingObservation
from app.pipelines.base import ConnectorIntegrityError, compute_sha256


@dataclass(frozen=True)
class ValidationLineageEntry:
    validation_id: str
    rule_code: str
    severity: str
    outcome: str
    review_decision: Optional[str]
    diagnostic_detail: str
    created_at: str


@dataclass(frozen=True)
class ObservationLineageTrace:
    """Complete 8-hop lineage trace from Institution to Canonical Observation."""

    observation_id: str
    institution_code: str
    institution_name: str
    dataset_code: str
    dataset_name: str
    redistribution_status: str
    ingestion_job_id: str
    ingestion_trigger_type: str
    raw_record_id: str
    raw_source_url: str
    raw_payload_sha256: str
    raw_blob_uri: Optional[str]
    archive_checksum_verified: Optional[bool]
    sidecar_metadata_verified: Optional[bool]
    retrieved_at: str
    staging_record_id: str
    staging_dq_state: str
    validation_results: List[ValidationLineageEntry]
    indicator_code: str
    indicator_title: str
    region_code: str
    region_name: str
    frequency_code: str
    period_start_date: str
    period_end_date: str
    reference_period_label: str
    original_value: Optional[str]
    original_unit_code: str
    normalized_value: Optional[str]
    normalized_unit_code: str
    is_missing: bool
    is_outlier_flagged: bool
    validation_status: str
    validated_at: str
    methodology_code: str
    base_year: Optional[str]
    price_basis: str
    calendar_system: str
    vintage_id: str
    vintage_tag: str
    vintage_date: str
    revision_status: str
    supersedes_vintage_id: Optional[str]
    publication_date: Optional[str]
    publication_title: Optional[str]
    is_latest_for_period: bool

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class ProvenanceLineageService:
    """Reconstructs and cryptographically verifies end-to-end ETL lineage."""

    def __init__(self, *, archive_root: Optional[Path] = None) -> None:
        self._archive_root = (archive_root or get_settings().raw_archive_path).resolve()

    def _verify_archive_on_disk(
        self,
        raw_rec: RawDatasetRecord,
    ) -> tuple[Optional[bool], Optional[bool]]:
        if not raw_rec.raw_blob_uri:
            return None, None
        artifact_path = (self._archive_root / raw_rec.raw_blob_uri).resolve()
        try:
            artifact_path.relative_to(self._archive_root)
        except ValueError:
            return False, False
        if not artifact_path.exists() or not artifact_path.is_file():
            return False, False

        checksum_ok = compute_sha256(artifact_path.read_bytes()) == raw_rec.payload_sha256
        sidecar_path = artifact_path.with_name(f"{artifact_path.name}.meta.json")
        sidecar_ok = False
        if sidecar_path.exists():
            try:
                sidecar = json.loads(sidecar_path.read_text(encoding="utf-8"))
                sidecar_ok = (
                    sidecar.get("sha256_checksum") == raw_rec.payload_sha256
                    and bool(sidecar.get("retrieval_timestamp"))
                    and bool(sidecar.get("dataset_identifier"))
                )
            except (OSError, json.JSONDecodeError):
                sidecar_ok = False
        return checksum_ok, sidecar_ok

    def trace_observation(
        self,
        db: Session,
        *,
        observation_id: uuid.UUID,
        verify_archive_checksum: bool = True,
    ) -> ObservationLineageTrace:
        """Trace an EconomicObservation backward through every layer to its Institution."""
        obs = db.execute(
            select(EconomicObservation).where(EconomicObservation.id == observation_id)
        ).scalar_one_or_none()
        if obs is None:
            raise ConnectorIntegrityError(f"EconomicObservation '{observation_id}' not found.")

        staging_rec = db.execute(
            select(StagingObservation).where(StagingObservation.id == obs.staging_record_id)
        ).scalar_one()
        val_rows = db.execute(
            select(DataValidationResult)
            .where(DataValidationResult.staging_record_id == staging_rec.id)
            .order_by(DataValidationResult.created_at.asc())
        ).scalars().all()

        raw_rec = db.execute(
            select(RawDatasetRecord).where(RawDatasetRecord.id == staging_rec.raw_record_id)
        ).scalar_one()
        job = db.execute(
            select(IngestionJob).where(IngestionJob.id == raw_rec.job_id)
        ).scalar_one()
        dataset = db.execute(
            select(DatasetRegistry).where(DatasetRegistry.id == raw_rec.dataset_id)
        ).scalar_one()
        institution = db.execute(
            select(DataSourceInstitution).where(DataSourceInstitution.id == dataset.institution_id)
        ).scalar_one()

        indicator = db.execute(
            select(EconomicIndicator).where(EconomicIndicator.id == obs.indicator_id)
        ).scalar_one()
        region = db.execute(
            select(GeographicRegion).where(GeographicRegion.id == obs.region_id)
        ).scalar_one()
        freq = db.execute(
            select(FrequencyDefinition).where(FrequencyDefinition.id == obs.frequency_id)
        ).scalar_one()
        orig_unit = db.execute(
            select(UnitAndCurrency).where(UnitAndCurrency.id == obs.original_unit_id)
        ).scalar_one()
        norm_unit = db.execute(
            select(UnitAndCurrency).where(UnitAndCurrency.id == obs.normalized_unit_id)
        ).scalar_one()
        methodology = db.execute(
            select(MethodologyVersion).where(MethodologyVersion.id == obs.methodology_id)
        ).scalar_one()
        vintage = db.execute(
            select(DataVintage).where(DataVintage.id == obs.vintage_id)
        ).scalar_one()

        publication: Optional[DatasetPublication] = None
        if vintage.publication_id is not None:
            publication = db.execute(
                select(DatasetPublication).where(DatasetPublication.id == vintage.publication_id)
            ).scalar_one_or_none()

        checksum_ok: Optional[bool] = None
        sidecar_ok: Optional[bool] = None
        if verify_archive_checksum:
            checksum_ok, sidecar_ok = self._verify_archive_on_disk(raw_rec)

        return ObservationLineageTrace(
            observation_id=str(obs.id),
            institution_code=institution.code,
            institution_name=institution.name,
            dataset_code=dataset.dataset_code,
            dataset_name=dataset.official_name,
            redistribution_status=dataset.redistribution_status,
            ingestion_job_id=str(job.id),
            ingestion_trigger_type=job.trigger_type,
            raw_record_id=str(raw_rec.id),
            raw_source_url=raw_rec.source_url,
            raw_payload_sha256=raw_rec.payload_sha256,
            raw_blob_uri=raw_rec.raw_blob_uri,
            archive_checksum_verified=checksum_ok,
            sidecar_metadata_verified=sidecar_ok,
            retrieved_at=obs.retrieved_at.isoformat(),
            staging_record_id=str(staging_rec.id),
            staging_dq_state=staging_rec.dq_state,
            validation_results=[
                ValidationLineageEntry(
                    validation_id=str(v.id),
                    rule_code=v.rule_code,
                    severity=v.severity,
                    outcome=v.outcome,
                    review_decision=v.review_decision,
                    diagnostic_detail=v.diagnostic_detail,
                    created_at=v.created_at.isoformat(),
                )
                for v in val_rows
            ],
            indicator_code=indicator.indicator_code,
            indicator_title=indicator.title,
            region_code=region.region_code,
            region_name=region.name,
            frequency_code=freq.freq_code,
            period_start_date=obs.period_start_date.isoformat(),
            period_end_date=obs.period_end_date.isoformat(),
            reference_period_label=obs.reference_period_label,
            original_value=str(obs.original_value) if obs.original_value is not None else None,
            original_unit_code=orig_unit.unit_code,
            normalized_value=str(obs.normalized_value) if obs.normalized_value is not None else None,
            normalized_unit_code=norm_unit.unit_code,
            is_missing=obs.is_missing,
            is_outlier_flagged=obs.is_outlier_flagged,
            validation_status=obs.validation_status,
            validated_at=obs.validated_at.isoformat(),
            methodology_code=methodology.methodology_code,
            base_year=methodology.base_year,
            price_basis=methodology.price_basis,
            calendar_system=methodology.calendar_system,
            vintage_id=str(vintage.id),
            vintage_tag=vintage.vintage_tag,
            vintage_date=vintage.vintage_date.isoformat(),
            revision_status=vintage.revision_status,
            supersedes_vintage_id=(
                str(vintage.supersedes_vintage_id) if vintage.supersedes_vintage_id else None
            ),
            publication_date=publication.publication_date.isoformat() if publication else None,
            publication_title=publication.publication_title if publication else None,
            is_latest_for_period=obs.is_latest_for_period,
        )

    @staticmethod
    def get_revision_history(
        db: Session,
        *,
        indicator_code: str,
        region_code: str,
        period_start_date: date,
        methodology_code: str,
    ) -> List[Dict[str, Any]]:
        """List all historical vintages preserved for an observation without overwrites."""
        rows = db.execute(
            select(EconomicObservation, DataVintage, MethodologyVersion)
            .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
            .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
            .join(MethodologyVersion, MethodologyVersion.id == EconomicObservation.methodology_id)
            .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
            .where(
                EconomicIndicator.indicator_code == indicator_code,
                GeographicRegion.region_code == region_code,
                EconomicObservation.period_start_date == period_start_date,
                MethodologyVersion.methodology_code == methodology_code,
            )
            .order_by(DataVintage.vintage_date.asc(), DataVintage.created_at.asc())
        ).all()

        return [
            {
                "observation_id": str(obs.id),
                "vintage_id": str(vin.id),
                "vintage_tag": vin.vintage_tag,
                "vintage_date": vin.vintage_date.isoformat(),
                "revision_status": vin.revision_status,
                "supersedes_vintage_id": str(vin.supersedes_vintage_id) if vin.supersedes_vintage_id else None,
                "is_latest_for_period": obs.is_latest_for_period,
                "original_value": str(obs.original_value) if obs.original_value is not None else None,
                "normalized_value": str(obs.normalized_value) if obs.normalized_value is not None else None,
                "base_year": meth.base_year,
            }
            for obs, vin, meth in rows
        ]
