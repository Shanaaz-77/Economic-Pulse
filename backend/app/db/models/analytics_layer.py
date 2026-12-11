"""Analytics layer precomputed snapshots, transmission metrics, and evidence claims ORM models."""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, List, Optional

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class AnalyticsIndicatorSnapshot(Base):
    __tablename__ = "analytics_indicator_snapshots"
    __table_args__ = (
        UniqueConstraint(
            "indicator_id",
            "region_id",
            "methodology_id",
            name="uq_analytics_snap_key",
        ),
        Index("ix_analytics_snap_ind_reg", "indicator_id", "region_id"),
        {"schema": "analytics"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="CASCADE"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="CASCADE"),
        nullable=False,
    )
    methodology_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.methodology_versions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    latest_observation_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_observations.id", ondelete="RESTRICT"),
        nullable=False,
    )
    latest_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    yoy_delta: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    qoq_delta: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    sparkline_json: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, nullable=False, default=list, server_default="[]"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )

    indicator = relationship("EconomicIndicator")
    region = relationship("GeographicRegion")
    methodology = relationship("MethodologyVersion")
    latest_observation = relationship("EconomicObservation")


class AnalyticsTransmissionMetric(Base):
    __tablename__ = "analytics_transmission_metrics"
    __table_args__ = (
        UniqueConstraint(
            "source_indicator_id",
            "target_indicator_id",
            "region_id",
            "lag_periods",
            "window_end_date",
            name="uq_analytics_trans_pair",
        ),
        CheckConstraint(
            "window_end_date >= window_start_date",
            name="ck_analytics_trans_window_order",
        ),
        CheckConstraint(
            "pearson_r IS NULL OR (pearson_r >= -1.0 AND pearson_r <= 1.0)",
            name="ck_analytics_trans_pearson_bounds",
        ),
        CheckConstraint("sample_size >= 0", name="ck_analytics_trans_sample_size"),
        Index(
            "ix_analytics_trans_pair",
            "source_indicator_id",
            "target_indicator_id",
            "region_id",
        ),
        {"schema": "analytics"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="CASCADE"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="CASCADE"),
        nullable=False,
    )
    lag_periods: Mapped[int] = mapped_column(Integer, nullable=False, default=0, server_default="0")
    window_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    window_end_date: Mapped[date] = mapped_column(Date, nullable=False)
    pearson_r: Mapped[Optional[Decimal]] = mapped_column(Numeric(10, 6), nullable=True)
    p_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 8), nullable=True)
    sample_size: Mapped[int] = mapped_column(Integer, nullable=False)
    methodology_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )


class EvidenceClaim(Base):
    __tablename__ = "evidence_claims"
    __table_args__ = (
        UniqueConstraint("claim_code", name="uq_evidence_claim_code"),
        CheckConstraint(
            "verdict_status IN ('SUPPORTED', 'PARTIALLY_SUPPORTED', 'CONTEXT_DEPENDENT', 'REFUTED', 'UNVERIFIED')",
            name="ck_evidence_claim_verdict",
        ),
        {"schema": "analytics"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    claim_code: Mapped[str] = mapped_column(String(80), nullable=False)
    claim_text: Mapped[str] = mapped_column(Text, nullable=False)
    verdict_status: Mapped[str] = mapped_column(String(32), nullable=False)
    verdict_summary: Mapped[str] = mapped_column(Text, nullable=False)
    evidence_indicator_ids: Mapped[List[uuid.UUID]] = mapped_column(
        ARRAY(UUID(as_uuid=True)), nullable=False
    )
    methodology_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )
