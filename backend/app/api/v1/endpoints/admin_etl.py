"""Admin ETL & Analyst Data Quality Review API endpoints (/api/v1/admin/etl)."""

from __future__ import annotations

from typing import Literal, Optional
import uuid

from fastapi import APIRouter, Depends, Path, Query, Request
from sqlalchemy.orm import Session

from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    extract_client_ip,
    require_permission,
)
from app.db.session import get_db
from app.schemas.admin_etl import (
    AdminEtlJobDetailResponse,
    AdminEtlRetryResponse,
    AdminQuarantinedDetailResponse,
    AdminQuarantineReviewRequest,
    AdminQuarantineReviewResponse,
    PaginatedAdminEtlDatasetsResponse,
    PaginatedAdminEtlJobsResponse,
    PaginatedAdminQualityResultsResponse,
    PaginatedAdminQuarantinedResponse,
)
from app.services.admin_etl_service import AdminEtlService

router = APIRouter()


@router.get(
    "/jobs",
    response_model=PaginatedAdminEtlJobsResponse,
    summary="List ingestion jobs with status and provenance summaries",
)
def list_ingestion_jobs(
    dataset_code: Optional[str] = Query(default=None, max_length=80),
    status_filter: Optional[
        Literal["pending", "running", "completed", "partial_quarantined", "failed"]
    ] = Query(default=None, alias="status"),
    trigger_type: Optional[Literal["scheduled", "manual_admin", "backfill"]] = Query(default=None),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.list_jobs(
        db,
        dataset_code=dataset_code,
        status_filter=status_filter,
        trigger_type=trigger_type,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/jobs/{job_id}",
    response_model=AdminEtlJobDetailResponse,
    summary="Inspect single ingestion job logs, raw records, and staged rows",
)
def get_ingestion_job_detail(
    job_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.get_job_detail(db, job_id=job_id)


@router.post(
    "/jobs/{job_id}/retry",
    response_model=AdminEtlRetryResponse,
    summary="Safely retry a failed ingestion job",
)
def retry_failed_job(
    request: Request,
    job_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_RUN)),
):
    return AdminEtlService.retry_job(
        db,
        actor=principal.user,
        job_id=job_id,
        ip_address=extract_client_ip(request),
    )


@router.get(
    "/datasets",
    response_model=PaginatedAdminEtlDatasetsResponse,
    summary="Inspect registered official datasets and ingestion history summary",
)
def list_registered_datasets(
    priority_tier: Optional[Literal["P0", "P1", "P2"]] = Query(default=None),
    is_active: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1, le=1000),
    page_size: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.list_datasets(
        db,
        priority_tier=priority_tier,
        is_active=is_active,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/quality-results",
    response_model=PaginatedAdminQualityResultsResponse,
    summary="List Data Quality validation outcomes across staging runs",
)
def list_quality_results(
    severity: Optional[Literal["ERROR", "WARNING", "INFO"]] = Query(default=None),
    outcome: Optional[Literal["PASSED", "FAILED", "OUTLIER_FLAGGED"]] = Query(default=None),
    rule_code: Optional[str] = Query(default=None, max_length=48),
    job_id: Optional[uuid.UUID] = Query(default=None),
    reviewed: Optional[bool] = Query(default=None),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.list_quality_results(
        db,
        severity=severity,
        outcome=outcome,
        rule_code=rule_code,
        job_id=job_id,
        reviewed=reviewed,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/quarantined",
    response_model=PaginatedAdminQuarantinedResponse,
    summary="List quarantined or rejected staging observations awaiting/after analyst review",
)
def list_quarantined_observations(
    indicator_code: Optional[str] = Query(default=None, max_length=80),
    region_code: Optional[str] = Query(default=None, max_length=48),
    dq_state: Optional[Literal["QUARANTINED", "REJECTED"]] = Query(default="QUARANTINED"),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.list_quarantined(
        db,
        indicator_code=indicator_code,
        region_code=region_code,
        dq_state=dq_state,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/quarantined/{staging_id}",
    response_model=AdminQuarantinedDetailResponse,
    summary="Inspect a single quarantined observation with raw provenance and validation diagnostics",
)
def get_quarantined_observation_detail(
    staging_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_PIPELINES_READ)),
):
    return AdminEtlService.get_quarantined_detail(db, staging_id=staging_id)


@router.post(
    "/quarantined/{staging_id}/review",
    response_model=AdminQuarantineReviewResponse,
    summary="Review a quarantined outlier (approve valid shock or reject erroneous observation)",
)
def review_quarantined_observation(
    payload: AdminQuarantineReviewRequest,
    request: Request,
    staging_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.DATA_VALIDATION_RESOLVE)),
):
    return AdminEtlService.review_quarantined_observation(
        db,
        actor=principal.user,
        staging_id=staging_id,
        decision=payload.decision,
        explanation=payload.explanation,
        ip_address=extract_client_ip(request),
    )
