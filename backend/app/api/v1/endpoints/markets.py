"""
Financial Markets API Routes (v1).
Exposes REST endpoints for institutional market data, time-series history,
cross-asset normalized comparison, transmission mechanisms, and intelligence dossiers.
"""

from typing import List, Optional
from fastapi import APIRouter, Depends, Query, Path, HTTPException
from sqlalchemy.orm import Session

from app.core.permissions import AuthenticatedPrincipal, Permission, require_permission
from app.db.session import get_db

from app.schemas.markets import (
    MarketsOverviewResponse,
    MarketInstrument,
    HistoryResponse,
    CompareResponse,
    EconomicTransmissionChannel,
    MarketIntelligenceItem
)
from app.schemas.investment_ai import (
    AIInvestmentInvestigationResponse,
    SimulationRequest,
    SimulationResponse
)
from app.services.market_service import MarketService
from app.services.ai_investment_service import AIInvestmentService

router = APIRouter()

@router.get(
    "/overview",
    response_model=MarketsOverviewResponse,
    summary="Get Financial Markets Overview",
    description="Returns headline financial market instruments (NIFTY 50, SENSEX, Bank NIFTY, USD/INR, 10Y G-Sec, Gold, Crude) with valuation metrics, layer 2/3 metadata, and global benchmarks."
)
def get_markets_overview():
    return MarketService.get_overview()

@router.get(
    "/equities",
    response_model=List[MarketInstrument],
    summary="Get Equity Benchmarks",
    description="Returns Indian equity indices including NIFTY 50, BSE SENSEX, and NIFTY Bank."
)
def get_equities():
    return MarketService.get_by_category("Equities")

@router.get(
    "/currency",
    response_model=List[MarketInstrument],
    summary="Get Currency Benchmarks",
    description="Returns foreign exchange benchmarks including USD/INR reference rate."
)
def get_currencies():
    return MarketService.get_by_category("Currencies")

@router.get(
    "/bonds",
    response_model=List[MarketInstrument],
    summary="Get Sovereign Bond Benchmarks",
    description="Returns sovereign fixed income benchmarks including 10-Year Indian Government Bond Yield."
)
def get_bonds():
    return MarketService.get_by_category("Sovereign Debt")

@router.get(
    "/commodities",
    response_model=List[MarketInstrument],
    summary="Get Commodity Benchmarks",
    description="Returns energy and precious metal benchmarks including Brent Crude Oil and Gold (MCX)."
)
def get_commodities():
    return MarketService.get_by_category("Commodities")

@router.get(
    "/history/{instrument_id}",
    response_model=HistoryResponse,
    summary="Get Instrument Historical Trajectory",
    description="Returns historical time-series data for a specific financial instrument over a specified timeframe (intraday, 1d, 1w, 1m, 3m, 6m, 1y, 5y)."
)
def get_instrument_history(
    instrument_id: str = Path(..., description="ID of instrument, e.g. 'nifty50', 'sensex', 'banknifty', 'usdinr', 'gsec10y', 'gold', 'crude'"),
    timeframe: str = Query("1m", description="Timeframe: intraday, 1d, 1w, 1m, 3m, 6m, 1y, 5y")
):
    return MarketService.get_history(instrument_id, timeframe)

@router.get(
    "/compare",
    response_model=CompareResponse,
    summary="Compare Financial Instruments",
    description="Returns normalized performance comparison and Pearson correlation analysis for 2 or more instruments over a common timeframe."
)
def compare_markets(
    instruments: str = Query("nifty50,crude", description="Comma-separated list of instrument IDs (at least 2), e.g. 'nifty50,crude' or 'usdinr,gsec10y'"),
    timeframe: str = Query("1m", description="Timeframe: intraday, 1d, 1w, 1m, 3m, 6m, 1y, 5y")
):
    inst_list = [i.strip() for i in instruments.split(",") if i.strip()]
    return MarketService.compare_instruments(inst_list, timeframe)

@router.get(
    "/transmissions",
    response_model=List[EconomicTransmissionChannel],
    summary="Get Economic Transmission Channels",
    description="Returns structured causal transmission pipelines linking financial asset shifts to the wider Indian macroeconomy."
)
def get_transmissions():
    return MarketService.get_transmission_channels()

@router.get(
    "/intelligence",
    response_model=List[MarketIntelligenceItem],
    summary="Get Market Intelligence Dossiers",
    description="Returns macroeconomic intelligence breakdowns across 5 core categories: Equities, Currencies, Sovereign Debt, Commodities, and Interest Rates."
)
def get_market_intelligence():
    return MarketService.get_market_intelligence()

@router.get(
    "/instrument/{instrument_id}",
    response_model=MarketInstrument,
    summary="Get Single Instrument Details",
    description="Returns full metadata, Layer 2 analysis, and Layer 3 technical specifications for a single instrument."
)
def get_single_instrument(
    instrument_id: str = Path(..., description="Instrument identifier")
):
    return MarketService.get_instrument(instrument_id)

@router.get(
    "/investigate/{instrument_id}",
    response_model=AIInvestmentInvestigationResponse,
    summary="Get AI Investment Intelligence Dossier",
    description="Returns deep AI macroeconomic investigation for an asset: investment context, positive drivers, downside risks, scenario analysis, default simulation, 11-section research report, and AI transparency metadata. Requires registered user or admin role."
)
def get_investment_investigation(
    instrument_id: str = Path(..., description="ID of instrument, e.g. 'nifty50', 'sensex', 'banknifty', 'usdinr', 'gsec10y', 'gold', 'crude'"),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return AIInvestmentService.get_investigation(instrument_id, db=db)

@router.post(
    "/investigate/{instrument_id}/simulate",
    response_model=SimulationResponse,
    summary="Run AI Investment Scenario Simulation",
    description="Calculates deterministic investment outcomes across Optimistic, Base, and Adverse scenarios for a given principal amount and duration. Requires registered user or admin role."
)
def run_investment_simulation(
    instrument_id: str = Path(..., description="ID of instrument"),
    request: SimulationRequest = SimulationRequest(),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return AIInvestmentService.run_simulation(instrument_id, request)

