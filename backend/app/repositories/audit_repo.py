"""Database persistence operations for security and administrative audit events."""

from datetime import datetime
from typing import List, Optional, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.audit import AuditEvent


class AuditRepository:
    @staticmethod
    def create_event(db: Session, event: AuditEvent) -> AuditEvent:
        db.add(event)
        db.flush()
        return event

    @staticmethod
    def list_paginated(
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
    ) -> Tuple[List[AuditEvent], int]:
        stmt = select(AuditEvent)
        if action:
            stmt = stmt.where(AuditEvent.action.ilike(f"%{action.strip()}%"))
        if outcome:
            stmt = stmt.where(AuditEvent.outcome == outcome.strip())
        if actor_email:
            stmt = stmt.where(AuditEvent.actor_email.ilike(f"%{actor_email.strip()}%"))
        if target_type:
            stmt = stmt.where(AuditEvent.target_type == target_type.strip())
        if date_from:
            stmt = stmt.where(AuditEvent.created_at >= date_from)
        if date_to:
            stmt = stmt.where(AuditEvent.created_at <= date_to)

        total = int(db.scalar(select(func.count()).select_from(stmt.subquery())) or 0)
        items = list(
            db.scalars(
                stmt.order_by(AuditEvent.created_at.desc())
                .offset((page - 1) * page_size)
                .limit(page_size)
            ).all()
        )
        return items, total

    @staticmethod
    def list_for_target(db: Session, target_id: str, limit: int = 15) -> List[AuditEvent]:
        stmt = (
            select(AuditEvent)
            .where(AuditEvent.target_id == target_id)
            .order_by(AuditEvent.created_at.desc())
            .limit(limit)
        )
        return list(db.scalars(stmt).all())
