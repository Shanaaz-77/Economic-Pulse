"""Validated canonical economic observations ORM model."""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Numeric,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class EconomicObservation(Base):
    __tablename__ = "economic_observations"
    __table_args__ = (
        UniqueConstraint(
            "indicator_id",
            "region_id",
            "frequency_id",
            "period_start_date",
            "period_end_date",
            "methodology_id",
            "vintage_id",
            name="uq_obs_vintage_key",
        ),
        CheckConstraint("period_end_date >= period_start_date", name="ck_obs_period_order"),
        CheckConstraint(
            "validation_status IN ('PASSED', 'PASSED_OUTLIER_VERIFIED')",
            name="ck_obs_validation_gate",
        ),
        CheckConstraint(
            "data_status IN ('Official_Verified', 'Licensed_Market', 'Delayed_EOD')",
            name="ck_obs_data_status",
        ),
        CheckConstraint(
            "(is_missing = true AND original_value IS NULL AND normalized_value IS NULL) OR "
            "(is_missing = false AND original_value IS NOT NULL)",
            name="ck_obs_missing_consistency",
        ),
        Index(
            "ix_obs_series_latest",
            "indicator_id",
            "region_id",
            "period_start_date",
            postgresql_where=text("is_latest_for_period = true"),
        ),
        Index("ix_obs_vintage_lookup", "indicator_id", "vintage_id", "period_start_date"),
        Index("ix_obs_region_date", "region_id", "period_start_date"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="RESTRICT"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    frequency_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.frequency_definitions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    methodology_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.methodology_versions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    vintage_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.data_vintages.id", ondelete="RESTRICT"),
        nullable=False,
    )
    staging_record_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("staging.staging_observations.id", ondelete="RESTRICT"),
        nullable=False,
    )
    period_start_date: Mapped[date] = mapped_column(Date, nullable=False)
    period_end_date: Mapped[date] = mapped_column(Date, nullable=False)
    reference_period_label: Mapped[str] = mapped_column(String(64), nullable=False)
    is_ytd_cumulative: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    source_record_id: Mapped[str] = mapped_column(String(255), nullable=False)
    original_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    original_unit_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.units_and_currencies.id", ondelete="RESTRICT"),
        nullable=False,
    )
    normalized_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    normalized_unit_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.units_and_currencies.id", ondelete="RESTRICT"),
        nullable=False,
    )
    is_missing: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    is_outlier_flagged: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    is_latest_for_period: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    data_status: Mapped[str] = mapped_column(String(32), nullable=False)
    validation_status: Mapped[str] = mapped_column(String(24), nullable=False)
    retrieved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    validated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    indicator = relationship("EconomicIndicator")
    region = relationship("GeographicRegion")
    frequency = relationship("FrequencyDefinition")
    methodology = relationship("MethodologyVersion")
    vintage = relationship("DataVintage")
    original_unit = relationship("UnitAndCurrency", foreign_keys=[original_unit_id])
    normalized_unit = relationship("UnitAndCurrency", foreign_keys=[normalized_unit_id])
    staging_record = relationship("StagingObservation", back_populates="promoted_observation")
