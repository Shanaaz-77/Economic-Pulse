"""Pydantic schemas for the Economic Pulse Macroeconomic Scenario Laboratory (/api/v1/scenarios/*)."""

from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, Field


ShockUnitType = Literal["%", "pp", "bps", "abs"]
ShockProfileType = Literal["temporary", "sustained", "tapered"]
InputRoleType = Literal[
    "OFFICIAL_OBSERVED_BASELINE",
    "USER_DEFINED_ASSUMPTION",
    "HISTORICAL_REFERENCE",
    "MODEL_PARAMETER",
    "ILLUSTRATIVE_VALUE",
]
EvidenceType = Literal[
    "ECONOMIC_THEORY",
    "OBSERVED_STATISTICAL",
    "MODEL_ESTIMATE",
    "CAUSAL_EVIDENCE",
    "HYPOTHETICAL_ASSUMPTION",
]


class ShockAssumptionItem(BaseModel):
    driver_indicator_code: str = Field(min_length=2, max_length=80)
    shock_value: float
    shock_unit: ShockUnitType = "%"
    lag_periods: int = Field(default=0, ge=0, le=6)
    input_role: InputRoleType = "USER_DEFINED_ASSUMPTION"


class ProvenanceMetadataBadge(BaseModel):
    source: str
    dataset: str
    indicator: str
    geography: str
    period: str
    frequency: str
    unit: str
    methodology: str
    base_year_or_price_basis: str
    data_vintage: str
    classification: InputRoleType
    uncertainty_note: Optional[str] = None


class InputClassificationEntry(BaseModel):
    field_name: str
    display_value: str
    classification: InputRoleType
    classification_label: str
    metadata: Optional[ProvenanceMetadataBadge] = None


class ScenarioCategorySummary(BaseModel):
    category_code: str
    category_label: str
    description: str
    available_count: int
    unavailable_count: int


class ScenarioTemplateItem(BaseModel):
    scenario_code: str
    title: str
    category_code: str
    category_label: str
    description: str
    driver_indicator_code: str
    driver_title: str
    target_indicator_code: str
    target_title: str
    secondary_target_codes: List[str]
    default_frequency: str
    allowed_frequencies: List[str]
    default_shock_value: float
    default_shock_unit: ShockUnitType
    allowed_shock_units: List[ShockUnitType]
    default_duration_periods: int
    default_lag_periods: int
    min_shock_bound: float
    max_shock_bound: float
    availability_status: Literal["AVAILABLE", "SOURCE_NOT_ONBOARDED", "INSUFFICIENT_DATA"]
    missing_sources: List[str]
    theoretical_mechanism: str
    transmission_steps: List[str]
    empirical_method_hint: str
    limitations: List[str]


class ScenarioIndicatorOption(BaseModel):
    indicator_code: str
    title: str
    freq_code: str
    unit_symbol: str
    unit_family: Literal["rate_pct", "price_usd", "fx_inr_usd", "level_count"]
    source_scope: Literal["CORE_POSTGRES", "VERIFIED_MONTHLY_FRED", "NOT_ONBOARDED"]
    allowed_shock_units: List[ShockUnitType]
    latest_value: Optional[float] = None
    latest_period: Optional[str] = None
    observation_count: int = 0
    is_available: bool = True
    unavailable_reason: Optional[str] = None
    source_institution: Optional[str] = None
    dataset_code: Optional[str] = None
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    price_basis: Optional[str] = None
    vintage_tag: Optional[str] = None


class SavedScenarioItem(BaseModel):
    id: uuid.UUID
    scenario_name: str
    scenario_code: str
    category_label: str
    region_code: str
    created_at: str
    methodology_version: str
    shock_inputs: Dict[str, Any]
    primary_summary: Dict[str, Any]
    outcome_payload: Dict[str, Any]


class ScenarioDirectoryResponse(BaseModel):
    categories: List[ScenarioCategorySummary]
    templates: List[ScenarioTemplateItem]
    indicator_options: List[ScenarioIndicatorOption]
    saved_scenarios: List[SavedScenarioItem]
    data_disclaimer: str


class ScenarioEvaluateRequest(BaseModel):
    scenario_code: Optional[str] = Field(default=None, max_length=80)
    custom_driver_code: Optional[str] = Field(default=None, max_length=80)
    custom_target_code: Optional[str] = Field(default=None, max_length=80)
    secondary_target_codes: Optional[List[str]] = Field(default=None, max_length=4)
    shocks: Optional[List[ShockAssumptionItem]] = Field(default=None, max_length=4)
    selected_policy_codes: Optional[List[str]] = Field(default=None, max_length=7)
    region_code: str = Field(default="IND", max_length=24)
    frequency: Optional[Literal["A", "M"]] = None
    shock_value: float = Field(default=0.0)
    shock_unit: ShockUnitType = "%"
    shock_profile: ShockProfileType = "sustained"
    duration_periods: int = Field(default=4, ge=1, le=8)
    lag_periods: int = Field(default=0, ge=0, le=6)
    horizon_periods: int = Field(default=6, ge=2, le=8)
    scenario_name: Optional[str] = Field(default=None, max_length=160)


class ShockContributionBreakdown(BaseModel):
    driver_indicator_code: str
    driver_title: str
    driver_unit: str
    driver_baseline_value: Optional[float] = None
    driver_baseline_period: Optional[str] = None
    shock_value: float
    shock_unit: ShockUnitType
    effective_driver_delta: Optional[float] = None
    lag_periods: int = 0
    target_contribution_delta: Optional[float] = None
    lower_bound_95: Optional[float] = None
    upper_bound_95: Optional[float] = None
    slope_beta: Optional[float] = None
    r_squared: Optional[float] = None
    sample_size: int = 0
    status: str
    driver_observation_id: Optional[str] = None
    metadata: Optional[ProvenanceMetadataBadge] = None


class ScenarioTargetImpact(BaseModel):
    target_indicator_code: str
    target_title: str
    target_unit: str
    target_role: Literal["primary", "secondary"]
    status: Literal["COMPUTED", "SOURCE_NOT_ONBOARDED", "INSUFFICIENT_DATA", "INCOMPATIBLE_FREQUENCIES"]
    method_tier: str
    baseline_value: Optional[float] = None
    baseline_period: Optional[str] = None
    baseline_observation_id: Optional[str] = None
    effective_driver_delta: Optional[float] = None
    hypothetical_value: Optional[float] = None
    delta_in_target_units: Optional[float] = None
    delta_pct_of_baseline: Optional[float] = None
    confidence_level_pct: int = 95
    lower_bound_95: Optional[float] = None
    upper_bound_95: Optional[float] = None
    sample_size: int = 0
    aligned_start_period: Optional[str] = None
    aligned_end_period: Optional[str] = None
    pearson_r: Optional[float] = None
    r_squared: Optional[float] = None
    p_value: Optional[float] = None
    slope_beta: Optional[float] = None
    slope_std_err: Optional[float] = None
    diff_slope_beta: Optional[float] = None
    diff_r_squared: Optional[float] = None
    residual_ar1: Optional[float] = None
    channel_summary: str
    caveats: List[str]
    metadata: Optional[ProvenanceMetadataBadge] = None


class ScenarioTrajectoryPoint(BaseModel):
    step_index: int
    period_label: str
    shock_applied_driver_units: float
    baseline_value: float
    hypothetical_value: float
    delta: float
    lower_bound_95: float
    upper_bound_95: float
    is_shock_active: bool


class SensitivityCurvePoint(BaseModel):
    shock_value: float
    shock_label: str
    estimated_delta: float
    hypothetical_value: float
    lower_bound_95: float
    upper_bound_95: float


class TransmissionChannelNode(BaseModel):
    step_order: int
    node_label: str
    direction: Literal["up", "down", "ambiguous", "conditional"]
    channel_role: str
    evidence_type: EvidenceType = "ECONOMIC_THEORY"
    empirical_status: Literal["EMPIRICAL_COMPUTED", "UNAVAILABLE_MISSING_DATA", "THEORY_ONLY"] = "THEORY_ONLY"
    missing_indicators: List[str] = Field(default_factory=list)
    pearson_r: Optional[float] = None
    r_squared: Optional[float] = None
    sample_size: int = 0
    lag_periods: int = 0
    empirical_link_note: str
    non_causality_note: str = "Correlation and lagged regression describe historical co-movement only; they do not prove causation."


class SectoralExposureItem(BaseModel):
    sector_code: str
    sector_label: str
    data_coverage_level: Literal["OFFICIAL_AGGREGATE_EMPIRICAL", "AGGREGATE_PROXY_ONLY", "QUALITATIVE_MECHANISM_ONLY"]
    indicator_code: Optional[str] = None
    indicator_title: Optional[str] = None
    unit_symbol: Optional[str] = None
    baseline_value: Optional[float] = None
    baseline_period: Optional[str] = None
    hypothetical_value: Optional[float] = None
    delta_in_units: Optional[float] = None
    lower_bound_95: Optional[float] = None
    upper_bound_95: Optional[float] = None
    exposure_direction: Literal["adverse", "favorable", "mixed", "uncertain"]
    mechanism_note: str
    limitation_note: str
    metadata: Optional[ProvenanceMetadataBadge] = None


class PolicyOptionAssessment(BaseModel):
    policy_code: str
    policy_name: str
    policy_category: str
    is_selected: bool = False
    intended_objective: str
    transmission_mechanisms: List[str]
    potential_benefits: List[str]
    potential_costs: List[str]
    fiscal_implications: str
    distributional_implications: str
    implementation_challenges: str
    short_vs_long_term_tradeoffs: str
    evidence_availability: Literal["EMPIRICAL_PROXY_AVAILABLE", "PARTIAL_OFFICIAL_DATA", "QUALITATIVE_ONLY_MISSING_DATA"]
    evidence_indicator_code: Optional[str] = None
    conditional_quantitative_note: str
    uncertainty_level: Literal["High", "Moderate-High", "Moderate"]
    uncertainty_note: str
    non_ranking_notice: str = "No automatic ranking: suitability depends strictly on policy priorities, fiscal space, and distributional preferences."


class HistoricalEpisodeMetric(BaseModel):
    indicator_code: str
    indicator_title: str
    unit: str
    frequency: str
    period_span: str
    start_value: Optional[float] = None
    peak_or_trough_value: Optional[float] = None
    end_value: Optional[float] = None
    period_change: Optional[float] = None
    base_year_or_price_basis: str
    methodology: str
    data_vintage: str


class HistoricalEpisodeComparison(BaseModel):
    event_code: str
    title: str
    period_label: str
    description: str
    relevance_score_note: str
    observed_metrics: List[HistoricalEpisodeMetric]
    comparable_conditions: List[str]
    important_differences: List[str]
    data_gaps: List[str]
    methodological_limitations: str


class ScenarioExplanationPanel(BaseModel):
    what_changed: str
    economic_mechanism: str
    empirical_finding: str
    methodological_basis: str
    historical_vs_hypothetical_boundary: str
    confidence_and_caveats: str
    non_causality_notice: str


class TraceableNumberRecord(BaseModel):
    metric_label: str
    value_display: str
    classification: InputRoleType
    source_or_method: str
    period_and_unit: str


class ResearchBriefSection(BaseModel):
    section_number: int
    section_title: str
    content: str
    bullet_points: List[str] = Field(default_factory=list)


class ResearchBriefResponse(BaseModel):
    brief_title: str
    generated_at: str
    methodology_version: str
    scenario_title: str
    sections: List[ResearchBriefSection]
    traceable_numbers: List[TraceableNumberRecord]
    disclaimer: str


class ScenarioEvaluateResponse(BaseModel):
    simulation_id: Optional[uuid.UUID] = None
    scenario_code: str
    title: str
    category_code: str
    category_label: str
    region_code: str
    frequency: str
    status: Literal["COMPUTED", "SOURCE_NOT_ONBOARDED", "INSUFFICIENT_DATA", "INCOMPATIBLE_FREQUENCIES"]
    computed: bool
    is_multi_shock: bool = False
    driver_indicator_code: str
    driver_title: str
    driver_unit: str
    driver_baseline_value: Optional[float] = None
    driver_baseline_period: Optional[str] = None
    driver_hypothetical_value: Optional[float] = None
    driver_effective_delta: Optional[float] = None
    driver_observation_id: Optional[str] = None
    shock_input: Dict[str, Any]
    shock_breakdown: List[ShockContributionBreakdown] = Field(default_factory=list)
    input_classifications: List[InputClassificationEntry] = Field(default_factory=list)
    missing_sources: List[str]
    primary_impact: ScenarioTargetImpact
    secondary_impacts: List[ScenarioTargetImpact]
    trajectory: List[ScenarioTrajectoryPoint]
    sensitivity_curve: List[SensitivityCurvePoint]
    transmission_pathway: List[TransmissionChannelNode]
    sectoral_impacts: List[SectoralExposureItem] = Field(default_factory=list)
    policy_arena: List[PolicyOptionAssessment] = Field(default_factory=list)
    historical_reality_check: List[HistoricalEpisodeComparison] = Field(default_factory=list)
    explanation: ScenarioExplanationPanel
    assumptions: List[str]
    limitations: List[str]
    methodology_version: str
    ml_status_note: str
    data_distinction: str
    created_at: Optional[str] = None


class ScenarioRenameRequest(BaseModel):
    scenario_name: str = Field(min_length=2, max_length=160)


class ScenarioCompareRequest(BaseModel):
    scenario_a: ScenarioEvaluateRequest
    scenario_b: ScenarioEvaluateRequest


class ScenarioCompareResponse(BaseModel):
    scenario_a: ScenarioEvaluateResponse
    scenario_b: ScenarioEvaluateResponse
    comparison_notes: List[str]
    comparable_targets: List[Dict[str, Any]]
    dimension_matrix: List[Dict[str, Any]] = Field(default_factory=list)
