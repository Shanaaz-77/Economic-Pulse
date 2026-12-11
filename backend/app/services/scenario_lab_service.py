"""Macroeconomic Scenario Laboratory Engine & Saved Workspace Service (/api/v1/scenarios/*)."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import math
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.ml_layer import ModelRegistry, PolicySimulation
from app.db.models.user import User
from app.schemas.scenarios import (
    InputClassificationEntry,
    ProvenanceMetadataBadge,
    ResearchBriefResponse,
    SavedScenarioItem,
    ScenarioCategorySummary,
    ScenarioCompareRequest,
    ScenarioCompareResponse,
    ScenarioDirectoryResponse,
    ScenarioEvaluateRequest,
    ScenarioEvaluateResponse,
    ScenarioExplanationPanel,
    ScenarioIndicatorOption,
    ScenarioTargetImpact,
    ScenarioTemplateItem,
    ScenarioTrajectoryPoint,
    SensitivityCurvePoint,
    ShockContributionBreakdown,
    TransmissionChannelNode,
)
from app.services.scenario_intelligence_modules import (
    _make_provenance_badge,
    build_historical_reality_check,
    build_policy_decision_arena,
    build_research_brief,
    build_sectoral_impact_explorer,
    build_transmission_explorer_nodes,
)
from app.services.analytics_engine_service import EconomicAnalyticsEngine
from app.services.transmission_explorer_service import (
    _compute_ols_regression,
)
from app.services.transmission_monthly_provider import (
    MONTHLY_SERIES_CATALOG,
    TransmissionMonthlyProvider,
)
from app.services.transmission_service import compute_pearson_and_pvalue

SCENARIO_METHODOLOGY_VERSION = "scenario_lab_v2.0"

SCENARIO_LAB_DISCLAIMER = (
    "HYPOTHETICAL SCENARIO SIMULATION (NON-CAUSAL): Scenario outputs represent conditional model sensitivities "
    "under explicit simplifying assumptions derived from historical official datasets. They are NOT statistical forecasts, "
    "NOT guaranteed outcomes, and NEVER prove economic causality from historical correlation."
)


@dataclass(frozen=True)
class CategoryDef:
    code: str
    label: str
    description: str


CATEGORIES: Tuple[CategoryDef, ...] = (
    CategoryDef(
        "external_sector",
        "External Sector & FX",
        "Crude oil import price shocks, USD/INR exchange rate shifts, export demand, and external balances.",
    ),
    CategoryDef(
        "monetary_policy",
        "Monetary Policy & Credit",
        "Short-term interbank/policy rates, lending interest rates, broad money, and domestic credit transmission.",
    ),
    CategoryDef(
        "fiscal_policy",
        "Fiscal Policy & Debt",
        "Tax revenue mobilization, public debt dynamics, and central capital expenditure channels.",
    ),
    CategoryDef(
        "investment_growth",
        "Investment & Industrial Growth",
        "Gross fixed capital formation, domestic savings, and manufacturing value-added spillovers.",
    ),
    CategoryDef(
        "employment_labour",
        "Employment & Labour Market",
        "Okun-style output-unemployment relationships, services share, and formal/informal labour indicators.",
    ),
    CategoryDef(
        "food_commodity",
        "Food, Agriculture & Commodities",
        "Agricultural output shifts, food CPI pass-through, and administered commodity input costs.",
    ),
    CategoryDef(
        "inflation_yields",
        "Inflation & Yield Curve",
        "Headline CPI inflation pass-through to sovereign 10Y G-Sec yields and real interest rates.",
    ),
    CategoryDef(
        "custom_experiment",
        "Custom Policy Experiment",
        "User-defined shock on any available official annual or monthly indicator paired against verified targets.",
    ),
)

CATEGORY_LOOKUP: Dict[str, CategoryDef] = {c.code: c for c in CATEGORIES}


UNAVAILABLE_DOMESTIC_METADATA: Dict[str, Dict[str, Any]] = {
    "RBI_POLICY_REPO_RATE": {
        "title": "RBI Policy Repo Rate (Scheduled Announcement Rate)",
        "freq_code": "M",
        "unit_symbol": "% p.a.",
        "unit_family": "rate_pct",
        "reason": "RBI DBIE official policy announcement series awaits commercial/legal portal clearance; monthly overnight call rate (FRED/OECD) serves as operational anchor proxy in dedicated templates.",
    },
    "RBI_BANK_CREDIT_GROWTH": {
        "title": "Scheduled Commercial Bank Non-Food Credit Growth (YoY %)",
        "freq_code": "M",
        "unit_symbol": "% YoY",
        "unit_family": "rate_pct",
        "reason": "RBI DBIE fortnightly sectoral bank credit series has not been onboarded yet.",
    },
    "TRADESTAT_MERCHANDISE_IMPORTS": {
        "title": "DGCI&S Merchandise Petroleum & Non-Oil Import Bill",
        "freq_code": "M",
        "unit_symbol": "USD Bn",
        "unit_family": "price_usd",
        "reason": "Department of Commerce TradeStat HS-level monthly import data requires automated portal clearance.",
    },
    "CGA_GOVT_CAPEX_PCT_GDP": {
        "title": "CGA Central Government Monthly Capital Expenditure",
        "freq_code": "M",
        "unit_symbol": "% of GDP",
        "unit_family": "rate_pct",
        "reason": "Controller General of Accounts (CGA) monthly fiscal expenditure releases are not yet ingested.",
    },
    "CGA_FISCAL_DEFICIT_PCT_GDP": {
        "title": "CGA Gross Fiscal Deficit Ratio",
        "freq_code": "A",
        "unit_symbol": "% of GDP",
        "unit_family": "rate_pct",
        "reason": "Direct CGA fiscal deficit series is pending onboarding; central tax revenue and sovereign debt ratios are active.",
    },
    "MOSPI_CFPI_FOOD_PCT": {
        "title": "MoSPI Consumer Food Price Index (CFPI YoY %)",
        "freq_code": "M",
        "unit_symbol": "% YoY",
        "unit_family": "rate_pct",
        "reason": "Granular MoSPI e-Sankhyiki CPI-Food sub-index requires API credentials.",
    },
    "MOSPI_PLFS_UR_PCT": {
        "title": "National PLFS Urban & Rural Unemployment Rate",
        "freq_code": "Q",
        "unit_symbol": "%",
        "unit_family": "rate_pct",
        "reason": "Full multi-year national MoSPI PLFS quarterly time series awaits historical backfile ingestion.",
    },
    "MOSPI_WAGE_INDEX": {
        "title": "Rural & Casual Labour Nominal Wage Index",
        "freq_code": "A",
        "unit_symbol": "Index",
        "unit_family": "level_count",
        "reason": "Labour Bureau rural wage time series has not been onboarded.",
    },
    "FERTILIZER_UREA_PRICE_INDEX": {
        "title": "Domestic Subsidized Fertilizer & Urea Benchmark",
        "freq_code": "M",
        "unit_symbol": "Index",
        "unit_family": "level_count",
        "reason": "Department of Fertilizers administered input price feed is not onboarded.",
    },
}


def _infer_unit_family(indicator_code: str, unit_symbol: str) -> str:
    code = indicator_code.upper()
    sym = (unit_symbol or "").lower()
    if "brent" in code or "crude" in code:
        return "price_usd"
    if "fx_inr" in code or "usdinr" in code or "inr/us" in sym or "lcu" in sym:
        return "fx_inr_usd"
    if "%" in sym or "pct" in code or "rate" in code or "inflation" in code or "growth" in code or "unemployment" in code or "deficit" in code or "tax" in code or "debt" in code or "savings" in code or "gfcf" in code or "yield" in code or "gsec" in code:
        return "rate_pct"
    return "level_count"


def _allowed_units_for_family(unit_family: str) -> List[str]:
    if unit_family == "rate_pct":
        return ["pp", "bps", "%"]
    return ["%", "abs"]


@dataclass(frozen=True)
class ScenarioTemplateDef:
    scenario_code: str
    title: str
    category_code: str
    description: str
    driver_indicator_code: str
    target_indicator_code: str
    secondary_target_codes: Tuple[str, ...]
    default_frequency: str
    default_shock_value: float
    default_shock_unit: str
    default_duration_periods: int
    default_lag_periods: int
    min_shock_bound: float
    max_shock_bound: float
    theoretical_mechanism: str
    transmission_steps: Tuple[str, ...]
    empirical_method_hint: str
    limitations: Tuple[str, ...]


SCENARIO_TEMPLATE_DEFS: Tuple[ScenarioTemplateDef, ...] = (
    # --- 1. External Sector & FX (7 templates) ---
    ScenarioTemplateDef(
        scenario_code="brent_oil_cpi_shock",
        title="Crude Oil Price Surge → CPI Inflation",
        category_code="external_sector",
        description="Simulates an external Brent crude energy price shock and examines conditional pass-through into India's headline monthly CPI inflation.",
        driver_indicator_code="FRED_BRENT_CRUDE_M",
        target_indicator_code="FRED_IN_CPI_YOY_M",
        secondary_target_codes=("FRED_USDINR_M", "FRED_IN_GSEC10Y_M"),
        default_frequency="M",
        default_shock_value=15.0,
        default_shock_unit="%",
        default_duration_periods=4,
        default_lag_periods=1,
        min_shock_bound=-60.0,
        max_shock_bound=100.0,
        theoretical_mechanism="Higher global crude oil raises landed energy costs, freight logistics, petrochemical inputs, and household fuel expenditure unless buffered by excise duty cuts.",
        transmission_steps=(
            "Global Brent Crude FOB Price Shift",
            "Refined Fuel & Freight Logistics Input Cost",
            "Trade Balance & Rupee Pressure (Secondary)",
            "Headline Consumer Price Index (CPI YoY)",
        ),
        empirical_method_hint="Method B: Lagged OLS sensitivity across verified monthly EIA Brent & OECD/Labour Bureau India CPI.",
        limitations=(
            "Excise duty adjustments, OMC retail price freezes, and global demand collapses alter pass-through sharply across regimes.",
        ),
    ),
    ScenarioTemplateDef(
        scenario_code="brent_oil_usdinr_shock",
        title="Crude Oil Price Shock → USD/INR Exchange Rate",
        category_code="external_sector",
        description="Evaluates conditional FX pressure on INR when global Brent crude oil import prices rise or fall.",
        driver_indicator_code="FRED_BRENT_CRUDE_M",
        target_indicator_code="FRED_USDINR_M",
        secondary_target_codes=("FRED_IN_CPI_YOY_M",),
        default_frequency="M",
        default_shock_value=20.0,
        default_shock_unit="%",
        default_duration_periods=4,
        default_lag_periods=0,
        min_shock_bound=-60.0,
        max_shock_bound=100.0,
        theoretical_mechanism="India imports ~85% of crude requirements; higher Brent benchmarks expand monthly USD demand unless offset by capital inflows or RBI FX intervention.",
        transmission_steps=(
            "Brent Crude Benchmark Increase",
            "Net Merchandise Oil Import Invoice Expansion",
            "Onshore USD Demand vs RBI FX Smoothing",
            "USD/INR Exchange Rate Level",
        ),
        empirical_method_hint="Method B: Historical monthly sensitivity between EIA Brent Crude and Fed H.10 USD/INR noon buying rate.",
        limitations=("Secular nominal rupee trend and global Fed DXY cycles strongly influence level FX regressions.",),
    ),
    ScenarioTemplateDef(
        scenario_code="usdinr_cpi_passthrough",
        title="INR Depreciation → Domestic CPI Inflation",
        category_code="external_sector",
        description="Assesses imported inflation pass-through when USD/INR depreciates on a monthly horizon.",
        driver_indicator_code="FRED_USDINR_M",
        target_indicator_code="FRED_IN_CPI_YOY_M",
        secondary_target_codes=("FRED_IN_GSEC10Y_M",),
        default_frequency="M",
        default_shock_value=5.0,
        default_shock_unit="%",
        default_duration_periods=4,
        default_lag_periods=1,
        min_shock_bound=-30.0,
        max_shock_bound=50.0,
        theoretical_mechanism="Currency depreciation raises local-currency landed cost of imported fuels, edible oils, electronics, and intermediate industrial inputs.",
        transmission_steps=(
            "USD/INR Exchange Rate Depreciation",
            "Imported Energy, Fertilizer & Input Cost Inflation",
            "Wholesale & Retail Core Goods Pass-Through",
            "Headline CPI Inflation (YoY %)",
        ),
        empirical_method_hint="Method B: Historical monthly OLS & first-difference shock sensitivity between USD/INR and CPI YoY.",
        limitations=("Pass-through depends heavily on domestic demand slack and monetary tightening response.",),
    ),
    ScenarioTemplateDef(
        scenario_code="usdinr_import_share_shock",
        title="Official INR/USD Shift → Imports (% of GDP)",
        category_code="external_sector",
        description="Long-horizon annual test examining how official exchange rate shifts co-move with India's merchandise & services import share of GDP.",
        driver_indicator_code="WB_FX_INR_PER_USD",
        target_indicator_code="WB_IMPORTS_PCT_GDP",
        secondary_target_codes=("WB_EXPORTS_PCT_GDP", "WB_CURRENT_ACCOUNT_PCT_GDP"),
        default_frequency="A",
        default_shock_value=5.0,
        default_shock_unit="abs",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-30.0,
        max_shock_bound=50.0,
        theoretical_mechanism="Nominal rupee moves alter relative prices of tradables versus non-tradables alongside secular post-1991 trade openness.",
        transmission_steps=(
            "Annual Official INR/USD Exchange Rate Shift",
            "Valuation Effect on Energy/Gold Imports vs Volume Substitution",
            "External Current Account Share Adjustment",
            "Total Imports (% of GDP)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS (n=66 years).",
        limitations=("Post-1991 trade liberalisation created structural shifts across decades.",),
    ),
    ScenarioTemplateDef(
        scenario_code="export_demand_gdp_shock",
        title="External Export Demand Shift → Real GDP Growth",
        category_code="external_sector",
        description="Models how external export share expansions or contractions align with domestic real GDP growth across decades.",
        driver_indicator_code="WB_EXPORTS_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_MFG_GROWTH_PCT", "WB_CURRENT_ACCOUNT_PCT_GDP"),
        default_frequency="A",
        default_shock_value=-2.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-15.0,
        max_shock_bound=15.0,
        theoretical_mechanism="External demand shocks affect export-oriented manufacturing, IT services receipts, and trade-linked capex.",
        transmission_steps=(
            "Exports of Goods & Services (% GDP) Shift",
            "Export-Oriented Manufacturing & IT Services Revenue",
            "Domestic Multiplier & Employment Spillovers",
            "Annual Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Aligned annual PostgreSQL WDI OLS across 1960–2025.",
        limitations=("High import content in refined petroleum and electronics exports dampens net value-added elasticity.",),
    ),
    ScenarioTemplateDef(
        scenario_code="export_current_account_shock",
        title="Export Performance Shift → Current Account Balance",
        category_code="external_sector",
        description="Examines external sector resilience when export-to-GDP share shifts relative to current account balance.",
        driver_indicator_code="WB_EXPORTS_PCT_GDP",
        target_indicator_code="WB_CURRENT_ACCOUNT_PCT_GDP",
        secondary_target_codes=("WB_IMPORTS_PCT_GDP",),
        default_frequency="A",
        default_shock_value=2.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-15.0,
        max_shock_bound=15.0,
        theoretical_mechanism="Higher goods and services export receipts narrow merchandise deficits when import growth remains contained.",
        transmission_steps=(
            "Export-to-GDP Ratio Change",
            "Services & Merchandise Trade Balance Shift",
            "External Financing Need Reduction",
            "Current Account Balance (% of GDP)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS.",
        limitations=("Concurrent oil and gold import booms frequently offset merchandise export gains.",),
    ),
    ScenarioTemplateDef(
        scenario_code="tradestat_oil_imports_shock",
        title="Crude Spike → DGCI&S Merchandise Oil Import Bill",
        category_code="external_sector",
        description="Direct HS-chapter petroleum & non-oil merchandise import bill sensitivity from TradeStat monthly records.",
        driver_indicator_code="FRED_BRENT_CRUDE_M",
        target_indicator_code="TRADESTAT_MERCHANDISE_IMPORTS",
        secondary_target_codes=(),
        default_frequency="M",
        default_shock_value=15.0,
        default_shock_unit="%",
        default_duration_periods=4,
        default_lag_periods=1,
        min_shock_bound=-50.0,
        max_shock_bound=100.0,
        theoretical_mechanism="Crude oil price escalation directly inflates monthly HS-27 mineral fuel import outlays.",
        transmission_steps=(
            "Brent Crude Benchmark",
            "Refinery Crude Sourcing Volume",
            "DGCI&S Monthly Petroleum Import Bill (Not Yet Onboarded)",
        ),
        empirical_method_hint="GATED: Requires DGCI&S TradeStat monthly import dataset.",
        limitations=("DGCI&S TradeStat HS-chapter feed requires portal onboarding clearance.",),
    ),

    # --- 2. Monetary Policy & Credit (6 templates) ---
    ScenarioTemplateDef(
        scenario_code="call_rate_cpi_shock",
        title="Policy / Call Rate Tightening → CPI Inflation",
        category_code="monetary_policy",
        description="Examines how overnight interbank / policy corridor rate changes associate with subsequent headline CPI inflation.",
        driver_indicator_code="FRED_IN_CALL_RATE_M",
        target_indicator_code="FRED_IN_CPI_YOY_M",
        secondary_target_codes=("FRED_IN_GSEC10Y_M", "FRED_USDINR_M"),
        default_frequency="M",
        default_shock_value=50.0,
        default_shock_unit="bps",
        default_duration_periods=6,
        default_lag_periods=3,
        min_shock_bound=-400.0,
        max_shock_bound=400.0,
        theoretical_mechanism="Monetary tightening raises overnight funding costs, anchors inflation expectations, and moderates demand with 2–6 month policy lags.",
        transmission_steps=(
            "Overnight Call / Policy Corridor Shift (+bps)",
            "Money Market & Bank Lending Cost Tightening",
            "Aggregate Credit Demand & Expectation Anchoring",
            "Headline CPI Inflation (Lagged Response)",
        ),
        empirical_method_hint="Method B: Monthly OECD/RBI Call Rate & CPI YoY OLS with policy lag control.",
        limitations=("Central banks tighten endogenously when inflation rises, creating positive contemporaneous reverse-causality bias in unlagged regressions.",),
    ),
    ScenarioTemplateDef(
        scenario_code="call_rate_gsec10y_shock",
        title="Short-Term Rate Hike → 10-Year Sovereign Bond Yield",
        category_code="monetary_policy",
        description="Evaluates yield-curve pass-through from overnight policy/call rate moves to 10-year Government of India bond yields.",
        driver_indicator_code="FRED_IN_CALL_RATE_M",
        target_indicator_code="FRED_IN_GSEC10Y_M",
        secondary_target_codes=("FRED_IN_CPI_YOY_M",),
        default_frequency="M",
        default_shock_value=50.0,
        default_shock_unit="bps",
        default_duration_periods=4,
        default_lag_periods=0,
        min_shock_bound=-400.0,
        max_shock_bound=400.0,
        theoretical_mechanism="Expectations hypothesis links long-dated sovereign bond yields to the anticipated path of overnight policy rates plus term premia.",
        transmission_steps=(
            "Overnight Call Rate Shift",
            "Short-End T-Bill & OIS Repricing",
            "Long-End Term Premium & G-Sec Auction Demand",
            "10-Year Sovereign G-Sec Yield (%)",
        ),
        empirical_method_hint="Method B: Monthly verified FRED overnight call rate vs OECD 10Y G-Sec yield OLS.",
        limitations=("RBI Open Market Operations and global US Treasury yields influence the term spread independently.",),
    ),
    ScenarioTemplateDef(
        scenario_code="lending_rate_investment_shock",
        title="Bank Lending Rate Hike → Fixed Investment (GFCF)",
        category_code="monetary_policy",
        description="Models how higher commercial bank borrowing costs relate to gross fixed capital formation as a share of GDP.",
        driver_indicator_code="WB_LENDING_INTEREST_RATE_PCT",
        target_indicator_code="WB_GFCF_PCT_GDP",
        secondary_target_codes=("WB_GDP_GROWTH_PCT", "WB_PRIVATE_CREDIT_PCT_GDP"),
        default_frequency="A",
        default_shock_value=1.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=1,
        min_shock_bound=-6.0,
        max_shock_bound=8.0,
        theoretical_mechanism="Higher real/nominal lending rates raise project hurdle rates, deferring private machinery, housing, and industrial capex.",
        transmission_steps=(
            "Commercial Bank Lending Rate Shift",
            "Corporate Hurdle Rate & Mortgage Affordability",
            "Private Capex & Construction Approvals",
            "Gross Fixed Capital Formation (% of GDP)",
        ),
        empirical_method_hint="Method B: Annual PostgreSQL WDI Lending Rate vs GFCF OLS.",
        limitations=("Public government capex and retained corporate earnings partially insulate total investment from bank lending rate swings.",),
    ),
    ScenarioTemplateDef(
        scenario_code="broad_money_inflation_shock",
        title="Broad Money (M3 % GDP) Shift → CPI Inflation",
        category_code="monetary_policy",
        description="Tests long-run monetary liquidity expansion against headline annual CPI inflation across historical data.",
        driver_indicator_code="WB_BROAD_MONEY_PCT_GDP",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        secondary_target_codes=("WB_GDP_DEFLATOR_PCT",),
        default_frequency="A",
        default_shock_value=5.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=1,
        min_shock_bound=-25.0,
        max_shock_bound=25.0,
        theoretical_mechanism="Rapid liquidity growth above real output capacity can feed aggregate demand pressure unless offset by falling money velocity / financial deepening.",
        transmission_steps=(
            "Broad Money (M3 % GDP) Expansion",
            "Systemic Liquidity & Asset / Deposit Velocity",
            "Aggregate Demand Relative to Supply Capacity",
            "Annual CPI Inflation (%)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS.",
        limitations=("Secular financial inclusion and demonetization alter money-to-GDP trends without causing inflation.",),
    ),
    ScenarioTemplateDef(
        scenario_code="private_credit_growth_shock",
        title="Domestic Private Credit Expansion → Real GDP Growth",
        category_code="monetary_policy",
        description="Evaluates how expanding bank and financial sector credit-to-GDP co-moves with annual real GDP growth.",
        driver_indicator_code="WB_PRIVATE_CREDIT_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_GFCF_PCT_GDP", "WB_INFLATION_CPI_PCT"),
        default_frequency="A",
        default_shock_value=4.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-20.0,
        max_shock_bound=20.0,
        theoretical_mechanism="Credit availability fuels MSME working capital, manufacturing expansion, and retail consumption, though excessive leverage creates NPA risks.",
        transmission_steps=(
            "Domestic Credit to Private Sector (% GDP)",
            "Enterprise Working Capital & Capex Financing",
            "Industrial Output & Services Turnover",
            "Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS.",
        limitations=("Credit booms followed by balance-sheet repair (twin balance sheet cycles) exhibit nonlinear lags.",),
    ),
    ScenarioTemplateDef(
        scenario_code="rbi_repo_bank_credit_shock",
        title="RBI Policy Repo Hike → Scheduled Bank Credit Growth",
        category_code="monetary_policy",
        description="Official RBI announcement Repo Rate shock against monthly scheduled commercial bank non-food credit growth.",
        driver_indicator_code="RBI_POLICY_REPO_RATE",
        target_indicator_code="RBI_BANK_CREDIT_GROWTH",
        secondary_target_codes=(),
        default_frequency="M",
        default_shock_value=50.0,
        default_shock_unit="bps",
        default_duration_periods=4,
        default_lag_periods=2,
        min_shock_bound=-300.0,
        max_shock_bound=300.0,
        theoretical_mechanism="Policy repo adjustments directly reprice external-benchmark linked (EBLR) MSME and housing loans.",
        transmission_steps=(
            "RBI Policy Repo Announcement",
            "EBLR Bank Loan Reset",
            "Scheduled Commercial Bank Credit Growth (Not Yet Onboarded)",
        ),
        empirical_method_hint="GATED: RBI DBIE Repo & Credit schedules awaiting onboarding.",
        limitations=("Direct RBI DBIE Repo Rate and Sectoral Credit series await non-commercial legal clearance.",),
    ),

    # --- 3. Fiscal Policy & Debt (4 templates) ---
    ScenarioTemplateDef(
        scenario_code="tax_revenue_debt_shock",
        title="Tax Revenue Mobilization → Central Government Debt",
        category_code="fiscal_policy",
        description="Evaluates conditional debt-to-GDP sensitivity under higher or lower central government tax mobilization.",
        driver_indicator_code="WB_TAX_REVENUE_PCT_GDP",
        target_indicator_code="WB_CENTRAL_GOVT_DEBT_PCT_GDP",
        secondary_target_codes=("WB_GDP_GROWTH_PCT",),
        default_frequency="A",
        default_shock_value=1.0,
        default_shock_unit="pp",
        default_duration_periods=3,
        default_lag_periods=0,
        min_shock_bound=-5.0,
        max_shock_bound=5.0,
        theoretical_mechanism="Stronger tax-to-GDP buoyancy improves primary fiscal balances, moderating net central government borrowing needs over medium horizons.",
        transmission_steps=(
            "Central Tax Revenue (% of GDP) Shift",
            "Primary Fiscal Deficit Compression / Expansion",
            "Net Market Borrowing Requirement",
            "Central Government Debt (% of GDP)",
        ),
        empirical_method_hint="Method B: Historical annual PostgreSQL WDI tax revenue & sovereign debt OLS.",
        limitations=("Primary expenditure trends, interest-growth differential (r - g), and off-budget liabilities shape debt trajectories independently.",),
    ),
    ScenarioTemplateDef(
        scenario_code="tax_revenue_growth_shock",
        title="Tax-to-GDP Shift → Real GDP Growth",
        category_code="fiscal_policy",
        description="Examines fiscal buoyancy and multiplier interplay between central tax share shifts and real output growth.",
        driver_indicator_code="WB_TAX_REVENUE_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_GFCF_PCT_GDP",),
        default_frequency="A",
        default_shock_value=-0.5,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-5.0,
        max_shock_bound=5.0,
        theoretical_mechanism="Higher tax ratios can fund public capex (positive crowding-in) or withdraw disposable demand depending on rate vs compliance drivers.",
        transmission_steps=(
            "Tax Revenue (% GDP) Shift",
            "Disposable Demand vs Public Infrastructure Space",
            "Annual Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Aligned annual PostgreSQL WDI OLS.",
        limitations=("Tax-to-GDP often rises automatically during economic booms (reverse causality via tax buoyancy).",),
    ),
    ScenarioTemplateDef(
        scenario_code="govt_capex_multiplier_shock",
        title="Central Govt Capex Boost → Real GDP Growth",
        category_code="fiscal_policy",
        description="Central government capital expenditure shock using official CGA monthly accounts.",
        driver_indicator_code="CGA_GOVT_CAPEX_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=(),
        default_frequency="A",
        default_shock_value=15.0,
        default_shock_unit="%",
        default_duration_periods=2,
        default_lag_periods=1,
        min_shock_bound=-50.0,
        max_shock_bound=60.0,
        theoretical_mechanism="Public capital outlay generates high short-run construction multipliers and long-run logistics productivity.",
        transmission_steps=("CGA Capex Outlay (Not Onboarded)", "Infrastructure Orderbooks", "Real GDP Growth"),
        empirical_method_hint="GATED: Requires CGA monthly/annual Capital Expenditure series.",
        limitations=("CGA Government Capital Expenditure dataset awaits parser clearance.",),
    ),
    ScenarioTemplateDef(
        scenario_code="fiscal_deficit_gsec_shock",
        title="Fiscal Deficit Widening → 10Y G-Sec Borrowing Yield",
        category_code="fiscal_policy",
        description="Evaluates sovereign yield sensitivity to central gross fiscal deficit expansions.",
        driver_indicator_code="CGA_FISCAL_DEFICIT_PCT_GDP",
        target_indicator_code="FRED_IN_GSEC10Y_M",
        secondary_target_codes=(),
        default_frequency="A",
        default_shock_value=1.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-5.0,
        max_shock_bound=5.0,
        theoretical_mechanism="Larger government borrowing programs raise gilt supply and term premia in domestic bond markets.",
        transmission_steps=("CGA Gross Fiscal Deficit (Not Onboarded)", "Dated G-Sec Supply", "10Y Sovereign Yield"),
        empirical_method_hint="GATED: Requires CGA Gross Fiscal Deficit feed.",
        limitations=("CGA Fiscal Deficit series is pending official onboarding.",),
    ),

    # --- 4. Investment & Industrial Growth (4 templates) ---
    ScenarioTemplateDef(
        scenario_code="gfcf_gdp_growth_shock",
        title="Fixed Capital Investment (GFCF) Surge → Real GDP Growth",
        category_code="investment_growth",
        description="Tests investment-led growth sensitivity from fixed capital formation (% of GDP) to annual real GDP growth.",
        driver_indicator_code="WB_GFCF_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_MFG_GROWTH_PCT", "WB_IMPORTS_PCT_GDP"),
        default_frequency="A",
        default_shock_value=2.0,
        default_shock_unit="pp",
        default_duration_periods=3,
        default_lag_periods=0,
        min_shock_bound=-10.0,
        max_shock_bound=10.0,
        theoretical_mechanism="Fixed capital investment expands aggregate construction/machinery demand immediately while lifting productive potential over time.",
        transmission_steps=(
            "Gross Fixed Capital Formation (% GDP)",
            "Industrial Machinery, Logistics & Construction Demand",
            "Capital Stock & Productivity Deepening",
            "Annual Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS (n=63+).",
        limitations=("Aggregate GFCF does not disaggregate public infrastructure vs private real estate cycles.",),
    ),
    ScenarioTemplateDef(
        scenario_code="savings_investment_shock",
        title="Domestic Savings Rate Shift → Fixed Investment (GFCF)",
        category_code="investment_growth",
        description="Examines Feldstein-Horioka style domestic savings-to-investment co-movement in the Indian economy.",
        driver_indicator_code="WB_GROSS_SAVINGS_PCT_GDP",
        target_indicator_code="WB_GFCF_PCT_GDP",
        secondary_target_codes=("WB_CURRENT_ACCOUNT_PCT_GDP",),
        default_frequency="A",
        default_shock_value=2.0,
        default_shock_unit="pp",
        default_duration_periods=3,
        default_lag_periods=0,
        min_shock_bound=-10.0,
        max_shock_bound=10.0,
        theoretical_mechanism="Higher household, corporate, and public savings enlarge the domestic funding pool available for capital formation without widening external deficits.",
        transmission_steps=(
            "Gross Domestic Savings (% of GDP)",
            "Domestic Financial Intermediation Pool",
            "Cost & Availability of Long-Term Capital",
            "Gross Fixed Capital Formation (% of GDP)",
        ),
        empirical_method_hint="Method B: Aligned annual PostgreSQL WDI OLS.",
        limitations=("Foreign direct investment and external commercial borrowings bridge savings-investment gaps.",),
    ),
    ScenarioTemplateDef(
        scenario_code="mfg_growth_gdp_shock",
        title="Manufacturing Value-Added Acceleration → Real GDP Growth",
        category_code="investment_growth",
        description="Quantifies how industrial and manufacturing output cycles transmit into aggregate real GDP growth.",
        driver_indicator_code="WB_MFG_GROWTH_PCT",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_EXPORTS_PCT_GDP", "WB_UNEMPLOYMENT_ILO_PCT"),
        default_frequency="A",
        default_shock_value=3.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-20.0,
        max_shock_bound=20.0,
        theoretical_mechanism="Manufacturing (~14-17% GVA) generates strong backward/forward linkages across logistics, wholesale trade, energy, and formal jobs.",
        transmission_steps=(
            "Manufacturing Value Added Growth (%)",
            "Industrial Supply Chain & Freight Logistics Demand",
            "Formal Employment & Wage Bill Expansion",
            "Aggregate Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Aligned annual PostgreSQL WDI OLS.",
        limitations=("Services account for a larger share of Indian GVA, moderating headline manufacturing elasticity.",),
    ),
    ScenarioTemplateDef(
        scenario_code="industry_share_growth_shock",
        title="Industrial Share Shift → Gross Fixed Capital Formation",
        category_code="investment_growth",
        description="Explores structural industrialization share co-movement with capital investment intensity.",
        driver_indicator_code="WB_GVA_INDUSTRY_PCT_GDP",
        target_indicator_code="WB_GFCF_PCT_GDP",
        secondary_target_codes=("WB_GDP_GROWTH_PCT",),
        default_frequency="A",
        default_shock_value=1.5,
        default_shock_unit="pp",
        default_duration_periods=3,
        default_lag_periods=0,
        min_shock_bound=-10.0,
        max_shock_bound=10.0,
        theoretical_mechanism="Capital-intensive manufacturing and construction shares elevate economy-wide fixed asset formation.",
        transmission_steps=(
            "Industry Value Added (% GDP)",
            "Factory & Plant Equipment Investment",
            "GFCF (% of GDP)",
        ),
        empirical_method_hint="Method B: Aligned annual PostgreSQL WDI OLS.",
        limitations=("Relative price shifts between services and industrial deflators influence nominal value-added shares.",),
    ),

    # --- 5. Employment & Labour Market (3 templates) ---
    ScenarioTemplateDef(
        scenario_code="gdp_unemployment_okun_shock",
        title="GDP Growth Slowdown → Unemployment Rate (Okun Test)",
        category_code="employment_labour",
        description="Evaluates conditional Okun-style sensitivity of ILO harmonized unemployment rate when real GDP growth slows or accelerates.",
        driver_indicator_code="WB_GDP_GROWTH_PCT",
        target_indicator_code="WB_UNEMPLOYMENT_ILO_PCT",
        secondary_target_codes=("WB_GVA_SERVICES_PCT_GDP",),
        default_frequency="A",
        default_shock_value=-2.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-12.0,
        max_shock_bound=12.0,
        theoretical_mechanism="Output slowdowns compress formal hiring and labour absorption, though disguised agricultural and self-employment soften open unemployment spikes in India.",
        transmission_steps=(
            "Real GDP Growth Shock (pp)",
            "Corporate & MSME Hiring / Wage Demand",
            "Informal Self-Employment Cushioning",
            "ILO Open Unemployment Rate (%)",
        ),
        empirical_method_hint="Method B: Annual PostgreSQL WDI GDP Growth & ILO Unemployment OLS (1960–2018 overlap).",
        limitations=("Annual ILO series in Core ends at 2018; informal underemployment and LFPR shifts mask open unemployment.",),
    ),
    ScenarioTemplateDef(
        scenario_code="services_share_growth_shock",
        title="Services Value-Added Shift → Real GDP Growth",
        category_code="employment_labour",
        description="Tests aggregate growth sensitivity to structural services sector value-added shifts.",
        driver_indicator_code="WB_GVA_SERVICES_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        secondary_target_codes=("WB_EXPORTS_PCT_GDP",),
        default_frequency="A",
        default_shock_value=2.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-10.0,
        max_shock_bound=10.0,
        theoretical_mechanism="Services (IT, financial, trade, transport) drive over half of Indian GVA and anchor urban employment & services export buffers.",
        transmission_steps=(
            "Services Value Added (% GDP)",
            "Urban Formal Services & Trade Turnover",
            "Aggregate Real GDP Growth (%)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS.",
        limitations=("Slow multi-decade structural share trends differ from cyclical shocks.",),
    ),
    ScenarioTemplateDef(
        scenario_code="plfs_urban_wage_shock",
        title="National PLFS Unemployment → Casual Wage Growth",
        category_code="employment_labour",
        description="Direct quarterly labour-slack Phillips/wage curve from MoSPI PLFS and Labour Bureau wage records.",
        driver_indicator_code="MOSPI_PLFS_UR_PCT",
        target_indicator_code="MOSPI_WAGE_INDEX",
        secondary_target_codes=(),
        default_frequency="Q",
        default_shock_value=1.0,
        default_shock_unit="pp",
        default_duration_periods=4,
        default_lag_periods=1,
        min_shock_bound=-5.0,
        max_shock_bound=8.0,
        theoretical_mechanism="Higher urban labour slack dampens bargaining power and nominal casual wage growth.",
        transmission_steps=("MoSPI Quarterly PLFS UR (Not Onboarded)", "Wage Bargaining", "Labour Bureau Wage Index"),
        empirical_method_hint="GATED: Requires full national MoSPI PLFS history & Labour Bureau wage series.",
        limitations=("National historical PLFS time series and wage indices await API onboarding.",),
    ),

    # --- 6. Food, Agriculture & Commodities (2 templates) ---
    ScenarioTemplateDef(
        scenario_code="agri_gva_inflation_shock",
        title="Agricultural Output Share Shift → Headline CPI Inflation",
        category_code="food_commodity",
        description="Evaluates long-run structural/cyclical co-movement between agricultural GDP share and annual headline consumer inflation.",
        driver_indicator_code="WB_GVA_AGRI_PCT_GDP",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        secondary_target_codes=("WB_GDP_GROWTH_PCT",),
        default_frequency="A",
        default_shock_value=-1.5,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-8.0,
        max_shock_bound=8.0,
        theoretical_mechanism="Agricultural supply shocks (monsoon/output disruptions) tighten food availability and lift food-heavy Indian CPI baskets, though long-run agri share declines with development.",
        transmission_steps=(
            "Agriculture Value Added (% GDP) Shift",
            "Farm Output & Perishable Food Supply Balance",
            "Food Price Index Weighting in Indian CPI Basket",
            "Headline Consumer Price Inflation (%)",
        ),
        empirical_method_hint="Method B: Multi-decade annual PostgreSQL WDI OLS (examine first-difference sensitivity carefully due to secular trend).",
        limitations=("Secular decline in agricultural GDP share reflects structural transformation rather than monsoon shocks.",),
    ),
    ScenarioTemplateDef(
        scenario_code="food_cpi_headline_shock",
        title="MoSPI Food CPI Spike → Headline CPI Pass-Through",
        category_code="food_commodity",
        description="Direct monthly pass-through from MoSPI Consumer Food Price Index (~39% basket weight) to headline inflation.",
        driver_indicator_code="MOSPI_CFPI_FOOD_PCT",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        secondary_target_codes=("FERTILIZER_UREA_PRICE_INDEX",),
        default_frequency="M",
        default_shock_value=3.0,
        default_shock_unit="pp",
        default_duration_periods=4,
        default_lag_periods=0,
        min_shock_bound=-10.0,
        max_shock_bound=15.0,
        theoretical_mechanism="Because food carries ~39% weight in India's CPI basket, perishable vegetable/cereal price shocks rapidly shift headline inflation.",
        transmission_steps=("MoSPI CFPI Food Index (Not Onboarded)", "39% CPI Basket Accounting Identity", "Headline CPI"),
        empirical_method_hint="GATED: Requires MoSPI e-Sankhyiki CFPI sub-index.",
        limitations=("Category-level MoSPI CFPI & Fertilizer input cost feeds are not yet onboarded.",),
    ),

    # --- 7. Inflation & Yield Curve (2 templates) ---
    ScenarioTemplateDef(
        scenario_code="cpi_gsec10y_shock",
        title="CPI Inflation Surge → 10-Year Sovereign Bond Yield",
        category_code="inflation_yields",
        description="Fisher-equation bond market test examining how higher monthly CPI inflation affects 10-year sovereign G-Sec yields.",
        driver_indicator_code="FRED_IN_CPI_YOY_M",
        target_indicator_code="FRED_IN_GSEC10Y_M",
        secondary_target_codes=("FRED_IN_CALL_RATE_M",),
        default_frequency="M",
        default_shock_value=1.5,
        default_shock_unit="pp",
        default_duration_periods=4,
        default_lag_periods=0,
        min_shock_bound=-6.0,
        max_shock_bound=8.0,
        theoretical_mechanism="Higher inflation erodes real fixed-income returns and raises anticipated RBI tightening, lifting long-term sovereign yield demands.",
        transmission_steps=(
            "Headline Monthly CPI Inflation Surge (+pp)",
            "Inflation Expectations & Term Risk Premium",
            "Anticipated Policy Tightening Path",
            "10-Year G-Sec Sovereign Yield (%)",
        ),
        empirical_method_hint="Method B: Verified monthly FRED India CPI YoY vs OECD 10Y G-Sec Yield OLS.",
        limitations=("Global US Treasury yields and RBI bond-buying interventions independently drive Indian bond yields.",),
    ),
    ScenarioTemplateDef(
        scenario_code="cpi_real_rate_shock",
        title="Inflation Shock → Ex-Post Real Interest Rate",
        category_code="inflation_yields",
        description="Evaluates how inflation shifts compress or expand ex-post real interest rates across official annual data.",
        driver_indicator_code="WB_INFLATION_CPI_PCT",
        target_indicator_code="WB_REAL_INTEREST_RATE_PCT",
        secondary_target_codes=("WB_LENDING_INTEREST_RATE_PCT",),
        default_frequency="A",
        default_shock_value=2.0,
        default_shock_unit="pp",
        default_duration_periods=2,
        default_lag_periods=0,
        min_shock_bound=-8.0,
        max_shock_bound=10.0,
        theoretical_mechanism="By the Fisher identity (r ≈ i - π), inflation surges reduce ex-post real interest rates unless nominal lending rates adjust one-for-one.",
        transmission_steps=(
            "Headline CPI Inflation Shift (+pp)",
            "Nominal vs Real Return Gap (Fisher Identity)",
            "Bank Lending Rate Pass-Through Lag",
            "Real Interest Rate (%)",
        ),
        empirical_method_hint="Method A/B Hybrid: Fisher identity + aligned annual PostgreSQL WDI OLS.",
        limitations=("Ex-post GDP-deflator-based real rate in WDI can differ from ex-ante CPI real rates.",),
    ),
)

TEMPLATE_MAP: Dict[str, ScenarioTemplateDef] = {t.scenario_code: t for t in SCENARIO_TEMPLATE_DEFS}


def _load_series_points(
    db: Session,
    indicator_code: str,
    region_code: str,
) -> Tuple[Optional[Dict[str, Any]], List[Tuple[str, float, Optional[str]]]]:
    """
    Loads clean non-missing time series sorted chronologically.
    Returns (metadata_dict_or_None, [(period_label, value, observation_id), ...]).
    """
    if indicator_code in MONTHLY_SERIES_CATALOG:
        meta_obj, pts, _ = TransmissionMonthlyProvider.get_series(indicator_code)
        if meta_obj is None:
            return None, []
        clean_pts = [
            (p.period_label, float(p.value), p.observation_id)
            for p in pts
            if p.value is not None
        ]
        meta = {
            "indicator_code": meta_obj.indicator_code,
            "title": meta_obj.title,
            "freq_code": meta_obj.freq_code,
            "unit_symbol": meta_obj.unit_symbol,
            "unit_family": _infer_unit_family(meta_obj.indicator_code, meta_obj.unit_symbol),
            "source_scope": "VERIFIED_MONTHLY_FRED",
            "institution_name": meta_obj.institution_name,
            "dataset_code": meta_obj.dataset_code,
            "methodology_code": meta_obj.methodology_code,
            "base_year": meta_obj.base_year,
            "price_basis": meta_obj.price_basis,
            "vintage_tag": f"FRED Cache ({clean_pts[-1][0]})" if clean_pts else "FRED Verified",
        }
        return meta, clean_pts

    if indicator_code in UNAVAILABLE_DOMESTIC_METADATA:
        return None, []

    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db, indicator_code=indicator_code, region_code=region_code, include_missing=False
    )
    if not segs:
        return None, []

    seg = segs[0]
    clean_pts = []
    for pt in seg.points:
        if pt.is_missing or pt.original_value is None:
            continue
        val = float(pt.normalized_value if pt.normalized_value is not None else pt.original_value)
        clean_pts.append((pt.reference_period_label, val, str(pt.observation_id)))

    if not clean_pts:
        return None, []

    meta = {
        "indicator_code": seg.indicator_code,
        "title": seg.indicator_title,
        "freq_code": seg.freq_code,
        "unit_symbol": seg.canonical_unit_symbol or seg.canonical_unit_code,
        "unit_family": _infer_unit_family(seg.indicator_code, seg.canonical_unit_symbol or seg.canonical_unit_code),
        "source_scope": "CORE_POSTGRES",
        "institution_name": seg.institution_name,
        "dataset_code": seg.dataset_code,
        "methodology_code": seg.methodology_code,
        "base_year": seg.base_year,
        "price_basis": seg.price_basis,
        "vintage_tag": seg.latest_observation.vintage_tag if seg.latest_observation else "Core Verified",
    }
    return meta, clean_pts


def _align_lagged_pairs(
    drv_pts: Sequence[Tuple[str, float, Optional[str]]],
    tgt_pts: Sequence[Tuple[str, float, Optional[str]]],
    lag_periods: int,
) -> Tuple[List[str], List[float], List[float]]:
    """Aligns Y_t against X_{t - lag_periods} strictly over overlapping period keys without interpolation."""
    if lag_periods < 0:
        lag_periods = 0
    drv_map_idx = {lbl: idx for idx, (lbl, _, _) in enumerate(drv_pts)}
    aligned_labels: List[str] = []
    xs: List[float] = []
    ys: List[float] = []

    for lbl, y_val, _ in tgt_pts:
        idx = drv_map_idx.get(lbl)
        if idx is None:
            continue
        lagged_idx = idx - lag_periods
        if lagged_idx < 0 or lagged_idx >= len(drv_pts):
            continue
        x_val = drv_pts[lagged_idx][1]
        aligned_labels.append(lbl)
        xs.append(x_val)
        ys.append(y_val)
    return aligned_labels, xs, ys


def _compute_target_impact(
    db: Session,
    *,
    drv_meta: Dict[str, Any],
    drv_pts: Sequence[Tuple[str, float, Optional[str]]],
    target_code: str,
    target_role: str,
    region_code: str,
    effective_driver_delta: float,
    lag_periods: int,
    driver_title_override: Optional[str] = None,
) -> ScenarioTargetImpact:
    if target_code in UNAVAILABLE_DOMESTIC_METADATA:
        um = UNAVAILABLE_DOMESTIC_METADATA[target_code]
        return ScenarioTargetImpact(
            target_indicator_code=target_code,
            target_title=um["title"],
            target_unit=um["unit_symbol"],
            target_role=target_role,  # type: ignore[arg-type]
            status="SOURCE_NOT_ONBOARDED",
            method_tier="METHOD_D_BLOCKED",
            channel_summary=f"Unavailable — {um['reason']}",
            caveats=[um["reason"]],
        )

    tgt_meta, tgt_pts = _load_series_points(db, target_code, region_code)
    if tgt_meta is None or not tgt_pts:
        return ScenarioTargetImpact(
            target_indicator_code=target_code,
            target_title=target_code,
            target_unit="units",
            target_role=target_role,  # type: ignore[arg-type]
            status="INSUFFICIENT_DATA",
            method_tier="METHOD_D_BLOCKED",
            channel_summary="No verified observations exist in Core PostgreSQL or active feeds for this indicator/region.",
            caveats=["Target series missing in PostgreSQL for selected region."],
        )

    if drv_meta["freq_code"] != tgt_meta["freq_code"]:
        return ScenarioTargetImpact(
            target_indicator_code=target_code,
            target_title=tgt_meta["title"],
            target_unit=tgt_meta["unit_symbol"],
            target_role=target_role,  # type: ignore[arg-type]
            status="INCOMPATIBLE_FREQUENCIES",
            method_tier="METHOD_D_BLOCKED",
            channel_summary=f"Frequency mismatch ({drv_meta['freq_code']} vs {tgt_meta['freq_code']}); refuses to blend without explicit aggregation.",
            caveats=["Match driver and target frequency (Annual vs Annual or Monthly vs Monthly)."],
        )

    aligned_labels, xs, ys = _align_lagged_pairs(drv_pts, tgt_pts, lag_periods)
    if len(xs) < 10:
        return ScenarioTargetImpact(
            target_indicator_code=target_code,
            target_title=tgt_meta["title"],
            target_unit=tgt_meta["unit_symbol"],
            target_role=target_role,  # type: ignore[arg-type]
            status="INSUFFICIENT_DATA",
            method_tier="METHOD_D_BLOCKED",
            sample_size=len(xs),
            channel_summary=f"Only {len(xs)} aligned lagged pairs found (minimum 10 required for empirical OLS sensitivity).",
            caveats=["Insufficient overlapping history to identify statistical sensitivity cleanly."],
        )

    ols = _compute_ols_regression(xs, ys)
    if not ols.get("computed"):
        return ScenarioTargetImpact(
            target_indicator_code=target_code,
            target_title=tgt_meta["title"],
            target_unit=tgt_meta["unit_symbol"],
            target_role=target_role,  # type: ignore[arg-type]
            status="INSUFFICIENT_DATA",
            method_tier="METHOD_D_BLOCKED",
            sample_size=len(xs),
            channel_summary=ols.get("appropriateness_note", "OLS sensitivity could not be estimated."),
            caveats=["Zero variance in aligned driver/target pairs."],
        )

    # Compute first-difference OLS as diagnostic companion to reveal trend-vs-shock contrast
    dxs = [xs[i] - xs[i - 1] for i in range(1, len(xs))]
    dys = [ys[i] - ys[i - 1] for i in range(1, len(ys))]
    diff_ols = _compute_ols_regression(dxs, dys) if len(dxs) >= 10 else {"computed": False}

    r_val, p_val = compute_pearson_and_pvalue(xs, ys)
    slope_beta = float(ols["slope_beta"])
    slope_se = float(ols["slope_std_err"])

    latest_lbl, latest_tgt_val, latest_obs_id = tgt_pts[-1]
    proj_delta = slope_beta * effective_driver_delta
    hypo_val = latest_tgt_val + proj_delta
    half_band = 1.96 * slope_se * abs(effective_driver_delta)
    # Also incorporate minimum residual dispersion floor if shock is huge or SE near 0
    lower_b = hypo_val - half_band
    upper_b = hypo_val + half_band
    delta_pct = (proj_delta / abs(latest_tgt_val) * 100.0) if abs(latest_tgt_val) > 1e-6 else None

    caveats: List[str] = []
    res_ar1 = ols.get("residual_ar1")
    if res_ar1 is not None and abs(float(res_ar1)) >= 0.7:
        caveats.append(
            f"High residual persistence (AR1={res_ar1:.2f}): secular trends may inflate level OLS R²; compare against first-difference sensitivity."
        )
    if p_val is not None and p_val >= 0.10:
        caveats.append(
            f"Weak statistical precision (p={p_val:.3f} ≥ 0.10): estimated sensitivity carries wide conditional uncertainty."
        )
    if lag_periods > 0:
        caveats.append(f"Evaluated with a {lag_periods}-period ({tgt_meta['freq_code']}) transmission lag from shock onset.")

    sign_word = "increase" if proj_delta > 0 else ("decrease" if proj_delta < 0 else "minimal change")
    summary = (
        f"Under historical OLS sensitivity (β={slope_beta:.4f}, R²={ols['r_squared']:.3f}, n={len(xs)}), "
        f"an effective driver shift of {effective_driver_delta:+.3f} {drv_meta['unit_symbol']} corresponds to a "
        f"hypothetical {sign_word} of {proj_delta:+.4f} {tgt_meta['unit_symbol']} (to {hypo_val:.3f} vs baseline {latest_tgt_val:.3f})."
    )

    return ScenarioTargetImpact(
        target_indicator_code=target_code,
        target_title=tgt_meta["title"],
        target_unit=tgt_meta["unit_symbol"],
        target_role=target_role,  # type: ignore[arg-type]
        status="COMPUTED",
        method_tier="METHOD_B_HISTORICAL_OLS",
        baseline_value=round(latest_tgt_val, 4),
        baseline_period=latest_lbl,
        baseline_observation_id=latest_obs_id,
        effective_driver_delta=round(effective_driver_delta, 4),
        hypothetical_value=round(hypo_val, 4),
        delta_in_target_units=round(proj_delta, 4),
        delta_pct_of_baseline=round(delta_pct, 2) if delta_pct is not None else None,
        confidence_level_pct=95,
        lower_bound_95=round(lower_b, 4),
        upper_bound_95=round(upper_b, 4),
        sample_size=len(xs),
        aligned_start_period=aligned_labels[0],
        aligned_end_period=aligned_labels[-1],
        pearson_r=round(r_val, 4) if r_val is not None else None,
        r_squared=float(ols["r_squared"]),
        p_value=round(p_val, 5) if p_val is not None else None,
        slope_beta=round(slope_beta, 5),
        slope_std_err=round(slope_se, 5),
        diff_slope_beta=round(float(diff_ols["slope_beta"]), 5) if diff_ols.get("computed") else None,
        diff_r_squared=float(diff_ols["r_squared"]) if diff_ols.get("computed") else None,
        residual_ar1=res_ar1,
        channel_summary=summary,
        caveats=caveats,
        metadata=_make_provenance_badge(
            tgt_meta,
            period=latest_lbl,
            region_code=region_code,
            classification="ILLUSTRATIVE_VALUE",
            uncertainty=f"OLS 95% band [{lower_b:.3f}, {upper_b:.3f}] across n={len(xs)} pairs ({aligned_labels[0]}..{aligned_labels[-1]}).",
        ),
    )


def _step_label(baseline_period: str, freq_code: str, step: int) -> str:
    if step == 0:
        return f"t0 ({baseline_period})"
    unit = "M" if freq_code == "M" else "Y"
    return f"t+{step}{unit}"


def _build_trajectory(
    *,
    baseline_value: float,
    baseline_period: str,
    freq_code: str,
    effective_driver_delta: float,
    slope_beta: float,
    slope_se: float,
    shock_profile: str,
    duration_periods: int,
    lag_periods: int,
    horizon_periods: int,
) -> List[ScenarioTrajectoryPoint]:
    points: List[ScenarioTrajectoryPoint] = [
        ScenarioTrajectoryPoint(
            step_index=0,
            period_label=_step_label(baseline_period, freq_code, 0),
            shock_applied_driver_units=0.0,
            baseline_value=round(baseline_value, 4),
            hypothetical_value=round(baseline_value, 4),
            delta=0.0,
            lower_bound_95=round(baseline_value, 4),
            upper_bound_95=round(baseline_value, 4),
            is_shock_active=False,
        )
    ]

    onset_step = max(1, 1 + lag_periods) if lag_periods > 0 else 1
    for step in range(1, horizon_periods + 1):
        rel = step - onset_step
        multiplier = 0.0
        if rel >= 0:
            if shock_profile == "sustained":
                multiplier = 1.0 if rel < duration_periods else 1.0
            elif shock_profile == "temporary":
                multiplier = 1.0 if rel < duration_periods else 0.0
            elif shock_profile == "tapered":
                if rel < duration_periods:
                    multiplier = max(0.0, 1.0 - (rel / max(1, duration_periods)) * 0.7)
                else:
                    multiplier = 0.0

        step_driver_delta = effective_driver_delta * multiplier
        step_delta = slope_beta * step_driver_delta
        hypo = baseline_value + step_delta
        half = 1.96 * slope_se * abs(step_driver_delta)
        points.append(
            ScenarioTrajectoryPoint(
                step_index=step,
                period_label=_step_label(baseline_period, freq_code, step),
                shock_applied_driver_units=round(step_driver_delta, 4),
                baseline_value=round(baseline_value, 4),
                hypothetical_value=round(hypo, 4),
                delta=round(step_delta, 4),
                lower_bound_95=round(hypo - half, 4),
                upper_bound_95=round(hypo + half, 4),
                is_shock_active=multiplier > 0.0,
            )
        )
    return points


def _build_sensitivity_curve(
    *,
    shock_value: float,
    shock_unit: str,
    driver_baseline: float,
    driver_unit_family: str,
    target_baseline: float,
    slope_beta: float,
    slope_se: float,
) -> List[SensitivityCurvePoint]:
    ref_mag = abs(shock_value) if abs(shock_value) > 1e-6 else 10.0
    multipliers = [-1.0, -0.5, -0.25, 0.0, 0.25, 0.5, 1.0, 1.5]
    curve: List[SensitivityCurvePoint] = []

    for m in multipliers:
        sv = round(ref_mag * m, 3)
        if driver_unit_family == "rate_pct":
            if shock_unit == "bps":
                eff_d = sv / 100.0
            elif shock_unit == "pp":
                eff_d = sv
            else:
                eff_d = driver_baseline * (sv / 100.0)
        else:
            eff_d = driver_baseline * (sv / 100.0) if shock_unit == "%" else sv

        est_delta = slope_beta * eff_d
        hypo = target_baseline + est_delta
        half = 1.96 * slope_se * abs(eff_d)
        curve.append(
            SensitivityCurvePoint(
                shock_value=sv,
                shock_label=f"{sv:+.2f} {shock_unit}" if sv != 0 else "0 (Baseline)",
                estimated_delta=round(est_delta, 4),
                hypothetical_value=round(hypo, 4),
                lower_bound_95=round(hypo - half, 4),
                upper_bound_95=round(hypo + half, 4),
            )
        )
    return curve


class ScenarioLabService:
    """Backend service powering /api/v1/scenarios/*."""

    @classmethod
    def _build_indicator_options(cls, db: Session, region_code: str = "IND") -> List[ScenarioIndicatorOption]:
        options: List[ScenarioIndicatorOption] = []
        for code, meta in MONTHLY_SERIES_CATALOG.items():
            _, pts, _ = TransmissionMonthlyProvider.get_series(code)
            fam = _infer_unit_family(code, meta.unit_symbol)
            latest = pts[-1] if pts else None
            options.append(
                ScenarioIndicatorOption(
                    indicator_code=code,
                    title=meta.title,
                    freq_code=meta.freq_code,
                    unit_symbol=meta.unit_symbol,
                    unit_family=fam,  # type: ignore[arg-type]
                    source_scope="VERIFIED_MONTHLY_FRED",
                    allowed_shock_units=_allowed_units_for_family(fam),  # type: ignore[arg-type]
                    latest_value=round(float(latest.value), 4) if latest and latest.value is not None else None,
                    latest_period=latest.period_label if latest else None,
                    observation_count=len(pts),
                    is_available=len(pts) >= 10,
                    unavailable_reason=None if len(pts) >= 10 else "Monthly feed temporarily empty",
                    source_institution=meta.institution_name,
                    dataset_code=meta.dataset_code,
                    methodology_code=meta.methodology_code,
                    base_year=meta.base_year,
                    price_basis=meta.price_basis,
                    vintage_tag=f"FRED Cache ({latest.period_label})" if latest else "FRED Verified",
                )
            )

        inds = db.execute(select(EconomicIndicator).order_by(EconomicIndicator.indicator_code)).scalars().all()
        for ind in inds:
            if ind.indicator_code.startswith("IN_STATE_"):
                continue  # State panels belong to Regional State Explorer; national macro lab uses national/global series
            meta, pts = _load_series_points(db, ind.indicator_code, region_code)
            if not pts or meta is None:
                continue
            fam = meta["unit_family"]
            latest_lbl, latest_val, _ = pts[-1]
            options.append(
                ScenarioIndicatorOption(
                    indicator_code=ind.indicator_code,
                    title=ind.title,
                    freq_code=meta["freq_code"],
                    unit_symbol=meta["unit_symbol"],
                    unit_family=fam,  # type: ignore[arg-type]
                    source_scope="CORE_POSTGRES",
                    allowed_shock_units=_allowed_units_for_family(fam),  # type: ignore[arg-type]
                    latest_value=round(latest_val, 4),
                    latest_period=latest_lbl,
                    observation_count=len(pts),
                    is_available=len(pts) >= 10,
                    unavailable_reason=None,
                    source_institution=meta.get("institution_name"),
                    dataset_code=meta.get("dataset_code"),
                    methodology_code=meta.get("methodology_code"),
                    base_year=meta.get("base_year"),
                    price_basis=meta.get("price_basis"),
                    vintage_tag=meta.get("vintage_tag"),
                )
            )
        return options

    @classmethod
    def get_directory(
        cls,
        db: Session,
        *,
        region_code: str = "IND",
        actor: Optional[User] = None,
    ) -> ScenarioDirectoryResponse:
        options = cls._build_indicator_options(db, region_code=region_code)
        opt_map = {o.indicator_code: o for o in options}

        template_items: List[ScenarioTemplateItem] = []
        cat_counts: Dict[str, Tuple[int, int]] = {c.code: (0, 0) for c in CATEGORIES}

        for tpl in SCENARIO_TEMPLATE_DEFS:
            missing: List[str] = []
            for check_code in (tpl.driver_indicator_code, tpl.target_indicator_code):
                if check_code in UNAVAILABLE_DOMESTIC_METADATA:
                    missing.append(check_code)
                elif check_code not in opt_map or not opt_map[check_code].is_available:
                    missing.append(check_code)

            avail_status: str = "AVAILABLE"
            if any(m in UNAVAILABLE_DOMESTIC_METADATA for m in missing):
                avail_status = "SOURCE_NOT_ONBOARDED"
            elif missing:
                avail_status = "INSUFFICIENT_DATA"

            drv_opt = opt_map.get(tpl.driver_indicator_code)
            tgt_opt = opt_map.get(tpl.target_indicator_code)
            drv_title = (
                drv_opt.title
                if drv_opt
                else UNAVAILABLE_DOMESTIC_METADATA.get(tpl.driver_indicator_code, {}).get("title", tpl.driver_indicator_code)
            )
            tgt_title = (
                tgt_opt.title
                if tgt_opt
                else UNAVAILABLE_DOMESTIC_METADATA.get(tpl.target_indicator_code, {}).get("title", tpl.target_indicator_code)
            )
            drv_fam = (
                drv_opt.unit_family
                if drv_opt
                else UNAVAILABLE_DOMESTIC_METADATA.get(tpl.driver_indicator_code, {}).get("unit_family", "rate_pct")
            )
            allowed_units = _allowed_units_for_family(drv_fam)

            av, unav = cat_counts.get(tpl.category_code, (0, 0))
            if avail_status == "AVAILABLE":
                cat_counts[tpl.category_code] = (av + 1, unav)
            else:
                cat_counts[tpl.category_code] = (av, unav + 1)

            cat_obj = CATEGORY_LOOKUP[tpl.category_code]
            template_items.append(
                ScenarioTemplateItem(
                    scenario_code=tpl.scenario_code,
                    title=tpl.title,
                    category_code=tpl.category_code,
                    category_label=cat_obj.label,
                    description=tpl.description,
                    driver_indicator_code=tpl.driver_indicator_code,
                    driver_title=drv_title,
                    target_indicator_code=tpl.target_indicator_code,
                    target_title=tgt_title,
                    secondary_target_codes=list(tpl.secondary_target_codes),
                    default_frequency=tpl.default_frequency,
                    allowed_frequencies=[tpl.default_frequency],
                    default_shock_value=tpl.default_shock_value,
                    default_shock_unit=tpl.default_shock_unit,  # type: ignore[arg-type]
                    allowed_shock_units=allowed_units,  # type: ignore[arg-type]
                    default_duration_periods=tpl.default_duration_periods,
                    default_lag_periods=tpl.default_lag_periods,
                    min_shock_bound=tpl.min_shock_bound,
                    max_shock_bound=tpl.max_shock_bound,
                    availability_status=avail_status,  # type: ignore[arg-type]
                    missing_sources=missing,
                    theoretical_mechanism=tpl.theoretical_mechanism,
                    transmission_steps=list(tpl.transmission_steps),
                    empirical_method_hint=tpl.empirical_method_hint,
                    limitations=list(tpl.limitations),
                )
            )

        categories = [
            ScenarioCategorySummary(
                category_code=c.code,
                category_label=c.label,
                description=c.description,
                available_count=(len(options) if c.code == "custom_experiment" else cat_counts[c.code][0]),
                unavailable_count=(0 if c.code == "custom_experiment" else cat_counts[c.code][1]),
            )
            for c in CATEGORIES
        ]

        saved_list: List[SavedScenarioItem] = []
        if actor is not None:
            saved_list = cls.list_saved_scenarios(db, actor=actor)

        return ScenarioDirectoryResponse(
            categories=categories,
            templates=template_items,
            indicator_options=options,
            saved_scenarios=saved_list,
            data_disclaimer=SCENARIO_LAB_DISCLAIMER,
        )

    @classmethod
    def _validate_and_convert_shock(
        cls,
        *,
        shock_value: float,
        shock_unit: str,
        baseline_val: Optional[float],
        unit_family: str,
        unit_symbol: str,
        tpl: Optional[ScenarioTemplateDef],
    ) -> float:
        if not math.isfinite(shock_value):
            raise AppError(
                code="INVALID_SCENARIO_PARAMETERS",
                message="Shock value must be a finite numeric value.",
                status_code=400,
            )

        allowed = _allowed_units_for_family(unit_family)
        if shock_unit not in allowed:
            raise AppError(
                code="INVALID_SHOCK_UNIT",
                message=f"Shock unit '{shock_unit}' is incompatible with '{unit_symbol}' ({unit_family}). Allowed units: {', '.join(allowed)}.",
                status_code=400,
            )

        if unit_family == "rate_pct":
            if shock_unit == "bps":
                eff_delta = shock_value / 100.0
            elif shock_unit == "pp":
                eff_delta = shock_value
            elif shock_unit == "%":
                if baseline_val is None or baseline_val <= 0:
                    raise AppError(
                        code="INVALID_SHOCK_UNIT",
                        message="Relative '%' shock cannot be applied cleanly when driver baseline is zero, negative, or missing; use 'pp' or 'bps' instead.",
                        status_code=400,
                    )
                eff_delta = baseline_val * (shock_value / 100.0)
            else:
                eff_delta = shock_value
        else:
            if shock_unit == "%":
                if shock_value <= -99.0:
                    raise AppError(
                        code="INVALID_SCENARIO_PARAMETERS",
                        message="Relative percentage drop cannot be -99% or lower (would force non-positive price/FX benchmark).",
                        status_code=400,
                    )
                eff_delta = (baseline_val * (shock_value / 100.0)) if baseline_val is not None else shock_value
            elif shock_unit == "abs":
                if baseline_val is not None and (baseline_val + shock_value) <= 0:
                    raise AppError(
                        code="INVALID_SCENARIO_PARAMETERS",
                        message=f"Absolute drop {shock_value} {unit_symbol} would force {baseline_val + shock_value:.2f} ≤ 0.",
                        status_code=400,
                    )
                eff_delta = shock_value
            else:
                eff_delta = shock_value

        if tpl is not None:
            tpl_min, tpl_max = tpl.min_shock_bound, tpl.max_shock_bound
            if tpl.default_shock_unit == "bps":
                tpl_min, tpl_max = tpl_min / 100.0, tpl_max / 100.0
            elif tpl.default_shock_unit == "%" and baseline_val is not None and baseline_val > 0:
                tpl_min = baseline_val * (tpl_min / 100.0)
                tpl_max = baseline_val * (tpl_max / 100.0)
            low_b = min(tpl_min * 3.0, -abs(tpl_min) * 3.0)
            high_b = max(tpl_max * 3.0, abs(tpl_max) * 3.0)
            if eff_delta < low_b or eff_delta > high_b:
                raise AppError(
                    code="INVALID_SCENARIO_PARAMETERS",
                    message=f"Shock magnitude {shock_value} {shock_unit} exceeds defensible laboratory stress bounds.",
                    status_code=400,
                )

        return eff_delta

    @classmethod
    def _check_ml_model_status(cls, db: Session, target_code: str) -> str:
        row = db.execute(
            select(ModelRegistry)
            .join(EconomicIndicator, ModelRegistry.target_indicator_id == EconomicIndicator.id)
            .where(EconomicIndicator.indicator_code == target_code, ModelRegistry.status == "approved")
        ).first()
        if row is not None:
            return "Approved ML model exists in registry; cross-checked alongside Method B OLS sensitivity."
        return "Method C (Multivariate ML Model): Unavailable — registered ML models are univariate forecast candidates awaiting governance approval; evaluated strictly via Method B empirical OLS."

    @classmethod
    def evaluate_scenario(
        cls,
        db: Session,
        payload: ScenarioEvaluateRequest,
        *,
        actor: Optional[User] = None,
        persist: bool = False,
    ) -> ScenarioEvaluateResponse:
        tpl: Optional[ScenarioTemplateDef] = None
        if payload.scenario_code and payload.scenario_code in TEMPLATE_MAP:
            tpl = TEMPLATE_MAP[payload.scenario_code]
            driver_code = payload.custom_driver_code or tpl.driver_indicator_code
            target_code = payload.custom_target_code or tpl.target_indicator_code
            secondary_codes = (
                list(payload.secondary_target_codes)
                if payload.secondary_target_codes is not None
                else list(tpl.secondary_target_codes)
            )
            cat_code = tpl.category_code
            cat_label = CATEGORY_LOOKUP[cat_code].label
            title = payload.scenario_name or tpl.title
            steps = list(tpl.transmission_steps)
            theory = tpl.theoretical_mechanism
            tpl_limits = list(tpl.limitations)
            scenario_code = tpl.scenario_code
        else:
            if not payload.custom_driver_code or not payload.custom_target_code:
                raise AppError(
                    code="INVALID_SCENARIO_PARAMETERS",
                    message="Provide a valid scenario_code or both custom_driver_code and custom_target_code.",
                    status_code=400,
                )
            driver_code = payload.custom_driver_code
            target_code = payload.custom_target_code
            secondary_codes = list(payload.secondary_target_codes or [])
            cat_code = "custom_experiment"
            cat_label = CATEGORY_LOOKUP[cat_code].label
            title = payload.scenario_name or f"Custom Shock: {driver_code} → {target_code}"
            steps = [driver_code, "Empirical Lagged Transmission Channel", target_code]
            theory = f"User-configured comparative shock exploring how changes in {driver_code} align with changes in {target_code}."
            tpl_limits = ["User-defined experiment; inspect residual autocorrelation and sample size caveats carefully."]
            scenario_code = payload.scenario_code or "custom_experiment"

        if driver_code == target_code:
            raise AppError(
                code="INVALID_SCENARIO_PARAMETERS",
                message="Driver indicator and primary target indicator must be distinct economic series.",
                status_code=400,
            )

        # Load driver series or detect un-onboarded domestic source cleanly
        if driver_code in UNAVAILABLE_DOMESTIC_METADATA:
            if persist and actor is not None:
                raise AppError(
                    code="SCENARIO_NOT_COMPUTABLE",
                    message="Cannot save a blocked/unavailable scenario simulation; only verified computable scenarios may be persisted.",
                    status_code=400,
                )
            um = UNAVAILABLE_DOMESTIC_METADATA[driver_code]
            cls._validate_and_convert_shock(
                shock_value=payload.shock_value,
                shock_unit=payload.shock_unit,
                baseline_val=None,
                unit_family=um["unit_family"],
                unit_symbol=um["unit_symbol"],
                tpl=tpl,
            )
            missing_list = [driver_code]
            if target_code in UNAVAILABLE_DOMESTIC_METADATA:
                missing_list.append(target_code)
            blocked_impact = ScenarioTargetImpact(
                target_indicator_code=target_code,
                target_title=UNAVAILABLE_DOMESTIC_METADATA.get(target_code, {}).get("title", target_code),
                target_unit=UNAVAILABLE_DOMESTIC_METADATA.get(target_code, {}).get("unit_symbol", "units"),
                target_role="primary",
                status="SOURCE_NOT_ONBOARDED",
                method_tier="METHOD_D_BLOCKED",
                channel_summary=um["reason"],
                caveats=[um["reason"]],
            )
            return ScenarioEvaluateResponse(
                scenario_code=scenario_code,
                title=title,
                category_code=cat_code,
                category_label=cat_label,
                region_code=payload.region_code,
                frequency=payload.frequency or um["freq_code"],
                status="SOURCE_NOT_ONBOARDED",
                computed=False,
                driver_indicator_code=driver_code,
                driver_title=um["title"],
                driver_unit=um["unit_symbol"],
                shock_input={
                    "shock_value": payload.shock_value,
                    "shock_unit": payload.shock_unit,
                    "shock_profile": payload.shock_profile,
                    "duration_periods": payload.duration_periods,
                    "lag_periods": payload.lag_periods,
                },
                missing_sources=missing_list,
                primary_impact=blocked_impact,
                secondary_impacts=[],
                trajectory=[],
                sensitivity_curve=[],
                transmission_pathway=[
                    TransmissionChannelNode(
                        step_order=i + 1,
                        node_label=s,
                        direction="conditional",
                        channel_role="Unavailable Domestic Feed" if i == 0 else "Blocked",
                        evidence_type="ECONOMIC_THEORY",
                        empirical_status="UNAVAILABLE_MISSING_DATA",
                        missing_indicators=missing_list,
                        empirical_link_note=um["reason"],
                    )
                    for i, s in enumerate(steps)
                ],
                policy_arena=build_policy_decision_arena(
                    db,
                    region_code=payload.region_code,
                    selected_policy_codes=payload.selected_policy_codes,
                    load_series_fn=_load_series_points,
                ),
                historical_reality_check=build_historical_reality_check(
                    db,
                    region_code=payload.region_code,
                    frequency=payload.frequency or um["freq_code"],
                    driver_code=driver_code,
                    target_code=target_code,
                    load_series_fn=_load_series_points,
                ),
                input_classifications=[
                    InputClassificationEntry(
                        field_name=f"Requested Shock ({driver_code})",
                        display_value=f"{payload.shock_value:+.2f} {payload.shock_unit}",
                        classification="USER_DEFINED_ASSUMPTION",
                        classification_label="User-Defined Assumption",
                    ),
                    InputClassificationEntry(
                        field_name="Empirical Baseline Status",
                        display_value=f"Missing: {', '.join(missing_list)}",
                        classification="HISTORICAL_REFERENCE",
                        classification_label="Official Source Pending Onboarding",
                    ),
                ],
                explanation=ScenarioExplanationPanel(
                    what_changed=f"Requested shock: {payload.shock_value:+.2f} {payload.shock_unit} on {um['title']}.",
                    economic_mechanism=theory,
                    empirical_finding="Simulation blocked — required official domestic time series is not yet onboarded; Economic Pulse refuses to fabricate placeholder elasticities or synthetic baselines.",
                    methodological_basis="Method D (Honesty Guard): Zero fabricated numbers.",
                    historical_vs_hypothetical_boundary="No historical baseline exists because source portal clearance is pending.",
                    confidence_and_caveats=um["reason"],
                    non_causality_notice=SCENARIO_LAB_DISCLAIMER,
                ),
                assumptions=["No synthetic defaults substituted for un-onboarded official domestic feeds."],
                limitations=tpl_limits + [um["reason"]],
                methodology_version=SCENARIO_METHODOLOGY_VERSION,
                ml_status_note=cls._check_ml_model_status(db, target_code),
                data_distinction="Blocked — Missing Official Domestic Dataset",
            )

        # Build shock package: multi-shock if payload.shocks provided, else single primary shock
        shock_items = list(payload.shocks) if payload.shocks else []
        if shock_items:
            seen_drivers = [s.driver_indicator_code for s in shock_items]
            if len(set(seen_drivers)) != len(seen_drivers):
                raise AppError(
                    code="INVALID_SCENARIO_PARAMETERS",
                    message="Simultaneous shocks must target distinct driver indicators.",
                    status_code=400,
                )
            primary_shock_item = shock_items[0]
            driver_code = primary_shock_item.driver_indicator_code
            primary_shock_val = primary_shock_item.shock_value
            primary_shock_unit = primary_shock_item.shock_unit
            primary_lag = primary_shock_item.lag_periods
        else:
            primary_shock_val = payload.shock_value
            primary_shock_unit = payload.shock_unit
            primary_lag = payload.lag_periods
            shock_items = []

        if driver_code == target_code:
            raise AppError(
                code="INVALID_SCENARIO_PARAMETERS",
                message="Driver indicator and primary target indicator must be distinct economic series.",
                status_code=400,
            )

        drv_meta, drv_pts = _load_series_points(db, driver_code, payload.region_code)
        if drv_meta is None or not drv_pts:
            raise AppError(
                code="INSUFFICIENT_DATA",
                message=f"No verified observations available for driver indicator '{driver_code}' ({payload.region_code}).",
                status_code=400,
            )

        if payload.frequency and payload.frequency != drv_meta["freq_code"]:
            raise AppError(
                code="INCOMPATIBLE_FREQUENCIES",
                message=f"Requested frequency '{payload.frequency}' does not match verified frequency '{drv_meta['freq_code']}' of '{driver_code}'.",
                status_code=400,
            )

        drv_lbl, drv_baseline, drv_obs_id = drv_pts[-1]
        eff_delta = cls._validate_and_convert_shock(
            shock_value=primary_shock_val,
            shock_unit=primary_shock_unit,
            baseline_val=drv_baseline,
            unit_family=drv_meta["unit_family"],
            unit_symbol=drv_meta["unit_symbol"],
            tpl=tpl,
        )
        drv_hypo = drv_baseline + eff_delta

        primary = _compute_target_impact(
            db,
            drv_meta=drv_meta,
            drv_pts=drv_pts,
            target_code=target_code,
            target_role="primary",
            region_code=payload.region_code,
            effective_driver_delta=eff_delta,
            lag_periods=primary_lag,
        )

        # Evaluate multi-shock additive contributions if additional simultaneous shocks were supplied
        is_multi_shock = len(shock_items) > 1
        shock_breakdown: List[ShockContributionBreakdown] = [
            ShockContributionBreakdown(
                driver_indicator_code=driver_code,
                driver_title=drv_meta["title"],
                driver_unit=drv_meta["unit_symbol"],
                driver_baseline_value=round(drv_baseline, 4),
                driver_baseline_period=drv_lbl,
                shock_value=primary_shock_val,
                shock_unit=primary_shock_unit,  # type: ignore[arg-type]
                effective_driver_delta=round(eff_delta, 4),
                lag_periods=primary_lag,
                target_contribution_delta=primary.delta_in_target_units,
                lower_bound_95=primary.lower_bound_95,
                upper_bound_95=primary.upper_bound_95,
                slope_beta=primary.slope_beta,
                r_squared=primary.r_squared,
                sample_size=primary.sample_size,
                status=primary.status,
                driver_observation_id=drv_obs_id,
                metadata=_make_provenance_badge(
                    drv_meta,
                    period=drv_lbl,
                    region_code=payload.region_code,
                    classification="OFFICIAL_OBSERVED_BASELINE",
                ),
            )
        ]

        extra_missing: List[str] = []
        extra_caveats: List[str] = []
        if is_multi_shock and primary.status == "COMPUTED":
            for extra in shock_items[1:]:
                if extra.driver_indicator_code == target_code:
                    raise AppError(
                        code="INVALID_SCENARIO_PARAMETERS",
                        message=f"Simultaneous shock driver '{extra.driver_indicator_code}' cannot equal the target indicator.",
                        status_code=400,
                    )
                if extra.driver_indicator_code in UNAVAILABLE_DOMESTIC_METADATA:
                    extra_missing.append(extra.driver_indicator_code)
                    shock_breakdown.append(
                        ShockContributionBreakdown(
                            driver_indicator_code=extra.driver_indicator_code,
                            driver_title=UNAVAILABLE_DOMESTIC_METADATA[extra.driver_indicator_code]["title"],
                            driver_unit=UNAVAILABLE_DOMESTIC_METADATA[extra.driver_indicator_code]["unit_symbol"],
                            shock_value=extra.shock_value,
                            shock_unit=extra.shock_unit,
                            lag_periods=extra.lag_periods,
                            status="SOURCE_NOT_ONBOARDED",
                        )
                    )
                    continue
                emeta, epts = _load_series_points(db, extra.driver_indicator_code, payload.region_code)
                if emeta is None or not epts:
                    extra_missing.append(extra.driver_indicator_code)
                    shock_breakdown.append(
                        ShockContributionBreakdown(
                            driver_indicator_code=extra.driver_indicator_code,
                            driver_title=extra.driver_indicator_code,
                            driver_unit="units",
                            shock_value=extra.shock_value,
                            shock_unit=extra.shock_unit,
                            lag_periods=extra.lag_periods,
                            status="INSUFFICIENT_DATA",
                        )
                    )
                    continue
                if emeta["freq_code"] != drv_meta["freq_code"]:
                    raise AppError(
                        code="INCOMPATIBLE_FREQUENCIES",
                        message=f"Simultaneous shock '{extra.driver_indicator_code}' ({emeta['freq_code']}) cannot be blended silently with '{driver_code}' ({drv_meta['freq_code']}).",
                        status_code=400,
                    )
                elbl, ebase, eobs_id = epts[-1]
                eedelta = cls._validate_and_convert_shock(
                    shock_value=extra.shock_value,
                    shock_unit=extra.shock_unit,
                    baseline_val=ebase,
                    unit_family=emeta["unit_family"],
                    unit_symbol=emeta["unit_symbol"],
                    tpl=None,
                )
                eimp = _compute_target_impact(
                    db,
                    drv_meta=emeta,
                    drv_pts=epts,
                    target_code=target_code,
                    target_role="primary",
                    region_code=payload.region_code,
                    effective_driver_delta=eedelta,
                    lag_periods=extra.lag_periods,
                )
                shock_breakdown.append(
                    ShockContributionBreakdown(
                        driver_indicator_code=extra.driver_indicator_code,
                        driver_title=emeta["title"],
                        driver_unit=emeta["unit_symbol"],
                        driver_baseline_value=round(ebase, 4),
                        driver_baseline_period=elbl,
                        shock_value=extra.shock_value,
                        shock_unit=extra.shock_unit,
                        effective_driver_delta=round(eedelta, 4),
                        lag_periods=extra.lag_periods,
                        target_contribution_delta=eimp.delta_in_target_units,
                        lower_bound_95=eimp.lower_bound_95,
                        upper_bound_95=eimp.upper_bound_95,
                        slope_beta=eimp.slope_beta,
                        r_squared=eimp.r_squared,
                        sample_size=eimp.sample_size,
                        status=eimp.status,
                        driver_observation_id=eobs_id,
                        metadata=_make_provenance_badge(
                            emeta,
                            period=elbl,
                            region_code=payload.region_code,
                            classification="OFFICIAL_OBSERVED_BASELINE",
                        ),
                    )
                )

            valid_contribs = [b for b in shock_breakdown if b.status == "COMPUTED" and b.target_contribution_delta is not None]
            if len(valid_contribs) > 1 and primary.baseline_value is not None:
                comb_delta = sum(float(b.target_contribution_delta) for b in valid_contribs)
                comb_half = math.sqrt(
                    sum(
                        (((float(b.upper_bound_95) - float(b.lower_bound_95)) / 2.0) ** 2)
                        for b in valid_contribs
                        if b.lower_bound_95 is not None and b.upper_bound_95 is not None
                    )
                )
                comb_hypo = primary.baseline_value + comb_delta
                comb_pct = (comb_delta / abs(primary.baseline_value) * 100.0) if abs(primary.baseline_value) > 1e-6 else None
                extra_caveats.append(
                    "Multi-shock superposition combines bivariate OLS sensitivities additively assuming orthogonal shocks; cross-covariance & feedback loops between simultaneous shocks are excluded."
                )
                primary = primary.model_copy(
                    update={
                        "method_tier": "METHOD_B_MULTI_SHOCK_SUPERPOSITION",
                        "hypothetical_value": round(comb_hypo, 4),
                        "delta_in_target_units": round(comb_delta, 4),
                        "delta_pct_of_baseline": round(comb_pct, 2) if comb_pct is not None else None,
                        "lower_bound_95": round(comb_hypo - comb_half, 4),
                        "upper_bound_95": round(comb_hypo + comb_half, 4),
                        "caveats": list(primary.caveats) + extra_caveats,
                        "channel_summary": (
                            f"Combined multi-shock partial-equilibrium impact across {len(valid_contribs)} simultaneous drivers shifts "
                            f"{primary.target_title} by {comb_delta:+.4f} {primary.target_unit} (to {comb_hypo:.3f} vs baseline {primary.baseline_value:.3f})."
                        ),
                    }
                )

        sec_impacts: List[ScenarioTargetImpact] = []
        for sc in secondary_codes:
            if sc in {driver_code, target_code}:
                continue
            sec_impacts.append(
                _compute_target_impact(
                    db,
                    drv_meta=drv_meta,
                    drv_pts=drv_pts,
                    target_code=sc,
                    target_role="secondary",
                    region_code=payload.region_code,
                    effective_driver_delta=eff_delta,
                    lag_periods=primary_lag,
                )
            )

        missing_sources = list(extra_missing)
        if primary.status in {"SOURCE_NOT_ONBOARDED", "INSUFFICIENT_DATA", "INCOMPATIBLE_FREQUENCIES"}:
            missing_sources.append(primary.target_indicator_code)

        trajectory: List[ScenarioTrajectoryPoint] = []
        sensitivity: List[SensitivityCurvePoint] = []
        if primary.status == "COMPUTED" and primary.baseline_value is not None and primary.slope_beta is not None:
            eff_combined_delta_for_traj = eff_delta
            eff_slope_for_traj = primary.slope_beta
            eff_se_for_traj = primary.slope_std_err or 0.0
            if is_multi_shock and primary.delta_in_target_units is not None and abs(eff_delta) > 1e-9:
                # Preserve exact combined delta at full shock activation while tracing profile & lag
                eff_slope_for_traj = primary.delta_in_target_units / eff_delta
                comb_half_b = ((primary.upper_bound_95 or primary.hypothetical_value) - (primary.lower_bound_95 or primary.hypothetical_value)) / 2.0
                eff_se_for_traj = comb_half_b / (1.96 * abs(eff_delta))

            trajectory = _build_trajectory(
                baseline_value=primary.baseline_value,
                baseline_period=primary.baseline_period or drv_lbl,
                freq_code=drv_meta["freq_code"],
                effective_driver_delta=eff_combined_delta_for_traj,
                slope_beta=eff_slope_for_traj,
                slope_se=eff_se_for_traj,
                shock_profile=payload.shock_profile,
                duration_periods=payload.duration_periods,
                lag_periods=primary_lag,
                horizon_periods=payload.horizon_periods,
            )
            sensitivity = _build_sensitivity_curve(
                shock_value=primary_shock_val,
                shock_unit=primary_shock_unit,
                driver_baseline=drv_baseline,
                driver_unit_family=drv_meta["unit_family"],
                target_baseline=primary.baseline_value,
                slope_beta=primary.slope_beta,
                slope_se=primary.slope_std_err or 0.0,
            )

        pathway_nodes = build_transmission_explorer_nodes(
            steps=steps,
            driver_meta=drv_meta,
            driver_baseline=drv_baseline,
            driver_hypo=drv_hypo,
            primary_impact=primary,
            secondary_impacts=sec_impacts,
            theory=theory,
            lag_periods=primary_lag,
            missing_sources=missing_sources,
        )

        sectoral_impacts = build_sectoral_impact_explorer(
            db,
            frequency=drv_meta["freq_code"],
            region_code=payload.region_code,
            driver_meta=drv_meta,
            driver_pts=drv_pts,
            effective_driver_delta=eff_delta,
            lag_periods=primary_lag,
            primary_code=target_code,
            target_impact_fn=_compute_target_impact,
            load_series_fn=_load_series_points,
        )

        policy_arena = build_policy_decision_arena(
            db,
            region_code=payload.region_code,
            selected_policy_codes=payload.selected_policy_codes,
            load_series_fn=_load_series_points,
        )

        historical_episodes = build_historical_reality_check(
            db,
            region_code=payload.region_code,
            frequency=drv_meta["freq_code"],
            driver_code=driver_code,
            target_code=target_code,
            load_series_fn=_load_series_points,
        )

        input_classifications: List[InputClassificationEntry] = [
            InputClassificationEntry(
                field_name=f"Driver Baseline ({driver_code})",
                display_value=f"{drv_baseline:.3f} {drv_meta['unit_symbol']} ({drv_lbl})",
                classification="OFFICIAL_OBSERVED_BASELINE",
                classification_label="Official Observed Baseline",
                metadata=_make_provenance_badge(
                    drv_meta,
                    period=drv_lbl,
                    region_code=payload.region_code,
                    classification="OFFICIAL_OBSERVED_BASELINE",
                ),
            ),
            InputClassificationEntry(
                field_name="Shock Assumption(s)",
                display_value=", ".join(
                    f"{s.driver_indicator_code}: {s.shock_value:+.2f} {s.shock_unit}" for s in shock_breakdown
                ),
                classification="USER_DEFINED_ASSUMPTION",
                classification_label="User-Defined Assumption",
            ),
            InputClassificationEntry(
                field_name="Timing & Profile Parameters",
                display_value=f"Profile={payload.shock_profile}, Duration={payload.duration_periods} {drv_meta['freq_code']}, Lag={primary_lag}, Horizon={payload.horizon_periods}",
                classification="MODEL_PARAMETER",
                classification_label="Model Parameter",
            ),
            InputClassificationEntry(
                field_name=f"Primary Target Output ({target_code})",
                display_value=(
                    f"{primary.hypothetical_value} {primary.target_unit} (Δ {primary.delta_in_target_units:+.4f})"
                    if primary.status == "COMPUTED"
                    else primary.status
                ),
                classification="ILLUSTRATIVE_VALUE",
                classification_label="Hypothetical Conditional Sensitivity",
                metadata=primary.metadata,
            ),
        ]

        if primary.status == "COMPUTED":
            empirical_txt = (
                f"Across {primary.sample_size} aligned historical periods ({primary.aligned_start_period} to {primary.aligned_end_period}), "
                f"Pearson r = {primary.pearson_r}, R² = {primary.r_squared}, slope β = {primary.slope_beta} (SE {primary.slope_std_err}). "
                f"Under this conditional linear relationship{' (additive multi-shock bundle)' if is_multi_shock else ''}, the hypothetical outcome shifts from {primary.baseline_value} to {primary.hypothetical_value} {primary.target_unit} "
                f"(95% band [{primary.lower_bound_95}, {primary.upper_bound_95}])."
            )
            method_basis = f"{primary.method_tier} (lag={primary_lag} {drv_meta['freq_code']}, profile={payload.shock_profile}, duration={payload.duration_periods})."
            caveat_txt = " ".join(primary.caveats) if primary.caveats else "Linear sensitivity ignores nonlinear threshold effects and concurrent policy counter-reactions."
        else:
            empirical_txt = primary.channel_summary
            method_basis = "Method D (Honesty Guard — Blocked due to missing/unaligned official dataset)."
            caveat_txt = " ".join(primary.caveats)

        explanation = ScenarioExplanationPanel(
            what_changed=(
                f"Applied a {payload.shock_profile} "
                + (
                    f"{len(shock_breakdown)}-shock package ({', '.join(f'{b.driver_indicator_code} {b.shock_value:+.2f} {b.shock_unit}' for b in shock_breakdown)})"
                    if is_multi_shock
                    else f"{primary_shock_val:+.2f} {primary_shock_unit} shock (effective {eff_delta:+.3f} {drv_meta['unit_symbol']}) to {drv_meta['title']} (baseline {drv_baseline:.3f} at {drv_lbl})"
                )
                + f" for {payload.duration_periods} {drv_meta['freq_code']} periods with lag {primary_lag}."
            ),
            economic_mechanism=theory,
            empirical_finding=empirical_txt,
            methodological_basis=method_basis,
            historical_vs_hypothetical_boundary=(
                f"Baseline ({primary.baseline_period or drv_lbl}) is an observed official value; trajectory steps t+1..t+{payload.horizon_periods} are hypothetical conditional counterfactuals, NOT actual observations or forecasts."
            ),
            confidence_and_caveats=caveat_txt,
            non_causality_notice=SCENARIO_LAB_DISCLAIMER,
        )

        assumptions = [
            f"All omitted confounders and structural policy rules remain constant across the {payload.horizon_periods}-period scenario horizon.",
            f"Sensitivity slope is conditional on {drv_meta['freq_code']}-frequency aligned history without frequency blending or synthetic interpolation.",
            f"Primary conversion: {primary_shock_val:+.2f} {primary_shock_unit} equals {eff_delta:+.4f} {drv_meta['unit_symbol']} on baseline {drv_baseline:.4f}.",
        ]
        if is_multi_shock:
            assumptions.append("Multiple simultaneous shocks are combined additively without cross-interaction covariance estimation.")

        ml_note = cls._check_ml_model_status(db, target_code)

        response = ScenarioEvaluateResponse(
            simulation_id=None,
            scenario_code=scenario_code,
            title=title,
            category_code=cat_code,
            category_label=cat_label,
            region_code=payload.region_code,
            frequency=drv_meta["freq_code"],
            status=primary.status,
            computed=(primary.status == "COMPUTED"),
            is_multi_shock=is_multi_shock,
            driver_indicator_code=driver_code,
            driver_title=drv_meta["title"],
            driver_unit=drv_meta["unit_symbol"],
            driver_baseline_value=round(drv_baseline, 4),
            driver_baseline_period=drv_lbl,
            driver_hypothetical_value=round(drv_hypo, 4),
            driver_effective_delta=round(eff_delta, 4),
            driver_observation_id=drv_obs_id,
            shock_input={
                "scenario_code": scenario_code,
                "custom_driver_code": payload.custom_driver_code,
                "custom_target_code": payload.custom_target_code,
                "secondary_target_codes": secondary_codes,
                "shocks": [s.model_dump() for s in payload.shocks] if payload.shocks else None,
                "selected_policy_codes": payload.selected_policy_codes,
                "region_code": payload.region_code,
                "frequency": drv_meta["freq_code"],
                "shock_value": primary_shock_val,
                "shock_unit": primary_shock_unit,
                "shock_profile": payload.shock_profile,
                "duration_periods": payload.duration_periods,
                "lag_periods": primary_lag,
                "horizon_periods": payload.horizon_periods,
                "unit_family": drv_meta["unit_family"],
            },
            shock_breakdown=shock_breakdown,
            input_classifications=input_classifications,
            missing_sources=missing_sources,
            primary_impact=primary,
            secondary_impacts=sec_impacts,
            trajectory=trajectory,
            sensitivity_curve=sensitivity,
            transmission_pathway=pathway_nodes,
            sectoral_impacts=sectoral_impacts,
            policy_arena=policy_arena,
            historical_reality_check=historical_episodes,
            explanation=explanation,
            assumptions=assumptions,
            limitations=tpl_limits + primary.caveats,
            methodology_version=SCENARIO_METHODOLOGY_VERSION,
            ml_status_note=ml_note,
            data_distinction="Hypothetical Scenario Output (Conditional Counterfactual, Non-Causal)",
        )

        if persist and actor is not None:
            if primary.status != "COMPUTED":
                raise AppError(
                    code="SCENARIO_NOT_COMPUTABLE",
                    message="Cannot save a blocked/unavailable scenario simulation; only verified computable scenarios may be persisted.",
                    status_code=400,
                )
            reg_obj = db.execute(
                select(GeographicRegion).where(GeographicRegion.region_code == payload.region_code)
            ).scalar_one_or_none()
            if reg_obj is None:
                reg_obj = db.execute(
                    select(GeographicRegion).where(GeographicRegion.region_code == "IND")
                ).scalar_one()

            dumped = response.model_dump(mode="json")
            sim_row = PolicySimulation(
                user_id=actor.id,
                region_id=reg_obj.id,
                scenario_name=title[:160],
                shock_inputs_json={
                    **response.shock_input,
                    "scenario_code": scenario_code,
                    "category_label": cat_label,
                    "region_code": payload.region_code,
                    "methodology_version": SCENARIO_METHODOLOGY_VERSION,
                },
                projected_impacts_json=dumped,
            )
            db.add(sim_row)
            db.commit()
            db.refresh(sim_row)
            response.simulation_id = sim_row.id
            response.created_at = sim_row.created_at.isoformat()

        return response

    @classmethod
    def _row_to_saved_item(cls, row: PolicySimulation) -> SavedScenarioItem:
        inputs = row.shock_inputs_json or {}
        impacts = row.projected_impacts_json or {}
        primary = impacts.get("primary_impact", {})
        return SavedScenarioItem(
            id=row.id,
            scenario_name=row.scenario_name,
            scenario_code=str(inputs.get("scenario_code", "custom")),
            category_label=str(inputs.get("category_label", "Scenario Simulation")),
            region_code=str(inputs.get("region_code", "IND")),
            created_at=row.created_at.isoformat(),
            methodology_version=str(inputs.get("methodology_version", "v1")),
            shock_inputs=inputs,
            primary_summary={
                "driver_code": impacts.get("driver_indicator_code") or inputs.get("driver_indicator_code"),
                "target_code": primary.get("target_indicator_code") or inputs.get("target_indicator_code"),
                "baseline_value": primary.get("baseline_value", impacts.get("baseline_value")),
                "hypothetical_value": primary.get("hypothetical_value", impacts.get("projected_target_value")),
                "delta": primary.get("delta_in_target_units", impacts.get("projected_delta")),
                "target_unit": primary.get("target_unit", ""),
                "r_squared": primary.get("r_squared"),
            },
            outcome_payload=impacts,
        )

    @classmethod
    def list_saved_scenarios(cls, db: Session, *, actor: User) -> List[SavedScenarioItem]:
        rows = (
            db.execute(
                select(PolicySimulation)
                .where(PolicySimulation.user_id == actor.id)
                .order_by(PolicySimulation.created_at.desc())
                .limit(50)
            )
            .scalars()
            .all()
        )
        return [cls._row_to_saved_item(r) for r in rows]

    @classmethod
    def _get_owned_row(cls, db: Session, scenario_id: uuid.UUID, actor: User, roles: Sequence[str]) -> PolicySimulation:
        row = db.execute(select(PolicySimulation).where(PolicySimulation.id == scenario_id)).scalar_one_or_none()
        if row is None:
            raise AppError(
                code="SCENARIO_NOT_FOUND",
                message=f"Saved scenario '{scenario_id}' not found.",
                status_code=404,
            )
        if row.user_id != actor.id and "admin" not in roles:
            raise AppError(
                code="FORBIDDEN",
                message="You do not have permission to access or modify another user's saved scenario.",
                status_code=403,
            )
        return row

    @classmethod
    def get_saved_scenario(
        cls, db: Session, *, scenario_id: uuid.UUID, actor: User, roles: Sequence[str]
    ) -> SavedScenarioItem:
        row = cls._get_owned_row(db, scenario_id, actor, roles)
        return cls._row_to_saved_item(row)

    @classmethod
    def rename_saved_scenario(
        cls,
        db: Session,
        *,
        scenario_id: uuid.UUID,
        new_name: str,
        actor: User,
        roles: Sequence[str],
    ) -> SavedScenarioItem:
        row = cls._get_owned_row(db, scenario_id, actor, roles)
        clean_name = new_name.strip()[:160]
        if len(clean_name) < 2:
            raise AppError(code="INVALID_SCENARIO_NAME", message="Scenario name must be at least 2 characters.", status_code=400)
        row.scenario_name = clean_name
        db.commit()
        db.refresh(row)
        return cls._row_to_saved_item(row)

    @classmethod
    def duplicate_saved_scenario(
        cls,
        db: Session,
        *,
        scenario_id: uuid.UUID,
        actor: User,
        roles: Sequence[str],
    ) -> SavedScenarioItem:
        row = cls._get_owned_row(db, scenario_id, actor, roles)
        copy_row = PolicySimulation(
            user_id=actor.id,
            region_id=row.region_id,
            scenario_name=f"{row.scenario_name[:148]} (Copy)",
            shock_inputs_json=dict(row.shock_inputs_json),
            projected_impacts_json=dict(row.projected_impacts_json),
        )
        db.add(copy_row)
        db.commit()
        db.refresh(copy_row)
        return cls._row_to_saved_item(copy_row)

    @classmethod
    def delete_saved_scenario(
        cls,
        db: Session,
        *,
        scenario_id: uuid.UUID,
        actor: User,
        roles: Sequence[str],
    ) -> Dict[str, Any]:
        row = cls._get_owned_row(db, scenario_id, actor, roles)
        db.delete(row)
        db.commit()
        return {"deleted": True, "id": str(scenario_id)}

    @classmethod
    def compare_scenarios(cls, db: Session, payload: ScenarioCompareRequest) -> ScenarioCompareResponse:
        res_a = cls.evaluate_scenario(db, payload.scenario_a, actor=None, persist=False)
        res_b = cls.evaluate_scenario(db, payload.scenario_b, actor=None, persist=False)

        notes: List[str] = []
        if res_a.frequency != res_b.frequency:
            notes.append(
                f"Frequency difference: Scenario A uses {res_a.frequency} series whereas Scenario B uses {res_b.frequency} series; compare qualitative directions rather than raw step timing."
            )

        targets_map: Dict[str, Dict[str, Any]] = {}
        for label, res in (("A", res_a), ("B", res_b)):
            for imp in [res.primary_impact] + res.secondary_impacts:
                code = imp.target_indicator_code
                entry = targets_map.setdefault(
                    code,
                    {
                        "target_indicator_code": code,
                        "target_title": imp.target_title,
                        "target_unit": imp.target_unit,
                        "baseline_value": imp.baseline_value,
                        "scenario_a_value": None,
                        "scenario_a_delta": None,
                        "scenario_b_value": None,
                        "scenario_b_delta": None,
                    },
                )
                if label == "A":
                    entry["scenario_a_value"] = imp.hypothetical_value
                    entry["scenario_a_delta"] = imp.delta_in_target_units
                else:
                    entry["scenario_b_value"] = imp.hypothetical_value
                    entry["scenario_b_delta"] = imp.delta_in_target_units

        if res_a.primary_impact.target_indicator_code == res_b.primary_impact.target_indicator_code:
            da = res_a.primary_impact.delta_in_target_units
            db_val = res_b.primary_impact.delta_in_target_units
            if da is not None and db_val is not None:
                diff_ab = round(db_val - da, 4)
                notes.append(
                    f"Both scenarios target {res_a.primary_impact.target_title}: Scenario A projects {da:+.3f} vs Scenario B {db_val:+.3f} (spread {diff_ab:+.3f} {res_a.primary_impact.target_unit})."
                )

        selected_a = [p.policy_name for p in res_a.policy_arena if p.is_selected] or ["None explicitly selected"]
        selected_b = [p.policy_name for p in res_b.policy_arena if p.is_selected] or ["None explicitly selected"]

        dimension_matrix = [
            {
                "dimension": "Assumptions & Shocks",
                "scenario_a": f"{res_a.driver_indicator_code} ({res_a.shock_input.get('shock_value')} {res_a.shock_input.get('shock_unit')}, {res_a.shock_input.get('shock_profile')})",
                "scenario_b": f"{res_b.driver_indicator_code} ({res_b.shock_input.get('shock_value')} {res_b.shock_input.get('shock_unit')}, {res_b.shock_input.get('shock_profile')})",
            },
            {
                "dimension": "Baseline Conditions (Observed)",
                "scenario_a": f"Driver {res_a.driver_baseline_value} ({res_a.driver_baseline_period}); Target {res_a.primary_impact.baseline_value} {res_a.primary_impact.target_unit}",
                "scenario_b": f"Driver {res_b.driver_baseline_value} ({res_b.driver_baseline_period}); Target {res_b.primary_impact.baseline_value} {res_b.primary_impact.target_unit}",
            },
            {
                "dimension": "Transmission Channels",
                "scenario_a": " -> ".join(n.node_label for n in res_a.transmission_pathway),
                "scenario_b": " -> ".join(n.node_label for n in res_b.transmission_pathway),
            },
            {
                "dimension": "Model / Empirical Output (Illustrative Counterfactual)",
                "scenario_a": f"{res_a.primary_impact.hypothetical_value} (Δ {res_a.primary_impact.delta_in_target_units}) [{res_a.primary_impact.method_tier}]",
                "scenario_b": f"{res_b.primary_impact.hypothetical_value} (Δ {res_b.primary_impact.delta_in_target_units}) [{res_b.primary_impact.method_tier}]",
            },
            {
                "dimension": "Policy Responses Considered",
                "scenario_a": ", ".join(selected_a),
                "scenario_b": ", ".join(selected_b),
            },
            {
                "dimension": "Distributional Exposure Coverage",
                "scenario_a": f"{sum(1 for s in res_a.sectoral_impacts if s.data_coverage_level == 'OFFICIAL_AGGREGATE_EMPIRICAL')}/10 empirical aggregate sectors",
                "scenario_b": f"{sum(1 for s in res_b.sectoral_impacts if s.data_coverage_level == 'OFFICIAL_AGGREGATE_EMPIRICAL')}/10 empirical aggregate sectors",
            },
            {
                "dimension": "Historical References",
                "scenario_a": f"{len(res_a.historical_reality_check)} historical episodes checked ({res_a.frequency})",
                "scenario_b": f"{len(res_b.historical_reality_check)} historical episodes checked ({res_b.frequency})",
            },
            {
                "dimension": "Uncertainty & Statistical Fit",
                "scenario_a": f"95% CI [{res_a.primary_impact.lower_bound_95}, {res_a.primary_impact.upper_bound_95}], R²={res_a.primary_impact.r_squared}, n={res_a.primary_impact.sample_size}",
                "scenario_b": f"95% CI [{res_b.primary_impact.lower_bound_95}, {res_b.primary_impact.upper_bound_95}], R²={res_b.primary_impact.r_squared}, n={res_b.primary_impact.sample_size}",
            },
            {
                "dimension": "Data Availability & Missing Sources",
                "scenario_a": "All primary series verified" if not res_a.missing_sources else f"Missing: {', '.join(res_a.missing_sources)}",
                "scenario_b": "All primary series verified" if not res_b.missing_sources else f"Missing: {', '.join(res_b.missing_sources)}",
            },
        ]

        return ScenarioCompareResponse(
            scenario_a=res_a,
            scenario_b=res_b,
            comparison_notes=notes,
            comparable_targets=list(targets_map.values()),
            dimension_matrix=dimension_matrix,
        )

    @classmethod
    def generate_research_brief(cls, db: Session, payload: ScenarioEvaluateRequest) -> ResearchBriefResponse:
        evaluated = cls.evaluate_scenario(db, payload, actor=None, persist=False)
        return build_research_brief(evaluated)
