"""Service layer for Admin ETL Monitoring, Safe Retry, and Analyst Data Quality Review."""

from __future__ import annotations

from datetime import datetime, timezone
import math
from typing import Callable, List, Optional
import uuid

import httpx
from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import IngestionJob, IngestionLog, RawDatasetRecord
from app.db.models.staging_dq import DataValidationResult, StagingObservation
from app.db.models.user import User
from app.pipelines.base import (
    ConnectorConfigurationError,
    ConnectorDisabledError,
    ConnectorError,
    FetchRequest,
)
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.pipelines.orchestrator import ConcurrentIngestionJobError
from app.services.audit_service import AuditService


class AdminEtlService:
    """Provides transactional, audited administrative ETL & Data Quality workflows."""

    @staticmethod
    def _to_job_item(job: IngestionJob, dataset: DatasetRegistry, inst: DataSourceInstitution):
        from app.schemas.admin_etl import AdminEtlJobItem

        return AdminEtlJobItem(
            id=job.id,
            dataset_id=job.dataset_id,
            dataset_code=dataset.dataset_code,
            institution_code=inst.code,
            trigger_type=job.trigger_type,
            triggered_by_user_id=job.triggered_by_user_id,
            idempotency_key=job.idempotency_key,
            target_period_hint=job.target_period_hint,
            status=job.status,
            attempt_count=job.attempt_count,
            records_fetched=job.records_fetched,
            records_passed=job.records_passed,
            records_quarantined=job.records_quarantined,
            payload_sha256=job.payload_sha256,
            started_at=job.started_at,
            finished_at=job.finished_at,
            error_summary=job.error_summary,
        )

    @staticmethod
    def list_jobs(
        db: Session,
        *,
        dataset_code: Optional[str] = None,
        status_filter: Optional[str] = None,
        trigger_type: Optional[str] = None,
        page: int = 1,
        page_size: int = 20,
    ):
        from app.schemas.admin_etl import PaginatedAdminEtlJobsResponse

        base_q = (
            select(IngestionJob, DatasetRegistry, DataSourceInstitution)
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
            .join(DataSourceInstitution, DataSourceInstitution.id == DatasetRegistry.institution_id)
        )
        count_q = (
            select(func.count(IngestionJob.id))
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
        )

        if dataset_code:
            base_q = base_q.where(DatasetRegistry.dataset_code == dataset_code)
            count_q = count_q.where(DatasetRegistry.dataset_code == dataset_code)
        if status_filter:
            base_q = base_q.where(IngestionJob.status == status_filter)
            count_q = count_q.where(IngestionJob.status == status_filter)
        if trigger_type:
            base_q = base_q.where(IngestionJob.trigger_type == trigger_type)
            count_q = count_q.where(IngestionJob.trigger_type == trigger_type)

        total = int(db.scalar(count_q) or 0)
        offset = (page - 1) * page_size
        rows = db.execute(
            base_q.order_by(IngestionJob.started_at.desc()).offset(offset).limit(page_size)
        ).all()

        return PaginatedAdminEtlJobsResponse(
            items=[AdminEtlService._to_job_item(job, ds, inst) for job, ds, inst in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=max(1, math.ceil(total / page_size)),
        )

    @staticmethod
    def get_job_detail(db: Session, *, job_id: uuid.UUID):
        from app.schemas.admin_etl import (
            AdminEtlJobDetailResponse,
            AdminEtlLogItem,
            AdminEtlRawRecordItem,
            AdminEtlStagingSummaryItem,
        )

        row = db.execute(
            select(IngestionJob, DatasetRegistry, DataSourceInstitution)
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
            .join(DataSourceInstitution, DataSourceInstitution.id == DatasetRegistry.institution_id)
            .where(IngestionJob.id == job_id)
        ).first()
        if row is None:
            raise AppError(
                code="ETL_JOB_NOT_FOUND",
                message=f"Ingestion job '{job_id}' was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        job, ds, inst = row
        logs = db.execute(
            select(IngestionLog)
            .where(IngestionLog.job_id == job.id)
            .order_by(IngestionLog.logged_at.asc())
        ).scalars().all()
        raws = db.execute(
            select(RawDatasetRecord)
            .where(RawDatasetRecord.job_id == job.id)
            .order_by(RawDatasetRecord.retrieved_at.asc())
        ).scalars().all()
        staged = db.execute(
            select(StagingObservation)
            .where(StagingObservation.job_id == job.id)
            .order_by(StagingObservation.processed_at.asc())
        ).scalars().all()

        return AdminEtlJobDetailResponse(
            job=AdminEtlService._to_job_item(job, ds, inst),
            logs=[
                AdminEtlLogItem(
                    id=lg.id,
                    level=lg.level,
                    stage=lg.stage,
                    message=lg.message,
                    context_json=lg.context_json,
                    logged_at=lg.logged_at,
                )
                for lg in logs
            ],
            raw_records=[
                AdminEtlRawRecordItem(
                    id=r.id,
                    source_url=r.source_url,
                    source_record_id=r.source_record_id,
                    http_status=r.http_status,
                    content_type=r.content_type,
                    payload_sha256=r.payload_sha256,
                    raw_blob_uri=r.raw_blob_uri,
                    retrieved_at=r.retrieved_at,
                )
                for r in raws
            ],
            staging_observations=[
                AdminEtlStagingSummaryItem(
                    id=s.id,
                    indicator_code=s.indicator_code,
                    region_code=s.region_code,
                    freq_code=s.freq_code,
                    methodology_code=s.methodology_code,
                    vintage_tag=s.vintage_tag,
                    reference_period_label=s.reference_period_label,
                    parsed_original_value=s.parsed_original_value,
                    original_unit_code=s.original_unit_code,
                    dq_state=s.dq_state,
                )
                for s in staged
            ],
        )

    @staticmethod
    def retry_job(
        db: Session,
        *,
        actor: User,
        job_id: uuid.UUID,
        ip_address: str,
        http_client: Optional[httpx.Client] = None,
        sleeper: Optional[Callable[[float], None]] = None,
    ):
        from app.schemas.admin_etl import AdminEtlRetryResponse

        row = db.execute(
            select(IngestionJob, DatasetRegistry)
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
            .where(IngestionJob.id == job_id)
        ).first()
        if row is None:
            raise AppError(
                code="ETL_JOB_NOT_FOUND",
                message=f"Ingestion job '{job_id}' was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        orig_job, dataset = row

        if orig_job.status != "failed":
            raise AppError(
                code="INVALID_JOB_RETRY_STATE",
                message=(
                    f"Only failed ingestion jobs can be retried safely "
                    f"(current status is '{orig_job.status}')."
                ),
                status_code=status.HTTP_409_CONFLICT,
            )

        # Recover safe endpoint_params/query_params from original fetch start log if present
        start_log = db.execute(
            select(IngestionLog)
            .where(
                IngestionLog.job_id == orig_job.id,
                IngestionLog.stage == "fetch",
            )
            .order_by(IngestionLog.logged_at.asc())
        ).scalars().first()
        ctx = (start_log.context_json or {}) if start_log else {}
        fetch_req = FetchRequest(
            endpoint_params=dict(ctx.get("endpoint_params") or {}),
            query_params=dict(ctx.get("query_params") or {}),
        )

        try:
            pipeline = EndToEndEtlPipeline(http_client=http_client, sleeper=sleeper)
            res = pipeline.run(
                db,
                dataset_code=dataset.dataset_code,
                request=fetch_req,
                trigger_type="manual_admin",
                triggered_by_user_id=actor.id,
                target_period_hint=orig_job.target_period_hint,
                force_new_job=True,
            )
        except ConcurrentIngestionJobError as exc:
            raise AppError(
                code="CONCURRENT_INGESTION_JOB",
                message=str(exc),
                status_code=status.HTTP_409_CONFLICT,
            ) from exc
        except (ConnectorDisabledError, ConnectorConfigurationError) as exc:
            raise AppError(
                code="CONNECTOR_UNAVAILABLE",
                message=str(exc),
                status_code=status.HTTP_400_BAD_REQUEST,
            ) from exc
        except ConnectorError as exc:
            raise AppError(
                code="ETL_RETRY_FAILED",
                message=str(exc),
                status_code=status.HTTP_502_BAD_GATEWAY,
            ) from exc

        AuditService.record(
            db,
            action="etl.job.retry",
            outcome="success",
            target_type="ingestion_job",
            target_id=str(res.ingestion.job_id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "original_job_id": str(orig_job.id),
                "dataset_code": dataset.dataset_code,
                "status": res.ingestion.status,
            },
        )
        db.commit()

        return AdminEtlRetryResponse(
            original_job_id=orig_job.id,
            retry_job_id=res.ingestion.job_id,
            dataset_code=dataset.dataset_code,
            status=res.ingestion.status,
            records_fetched=res.ingestion.pages_fetched,
            records_passed=res.staging.passed_count if res.staging else 0,
            records_quarantined=res.staging.quarantined_count if res.staging else 0,
            canonical_inserted=res.transformation.inserted_count if res.transformation else 0,
            message="Failed ingestion job retried and persisted safely.",
        )

    @staticmethod
    def list_datasets(
        db: Session,
        *,
        priority_tier: Optional[str] = None,
        is_active: Optional[bool] = None,
        page: int = 1,
        page_size: int = 30,
    ):
        from app.schemas.admin_etl import AdminEtlDatasetItem, PaginatedAdminEtlDatasetsResponse

        base_q = (
            select(DatasetRegistry)
            .options(
                selectinload(DatasetRegistry.institution),
                selectinload(DatasetRegistry.access_config),
            )
        )
        count_q = select(func.count(DatasetRegistry.id))
        if priority_tier:
            base_q = base_q.where(DatasetRegistry.priority_tier == priority_tier)
            count_q = count_q.where(DatasetRegistry.priority_tier == priority_tier)
        if is_active is not None:
            base_q = base_q.where(DatasetRegistry.is_active.is_(is_active))
            count_q = count_q.where(DatasetRegistry.is_active.is_(is_active))

        total = int(db.scalar(count_q) or 0)
        offset = (page - 1) * page_size
        datasets = db.execute(
            base_q.order_by(DatasetRegistry.priority_tier.asc(), DatasetRegistry.dataset_code.asc())
            .offset(offset)
            .limit(page_size)
        ).scalars().all()

        items: List[AdminEtlDatasetItem] = []
        for ds in datasets:
            latest_job = db.execute(
                select(IngestionJob)
                .where(IngestionJob.dataset_id == ds.id)
                .order_by(IngestionJob.started_at.desc())
            ).scalars().first()
            latest_vin = db.execute(
                select(DataVintage)
                .where(DataVintage.dataset_id == ds.id)
                .order_by(DataVintage.vintage_date.desc(), DataVintage.created_at.desc())
            ).scalars().first()
            total_jobs = int(
                db.scalar(select(func.count(IngestionJob.id)).where(IngestionJob.dataset_id == ds.id))
                or 0
            )
            total_obs = int(
                db.scalar(
                    select(func.count(EconomicObservation.id))
                    .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
                    .where(EconomicIndicator.primary_dataset_id == ds.id)
                )
                or 0
            )
            cfg = ds.access_config
            items.append(
                AdminEtlDatasetItem(
                    id=ds.id,
                    dataset_code=ds.dataset_code,
                    official_name=ds.official_name,
                    institution_code=ds.institution.code,
                    institution_name=ds.institution.name,
                    priority_tier=ds.priority_tier,
                    redistribution_status=ds.redistribution_status,
                    expected_update_cadence=ds.expected_update_cadence,
                    is_active=ds.is_active,
                    connector_type=cfg.connector_type if cfg else None,
                    response_format=cfg.response_format if cfg else None,
                    auth_mechanism=cfg.auth_mechanism if cfg else None,
                    latest_job_status=latest_job.status if latest_job else None,
                    latest_job_at=latest_job.started_at if latest_job else None,
                    latest_vintage_tag=latest_vin.vintage_tag if latest_vin else None,
                    latest_vintage_date=latest_vin.vintage_date if latest_vin else None,
                    total_jobs=total_jobs,
                    total_observations=total_obs,
                )
            )

        return PaginatedAdminEtlDatasetsResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=max(1, math.ceil(total / page_size)),
        )

    @staticmethod
    def _to_quality_item(dv: DataValidationResult, st: StagingObservation):
        from app.schemas.admin_etl import AdminQualityResultItem

        return AdminQualityResultItem(
            id=dv.id,
            staging_record_id=dv.staging_record_id,
            job_id=dv.job_id,
            indicator_code=st.indicator_code,
            region_code=st.region_code,
            reference_period_label=st.reference_period_label,
            dq_state=st.dq_state,
            rule_code=dv.rule_code,
            severity=dv.severity,
            outcome=dv.outcome,
            diagnostic_detail=dv.diagnostic_detail,
            diagnostic_json=dv.diagnostic_json,
            reviewed_by_user_id=dv.reviewed_by_user_id,
            review_decision=dv.review_decision,
            reviewed_at=dv.reviewed_at,
            created_at=dv.created_at,
        )

    @staticmethod
    def list_quality_results(
        db: Session,
        *,
        severity: Optional[str] = None,
        outcome: Optional[str] = None,
        rule_code: Optional[str] = None,
        job_id: Optional[uuid.UUID] = None,
        reviewed: Optional[bool] = None,
        page: int = 1,
        page_size: int = 25,
    ):
        from app.schemas.admin_etl import PaginatedAdminQualityResultsResponse

        base_q = select(DataValidationResult, StagingObservation).join(
            StagingObservation, StagingObservation.id == DataValidationResult.staging_record_id
        )
        count_q = select(func.count(DataValidationResult.id))

        if severity:
            base_q = base_q.where(DataValidationResult.severity == severity)
            count_q = count_q.where(DataValidationResult.severity == severity)
        if outcome:
            base_q = base_q.where(DataValidationResult.outcome == outcome)
            count_q = count_q.where(DataValidationResult.outcome == outcome)
        if rule_code:
            base_q = base_q.where(DataValidationResult.rule_code == rule_code)
            count_q = count_q.where(DataValidationResult.rule_code == rule_code)
        if job_id:
            base_q = base_q.where(DataValidationResult.job_id == job_id)
            count_q = count_q.where(DataValidationResult.job_id == job_id)
        if reviewed is True:
            base_q = base_q.where(DataValidationResult.review_decision.is_not(None))
            count_q = count_q.where(DataValidationResult.review_decision.is_not(None))
        elif reviewed is False:
            base_q = base_q.where(DataValidationResult.review_decision.is_(None))
            count_q = count_q.where(DataValidationResult.review_decision.is_(None))

        total = int(db.scalar(count_q) or 0)
        offset = (page - 1) * page_size
        rows = db.execute(
            base_q.order_by(DataValidationResult.created_at.desc()).offset(offset).limit(page_size)
        ).all()

        return PaginatedAdminQualityResultsResponse(
            items=[AdminEtlService._to_quality_item(dv, st) for dv, st in rows],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=max(1, math.ceil(total / page_size)),
        )

    @staticmethod
    def list_quarantined(
        db: Session,
        *,
        indicator_code: Optional[str] = None,
        region_code: Optional[str] = None,
        dq_state: Optional[str] = "QUARANTINED",
        page: int = 1,
        page_size: int = 20,
    ):
        from app.schemas.admin_etl import AdminQuarantinedItem, PaginatedAdminQuarantinedResponse

        base_q = (
            select(StagingObservation, DatasetRegistry)
            .join(IngestionJob, IngestionJob.id == StagingObservation.job_id)
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
            .options(selectinload(StagingObservation.validation_results))
        )
        count_q = select(func.count(StagingObservation.id))

        if dq_state:
            base_q = base_q.where(StagingObservation.dq_state == dq_state)
            count_q = count_q.where(StagingObservation.dq_state == dq_state)
        else:
            base_q = base_q.where(StagingObservation.dq_state.in_(("QUARANTINED", "REJECTED")))
            count_q = count_q.where(StagingObservation.dq_state.in_(("QUARANTINED", "REJECTED")))

        if indicator_code:
            base_q = base_q.where(StagingObservation.indicator_code == indicator_code)
            count_q = count_q.where(StagingObservation.indicator_code == indicator_code)
        if region_code:
            base_q = base_q.where(StagingObservation.region_code == region_code)
            count_q = count_q.where(StagingObservation.region_code == region_code)

        total = int(db.scalar(count_q) or 0)
        offset = (page - 1) * page_size
        rows = db.execute(
            base_q.order_by(StagingObservation.processed_at.desc()).offset(offset).limit(page_size)
        ).all()

        items = [
            AdminQuarantinedItem(
                id=st.id,
                job_id=st.job_id,
                raw_record_id=st.raw_record_id,
                dataset_code=ds.dataset_code,
                indicator_code=st.indicator_code,
                region_code=st.region_code,
                freq_code=st.freq_code,
                methodology_code=st.methodology_code,
                vintage_tag=st.vintage_tag,
                source_record_id=st.source_record_id,
                period_start_date=st.period_start_date,
                period_end_date=st.period_end_date,
                reference_period_label=st.reference_period_label,
                raw_value_text=st.raw_value_text,
                parsed_original_value=st.parsed_original_value,
                original_unit_code=st.original_unit_code,
                normalized_unit_code=st.normalized_unit_code,
                revision_status=st.revision_status,
                dq_state=st.dq_state,
                processed_at=st.processed_at,
                validation_results=[
                    AdminEtlService._to_quality_item(dv, st) for dv in st.validation_results
                ],
            )
            for st, ds in rows
        ]

        return PaginatedAdminQuarantinedResponse(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=max(1, math.ceil(total / page_size)),
        )

    @staticmethod
    def get_quarantined_detail(db: Session, *, staging_id: uuid.UUID):
        from app.schemas.admin_etl import AdminQuarantinedDetailResponse, AdminQuarantinedItem

        row = db.execute(
            select(StagingObservation, DatasetRegistry, RawDatasetRecord)
            .join(IngestionJob, IngestionJob.id == StagingObservation.job_id)
            .join(DatasetRegistry, DatasetRegistry.id == IngestionJob.dataset_id)
            .join(RawDatasetRecord, RawDatasetRecord.id == StagingObservation.raw_record_id)
            .options(selectinload(StagingObservation.validation_results))
            .where(StagingObservation.id == staging_id)
        ).first()
        if row is None:
            raise AppError(
                code="QUARANTINED_RECORD_NOT_FOUND",
                message=f"Staging observation '{staging_id}' was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        st, ds, raw_rec = row
        blocking_errors = sum(
            1
            for dv in st.validation_results
            if dv.severity == "ERROR" and dv.outcome == "FAILED"
        )
        already_reviewed = any(dv.review_decision is not None for dv in st.validation_results)

        return AdminQuarantinedDetailResponse(
            observation=AdminQuarantinedItem(
                id=st.id,
                job_id=st.job_id,
                raw_record_id=st.raw_record_id,
                dataset_code=ds.dataset_code,
                indicator_code=st.indicator_code,
                region_code=st.region_code,
                freq_code=st.freq_code,
                methodology_code=st.methodology_code,
                vintage_tag=st.vintage_tag,
                source_record_id=st.source_record_id,
                period_start_date=st.period_start_date,
                period_end_date=st.period_end_date,
                reference_period_label=st.reference_period_label,
                raw_value_text=st.raw_value_text,
                parsed_original_value=st.parsed_original_value,
                original_unit_code=st.original_unit_code,
                normalized_unit_code=st.normalized_unit_code,
                revision_status=st.revision_status,
                dq_state=st.dq_state,
                processed_at=st.processed_at,
                validation_results=[
                    AdminEtlService._to_quality_item(dv, st) for dv in st.validation_results
                ],
            ),
            raw_source_url=raw_rec.source_url,
            raw_payload_sha256=raw_rec.payload_sha256,
            raw_blob_uri=raw_rec.raw_blob_uri,
            retrieved_at=raw_rec.retrieved_at,
            can_approve_shock=(
                st.dq_state == "QUARANTINED" and blocking_errors == 0 and not already_reviewed
            ),
            blocking_error_count=blocking_errors,
        )

    @staticmethod
    def review_quarantined_observation(
        db: Session,
        *,
        actor: User,
        staging_id: uuid.UUID,
        decision: str,
        explanation: str,
        ip_address: str,
    ):
        from app.pipelines.transformer import CanonicalObservationTransformer
        from app.schemas.admin_etl import AdminQuarantineReviewResponse
        from app.services.analytics_engine_service import EconomicAnalyticsEngine

        cleaned_reason = explanation.strip()
        if len(cleaned_reason) < 8:
            raise AppError(
                code="REVIEW_EXPLANATION_REQUIRED",
                message="A review explanation of at least 8 characters is required.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        # Lock the staging row inside transaction to prevent concurrent/duplicate reviews
        staging_rec = db.execute(
            select(StagingObservation)
            .where(StagingObservation.id == staging_id)
            .with_for_update()
        ).scalar_one_or_none()
        if staging_rec is None:
            raise AppError(
                code="QUARANTINED_RECORD_NOT_FOUND",
                message=f"Staging observation '{staging_id}' was not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        validations = db.execute(
            select(DataValidationResult)
            .where(DataValidationResult.staging_record_id == staging_rec.id)
            .with_for_update()
        ).scalars().all()
        if not validations:
            raise AppError(
                code="VALIDATION_RECORD_MISSING",
                message="No DataValidationResult exists for this staging observation.",
                status_code=status.HTTP_409_CONFLICT,
            )

        if staging_rec.dq_state != "QUARANTINED" or any(
            v.review_decision is not None for v in validations
        ):
            raise AppError(
                code="DUPLICATE_REVIEW_CONFLICT",
                message=(
                    f"Staging observation '{staging_id}' has already been resolved "
                    f"(dq_state={staging_rec.dq_state})."
                ),
                status_code=status.HTTP_409_CONFLICT,
            )

        blocking_errors = [
            v for v in validations if v.severity == "ERROR" and v.outcome == "FAILED"
        ]
        if decision == "CONFIRMED_VALID_SHOCK" and blocking_errors:
            raise AppError(
                code="BLOCKING_VALIDATION_ERRORS",
                message=(
                    "Cannot approve observation with blocking schema/type/unit/temporal ERROR "
                    "findings; only pure statistical outliers may be approved as valid shocks."
                ),
                status_code=status.HTTP_409_CONFLICT,
            )

        previous_state = staging_rec.dq_state
        reviewed_at = datetime.now(timezone.utc)
        preserved_rules: List[str] = []

        for val in validations:
            preserved_rules.append(f"{val.rule_code}:{val.severity}:{val.outcome}")
            # Update review metadata while preserving original rule_code, severity, outcome, diagnostic_detail
            if val.outcome == "OUTLIER_FLAGGED" or decision == "CONFIRMED_BAD_DATA":
                val.review_decision = decision
                val.reviewed_by_user_id = actor.id
                val.reviewed_at = reviewed_at
                diag = dict(val.diagnostic_json or {})
                diag["review_explanation"] = cleaned_reason
                diag["reviewed_by_email"] = actor.email
                val.diagnostic_json = diag

        promoted_obs_id: Optional[uuid.UUID] = None
        if decision == "CONFIRMED_VALID_SHOCK":
            staging_rec.dq_state = "PASSED"
            db.flush()
            trn = CanonicalObservationTransformer().promote_job_observations(
                db, job_id=staging_rec.job_id
            )
            promoted_obs = db.execute(
                select(EconomicObservation).where(
                    EconomicObservation.staging_record_id == staging_rec.id
                )
            ).scalar_one_or_none()
            promoted_obs_id = promoted_obs.id if promoted_obs else (
                trn.observation_ids[0] if trn.observation_ids else None
            )
            # Recompute job counters honestly
            job = db.execute(
                select(IngestionJob).where(IngestionJob.id == staging_rec.job_id)
            ).scalar_one()
            all_job_rows = db.execute(
                select(StagingObservation.dq_state).where(StagingObservation.job_id == job.id)
            ).scalars().all()
            job.records_passed = sum(1 for st_state in all_job_rows if st_state == "PASSED")
            job.records_quarantined = sum(1 for st_state in all_job_rows if st_state != "PASSED")
            job.status = "completed" if job.records_quarantined == 0 else "partial_quarantined"
            EconomicAnalyticsEngine.refresh_indicator_snapshots(db, commit=False)
        else:
            staging_rec.dq_state = "REJECTED"

        db.add(
            IngestionLog(
                job_id=staging_rec.job_id,
                level="INFO",
                stage="validate",
                message=(
                    f"Analyst review resolved staging {staging_rec.id} "
                    f"({staging_rec.indicator_code}/{staging_rec.region_code}/{staging_rec.reference_period_label}) "
                    f"as {decision}: {cleaned_reason}"
                ),
                context_json={
                    "staging_id": str(staging_rec.id),
                    "decision": decision,
                    "reviewed_by_email": actor.email,
                    "promoted_to_core": promoted_obs_id is not None,
                },
            )
        )
        AuditService.record(
            db,
            action="etl.quarantine.review",
            outcome="success",
            target_type="staging_observation",
            target_id=str(staging_rec.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "indicator_code": staging_rec.indicator_code,
                "region_code": staging_rec.region_code,
                "period": staging_rec.reference_period_label,
                "previous_dq_state": previous_state,
                "new_dq_state": staging_rec.dq_state,
                "decision": decision,
                "explanation": cleaned_reason,
                "canonical_observation_id": str(promoted_obs_id) if promoted_obs_id else None,
            },
        )
        db.commit()

        return AdminQuarantineReviewResponse(
            staging_id=staging_rec.id,
            previous_dq_state=previous_state,
            new_dq_state=staging_rec.dq_state,
            decision=decision,
            explanation=cleaned_reason,
            reviewed_by_user_id=actor.id,
            reviewed_by_email=actor.email,
            reviewed_at=reviewed_at,
            promoted_to_core=promoted_obs_id is not None,
            canonical_observation_id=promoted_obs_id,
            preserved_validation_rules=preserved_rules,
        )
