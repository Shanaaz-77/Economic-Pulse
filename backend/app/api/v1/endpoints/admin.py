"""Admin Console API routes with server-side RBAC enforcement and audit logging."""

from datetime import datetime
import time
from typing import Literal, Optional
import uuid

from fastapi import APIRouter, Depends, Path, Query, Request
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.monitoring import api_metrics
from app.db.models.raw_ingestion import IngestionJob
from app.db.models.staging_dq import StagingObservation
from app.ml.validation_monitoring import ModelValidationService

from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    extract_client_ip,
    require_permission,
)
from app.db.session import get_db
from app.schemas.admin import (
    AdminStatsResponse,
    AdminUserDetailResponse,
    AdminUserSummary,
    PaginatedAdminUsersResponse,
    PaginatedAuditEventsResponse,
    UpdateUserRolesRequest,
    UpdateUserStatusRequest,
)
from app.services.admin_service import AdminService

router = APIRouter()


@router.get(
    "/stats",
    response_model=AdminStatsResponse,
    summary="Get real PostgreSQL platform statistics for Admin Console",
)
def get_admin_stats(
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_DASHBOARD_VIEW)),
):
    return AdminService.get_stats(db)


@router.get(
    "/users",
    response_model=PaginatedAdminUsersResponse,
    summary="List paginated and filtered users",
)
def list_users(
    search: Optional[str] = Query(default=None, max_length=120),
    status_filter: Optional[Literal["active", "suspended", "deactivated"]] = Query(default=None, alias="status"),
    role_filter: Optional[Literal["registered_user", "admin"]] = Query(default=None, alias="role"),
    email_verified: Optional[bool] = Query(default=None),
    sort_by: Literal["created_at", "email", "full_name", "last_login_at", "status"] = Query(default="created_at"),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_USERS_READ)),
):
    return AdminService.list_users(
        db,
        search=search,
        status_filter=status_filter,
        role_filter=role_filter,
        verified_filter=email_verified,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/users/{user_id}",
    response_model=AdminUserDetailResponse,
    summary="Get user detail with active session count and recent audit events",
)
def get_user_detail(
    user_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_USERS_READ)),
):
    return AdminService.get_user_detail(db, user_id)


@router.patch(
    "/users/{user_id}/status",
    response_model=AdminUserSummary,
    summary="Update user account status (active, suspended, deactivated)",
)
def update_user_status(
    payload: UpdateUserStatusRequest,
    request: Request,
    user_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_USERS_STATUS_WRITE)),
):
    return AdminService.update_user_status(
        db,
        actor=principal.user,
        target_user_id=user_id,
        new_status=payload.status,
        reason=payload.reason,
        ip_address=extract_client_ip(request),
    )


@router.patch(
    "/users/{user_id}/roles",
    response_model=AdminUserSummary,
    summary="Assign or update user roles with safeguards and audit logging",
)
def update_user_roles(
    payload: UpdateUserRolesRequest,
    request: Request,
    user_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_USERS_ROLES_WRITE)),
):
    return AdminService.update_user_roles(
        db,
        actor=principal.user,
        target_user_id=user_id,
        requested_roles=payload.roles,
        reason=payload.reason,
        ip_address=extract_client_ip(request),
    )


@router.get(
    "/audit-events",
    response_model=PaginatedAuditEventsResponse,
    summary="List paginated and filtered security and administrative audit events",
)
def list_audit_events(
    action: Optional[str] = Query(default=None, max_length=100),
    outcome: Optional[str] = Query(default=None, max_length=32),
    actor_email: Optional[str] = Query(default=None, max_length=320),
    target_type: Optional[str] = Query(default=None, max_length=64),
    date_from: Optional[datetime] = Query(default=None),
    date_to: Optional[datetime] = Query(default=None),
    page: int = Query(default=1, ge=1, le=10000),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_AUDIT_READ)),
):
    return AdminService.list_audit_events(
        db,
        action=action,
        outcome=outcome,
        actor_email=actor_email,
        target_type=target_type,
        date_from=date_from,
        date_to=date_to,
        page=page,
        page_size=page_size,
    )


@router.get(
    "/system/monitoring",
    summary="Production infrastructure, DB health, API latency, ETL & ML drift monitoring (Admin)",
)
def get_system_monitoring(
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ADMIN_DASHBOARD_VIEW)),
):
    settings = get_settings()
    t0 = time.perf_counter()
    db.execute(text("SELECT 1")).scalar()
    db_latency_ms = round((time.perf_counter() - t0) * 1000.0, 2)

    job_rows = db.execute(
        select(IngestionJob.status, func.count(IngestionJob.id)).group_by(IngestionJob.status)
    ).all()
    jobs_by_status = {str(st): int(cnt) for st, cnt in job_rows}
    quarantined_backlog = int(
        db.scalar(
            select(func.count(StagingObservation.id)).where(
                StagingObservation.dq_state == "QUARANTINED"
            )
        )
        or 0
    )
    ml_summary = ModelValidationService.get_governance_monitoring(db)

    return {
        "environment": settings.APP_ENV,
        "database": {
            "status": "connected",
            "ping_latency_ms": db_latency_ms,
        },
        "api_metrics": api_metrics.snapshot(),
        "ingestion_monitoring": {
            "jobs_by_status": jobs_by_status,
            "quarantined_backlog": quarantined_backlog,
        },
        "ml_monitoring": {
            "total_models": ml_summary["total_models"],
            "production_count": ml_summary["production_count"],
            "eligible_candidates_count": ml_summary["eligible_candidates_count"],
            "retraining_eligible_count": ml_summary["retraining_eligible_count"],
            "drift_alerts_count": ml_summary["drift_alerts_count"],
        },
        "security_posture": {
            "cookie_secure": settings.COOKIE_SECURE,
            "cookie_samesite": settings.COOKIE_SAMESITE,
            "email_mode": settings.EMAIL_MODE,
            "cors_origins_configured": len(settings.cors_origins_list),
            "docs_exposed": settings.APP_ENV != "production",
        },
    }
