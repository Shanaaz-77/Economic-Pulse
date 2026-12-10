from enum import Enum
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class DataStatus(str, Enum):
    LIVE = "LIVE DATA"
    DELAYED = "DELAYED DATA"
    HISTORICAL = "HISTORICAL DATA"
    STALE = "STALE DATA"
    UNAVAILABLE = "SOURCE UNAVAILABLE"
    DEMO = "DEMO DATA"


class FreshnessStatus(str, Enum):
    LIVE = "LIVE"
    DELAYED = "DELAYED"
    HISTORICAL = "HISTORICAL"
    STALE = "STALE"
    UNAVAILABLE = "UNAVAILABLE"
    DEMO = "DEMO"


class TimeFrame(str, Enum):
    INTRADAY = "intraday"
    D1 = "1d"
    W1 = "1w"
    M1 = "1m"
    M3 = "3m"
    M6 = "6m"
    Y1 = "1y"
    Y5 = "5y"


class DirectionEnum(str, Enum):
    UP = "up"
    DOWN = "down"
    FLAT = "flat"


class HistoricalPoint(BaseModel):
    period: str
    value: float
    date: Optional[str] = None
    volume: Optional[float] = None


class MarketFreshnessMetadata(BaseModel):
    source_id: str
    provider_name: str
    rate_type: str
    observation_timestamp: Optional[str] = None
    previous_observation_date: Optional[str] = None
    retrieved_at: Optional[str] = None
    frequency: str
    unit: str
    refresh_interval_seconds: int
    license_status: str
    access_requirement: Optional[str] = None
    freshness_status: FreshnessStatus
    freshness_note: str


class ValuationMetrics(BaseModel):
    pe_ratio: Optional[float] = None
    pb_ratio: Optional[float] = None
    dividend_yield: Optional[float] = None
    high_52w: Optional[float] = None
    low_52w: Optional[float] = None
    volume: Optional[str] = None
    turnover: Optional[str] = None
    yield_to_maturity: Optional[float] = None
    coupon: Optional[str] = None
    maturity_date: Optional[str] = None


class Layer2Analysis(BaseModel):
    what_is_happening: str
    what_it_measures: str
    why_it_matters: str
    contributing_factors: List[str]
    transmission_channels: List[str]
    historical_evidence: List[str]
    potential_implications: List[str]


class Layer3Technical(BaseModel):
    data_sources: List[str]
    data_frequency: str
    historical_coverage: str
    methodology: str
    statistical_limitations: List[str]
    model_specifications: Optional[str] = None
    uncertainty_and_reliability: str
    epistemic_status: str


class MarketInstrument(BaseModel):
    id: str
    name: str
    ticker: str
    category: str
    current_price: Optional[float] = None
    previous_close: Optional[float] = None
    unit: Optional[str] = ""
    change_points: Optional[float] = None
    change_percent: Optional[float] = None
    direction: DirectionEnum = DirectionEnum.FLAT
    last_updated: Optional[str] = None
    data_source: str
    data_status: DataStatus
    data_status_label: str
    freshness: MarketFreshnessMetadata
    secondary_reference: Optional[Dict[str, Any]] = None
    macro_link: str
    valuation: ValuationMetrics
    layer2: Layer2Analysis
    layer3: Layer3Technical
    historical: Optional[List[HistoricalPoint]] = None


class GlobalBenchmark(BaseModel):
    name: str
    value: Optional[str] = None
    change: Optional[str] = None
    region: str
    source: str
    observation_date: Optional[str] = None
    retrieved_at: Optional[str] = None
    freshness_status: str
    license_note: Optional[str] = None
    pe: Optional[str] = None


class MarketsOverviewResponse(BaseModel):
    timestamp: str
    status: str
    data_disclaimer: str
    freshness_summary: Dict[str, int]
    instruments: List[MarketInstrument]
    global_benchmarks: List[GlobalBenchmark]


class HistoryResponse(BaseModel):
    instrument_id: str
    instrument_name: str
    ticker: str
    timeframe: str
    unit: str
    data_status: DataStatus
    data_status_label: str
    data_source: str
    last_updated: Optional[str] = None
    freshness: MarketFreshnessMetadata
    unavailable_reason: Optional[str] = None
    points_count: int
    history: List[HistoricalPoint]


class ComparisonSeries(BaseModel):
    instrument_id: str
    name: str
    ticker: str
    unit: str
    color: str
    base_value: float
    latest_value: float
    percent_change_over_period: float
    observation_start: Optional[str] = None
    observation_end: Optional[str] = None


class CompareResponse(BaseModel):
    timeframe: str
    compatible: bool = True
    instruments: List[str]
    series: List[ComparisonSeries]
    combined_timeline: List[Dict[str, Any]]
    correlation: Optional[Dict[str, Any]] = None
    unavailable_instruments: List[Dict[str, str]] = []
    methodology_note: str


class EconomicTransmissionChannel(BaseModel):
    id: str
    title: str
    chain_summary: str
    trigger_asset: str
    target_variable: str
    stages: List[Dict[str, str]]
    mechanism_type: str
    theoretical_foundation: str
    empirical_caveats: str
    key_indicators: List[str]


class MarketIntelligenceItem(BaseModel):
    category: str
    title: str
    primary_instruments: List[str]
    macro_relevance: str
    current_regime: str
    key_risks: List[str]
    policy_sensitivity: str
