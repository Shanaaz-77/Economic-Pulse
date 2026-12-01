"""Audit logging service that strips secrets and records security/admin actions."""

from typing import Any, Dict, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.logging import correlation_id_ctx
from app.db.models.audit import AuditEvent
from app.repositories.audit_repo import AuditRepository

_BLOCKED_METADATA_KEYS = {
    "password",
    "new_password",
    "current_password",
    "password_hash",
    "token",
    "raw_token",
    "token_hash",
    "secret",
    "cookie",
    "csrf_token",
    "reset_link",
    "verify_link",
}


def _sanitize_metadata(metadata: Optional[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    if not metadata:
        return None
    cleaned: Dict[str, Any] = {}
    for k, v in metadata.items():
        if str(k).lower() in _BLOCKED_METADATA_KEYS:
            cleaned[k] = "[REDACTED]"
        elif isinstance(v, dict):
            cleaned[k] = _sanitize_metadata(v)
        else:
            cleaned[k] = v
    return cleaned


class AuditService:
    @staticmethod
    def record(
        db: Session,
        *,
        action: str,
        outcome: str,
        target_type: str = "user",
        target_id: Optional[str] = None,
        actor_id: Optional[uuid.UUID] = None,
        actor_email: Optional[str] = None,
        ip_address: Optional[str] = None,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> AuditEvent:
        event = AuditEvent(
            actor_id=actor_id,
            actor_email=actor_email,
            action=action,
            target_type=target_type,
            target_id=target_id,
            outcome=outcome,
            correlation_id=correlation_id_ctx.get("-"),
            ip_address=ip_address,
            metadata_json=_sanitize_metadata(metadata),
        )
        return AuditRepository.create_event(db, event)
