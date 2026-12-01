"""Pydantic schemas for Admin Console statistics, user/role management, and audit logs."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, Field, field_validator


class AdminStatsResponse(BaseModel):
    total_users: int
    active_users: int
    suspended_users: int
    deactivated_users: int
    verified_users: int
    unverified_users: int
    admin_count: int
    registered_user_count: int
    active_sessions_count: int
    audit_events_24h: int
    failed_logins_24h: int
    recent_registrations_7d: int
    database_status: str
    generated_at: datetime


class AdminUserSummary(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    status: str
    email_verified: bool
    roles: List[str]
    last_login_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class PaginatedAdminUsersResponse(BaseModel):
    items: List[AdminUserSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class AuditEventItem(BaseModel):
    id: uuid.UUID
    actor_id: Optional[uuid.UUID] = None
    actor_email: Optional[str] = None
    action: str
    target_type: str
    target_id: Optional[str] = None
    outcome: str
    correlation_id: str
    ip_address: Optional[str] = None
    metadata_json: Optional[Dict[str, Any]] = None
    created_at: datetime


class AdminUserDetailResponse(AdminUserSummary):
    email_verified_at: Optional[datetime] = None
    failed_login_attempts: int
    locked_until: Optional[datetime] = None
    active_sessions_count: int
    recent_audit_events: List[AuditEventItem]


class UpdateUserStatusRequest(BaseModel):
    status: Literal["active", "suspended", "deactivated"]
    reason: str = Field(..., min_length=3, max_length=300)

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 3:
            raise ValueError("A clear administrative reason (at least 3 characters) is required.")
        return cleaned


class UpdateUserRolesRequest(BaseModel):
    roles: List[Literal["registered_user", "admin"]] = Field(..., min_length=1)
    reason: str = Field(..., min_length=3, max_length=300)

    @field_validator("roles")
    @classmethod
    def unique_roles(cls, v: List[str]) -> List[str]:
        return sorted(set(v))

    @field_validator("reason")
    @classmethod
    def clean_reason(cls, v: str) -> str:
        cleaned = " ".join(v.strip().split())
        if len(cleaned) < 3:
            raise ValueError("A clear administrative reason (at least 3 characters) is required.")
        return cleaned


class PaginatedAuditEventsResponse(BaseModel):
    items: List[AuditEventItem]
    total: int
    page: int
    page_size: int
    total_pages: int
