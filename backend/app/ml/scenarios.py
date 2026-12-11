"""Phase 7.6 Economic Scenario Simulation Engine grounded in verified official series & metrics."""

from __future__ import annotations

from dataclasses import dataclass, field
from decimal import Decimal
import math
from statistics import mean
from typing import Any, Dict, List, Optional, Tuple
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.analytics_layer import AnalyticsTransmissionMetric
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.ml_layer import PolicySimulation
from app.db.models.user import User
from app.services.analytics_engine_service import EconomicAnalyticsEngine

SCENARIO_DISCLAIMER = (
    "Hypothetical scenario simulation output. Scenarios reflect conditional sensitivity under "
    "simplifying linear assumptions and historical associations; they do NOT predict actual future events "
    "and do NOT prove economic causality."
)


@dataclass(frozen=True)
class ScenarioTemplate:
    scenario_code: str
    title: str
    input_parameter: str
    input_unit: str
    default_shock_value: float
    driver_indicator_code: str
    target_indicator_code: str
    assumptions: Tuple[str, ...]
    limitations: Tuple[str, ...]


SCENARIO_TEMPLATES: Dict[str, ScenarioTemplate] = {
    "crude_oil_increase": ScenarioTemplate(
        scenario_code="crude_oil_increase",
        title="Crude Oil Price Shock",
        input_parameter="shock_delta",
        input_unit="% change in Crude Oil benchmark",
        default_shock_value=15.0,
        driver_indicator_code="GLOBAL_BRENT_CRUDE_USD",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        assumptions=(
            "Pass-through evaluated strictly from empirical aligned Brent Crude and domestic CPI observations.",
            "Assumes unchanged fuel excise duties and administered retail pricing subsidies.",
        ),
        limitations=(
            "Ignores second-round monetary tightening responses and strategic reserve releases.",
            "Requires ingested Brent Crude benchmark series to estimate empirical sensitivity.",
        ),
    ),
    "interest_rate_increase": ScenarioTemplate(
        scenario_code="interest_rate_increase",
        title="Policy Interest Rate Hike",
        input_parameter="shock_delta",
        input_unit="percentage points (pp) Repo Rate change",
        default_shock_value=0.5,
        driver_indicator_code="RBI_POLICY_REPO_RATE",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        assumptions=(
            "Evaluates conditional output sensitivity strictly where official RBI Policy Repo Rate series exist.",
            "Holds fiscal stance and global liquidity conditions constant.",
        ),
        limitations=(
            "Monetary policy operates with 2–4 quarter transmission lags and nonlinear credit effects.",
            "RBI DBIE Policy Repo Rate series awaits non-commercial legal clearance before ingestion.",
        ),
    ),
    "exchange_rate_depreciation": ScenarioTemplate(
        scenario_code="exchange_rate_depreciation",
        title="Exchange-Rate Depreciation (USD/INR)",
        input_parameter="shock_delta",
        input_unit="% INR depreciation vs USD",
        default_shock_value=5.0,
        driver_indicator_code="RBI_USD_INR_REF_RATE",
        target_indicator_code="TRADESTAT_MERCHANDISE_IMPORTS",
        assumptions=(
            "Evaluates partial-equilibrium import bill sensitivity from aligned RBI USD/INR and TradeStat series.",
        ),
        limitations=(
            "Net trade impact depends on export competitiveness elasticities and commodity demand.",
            "RBI FX reference rates and DGCI&S TradeStat import datasets remain pending onboarding.",
        ),
    ),
    "govt_expenditure_increase": ScenarioTemplate(
        scenario_code="govt_expenditure_increase",
        title="Government Expenditure Expansion",
        input_parameter="shock_delta",
        input_unit="% increase in Central Govt Capex / Expenditure",
        default_shock_value=10.0,
        driver_indicator_code="CGA_GOVT_CAPEX_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        assumptions=(
            "Conditional fiscal sensitivity computed only from aligned CGA expenditure and Real GDP series.",
        ),
        limitations=(
            "Crowding-out effects depend on bond yields and capacity utilization.",
            "CGA Monthly Accounts require onboarding before domestic fiscal shock evaluation.",
        ),
    ),
    "food_price_shock": ScenarioTemplate(
        scenario_code="food_price_shock",
        title="Food Price Shock",
        input_parameter="shock_delta",
        input_unit="percentage points (pp) Food CPI shock",
        default_shock_value=2.0,
        driver_indicator_code="MOSPI_CFPI_FOOD_PCT",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        assumptions=(
            "Evaluates headline inflation pass-through only from verified MoSPI Food CPI sub-index and Headline CPI.",
        ),
        limitations=(
            "Headline weight of food differs across rural/urban baskets and seasonal harvest recoveries.",
            "Category-level MoSPI CFPI series awaits API credentials/ingestion.",
        ),
    ),
    # --- Empirical Multi-Decade Official WDI Scenario Templates (Phase 8.6) ---
    "exchange_rate_depreciation_fx": ScenarioTemplate(
        scenario_code="exchange_rate_depreciation_fx",
        title="Exchange-Rate Depreciation (Official INR/USD History)",
        input_parameter="shock_delta",
        input_unit="INR per US$ shift (+10 INR/USD)",
        default_shock_value=5.0,
        driver_indicator_code="WB_FX_INR_PER_USD",
        target_indicator_code="WB_IMPORTS_PCT_GDP",
        assumptions=(
            "Conditional partial-equilibrium OLS association estimated from historical official annual INR/USD and Imports (% of GDP) series.",
        ),
        limitations=(
            "Trade liberalization after 1991 creates structural regime shifts in long-run import shares.",
            "Association is descriptive and non-causal.",
        ),
    ),
    "lending_rate_investment_shock": ScenarioTemplate(
        scenario_code="lending_rate_investment_shock",
        title="Borrowing Rate Shift & Fixed Investment",
        input_parameter="shock_delta",
        input_unit="percentage points (pp) Lending Interest Rate shift",
        default_shock_value=1.0,
        driver_indicator_code="WB_LENDING_INTEREST_RATE_PCT",
        target_indicator_code="WB_GFCF_PCT_GDP",
        assumptions=(
            "Estimates conditional capital formation sensitivity from historical commercial bank lending interest rates and GFCF (% of GDP).",
        ),
        limitations=(
            "Public infrastructure capex and internal corporate cash flows act independently of interest rates.",
        ),
    ),
    "export_demand_shock": ScenarioTemplate(
        scenario_code="export_demand_shock",
        title="External Export Share Shift & Real GDP Growth",
        input_parameter="shock_delta",
        input_unit="percentage points (pp) Exports-to-GDP shift",
        default_shock_value=2.0,
        driver_indicator_code="WB_EXPORTS_PCT_GDP",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        assumptions=(
            "Estimates conditional growth co-movement with export share shifts across historical official WDI observations.",
        ),
        limitations=(
            "Export-to-GDP reflects both foreign demand and domestic import content in global value chains.",
        ),
    ),
    "tax_revenue_fiscal_shock": ScenarioTemplate(
        scenario_code="tax_revenue_fiscal_shock",
        title="Fiscal Tax Revenue Shift & Sovereign Debt Ratio",
        input_parameter="shock_delta",
        input_unit="percentage points (pp) Tax-to-GDP shift",
        default_shock_value=1.0,
        driver_indicator_code="WB_TAX_REVENUE_PCT_GDP",
        target_indicator_code="WB_CENTRAL_GOVT_DEBT_PCT_GDP",
        assumptions=(
            "Estimates historical association between central government tax revenue (% GDP) and central debt ratio (% GDP).",
        ),
        limitations=(
            "Primary expenditure trends and nominal GDP growth rates strongly influence debt trajectories independently of tax ratios.",
        ),
    ),
}


@dataclass(frozen=True)
class ScenarioSimulationOutcome:
    simulation_id: Optional[uuid.UUID]
    scenario_code: str
    title: str
    region_code: str
    status: str  # "COMPUTED" | "UNAVAILABLE_DOMESTIC_DATA"
    computed: bool
    driver_indicator_code: str
    target_indicator_code: str
    shock_input: Dict[str, Any]
    baseline_value: Optional[float]
    baseline_period: Optional[str]
    projected_target_value: Optional[float]
    projected_delta: Optional[float]
    uncertainty_band: Optional[Dict[str, float]]
    target_unit_code: Optional[str]
    missing_required_series: List[str]
    assumptions: List[str]
    limitations: List[str]
    disclaimer: str
    empirical_method: Optional[str] = None
    data_distinction: str = "Hypothetical Scenario Simulation (Non-Causal)"


class EconomicScenarioService:
    """Runs honest scenario simulations backed strictly by validated series and empirical slopes."""

    @classmethod
    def run_scenario(
        cls,
        db: Session,
        *,
        scenario_code: str,
        shock_delta: float,
        region_code: str = "IND",
        scenario_name: Optional[str] = None,
        driver_indicator_override: Optional[str] = None,
        target_indicator_override: Optional[str] = None,
        actor: Optional[User] = None,
        persist: bool = True,
    ) -> ScenarioSimulationOutcome:
        tpl = SCENARIO_TEMPLATES.get(scenario_code)
        if tpl is None and not (driver_indicator_override and target_indicator_override):
            raise ValueError(
                f"Unknown scenario_code '{scenario_code}'. Valid options: {sorted(SCENARIO_TEMPLATES.keys())}"
            )

        driver_code = driver_indicator_override or tpl.driver_indicator_code  # type: ignore[union-attr]
        target_code = target_indicator_override or tpl.target_indicator_code  # type: ignore[union-attr]
        title = tpl.title if tpl else (scenario_name or f"{driver_code} -> {target_code} Scenario")
        assumptions = list(tpl.assumptions) if tpl else [f"Linear conditional sensitivity from {driver_code} to {target_code}."]
        limitations = list(tpl.limitations) if tpl else ["Evaluated strictly from aligned official series without structural VAR controls."]
        input_unit = tpl.input_unit if tpl else "units"

        drv_segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code=driver_code, region_code=region_code
        )
        tgt_segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code=target_code, region_code=region_code
        )

        missing: List[str] = []
        if not drv_segs:
            missing.append(driver_code)
        if not tgt_segs:
            missing.append(target_code)

        if missing:
            return ScenarioSimulationOutcome(
                simulation_id=None,
                scenario_code=scenario_code,
                title=title,
                region_code=region_code,
                status="UNAVAILABLE_DOMESTIC_DATA",
                computed=False,
                driver_indicator_code=driver_code,
                target_indicator_code=target_code,
                shock_input={"shock_delta": shock_delta, "unit": input_unit},
                baseline_value=None,
                baseline_period=None,
                projected_target_value=None,
                projected_delta=None,
                uncertainty_band=None,
                target_unit_code=tgt_segs[0].canonical_unit_code if tgt_segs else None,
                missing_required_series=missing,
                assumptions=assumptions,
                limitations=limitations,
                disclaimer=SCENARIO_DISCLAIMER,
                empirical_method="Blocked — unavailable required domestic economic data; no synthetic assumptions substituted.",
            )

        drv_seg = drv_segs[0]
        tgt_seg = tgt_segs[0]
        if drv_seg.freq_code != tgt_seg.freq_code:
            return ScenarioSimulationOutcome(
                simulation_id=None,
                scenario_code=scenario_code,
                title=title,
                region_code=region_code,
                status="UNAVAILABLE_DOMESTIC_DATA",
                computed=False,
                driver_indicator_code=driver_code,
                target_indicator_code=target_code,
                shock_input={"shock_delta": shock_delta, "unit": input_unit},
                baseline_value=None,
                baseline_period=None,
                projected_target_value=None,
                projected_delta=None,
                uncertainty_band=None,
                target_unit_code=tgt_seg.canonical_unit_code,
                missing_required_series=[],
                assumptions=assumptions,
                limitations=limitations + [
                    f"Incompatible series frequencies ({drv_seg.freq_code} vs {tgt_seg.freq_code}); scenario cannot blend frequencies without transformation."
                ],
                disclaimer=SCENARIO_DISCLAIMER,
            )

        # Pair contiguous non-missing points of identical frequency
        tgt_by_start = {
            p.period_start_date: p
            for p in tgt_seg.points
            if not p.is_missing and p.original_value is not None
        }
        xs: List[float] = []
        ys: List[float] = []
        latest_tgt_pt = None
        for p in drv_seg.points:
            if p.is_missing or p.original_value is None:
                continue
            tp = tgt_by_start.get(p.period_start_date)
            if tp is None or tp.original_value is None:
                continue
            xv = float(p.normalized_value if p.normalized_value is not None else p.original_value)
            yv = float(tp.normalized_value if tp.normalized_value is not None else tp.original_value)
            xs.append(xv)
            ys.append(yv)
            latest_tgt_pt = tp

        if len(xs) < 5 or latest_tgt_pt is None:
            return ScenarioSimulationOutcome(
                simulation_id=None,
                scenario_code=scenario_code,
                title=title,
                region_code=region_code,
                status="UNAVAILABLE_DOMESTIC_DATA",
                computed=False,
                driver_indicator_code=driver_code,
                target_indicator_code=target_code,
                shock_input={"shock_delta": shock_delta, "unit": input_unit},
                baseline_value=None,
                baseline_period=None,
                projected_target_value=None,
                projected_delta=None,
                uncertainty_band=None,
                target_unit_code=tgt_seg.canonical_unit_code,
                missing_required_series=[],
                assumptions=assumptions,
                limitations=limitations + [
                    f"Only {len(xs)} aligned periods available (minimum 5 required to estimate empirical sensitivity)."
                ],
                disclaimer=SCENARIO_DISCLAIMER,
            )

        # Estimate OLS slope beta_1 & standard error from aligned verified history
        mx = mean(xs)
        my = mean(ys)
        sxx = sum((x - mx) ** 2 for x in xs)
        if sxx <= 1e-12:
            return ScenarioSimulationOutcome(
                simulation_id=None,
                scenario_code=scenario_code,
                title=title,
                region_code=region_code,
                status="UNAVAILABLE_DOMESTIC_DATA",
                computed=False,
                driver_indicator_code=driver_code,
                target_indicator_code=target_code,
                shock_input={"shock_delta": shock_delta, "unit": input_unit},
                baseline_value=None,
                baseline_period=None,
                projected_target_value=None,
                projected_delta=None,
                uncertainty_band=None,
                target_unit_code=tgt_seg.canonical_unit_code,
                missing_required_series=[],
                assumptions=assumptions,
                limitations=limitations + ["Zero driver variance in aligned window; empirical elasticity cannot be identified."],
                disclaimer=SCENARIO_DISCLAIMER,
            )

        sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
        beta1 = sxy / sxx
        beta0 = my - beta1 * mx
        resids = [y - (beta0 + beta1 * x) for x, y in zip(xs, ys)]
        sse = sum(r * r for r in resids)
        sst = sum((y - my) ** 2 for y in ys)
        r_squared = round(1.0 - (sse / sst), 4) if sst > 1e-12 else 0.0
        se_beta1 = math.sqrt((sse / max(1, len(xs) - 2)) / sxx)

        baseline_val = ys[-1]
        proj_delta = beta1 * shock_delta
        proj_val = baseline_val + proj_delta
        half_band_95 = 1.96 * se_beta1 * abs(shock_delta)

        uncertainty = {
            "confidence_level_pct": 95,
            "lower_bound": round(proj_val - half_band_95, 6),
            "upper_bound": round(proj_val + half_band_95, 6),
            "slope_beta": round(beta1, 6),
            "slope_se": round(se_beta1, 6),
            "r_squared": r_squared,
            "sample_size": len(xs),
        }

        sim_id: Optional[uuid.UUID] = None
        if persist and actor is not None:
            reg_obj = db.execute(
                select(GeographicRegion).where(GeographicRegion.region_code == region_code)
            ).scalar_one()
            sim_row = PolicySimulation(
                user_id=actor.id,
                region_id=reg_obj.id,
                scenario_name=(scenario_name or title)[:160],
                shock_inputs_json={
                    "scenario_code": scenario_code,
                    "driver_indicator_code": driver_code,
                    "target_indicator_code": target_code,
                    "shock_delta": shock_delta,
                    "unit": input_unit,
                },
                projected_impacts_json={
                    "baseline_value": round(baseline_val, 6),
                    "baseline_period": latest_tgt_pt.reference_period_label,
                    "projected_target_value": round(proj_val, 6),
                    "projected_delta": round(proj_delta, 6),
                    "uncertainty": uncertainty,
                    "n_paired": len(xs),
                    "disclaimer": SCENARIO_DISCLAIMER,
                },
            )
            db.add(sim_row)
            db.commit()
            sim_id = sim_row.id

        return ScenarioSimulationOutcome(
            simulation_id=sim_id,
            scenario_code=scenario_code,
            title=title,
            region_code=region_code,
            status="COMPUTED",
            computed=True,
            driver_indicator_code=driver_code,
            target_indicator_code=target_code,
            shock_input={"shock_delta": shock_delta, "unit": input_unit},
            baseline_value=round(baseline_val, 6),
            baseline_period=latest_tgt_pt.reference_period_label,
            projected_target_value=round(proj_val, 6),
            projected_delta=round(proj_delta, 6),
            uncertainty_band=uncertainty,
            target_unit_code=tgt_seg.canonical_unit_code,
            missing_required_series=[],
            assumptions=assumptions,
            limitations=limitations,
            disclaimer=SCENARIO_DISCLAIMER,
            empirical_method=f"Aligned OLS conditional sensitivity over {len(xs)} observations (slope={beta1:.4f}, SE={se_beta1:.4f}).",
        )
