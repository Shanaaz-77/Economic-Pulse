"""Admin Console domain service: real PostgreSQL statistics, user/role/status management, and audit queries."""

from datetime import datetime, timedelta, timezone
import math
from typing import List, Optional
import uuid

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.permissions import RoleName
from app.db.models.audit import AuditEvent
from app.db.models.user import Role, User, UserRole, UserSession
from app.db.session import check_database_connectivity
from app.repositories.audit_repo import AuditRepository
from app.repositories.user_repo import UserRepository
from app.schemas.admin import (
    AdminStatsResponse,
    AdminUserDetailResponse,
    AdminUserSummary,
    AuditEventItem,
    PaginatedAdminUsersResponse,
    PaginatedAuditEventsResponse,
)
from app.services.audit_service import AuditService


def _to_user_summary(user: User) -> AdminUserSummary:
    roles = sorted({ur.role.name for ur in user.user_roles if ur.role is not None})
    return AdminUserSummary(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        status=user.status,
        email_verified=user.email_verified,
        roles=roles,
        last_login_at=user.last_login_at,
        created_at=user.created_at,
        updated_at=user.updated_at,
    )


def _to_audit_item(ev: AuditEvent) -> AuditEventItem:
    return AuditEventItem(
        id=ev.id,
        actor_id=ev.actor_id,
        actor_email=ev.actor_email,
        action=ev.action,
        target_type=ev.target_type,
        target_id=ev.target_id,
        outcome=ev.outcome,
        correlation_id=ev.correlation_id,
        ip_address=ev.ip_address,
        metadata_json=ev.metadata_json,
        created_at=ev.created_at,
    )


class AdminService:
    @staticmethod
    def get_stats(db: Session) -> AdminStatsResponse:
        now = datetime.now(timezone.utc)
        since_24h = now - timedelta(hours=24)
        since_7d = now - timedelta(days=7)

        total_users = int(db.scalar(select(func.count(User.id))) or 0)
        active_users = int(db.scalar(select(func.count(User.id)).where(User.status == "active")) or 0)
        suspended_users = int(db.scalar(select(func.count(User.id)).where(User.status == "suspended")) or 0)
        deactivated_users = int(db.scalar(select(func.count(User.id)).where(User.status == "deactivated")) or 0)
        verified_users = int(db.scalar(select(func.count(User.id)).where(User.email_verified.is_(True))) or 0)
        unverified_users = int(db.scalar(select(func.count(User.id)).where(User.email_verified.is_(False))) or 0)

        admin_count = int(
            db.scalar(
                select(func.count(func.distinct(UserRole.user_id)))
                .join(Role, UserRole.role_id == Role.id)
                .where(Role.name == RoleName.ADMIN.value)
            )
            or 0
        )
        registered_user_count = int(
            db.scalar(
                select(func.count(func.distinct(UserRole.user_id)))
                .join(Role, UserRole.role_id == Role.id)
                .where(Role.name == RoleName.REGISTERED_USER.value)
            )
            or 0
        )

        active_sessions_count = int(
            db.scalar(
                select(func.count(UserSession.id)).where(
                    UserSession.revoked_at.is_(None),
                    UserSession.expires_at > now,
                )
            )
            or 0
        )

        audit_events_24h = int(
            db.scalar(select(func.count(AuditEvent.id)).where(AuditEvent.created_at >= since_24h)) or 0
        )
        failed_logins_24h = int(
            db.scalar(
                select(func.count(AuditEvent.id)).where(
                    AuditEvent.created_at >= since_24h,
                    AuditEvent.action == "auth.login_failed",
                )
            )
            or 0
        )
        recent_registrations_7d = int(
            db.scalar(select(func.count(User.id)).where(User.created_at >= since_7d)) or 0
        )

        return AdminStatsResponse(
            total_users=total_users,
            active_users=active_users,
            suspended_users=suspended_users,
            deactivated_users=deactivated_users,
            verified_users=verified_users,
            unverified_users=unverified_users,
            admin_count=admin_count,
            registered_user_count=registered_user_count,
            active_sessions_count=active_sessions_count,
            audit_events_24h=audit_events_24h,
            failed_logins_24h=failed_logins_24h,
            recent_registrations_7d=recent_registrations_7d,
            database_status="connected" if check_database_connectivity() else "degraded",
            generated_at=now,
        )

    @staticmethod
    def list_users(
        db: Session,
        *,
        search: Optional[str] = None,
        status_filter: Optional[str] = None,
        role_filter: Optional[str] = None,
        verified_filter: Optional[bool] = None,
        sort_by: str = "created_at",
        sort_order: str = "desc",
        page: int = 1,
        page_size: int = 20,
    ) -> PaginatedAdminUsersResponse:
        users, total = UserRepository.list_users_paginated(
            db,
            search=search,
            status_filter=status_filter,
            role_filter=role_filter,
            verified_filter=verified_filter,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedAdminUsersResponse(
            items=[_to_user_summary(u) for u in users],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )

    @staticmethod
    def get_user_detail(db: Session, user_id: uuid.UUID) -> AdminUserDetailResponse:
        user = UserRepository.get_by_id(db, user_id)
        if user is None:
            raise AppError(
                code="USER_NOT_FOUND",
                message="User account not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )
        active_sessions = UserRepository.list_active_sessions_for_user(db, user.id)
        recent_audit = AuditRepository.list_for_target(db, str(user.id), limit=15)
        summary = _to_user_summary(user)
        return AdminUserDetailResponse(
            **summary.model_dump(),
            email_verified_at=user.email_verified_at,
            failed_login_attempts=user.failed_login_attempts,
            locked_until=user.locked_until,
            active_sessions_count=len(active_sessions),
            recent_audit_events=[_to_audit_item(ev) for ev in recent_audit],
        )

    @staticmethod
    def update_user_status(
        db: Session,
        *,
        actor: User,
        target_user_id: uuid.UUID,
        new_status: str,
        reason: str,
        ip_address: Optional[str] = None,
    ) -> AdminUserSummary:
        target = UserRepository.get_by_id(db, target_user_id)
        if target is None:
            raise AppError(
                code="USER_NOT_FOUND",
                message="User account not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if target.id == actor.id and new_status != "active":
            raise AppError(
                code="SELF_STATUS_CHANGE_DENIED",
                message="Administrators cannot suspend or deactivate their own active account.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        target_roles = {ur.role.name for ur in target.user_roles if ur.role is not None}
        if RoleName.ADMIN.value in target_roles and new_status != "active":
            remaining_admins = UserRepository.count_active_verified_admins(db, exclude_user_id=target.id)
            if remaining_admins < 1:
                AuditService.record(
                    db,
                    action="admin.user_status_change_blocked",
                    outcome="denied",
                    target_type="user",
                    target_id=str(target.id),
                    actor_id=actor.id,
                    actor_email=actor.email,
                    ip_address=ip_address,
                    metadata={"reason": "last_admin_safeguard", "requested_status": new_status},
                )
                db.commit()
                raise AppError(
                    code="LAST_ADMIN_PROTECTED",
                    message="Cannot suspend or deactivate the last active verified administrator account.",
                    status_code=status.HTTP_409_CONFLICT,
                )

        previous_status = target.status
        target.status = new_status
        if new_status == "active":
            target.failed_login_attempts = 0
            target.locked_until = None

        revoked_sessions = 0
        if new_status != "active":
            revoked_sessions = UserRepository.revoke_all_user_sessions(db, target.id)

        AuditService.record(
            db,
            action="admin.user_status_changed",
            outcome="success",
            target_type="user",
            target_id=str(target.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "target_email": target.email,
                "previous_status": previous_status,
                "new_status": new_status,
                "reason": reason,
                "revoked_sessions": revoked_sessions,
            },
        )
        db.commit()
        db.expire_all()
        refreshed = UserRepository.get_by_id(db, target.id)
        return _to_user_summary(refreshed)

    @staticmethod
    def update_user_roles(
        db: Session,
        *,
        actor: User,
        target_user_id: uuid.UUID,
        requested_roles: List[str],
        reason: str,
        ip_address: Optional[str] = None,
    ) -> AdminUserSummary:
        target = UserRepository.get_by_id(db, target_user_id)
        if target is None:
            raise AppError(
                code="USER_NOT_FOUND",
                message="User account not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        current_roles = sorted({ur.role.name for ur in target.user_roles if ur.role is not None})
        is_removing_admin = RoleName.ADMIN.value in current_roles and RoleName.ADMIN.value not in requested_roles

        if target.id == actor.id and is_removing_admin:
            raise AppError(
                code="SELF_ROLE_DEMOTION_DENIED",
                message="Administrators cannot remove their own admin role directly.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        if is_removing_admin:
            remaining_admins = UserRepository.count_active_verified_admins(db, exclude_user_id=target.id)
            if remaining_admins < 1:
                AuditService.record(
                    db,
                    action="admin.user_role_change_blocked",
                    outcome="denied",
                    target_type="user",
                    target_id=str(target.id),
                    actor_id=actor.id,
                    actor_email=actor.email,
                    ip_address=ip_address,
                    metadata={"reason": "last_admin_safeguard", "requested_roles": requested_roles},
                )
                db.commit()
                raise AppError(
                    code="LAST_ADMIN_PROTECTED",
                    message="Cannot remove the admin role from the last active verified administrator.",
                    status_code=status.HTTP_409_CONFLICT,
                )

        role_entities = []
        for rname in requested_roles:
            role_obj = UserRepository.get_role_by_name(db, rname)
            if role_obj is None:
                raise AppError(
                    code="INVALID_ROLE",
                    message=f"Role '{rname}' does not exist.",
                    status_code=status.HTTP_400_BAD_REQUEST,
                )
            role_entities.append(role_obj)

        UserRepository.set_user_roles(db, target, role_entities, assigned_by=actor.id)

        # Revoke active sessions for target user if roles changed so new permissions/revocations take effect immediately
        revoked_sessions = 0
        if sorted(requested_roles) != current_roles and target.id != actor.id:
            revoked_sessions = UserRepository.revoke_all_user_sessions(db, target.id)

        AuditService.record(
            db,
            action="admin.user_roles_changed",
            outcome="success",
            target_type="user",
            target_id=str(target.id),
            actor_id=actor.id,
            actor_email=actor.email,
            ip_address=ip_address,
            metadata={
                "target_email": target.email,
                "previous_roles": current_roles,
                "new_roles": sorted(requested_roles),
                "reason": reason,
                "revoked_sessions": revoked_sessions,
            },
        )
        db.commit()
        db.expire_all()
        refreshed = UserRepository.get_by_id(db, target.id)
        return _to_user_summary(refreshed)

    @staticmethod
    def list_audit_events(
        db: Session,
        *,
        action: Optional[str] = None,
        outcome: Optional[str] = None,
        actor_email: Optional[str] = None,
        target_type: Optional[str] = None,
        date_from: Optional[datetime] = None,
        date_to: Optional[datetime] = None,
        page: int = 1,
        page_size: int = 25,
    ) -> PaginatedAuditEventsResponse:
        events, total = AuditRepository.list_paginated(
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
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        return PaginatedAuditEventsResponse(
            items=[_to_audit_item(ev) for ev in events],
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
        )
