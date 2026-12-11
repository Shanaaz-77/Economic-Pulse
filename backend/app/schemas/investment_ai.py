"""
AI Investment Intelligence Schemas.
Defines structured data contracts for asset-specific AI investigation,
scenario analysis, simulation calculations, and epistemic AI transparency.
"""

from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class InvestmentContextItem(BaseModel):
    factor_name: str
    current_state: str
    relationship_to_asset: str
    impact_direction: str  # "Tailwind", "Headwind", "Neutral"

class PositiveDriver(BaseModel):
    factor: str
    what_it_is: str
    why_it_matters: str
    how_it_influences: str
    evidence_status: str  # "Observed", "Inferred", "Hypothetical"

class DownsideRisk(BaseModel):
    risk_factor: str
    transmission_mechanism: str
    severity: str  # "High", "Moderate", "Low"
    mitigating_buffer: str

class InvestmentScenario(BaseModel):
    scenario_type: str  # "optimistic", "base", "adverse"
    title: str
    description: str
    assumptions: List[str]
    relevant_variables: List[str]
    directional_impact: str
    assumed_return_percent: float
    risk_level: str  # "Low", "Moderate", "High", "Very High"
    factors_to_monitor: List[str]
    plausibility_explanation: str

class SimulationOutcome(BaseModel):
    scenario_type: str
    title: str
    assumed_return_percent: float
    initial_investment: float
    duration_years: int
    ending_value: float
    total_gain_loss: float
    percent_change: float
    cagr_percent: float
    directional_badge: str

class SimulationRequest(BaseModel):
    amount: float = Field(10000.0, description="Initial investment in INR (₹)")
    horizon_years: int = Field(1, description="Investment horizon in years (1, 3, 5)")
    custom_optimistic_return: Optional[float] = None
    custom_base_return: Optional[float] = None
    custom_adverse_return: Optional[float] = None

class SimulationResponse(BaseModel):
    instrument_id: str
    instrument_name: str
    initial_investment: float
    horizon_years: int
    outcomes: List[SimulationOutcome]
    formula_used: str
    disclaimer: str

class AITransparencyMetadata(BaseModel):
    engine_name: str
    engine_type: str
    llm_integration_status: str
    data_considered: List[str]
    variables_examined: List[str]
    analytical_methods: List[str]
    important_assumptions: List[str]
    missing_information: List[str]
    confidence_limitations: str
    live_data_available: bool

class AIInvestigationReport(BaseModel):
    executive_summary: str
    current_asset_conditions: str
    macro_environment: str
    positive_drivers_summary: str
    downside_risks_summary: str
    historical_behaviour: str
    scenario_analysis_summary: str
    risk_considerations: str
    factors_to_monitor: str
    methodology_and_limitations: str
    data_sources: List[str]

class AIInvestmentInvestigationResponse(BaseModel):
    instrument_id: str
    instrument_name: str
    ticker: str
    category: str
    current_price: Optional[float] = None
    previous_close: Optional[float] = None
    unit: str
    change_percent: Optional[float] = None
    change_points: Optional[float] = None
    analysis_timestamp: str
    observation_timestamp: Optional[str] = None
    freshness_status: Optional[str] = None
    data_source: str
    data_status: str
    volatility_annualized: float
    volatility_regime: str
    investment_context: List[InvestmentContextItem]
    positive_drivers: List[PositiveDriver]
    downside_risks: List[DownsideRisk]
    scenarios: List[InvestmentScenario]
    default_simulation: List[SimulationOutcome]
    report: AIInvestigationReport
    transparency: AITransparencyMetadata
    educational_disclaimer: str
