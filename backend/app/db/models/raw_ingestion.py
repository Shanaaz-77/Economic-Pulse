"""Raw layer ingestion jobs, logs, and immutable payload ORM models."""

import uuid
from datetime import datetime, timezone
from typing import Any, List, Optional

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class IngestionJob(Base):
    __tablename__ = "ingestion_jobs"
    __table_args__ = (
        UniqueConstraint("idempotency_key", name="uq_ingestion_jobs_idemp"),
        CheckConstraint(
            "trigger_type IN ('scheduled', 'manual_admin', 'backfill')",
            name="ck_ingestion_jobs_trigger_type",
        ),
        CheckConstraint(
            "status IN ('pending', 'running', 'completed', 'partial_quarantined', 'failed')",
            name="ck_ingestion_jobs_status",
        ),
        CheckConstraint(
            "attempt_count >= 0 AND records_fetched >= 0 AND records_passed >= 0 AND records_quarantined >= 0",
            name="ck_ingestion_jobs_non_negative_counts",
        ),
        Index("ix_ingestion_jobs_dataset_started", "dataset_id", "started_at"),
        Index("ix_ingestion_jobs_status", "status"),
        {"schema": "raw"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="RESTRICT"),
        nullable=False,
    )
    trigger_type: Mapped[str] = mapped_column(String(24), nullable=False)
    triggered_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    idempotency_key: Mapped[str] = mapped_column(String(128), nullable=False)
    target_period_hint: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="pending", server_default="pending"
    )
    attempt_count: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    records_fetched: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    records_passed: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    records_quarantined: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    payload_sha256: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    correlation_id: Mapped[str] = mapped_column(
        String(128), nullable=False, default="-", server_default="-"
    )
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )
    finished_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    error_summary: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    logs: Mapped[List["IngestionLog"]] = relationship(
        "IngestionLog", back_populates="job", cascade="all, delete-orphan"
    )
    raw_records: Mapped[List["RawDatasetRecord"]] = relationship(
        "RawDatasetRecord", back_populates="job"
    )


class IngestionLog(Base):
    __tablename__ = "ingestion_logs"
    __table_args__ = (
        CheckConstraint("level IN ('INFO', 'WARNING', 'ERROR')", name="ck_ingestion_logs_level"),
        CheckConstraint(
            "stage IN ('fetch', 'parse', 'stage', 'validate', 'promote')",
            name="ck_ingestion_logs_stage",
        ),
        Index("ix_ingestion_logs_job_time", "job_id", "logged_at"),
        {"schema": "raw"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("raw.ingestion_jobs.id", ondelete="CASCADE"),
        nullable=False,
    )
    level: Mapped[str] = mapped_column(String(16), nullable=False)
    stage: Mapped[str] = mapped_column(String(32), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    context_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    job: Mapped["IngestionJob"] = relationship("IngestionJob", back_populates="logs")


class RawDatasetRecord(Base):
    __tablename__ = "raw_dataset_records"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id",
            "source_record_id",
            "payload_sha256",
            name="uq_raw_records_dedup",
        ),
        Index("ix_raw_records_job", "job_id"),
        Index("ix_raw_records_retrieved_brin", "retrieved_at", postgresql_using="brin"),
        {"schema": "raw"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("raw.ingestion_jobs.id", ondelete="RESTRICT"),
        nullable=False,
    )
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="RESTRICT"),
        nullable=False,
    )
    source_url: Mapped[str] = mapped_column(String(512), nullable=False)
    source_record_id: Mapped[str] = mapped_column(String(255), nullable=False)
    http_status: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    content_type: Mapped[str] = mapped_column(String(64), nullable=False)
    payload_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    raw_payload_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    raw_blob_uri: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    retrieved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    job: Mapped["IngestionJob"] = relationship("IngestionJob", back_populates="raw_records")
