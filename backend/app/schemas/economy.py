"""Pydantic schemas for Public Economic Data APIs (/api/v1/economy)."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional
import uuid

from pydantic import BaseModel


class PublicObservationPoint(BaseModel):
    observation_id: uuid.UUID
    reference_period_label: str
    period_start_date: date
    period_end_date: date
    original_value: Optional[Decimal] = None
    original_unit_code: str
    normalized_value: Optional[Decimal] = None
    normalized_unit_code: str
    is_missing: bool
    is_outlier_flagged: bool
    is_ytd_cumulative: bool
    validation_status: str
    data_status: str
    is_derived: bool = False
    yoy_abs_change: Optional[Decimal] = None
    yoy_pct_change: Optional[Decimal] = None
    yoy_base_observation_id: Optional[uuid.UUID] = None
    qoq_abs_change: Optional[Decimal] = None
    qoq_pct_change: Optional[Decimal] = None
    qoq_base_observation_id: Optional[uuid.UUID] = None
    vintage_tag: str
    vintage_date: date
    revision_status: str
    derivation_note: Optional[str] = None


class PublicIndicatorSummary(BaseModel):
    indicator_code: str
    title: str
    short_label: str
    domain_category: str
    priority_tier: str
    canonical_unit_code: str
    canonical_unit_symbol: str
    frequency_code: str
    frequency_name: str
    institution_code: str
    institution_name: str
    dataset_code: str
    dataset_name: str
    description: str
    data_available: bool
    availability_message: str
    latest_region_code: Optional[str] = None
    latest_period_label: Optional[str] = None
    latest_original_value: Optional[Decimal] = None
    latest_original_unit_code: Optional[str] = None
    latest_normalized_value: Optional[Decimal] = None
    latest_normalized_unit_code: Optional[str] = None
    latest_yoy_delta: Optional[Decimal] = None
    latest_vintage_tag: Optional[str] = None
    latest_base_year: Optional[str] = None
    latest_methodology_code: Optional[str] = None
    latest_data_status: Optional[str] = None
    availability_status: str = "AWAITING_OFFICIAL_DATA"
    geographic_scope: str = "national"
    quarantined_count: int = 0
    missing_period_count: int = 0
    is_missing_latest: bool = False
    sparkline: Optional[List[float]] = None


class PaginatedPublicIndicatorsResponse(BaseModel):
    items: List[PublicIndicatorSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class PublicMethodologySummary(BaseModel):
    methodology_code: str
    base_year: Optional[str] = None
    price_basis: str
    calendar_system: str
    methodology_summary: str


class PublicIndicatorDetailResponse(BaseModel):
    indicator: PublicIndicatorSummary
    methodologies: List[PublicMethodologySummary]
    available_regions: List[str]
    limitations: List[str]


class PublicSeriesSegmentResponse(BaseModel):
    indicator_code: str
    indicator_title: str
    domain_category: str
    region_code: str
    region_name: str
    frequency_code: str
    frequency_name: str
    methodology_code: str
    base_year: Optional[str] = None
    price_basis: str
    calendar_system: str
    institution_code: str
    institution_name: str
    dataset_code: str
    canonical_unit_code: str
    canonical_unit_symbol: str
    missing_period_count: int
    coverage_start: Optional[date] = None
    coverage_end: Optional[date] = None
    limitations: List[str]
    observations: List[PublicObservationPoint]


class PaginatedPublicObservationsResponse(BaseModel):
    indicator_code: str
    region_code: str
    total_segments: int
    page: int
    page_size: int
    total_observations: int
    total_pages: int
    availability_message: Optional[str] = None
    segments: List[PublicSeriesSegmentResponse]


class PublicTrendResponse(BaseModel):
    indicator_code: str
    region_code: str
    data_available: bool
    availability_message: str
    segments: List[PublicSeriesSegmentResponse]


class PublicCompareResponse(BaseModel):
    compatible: bool
    shared_frequency: Optional[str] = None
    shared_base_year: Optional[str] = None
    limitations: List[str]
    segments: List[PublicSeriesSegmentResponse]


class PublicRelationshipSeriesMeta(BaseModel):
    indicator_code: str
    title: str
    short_label: str
    domain_category: str
    geographic_scope: str
    region_code: str
    region_name: str
    unit_code: str
    unit_symbol: str
    freq_code: str
    frequency_name: str
    institution_code: str
    institution_name: str
    dataset_code: str
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    price_basis: Optional[str] = None
    latest_period_label: Optional[str] = None
    latest_value: Optional[float] = None
    publication_date: Optional[date] = None
    vintage_tag: Optional[str] = None
    validation_status: Optional[str] = None
    availability_status: str
    quarantined_count: int = 0
    missing_period_count: int = 0
    latest_observation_id: Optional[str] = None


class PublicAlignedPoint(BaseModel):
    period_label: str
    period_start_date: date
    period_end_date: date
    value_a: Optional[float] = None
    value_b: Optional[float] = None
    index_a: Optional[float] = None
    index_b: Optional[float] = None
    yoy_a: Optional[float] = None
    yoy_b: Optional[float] = None
    obs_id_a: Optional[str] = None
    obs_id_b: Optional[str] = None
    is_missing_a: bool = False
    is_missing_b: bool = False


class PublicHistoricalSpotlight(BaseModel):
    period_label: str
    value_a: Optional[float] = None
    value_b: Optional[float] = None
    index_a: Optional[float] = None
    index_b: Optional[float] = None
    note: str


class PublicLagCorrelationPoint(BaseModel):
    lag_periods: int
    lag_label: str
    sample_size: int
    pearson_r: Optional[float] = None
    p_value: Optional[float] = None
    available: bool
    note: str


class PublicRollingCorrelationPoint(BaseModel):
    period_label: str
    rolling_r: float
    window_n: int


class PublicRelationshipInterpretation(BaseModel):
    observed_facts: List[str]
    possible_mechanisms: List[str]
    causal_evidence_required: List[str]
    summary_a: Optional[str] = None
    summary_b: Optional[str] = None
    co_movement_summary: Optional[str] = None
    divergence_summary: Optional[str] = None
    unusual_periods: List[str] = []
    interpretation_limitations: List[str] = []


class PublicRelationshipResponse(BaseModel):
    status: str
    region_code: str
    region_name: str
    indicator_a: PublicRelationshipSeriesMeta
    indicator_b: PublicRelationshipSeriesMeta
    units_differ: bool
    frequencies_compatible: bool
    shared_frequency: Optional[str] = None
    can_compute_correlation: bool
    insufficiency_reason: Optional[str] = None
    sample_size: int
    common_start_period: Optional[str] = None
    common_end_period: Optional[str] = None
    pearson_r: Optional[float] = None
    pearson_p_value: Optional[float] = None
    spearman_rho: Optional[float] = None
    spearman_p_value: Optional[float] = None
    significance_reliable: bool = False
    significance_note: Optional[str] = None
    trend_direction: str
    relationship_strength: str
    same_direction_pct: Optional[float] = None
    lagged_correlations: List[PublicLagCorrelationPoint] = []
    rolling_window_size: Optional[int] = None
    rolling_correlations: List[PublicRollingCorrelationPoint] = []
    rolling_insufficiency_reason: Optional[str] = None
    index_methodology_note: str
    causality_disclaimer: str
    aligned_points: List[PublicAlignedPoint]
    historical_spotlights: List[PublicHistoricalSpotlight]
    interpretation: PublicRelationshipInterpretation
    limitations: List[str]


class PublicLevelRegionEntry(BaseModel):
    region_code: str
    region_name: str
    region_level: str
    status: str  # "AVAILABLE" | "AWAITING_OFFICIAL_DATA" | "QUARANTINED" | "INCOMPATIBLE"
    observation_count: int
    unit_symbol: Optional[str] = None
    freq_code: Optional[str] = None
    frequency_name: Optional[str] = None
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    price_basis: Optional[str] = None
    earliest_period: Optional[str] = None
    latest_period: Optional[str] = None
    latest_value: Optional[float] = None
    period_change: Optional[float] = None
    quarantined_count: int = 0
    latest_observation_id: Optional[str] = None
    unavailable_reason: Optional[str] = None


class PublicLevelTimelineRow(BaseModel):
    period_label: str
    period_start_date: date
    period_end_date: date
    values: Dict[str, Optional[float]]
    indexed_values: Dict[str, Optional[float]]


class PublicLevelComparisonResponse(BaseModel):
    status: str  # "AVAILABLE" | "PARTIAL" | "INSUFFICIENT_DATA" | "INCOMPATIBLE"
    indicator_code: str
    indicator_title: str
    short_label: str
    unit_code: str
    unit_symbol: str
    institution_name: str
    dataset_code: str
    shared_frequency: Optional[str] = None
    shared_frequency_name: Optional[str] = None
    shared_base_year: Optional[str] = None
    shared_price_basis: Optional[str] = None
    index_methodology_note: str
    regions: List[PublicLevelRegionEntry]
    timeline: List[PublicLevelTimelineRow]
    summary_facts: List[str]
    limitations: List[str]


class PublicGdpBenchmarkPair(BaseModel):
    period_label: str
    india_value: Optional[Decimal] = None
    benchmark_value: Optional[Decimal] = None
    unit_code: str
    methodology_code: str


class PublicGdpAnalysisResponse(BaseModel):
    region_code: str
    nominal_gdp: Optional[PublicSeriesSegmentResponse] = None
    real_gdp_2015: Optional[PublicSeriesSegmentResponse] = None
    real_gdp_growth: Optional[PublicSeriesSegmentResponse] = None
    gdp_per_capita: Optional[PublicSeriesSegmentResponse] = None
    india_vs_world_nominal: List[PublicGdpBenchmarkPair]
    india_vs_usa_nominal: List[PublicGdpBenchmarkPair]
    quarantined_notices: List[str]
    limitations: List[str]


class PublicInflationRegimePoint(BaseModel):
    period_label: str
    cpi_inflation_pct: Optional[Decimal] = None
    pp_change: Optional[Decimal] = None
    direction: str
    observation_id: uuid.UUID


class PublicInflationAnalysisResponse(BaseModel):
    region_code: str
    headline_series: Optional[PublicSeriesSegmentResponse] = None
    regime_timeline: List[PublicInflationRegimePoint]
    latest_rate_pct: Optional[Decimal] = None
    latest_direction: str
    historical_min_pct: Optional[Decimal] = None
    historical_max_pct: Optional[Decimal] = None
    category_breakdown_available: bool
    missing_categories: List[str]
    limitations: List[str]


class PublicPopulationAnalysisResponse(BaseModel):
    region_code: str
    population_series: Optional[PublicSeriesSegmentResponse] = None
    limitations: List[str]


class PublicRegionalSummaryItem(BaseModel):
    region_code: str
    region_name: str
    region_level: str
    iso_code: Optional[str] = None
    lgd_code: Optional[str] = None
    valid_from: date
    observation_count: int
    status: str
    latest_metrics: List[Dict[str, Any]]
    coverage_classification: str = "OFFICIAL_EXISTS_AWAITING_INGESTION"
    quarantined_count: int = 0
    missing_official_count: int = 0
    quarantined_periods: List[Dict[str, Any]] = []
    domain_coverage: List[Dict[str, Any]] = []


class PublicRegionalAnalysisResponse(BaseModel):
    status: str
    state_observations_available: int
    subnational_regions: List[PublicRegionalSummaryItem]
    country_benchmarks: List[PublicRegionalSummaryItem]
    message: str
    limitations: List[str]


class PublicTransmissionPairPoint(BaseModel):
    period_label: str
    source_value: Optional[Decimal] = None
    target_value: Optional[Decimal] = None
    source_observation_id: str
    target_observation_id: str


class PublicTransmissionChannelItem(BaseModel):
    channel_code: str
    title: str
    region_code: str
    source_indicator_code: str
    source_label: str
    target_indicator_code: str
    target_label: str
    lag_periods: int
    evidence_status: str
    sample_size: int
    window_start_date: Optional[date] = None
    window_end_date: Optional[date] = None
    observed_relationship: Optional[str] = None
    economic_theory: str
    statistical_association: Dict[str, Any]
    model_based_estimate: Optional[str] = None
    causal_evidence: str
    causal_disclaimer: str
    paired_observations: List[PublicTransmissionPairPoint]
    missing_indicators: List[str]
    limitations_and_alternatives: List[str]
    citations: List[str]


class PublicTransmissionResponse(BaseModel):
    region_code: str
    channels: List[PublicTransmissionChannelItem]


class PublicClaimEvidencePoint(BaseModel):
    period_label: str
    value: Decimal
    unit_code: str
    observation_id: str
    vintage_tag: str
    unit_symbol: str = ""
    methodology_code: str = ""
    base_year: Optional[str] = None
    vintage_date: Optional[str] = None
    revision_status: Optional[str] = None
    publication_date: Optional[str] = None
    historical_revision_count: int = 0
    dataset_code: str = ""
    institution_name: str = ""
    raw_source_url: Optional[str] = None
    raw_payload_sha256: Optional[str] = None
    retrieved_at: Optional[str] = None


class PublicClaimVerificationResponse(BaseModel):
    claim_id: Optional[uuid.UUID] = None
    claim_code: str
    claim_text: str
    indicator_code: Optional[str] = None
    indicator_title: Optional[str] = None
    region_code: str
    requested_years: int
    verdict_status: str
    classification_label: str
    verdict_summary: str
    supporting_evidence: List[str]
    contradicting_evidence: List[str]
    data_limitations: List[str]
    source_references: List[str]
    observations_examined: List[PublicClaimEvidencePoint]
    verification_outcome: str = "INSUFFICIENT_EVIDENCE"
    verification_outcome_label: str = "INSUFFICIENT EVIDENCE"
    claim_category: str = "directional"
    claim_category_label: str = "Directional Trend Claim"
    domain: str = "Macroeconomic Analysis"
    parsed_comparison_indicator_code: Optional[str] = None
    parsed_comparison_region_code: Optional[str] = None
    parsed_start_period: Optional[str] = None
    parsed_end_period: Optional[str] = None
    expected_direction: str = "unspecified"
    threshold_min: Optional[Decimal] = None
    threshold_max: Optional[Decimal] = None
    unit_code: Optional[str] = None
    unit_symbol: Optional[str] = None
    change_unit_label: str = "units"
    methodology_code: Optional[str] = None
    base_year: Optional[str] = None
    frequency_code: Optional[str] = None
    overall_change: Optional[Decimal] = None
    overall_pct_change: Optional[Decimal] = None
    increases_count: int = 0
    decreases_count: int = 0
    unchanged_count: int = 0
    missing_periods_count: int = 0
    quarantined_periods_count: int = 0
    period_rows: List[Dict[str, Any]] = []
    comparison_series: List[Dict[str, Any]] = []
    distribution_rows: List[Dict[str, Any]] = []
    chart_type: str = "trend"
    conclusions_supported: List[str] = []
    conclusions_not_supported: List[str] = []
    methodology_and_assumptions: List[str] = []
    compatibility_checks: List[str] = []
    clarification_prompt: Optional[str] = None
    provenance_summary: Dict[str, Any] = {}


class PublicSourceDatasetItem(BaseModel):
    dataset_code: str
    official_name: str
    institution_code: str
    institution_name: str
    jurisdiction: str
    license_type: str
    priority_tier: str
    redistribution_status: str
    expected_update_cadence: str
    is_active: bool
    source_portal_url: str
    latest_vintage_tag: Optional[str] = None
    latest_vintage_date: Optional[date] = None
    observation_count: int


class PublicSourcesResponse(BaseModel):
    institutions_count: int
    datasets_count: int
    datasets: List[PublicSourceDatasetItem]


class PublicValidationOutcomeSummary(BaseModel):
    rule_code: str
    severity: str
    outcome: str
    review_decision: Optional[str] = None
    diagnostic_detail: str


class PublicProvenanceResponse(BaseModel):
    observation_id: str
    institution_code: str
    institution_name: str
    dataset_code: str
    dataset_name: str
    redistribution_status: str
    raw_source_url: str
    raw_payload_sha256: str
    archive_checksum_verified: Optional[bool] = None
    retrieved_at: str
    validated_at: str
    validation_status: str
    validation_results: List[PublicValidationOutcomeSummary]
    indicator_code: str
    indicator_title: str
    region_code: str
    region_name: str
    frequency_code: str
    period_start_date: str
    period_end_date: str
    reference_period_label: str
    original_value: Optional[str] = None
    original_unit_code: str
    normalized_value: Optional[str] = None
    normalized_unit_code: str
    is_missing: bool
    is_outlier_flagged: bool
    methodology_code: str
    base_year: Optional[str] = None
    price_basis: str
    calendar_system: str
    vintage_tag: str
    vintage_date: str
    revision_status: str
    publication_date: Optional[str] = None
    is_latest_for_period: bool


# --- Master Transmission & Relationships Intelligence Explorer Schemas ---


class PublicTransmissionCatalogIndicator(BaseModel):
    indicator_code: str
    title: str
    short_label: str
    domain_category: str
    source_layer: str  # "CORE_POSTGRES" | "OFFICIAL_MONTHLY_PROVIDER"
    unit_code: str
    unit_symbol: str
    freq_code: str
    frequency_name: str
    institution_name: str
    dataset_code: str
    base_year: Optional[str] = None
    alignment_note: Optional[str] = None
    observation_count: int = 0
    earliest_period: Optional[str] = None
    latest_period: Optional[str] = None


class PublicTransmissionTemplateItem(BaseModel):
    template_code: str
    title: str
    category: str
    indicator_a: str
    indicator_b: str
    default_region: str
    default_frequency: str
    default_transform_a: str
    default_transform_b: str
    default_lag: int
    expected_direction: str  # "positive" | "negative" | "mixed"
    economic_theory: str
    expected_mechanism: str
    confounding_variables: List[str]
    limitations: List[str]
    missing_domestic_note: Optional[str] = None


class PublicTransmissionCatalogResponse(BaseModel):
    indicators: List[PublicTransmissionCatalogIndicator]
    templates: List[PublicTransmissionTemplateItem]


class PublicTransmissionSeriesInfo(BaseModel):
    indicator_code: str
    title: str
    short_label: str
    source_layer: str
    institution_name: str
    dataset_code: str
    unit_code: str
    unit_symbol: str
    freq_code: str
    frequency_name: str
    transform_applied: str
    transform_label: str
    base_year: Optional[str] = None
    methodology_code: Optional[str] = None
    alignment_convention: str
    total_raw_observations: int
    earliest_period: Optional[str] = None
    latest_period: Optional[str] = None
    retrieved_at: Optional[str] = None


class PublicTransmissionChartPoint(BaseModel):
    period_label: str
    period_start_date: date
    period_end_date: date
    raw_a: Optional[float] = None
    raw_b: Optional[float] = None
    value_a: Optional[float] = None
    value_b: Optional[float] = None
    index_a: Optional[float] = None
    index_b: Optional[float] = None
    is_missing_a: bool = False
    is_missing_b: bool = False


class PublicRegressionDiagnostics(BaseModel):
    computed: bool
    ols_appropriate: bool
    appropriateness_note: str
    slope_beta: Optional[float] = None
    intercept_alpha: Optional[float] = None
    r_squared: Optional[float] = None
    slope_std_err: Optional[float] = None
    t_stat: Optional[float] = None
    residual_std_err: Optional[float] = None
    line_points: List[Dict[str, float]] = []
    ar1_a: Optional[float] = None
    ar1_b: Optional[float] = None
    residual_ar1: Optional[float] = None
    spurious_regression_risk: bool = False
    stationarity_note: str


class PublicStructuralBreakSummary(BaseModel):
    tested: bool
    split_period: Optional[str] = None
    early_window: Optional[str] = None
    early_n: int = 0
    early_r: Optional[float] = None
    late_window: Optional[str] = None
    late_n: int = 0
    late_r: Optional[float] = None
    summary: str


class PublicHistoricalEventMatch(BaseModel):
    event_code: str
    title: str
    date_window: str
    description: str
    periods_matched: int
    avg_value_a: Optional[float] = None
    avg_value_b: Optional[float] = None
    peak_or_trough_note: str


class PublicTransmissionAnalyzeResponse(BaseModel):
    status: str  # "AVAILABLE" | "INCOMPATIBLE_FREQUENCIES" | "INSUFFICIENT_DATA"
    region_code: str
    region_name: str
    template_code: Optional[str] = None
    selected_lag: int
    series_a: PublicTransmissionSeriesInfo
    series_b: PublicTransmissionSeriesInfo
    units_differ: bool
    frequencies_compatible: bool
    shared_frequency: Optional[str] = None
    alignment_methodology: str
    insufficiency_reason: Optional[str] = None
    sample_size: int
    common_start_period: Optional[str] = None
    common_end_period: Optional[str] = None
    pearson_r: Optional[float] = None
    pearson_p_value: Optional[float] = None
    pearson_ci_95_low: Optional[float] = None
    pearson_ci_95_high: Optional[float] = None
    spearman_rho: Optional[float] = None
    spearman_p_value: Optional[float] = None
    significance_reliable: bool = False
    direction: str
    strength: str
    plain_english_summary: str
    causality_disclaimer: str
    regression: PublicRegressionDiagnostics
    structural_break: PublicStructuralBreakSummary
    cross_correlations: List[PublicLagCorrelationPoint] = []
    rolling_window_size: Optional[int] = None
    rolling_correlations: List[PublicRollingCorrelationPoint] = []
    rolling_insufficiency_reason: Optional[str] = None
    timeline: List[PublicTransmissionChartPoint] = []
    historical_events: List[PublicHistoricalEventMatch] = []
    theory_vs_observed: Dict[str, Any]
    limitations: List[str]


class PublicHotspotItem(BaseModel):
    hotspot_id: str
    region_code: str
    district_hint: str
    name: str
    lat: float
    lon: float
    category: str
    factual_description: str
    economic_significance: str
    supporting_source: str
    reference_period: str
    classification: str
    quantitative_status: str
    quantitative_note: str


class PublicHotspotListResponse(BaseModel):
    region_code: str
    total_hotspots: int
    categories: List[str]
    hotspots: List[PublicHotspotItem]
    methodology_note: str


class PublicStateProfileResponse(BaseModel):
    region_code: str
    region_name: str
    region_level: str
    lgd_code: Optional[str] = None
    valid_from: Optional[str] = None
    coverage_classification: str
    observation_count: int
    quarantined_count: int = 0
    quarantined_periods: List[Dict[str, Any]] = []
    hotspots: List[PublicHotspotItem] = []
    timelines: List[Dict[str, Any]] = []
    peer_benchmarks: List[Dict[str, Any]] = []
    national_growth_reference: Optional[Dict[str, Any]] = None
    availability_matrix: List[Dict[str, Any]] = []
    discovery_prompts: List[Dict[str, str]] = []
    district_data_status: Dict[str, Any]


class PublicDistrictProfileResponse(BaseModel):
    region_code: str
    state_name: str
    district_name: str
    quantitative_observations_count: int
    status: str
    matched_hotspots: List[PublicHotspotItem] = []
    district_dimensions: List[Dict[str, str]] = []
    strict_non_substitution_notice: str
