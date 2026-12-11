"""Machine learning training snapshots, model registry, evaluations, forecasts, XAI, and scenario ORM models."""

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
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class TrainingDatasetSnapshot(Base):
    __tablename__ = "training_dataset_snapshots"
    __table_args__ = (
        UniqueConstraint("snapshot_sha256", name="uq_ml_snapshot_hash"),
        CheckConstraint("row_count >= 0", name="ck_ml_snapshot_row_count"),
        Index("ix_ml_snapshot_target_vintage", "target_indicator_id", "as_of_vintage_date"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    target_indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="RESTRICT"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    as_of_vintage_date: Mapped[date] = mapped_column(Date, nullable=False)
    feature_manifest_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    imputation_policy: Mapped[str] = mapped_column(String(64), nullable=False)
    snapshot_sha256: Mapped[str] = mapped_column(String(64), nullable=False)
    row_count: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    models: Mapped[List["ModelRegistry"]] = relationship(
        "ModelRegistry", back_populates="training_snapshot"
    )


class ModelRegistry(Base):
    __tablename__ = "model_registry"
    __table_args__ = (
        UniqueConstraint("model_code", "version_tag", name="uq_ml_model_version"),
        CheckConstraint(
            "status IN ('candidate', 'production', 'archived')",
            name="ck_ml_model_status",
        ),
        Index("ix_ml_model_target_status", "target_indicator_id", "status"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_code: Mapped[str] = mapped_column(String(80), nullable=False)
    version_tag: Mapped[str] = mapped_column(String(48), nullable=False)
    model_family: Mapped[str] = mapped_column(String(48), nullable=False)
    target_indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="RESTRICT"),
        nullable=False,
    )
    training_snapshot_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.training_dataset_snapshots.id", ondelete="RESTRICT"),
        nullable=False,
    )
    hyperparameters_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    artifact_uri: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    status: Mapped[str] = mapped_column(
        String(24), nullable=False, default="candidate", server_default="candidate"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    training_snapshot: Mapped["TrainingDatasetSnapshot"] = relationship(
        "TrainingDatasetSnapshot", back_populates="models"
    )
    evaluations: Mapped[List["ModelEvaluation"]] = relationship(
        "ModelEvaluation", back_populates="model", cascade="all, delete-orphan"
    )
    forecasts: Mapped[List["ForecastRecord"]] = relationship(
        "ForecastRecord", back_populates="model", cascade="all, delete-orphan"
    )


class ModelEvaluation(Base):
    __tablename__ = "model_evaluations"
    __table_args__ = (
        CheckConstraint(
            "evaluation_window_end >= evaluation_window_start",
            name="ck_ml_eval_window_order",
        ),
        CheckConstraint("horizon_steps > 0", name="ck_ml_eval_horizon_positive"),
        Index("ix_ml_eval_model_horizon", "model_id", "horizon_steps"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.model_registry.id", ondelete="CASCADE"),
        nullable=False,
    )
    fold_id: Mapped[str] = mapped_column(String(48), nullable=False)
    evaluation_window_start: Mapped[date] = mapped_column(Date, nullable=False)
    evaluation_window_end: Mapped[date] = mapped_column(Date, nullable=False)
    horizon_steps: Mapped[int] = mapped_column(Integer, nullable=False)
    rmse: Mapped[Optional[Decimal]] = mapped_column(Numeric(20, 8), nullable=True)
    mae: Mapped[Optional[Decimal]] = mapped_column(Numeric(20, 8), nullable=True)
    mape: Mapped[Optional[Decimal]] = mapped_column(Numeric(12, 6), nullable=True)
    directional_accuracy: Mapped[Optional[Decimal]] = mapped_column(Numeric(8, 4), nullable=True)
    evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    model: Mapped["ModelRegistry"] = relationship("ModelRegistry", back_populates="evaluations")


class ForecastRecord(Base):
    __tablename__ = "forecast_records"
    __table_args__ = (
        UniqueConstraint(
            "model_id",
            "region_id",
            "forecast_reference_start",
            "horizon_step",
            name="uq_ml_forecast_key",
        ),
        CheckConstraint(
            "forecast_reference_end >= forecast_reference_start",
            name="ck_ml_forecast_period_order",
        ),
        CheckConstraint("horizon_step > 0", name="ck_ml_forecast_horizon_positive"),
        CheckConstraint("data_status = 'Derived_Model'", name="ck_ml_forecast_derived_status"),
        Index("ix_ml_forecast_target_region_gen", "target_indicator_id", "region_id", "generated_at"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.model_registry.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_indicator_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="RESTRICT"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    forecast_reference_start: Mapped[date] = mapped_column(Date, nullable=False)
    forecast_reference_end: Mapped[date] = mapped_column(Date, nullable=False)
    horizon_step: Mapped[int] = mapped_column(Integer, nullable=False)
    point_forecast: Mapped[Decimal] = mapped_column(Numeric(24, 8), nullable=False)
    unit_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.units_and_currencies.id", ondelete="RESTRICT"),
        nullable=False,
    )
    data_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="Derived_Model", server_default="Derived_Model"
    )
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    model: Mapped["ModelRegistry"] = relationship("ModelRegistry", back_populates="forecasts")
    uncertainty_intervals: Mapped[List["ForecastUncertaintyInterval"]] = relationship(
        "ForecastUncertaintyInterval", back_populates="forecast", cascade="all, delete-orphan"
    )
    xai_explanations: Mapped[List["XaiExplanation"]] = relationship(
        "XaiExplanation", back_populates="forecast"
    )


class ForecastUncertaintyInterval(Base):
    __tablename__ = "forecast_uncertainty_intervals"
    __table_args__ = (
        UniqueConstraint(
            "forecast_id",
            "confidence_level_pct",
            name="uq_ml_uncertainty_forecast_level",
        ),
        CheckConstraint(
            "confidence_level_pct > 0 AND confidence_level_pct < 100",
            name="ck_ml_uncertainty_level_range",
        ),
        CheckConstraint("upper_bound >= lower_bound", name="ck_ml_uncertainty_bounds_order"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    forecast_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.forecast_records.id", ondelete="CASCADE"),
        nullable=False,
    )
    confidence_level_pct: Mapped[int] = mapped_column(Integer, nullable=False)
    lower_bound: Mapped[Decimal] = mapped_column(Numeric(24, 8), nullable=False)
    upper_bound: Mapped[Decimal] = mapped_column(Numeric(24, 8), nullable=False)

    forecast: Mapped["ForecastRecord"] = relationship(
        "ForecastRecord", back_populates="uncertainty_intervals"
    )


class XaiExplanation(Base):
    __tablename__ = "xai_explanations"
    __table_args__ = (
        CheckConstraint(
            "explanation_type IN ('shap_global', 'shap_local', 'lime_local')",
            name="ck_ml_xai_type",
        ),
        Index("ix_ml_xai_model_type", "model_id", "explanation_type"),
        Index("ix_ml_xai_forecast", "forecast_id"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    model_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.model_registry.id", ondelete="CASCADE"),
        nullable=False,
    )
    forecast_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("ml.forecast_records.id", ondelete="CASCADE"),
        nullable=True,
    )
    explanation_type: Mapped[str] = mapped_column(String(24), nullable=False)
    base_value: Mapped[Optional[Decimal]] = mapped_column(Numeric(24, 8), nullable=True)
    attributions_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    computed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    forecast: Mapped[Optional["ForecastRecord"]] = relationship(
        "ForecastRecord", back_populates="xai_explanations"
    )


class PolicySimulation(Base):
    __tablename__ = "policy_simulations"
    __table_args__ = (
        Index("ix_ml_sim_user_created", "user_id", "created_at"),
        {"schema": "ml"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    region_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    scenario_name: Mapped[str] = mapped_column(String(160), nullable=False)
    shock_inputs_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    projected_impacts_json: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )
