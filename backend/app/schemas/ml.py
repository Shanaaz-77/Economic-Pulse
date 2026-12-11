"""Pydantic schemas for Public ML & Admin ML APIs (/api/v1/ml/* and /api/v1/admin/ml/*)."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
import uuid

from pydantic import BaseModel, Field


class DatasetSuitabilityItem(BaseModel):
    indicator_code: str
    indicator_title: str
    region_code: str
    region_name: str
    frequency_code: str
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    unit_code: str
    total_periods: int
    usable_observations: int
    missing_periods: int
    quarantined_periods: int
    revision_vintages_count: int
    structural_breaks: List[str]
    baseline_suitable: bool
    complex_ml_suitable: bool
    suitability_status: str
    required_observations_note: str


class UncertaintyIntervalItem(BaseModel):
    confidence_level_pct: int
    lower_bound: Decimal
    upper_bound: Decimal


class MlModelSummaryItem(BaseModel):
    model_id: uuid.UUID
    model_code: str
    model_name: str
    version_tag: str
    model_family: str
    db_status: str
    lifecycle_state: str
    target_indicator_code: str
    target_indicator_title: str
    region_code: str
    training_period_start: Optional[str] = None
    training_period_end: Optional[str] = None
    training_data_vintage: Optional[str] = None
    feature_list: List[str]
    evaluation_summary: Optional[Dict[str, Any]] = None
    baseline_comparison: Optional[Dict[str, Any]] = None
    limitations: List[str]
    xai_supported: Optional[bool] = None
    xai_note: Optional[str] = None
    approved_by_email: Optional[str] = None
    approved_at: Optional[str] = None
    deployed_by_email: Optional[str] = None
    deployed_at: Optional[str] = None
    created_at: datetime


class MlModelListResponse(BaseModel):
    models: List[MlModelSummaryItem]
    dataset_suitability: List[DatasetSuitabilityItem]


class MlEvaluationFoldItem(BaseModel):
    id: uuid.UUID
    fold_id: str
    evaluation_window_start: date
    evaluation_window_end: date
    horizon_steps: int
    rmse: Optional[Decimal] = None
    mae: Optional[Decimal] = None
    mape: Optional[Decimal] = None


class MlModelMetricsResponse(BaseModel):
    model: MlModelSummaryItem
    folds: List[MlEvaluationFoldItem]


class MlForecastPointItem(BaseModel):
    forecast_id: uuid.UUID
    model_id: uuid.UUID
    model_code: str
    model_name: str
    version_tag: str
    lifecycle_state: str
    is_operational_forecast: bool
    target_indicator_code: str
    target_indicator_title: str
    region_code: str
    region_name: str
    frequency_code: str
    forecast_reference_start: date
    forecast_reference_end: date
    horizon_step: int
    point_forecast: Decimal
    unit_code: str
    unit_symbol: str
    data_status: str
    training_period_start: Optional[str] = None
    training_period_end: Optional[str] = None
    training_data_vintage: Optional[str] = None
    evaluation_summary: Optional[Dict[str, Any]] = None
    uncertainty_intervals: List[UncertaintyIntervalItem]
    uncertainty_disclaimer: str = (
        "Prediction intervals represent historical residual dispersion under stationarity assumptions, not guarantees."
    )
    generated_at: datetime


class MlForecastsResponse(BaseModel):
    indicator_code: str
    region_code: str
    operational_only: bool
    suitability: DatasetSuitabilityItem
    forecasts: List[MlForecastPointItem]
    availability_message: Optional[str] = None


class MlForecastCompareResponse(BaseModel):
    indicator_code: str
    region_code: str
    compared_models: List[MlModelSummaryItem]
    forecasts_by_model: Dict[str, List[MlForecastPointItem]]


class MlExplanationResponse(BaseModel):
    forecast_id: Optional[uuid.UUID] = None
    model_id: uuid.UUID
    model_code: str
    model_family: str
    supported: bool
    explanation_type: Optional[str] = None
    base_value: Optional[Decimal] = None
    attributions: Dict[str, Any]
    computed_at: Optional[datetime] = None


class MlBacktestDirectoryResponse(BaseModel):
    total_models: int
    models: List[MlModelSummaryItem]


class MlScenarioTemplateItem(BaseModel):
    scenario_code: str
    title: str
    input_parameter: str
    input_unit: str
    default_shock_value: float
    driver_indicator_code: str
    target_indicator_code: str
    assumptions: List[str]
    limitations: List[str]


class MlScenarioRequest(BaseModel):
    scenario_code: str = Field(min_length=2, max_length=64)
    shock_delta: float
    region_code: str = Field(default="IND", max_length=48)
    scenario_name: Optional[str] = Field(default=None, max_length=160)
    driver_indicator_override: Optional[str] = Field(default=None, max_length=80)
    target_indicator_override: Optional[str] = Field(default=None, max_length=80)


class MlScenarioResponse(BaseModel):
    simulation_id: Optional[uuid.UUID] = None
    scenario_code: str
    title: str
    region_code: str
    status: str
    computed: bool
    driver_indicator_code: str
    target_indicator_code: str
    shock_input: Dict[str, Any]
    baseline_value: Optional[float] = None
    baseline_period: Optional[str] = None
    projected_target_value: Optional[float] = None
    projected_delta: Optional[float] = None
    uncertainty_band: Optional[Dict[str, float]] = None
    target_unit_code: Optional[str] = None
    missing_required_series: List[str]
    assumptions: List[str]
    limitations: List[str]
    disclaimer: str
    empirical_method: Optional[str] = None
    data_distinction: str


class MlScenarioDirectoryResponse(BaseModel):
    templates: List[MlScenarioTemplateItem]
    saved_simulations: List[Dict[str, Any]]


class AdminMlTrainRequest(BaseModel):
    indicator_code: str = Field(min_length=2, max_length=80)
    region_code: str = Field(default="IND", max_length=48)
    model_code: str = Field(default="STAT_EXP_SMOOTHING", max_length=64)
    version_tag: Optional[str] = Field(default=None, max_length=48)
    methodology_code: Optional[str] = Field(default=None, max_length=80)
    horizon_steps: int = Field(default=2, ge=1, le=12)
    hyperparameters: Optional[Dict[str, Any]] = None


class AdminMlApproveRequest(BaseModel):
    notes: str = Field(min_length=6, max_length=500)
    allow_below_baseline_override: bool = False


class AdminMlRetireRequest(BaseModel):
    reason: str = Field(min_length=6, max_length=500)


class AdminMlEvaluationListItem(BaseModel):
    id: uuid.UUID
    model_id: uuid.UUID
    model_code: str
    version_tag: str
    fold_id: str
    evaluation_window_start: date
    evaluation_window_end: date
    horizon_steps: int
    rmse: Optional[Decimal] = None
    mae: Optional[Decimal] = None
    mape: Optional[Decimal] = None
    evaluated_at: datetime
