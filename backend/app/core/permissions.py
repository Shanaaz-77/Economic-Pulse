"""Central Role & Permission Matrix and FastAPI authorization dependencies."""

from dataclasses import dataclass
from datetime import datetime, timezone
from enum import Enum
from typing import FrozenSet, Iterable, List, Optional

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.errors import AppError
from app.core.logging import correlation_id_ctx
from app.core.security import constant_time_equals, hash_token
from app.db.models.audit import AuditEvent
from app.db.models.user import User, UserSession
from app.db.session import get_db


class RoleName(str, Enum):
    GUEST = "guest"
    REGISTERED_USER = "registered_user"
    ADMIN = "admin"


class Permission(str, Enum):
    PUBLIC_READ = "public:read"
    ANALYTICS_USE = "analytics:use"
    ACCOUNT_SELF_READ = "account:self:read"
    ACCOUNT_SELF_WRITE = "account:self:write"
    ADMIN_DASHBOARD_VIEW = "admin:dashboard:view"
    ADMIN_USERS_READ = "admin:users:read"
    ADMIN_USERS_STATUS_WRITE = "admin:users:status:write"
    ADMIN_USERS_ROLES_WRITE = "admin:users:roles:write"
    ADMIN_AUDIT_READ = "admin:audit:read"
    DATA_PIPELINES_READ = "data:pipelines:read"
    DATA_PIPELINES_RUN = "data:pipelines:run"
    DATA_VALIDATION_RESOLVE = "data:validation:resolve"
    ML_MODELS_MANAGE = "ml:models:manage"


ROLE_PERMISSIONS: dict[str, FrozenSet[Permission]] = {
    RoleName.GUEST.value: frozenset({
        Permission.PUBLIC_READ,
    }),
    RoleName.REGISTERED_USER.value: frozenset({
        Permission.PUBLIC_READ,
        Permission.ANALYTICS_USE,
        Permission.ACCOUNT_SELF_READ,
        Permission.ACCOUNT_SELF_WRITE,
    }),
    RoleName.ADMIN.value: frozenset({
        Permission.PUBLIC_READ,
        Permission.ANALYTICS_USE,
        Permission.ACCOUNT_SELF_READ,
        Permission.ACCOUNT_SELF_WRITE,
        Permission.ADMIN_DASHBOARD_VIEW,
        Permission.ADMIN_USERS_READ,
        Permission.ADMIN_USERS_STATUS_WRITE,
        Permission.ADMIN_USERS_ROLES_WRITE,
        Permission.ADMIN_AUDIT_READ,
        Permission.DATA_PIPELINES_READ,
        Permission.DATA_PIPELINES_RUN,
        Permission.DATA_VALIDATION_RESOLVE,
        Permission.ML_MODELS_MANAGE,
    }),
}

MUTATING_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


@dataclass
class AuthenticatedPrincipal:
    user: User
    roles: List[str]
    permissions: FrozenSet[Permission]
    session: UserSession


def get_effective_permissions(roles: Iterable[str]) -> FrozenSet[Permission]:
    perms: set[Permission] = set()
    for role in roles:
        perms.update(ROLE_PERMISSIONS.get(role, frozenset()))
    return frozenset(perms)


def extract_client_ip(request: Request) -> str:
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    if request.client and request.client.host:
        return request.client.host[:64]
    return "unknown"


def _record_access_denied(
    db: Session,
    request: Request,
    principal: Optional[AuthenticatedPrincipal],
    required_permission: Permission,
) -> None:
    try:
        event = AuditEvent(
            actor_id=principal.user.id if principal else None,
            actor_email=principal.user.email if principal else None,
            action="access.denied",
            target_type="endpoint",
            target_id=f"{request.method} {request.url.path}"[:128],
            outcome="denied",
            correlation_id=correlation_id_ctx.get("-"),
            ip_address=extract_client_ip(request),
            metadata_json={"required_permission": required_permission.value},
        )
        db.add(event)
        db.commit()
    except Exception:
        db.rollback()


def get_current_principal_optional(
    request: Request,
    db: Session = Depends(get_db),
) -> Optional[AuthenticatedPrincipal]:
    settings = get_settings()
    raw_token = request.cookies.get(settings.SESSION_COOKIE_NAME)
    if not raw_token:
        return None

    token_digest = hash_token(raw_token)
    now = datetime.now(timezone.utc)

    session_obj = (
        db.query(UserSession)
        .filter(UserSession.token_hash == token_digest)
        .first()
    )
    if session_obj is None:
        return None
    if session_obj.revoked_at is not None or session_obj.expires_at <= now:
        return None

    user = db.query(User).filter(User.id == session_obj.user_id).first()
    if user is None or user.status != "active" or not user.email_verified:
        return None

    roles = sorted({ur.role.name for ur in user.user_roles if ur.role is not None})
    if not roles:
        roles = [RoleName.REGISTERED_USER.value]

    # Update session activity timestamp cleanly without disrupting transaction
    session_obj.last_seen_at = now
    db.commit()

    return AuthenticatedPrincipal(
        user=user,
        roles=roles,
        permissions=get_effective_permissions(roles),
        session=session_obj,
    )


def require_authenticated_user(
    request: Request,
    principal: Optional[AuthenticatedPrincipal] = Depends(get_current_principal_optional),
) -> AuthenticatedPrincipal:
    if principal is None:
        raise AppError(
            code="AUTHENTICATION_REQUIRED",
            message="Authentication is required to access this resource. Please sign in.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )

    if request.method in MUTATING_METHODS:
        settings = get_settings()
        csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
        csrf_header = request.headers.get("X-CSRF-Token")
        if not csrf_cookie or not csrf_header or not constant_time_equals(csrf_cookie, csrf_header):
            raise AppError(
                code="CSRF_VALIDATION_FAILED",
                message="Invalid or missing CSRF verification token.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

    return principal


def require_permission(permission: Permission):
    def _dependency(
        request: Request,
        db: Session = Depends(get_db),
        principal: Optional[AuthenticatedPrincipal] = Depends(get_current_principal_optional),
    ) -> AuthenticatedPrincipal:
        if principal is None:
            raise AppError(
                code="AUTHENTICATION_REQUIRED",
                message="Authentication is required to access this resource. Please sign in.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )

        if request.method in MUTATING_METHODS:
            settings = get_settings()
            csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
            csrf_header = request.headers.get("X-CSRF-Token")
            if not csrf_cookie or not csrf_header or not constant_time_equals(csrf_cookie, csrf_header):
                raise AppError(
                    code="CSRF_VALIDATION_FAILED",
                    message="Invalid or missing CSRF verification token.",
                    status_code=status.HTTP_403_FORBIDDEN,
                )

        if permission not in principal.permissions:
            _record_access_denied(db, request, principal, permission)
            raise AppError(
                code="FORBIDDEN",
                message="You do not have permission to perform this action.",
                status_code=status.HTTP_403_FORBIDDEN,
            )

        return principal

    return _dependency
