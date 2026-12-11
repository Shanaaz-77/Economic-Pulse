"""Staging parsed observations and Data Quality Engine validation result ORM models."""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StagingObservation(Base):
    __tablename__ = "staging_observations"
    __table_args__ = (
        CheckConstraint(
            "dq_state IN ('PENDING', 'PASSED', 'QUARANTINED', 'REJECTED')",
            name="ck_staging_dq_state",
        ),
        CheckConstraint(
            "period_end_date IS NULL OR period_start_date IS NULL OR period_end_date >= period_start_date",
            name="ck_staging_period_order",
        ),
        Index("ix_staging_job_state", "job_id", "dq_state"),
        Index("ix_staging_lookup", "indicator_code", "region_code", "period_start_date"),
        {"schema": "staging"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("raw.ingestion_jobs.id", ondelete="RESTRICT"),
        nullable=False,
    )
    raw_record_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("raw.raw_dataset_records.id", ondelete="RESTRICT"),
        nullable=False,
    )
    indicator_code: Mapped[str] = mapped_column(String(80), nullable=False)
    region_code: Mapped[str] = mapped_column(String(48), nullable=False)
    freq_code: Mapped[str] = mapped_column(String(8), nullable=False)
    methodology_code: Mapped[str] = mapped_column(String(80), nullable=False)
    vintage_tag: Mapped[str] = mapped_column(String(64), nullable=False)
    source_record_id: Mapped[str] = mapped_column(String(255), nullable=False)
    period_start_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    period_end_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    reference_period_label: Mapped[str] = mapped_column(String(64), nullable=False)
    raw_value_text: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    parsed_original_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    original_unit_code: Mapped[str] = mapped_column(String(48), nullable=False)
    candidate_normalized_value: Mapped[Optional[Decimal]] = mapped_column(
        Numeric(24, 8), nullable=True
    )
    normalized_unit_code: Mapped[str] = mapped_column(String(48), nullable=False)
    revision_status: Mapped[str] = mapped_column(String(24), nullable=False)
    publication_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    is_ytd_cumulative: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    dq_state: Mapped[str] = mapped_column(
        String(24), nullable=False, default="PENDING", server_default="PENDING"
    )
    processed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    validation_results: Mapped[List["DataValidationResult"]] = relationship(
        "DataValidationResult", back_populates="staging_record", cascade="all, delete-orphan"
    )
    promoted_observation = relationship(
        "EconomicObservation", back_populates="staging_record", uselist=False
    )


class DataValidationResult(Base):
    __tablename__ = "data_validation_results"
    __table_args__ = (
        CheckConstraint("severity IN ('ERROR', 'WARNING', 'INFO')", name="ck_dq_severity"),
        CheckConstraint(
            "outcome IN ('PASSED', 'FAILED', 'OUTLIER_FLAGGED')",
            name="ck_dq_outcome",
        ),
        CheckConstraint(
            "review_decision IS NULL OR review_decision IN ('CONFIRMED_VALID_SHOCK', 'CONFIRMED_BAD_DATA')",
            name="ck_dq_review_decision",
        ),
        Index("ix_dq_results_staging", "staging_record_id"),
        Index("ix_dq_results_job_outcome", "job_id", "outcome", "severity"),
        {"schema": "staging"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    staging_record_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("staging.staging_observations.id", ondelete="CASCADE"),
        nullable=False,
    )
    job_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("raw.ingestion_jobs.id", ondelete="RESTRICT"),
        nullable=False,
    )
    rule_code: Mapped[str] = mapped_column(String(48), nullable=False)
    severity: Mapped[str] = mapped_column(String(16), nullable=False)
    outcome: Mapped[str] = mapped_column(String(24), nullable=False)
    diagnostic_detail: Mapped[str] = mapped_column(Text, nullable=False)
    diagnostic_json: Mapped[Optional[dict[str, Any]]] = mapped_column(JSONB, nullable=True)
    reviewed_by_user_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    review_decision: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    reviewed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    staging_record: Mapped["StagingObservation"] = relationship(
        "StagingObservation", back_populates="validation_results"
    )
