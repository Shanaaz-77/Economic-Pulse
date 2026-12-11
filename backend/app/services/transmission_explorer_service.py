"""
Master Econometric Transmission & Relationships Explorer Service.
Integrates verified Core PostgreSQL National/State series and verified Official Monthly
macro feeds (OECD/Labour Bureau CPI, OECD/RBI Overnight Call Rate, OECD 10Y G-Sec,
U.S. EIA Brent Crude, Fed H.10 USD/INR) with transparent alignment, transformations,
OLS + stationarity diagnostics, Fisher 95% CIs, lags, rolling windows, structural breaks,
and historical shock analysis.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date
import math
from typing import Any, Dict, List, Optional, Sequence, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.core_metadata import DatasetRegistry, EconomicIndicator, GeographicRegion
from app.db.models.core_observations import EconomicObservation
from app.services.analytics_engine_service import EconomicAnalyticsEngine
from app.services.indicator_relationship_service import compute_spearman_and_pvalue
from app.services.transmission_monthly_provider import (
    MONTHLY_SERIES_CATALOG,
    TransmissionMonthlyProvider,
)
from app.services.transmission_service import (
    CAUSALITY_DISCLAIMER,
    MIN_CORRELATION_SAMPLE_SIZE,
    compute_pearson_and_pvalue,
)

TRANSFORM_LABELS = {
    "level": "Raw Level",
    "pct_change": "Period-over-Period % Change",
    "yoy_growth": "Year-over-Year (YoY) % Growth",
    "diff": "First Difference (Δ)",
    "index_100": "Indexed (Start = 100)",
}

VERIFIED_HISTORICAL_EVENTS: Tuple[Dict[str, Any], ...] = (
    {
        "event_code": "1991_bop_reforms",
        "title": "1991 BoP Crisis & Economic Liberalisation",
        "start_date": date(1991, 1, 1),
        "end_date": date(1992, 12, 31),
        "description": "Balance of payments crisis, rupee devaluation, IMF stabilization, and trade/industrial liberalisation.",
    },
    {
        "event_code": "2008_gfc",
        "title": "2008–09 Global Financial Crisis",
        "start_date": date(2008, 7, 1),
        "end_date": date(2009, 12, 31),
        "description": "Lehman shock, sharp reversal in global risk appetite, commodity spike & crash, and coordinated monetary/fiscal stimulus.",
    },
    {
        "event_code": "2013_taper_tantrum",
        "title": "2013 Taper Tantrum & High-CPI Episode",
        "start_date": date(2013, 5, 1),
        "end_date": date(2014, 3, 31),
        "description": "US Fed tapering signal triggered emerging-market FX depreciation alongside elevated domestic CPI inflation.",
    },
    {
        "event_code": "2016_inflation_targeting",
        "title": "2016–17 Flexible Inflation Targeting & Demonetization",
        "start_date": date(2016, 6, 1),
        "end_date": date(2017, 6, 30),
        "description": "Formal adoption of statutory RBI 4% ± 2% CPI target (2016) followed by Nov 2016 currency note replacement.",
    },
    {
        "event_code": "2020_covid_shock",
        "title": "2020–21 COVID-19 Pandemic Contraction & Rebound",
        "start_date": date(2020, 3, 1),
        "end_date": date(2021, 6, 30),
        "description": "Strict lockdown contraction, sharp monetary easing, supply-chain bottlenecks, and subsequent fiscal/demand rebound.",
    },
    {
        "event_code": "2022_commodity_tightening",
        "title": "2022–23 Global Commodity Shock & Rate Tightening",
        "start_date": date(2022, 2, 1),
        "end_date": date(2023, 6, 30),
        "description": "Post-Ukraine energy/food price surge and synchronized global and RBI policy rate tightening cycle.",
    },
)

RELATIONSHIP_TEMPLATES: Tuple[Dict[str, Any], ...] = (
    {
        "template_code": "cpi_vs_policy_rate",
        "title": "CPI Inflation vs Short-Term Policy / Call Rate",
        "category": "Monetary Policy Transmission",
        "indicator_a": "FRED_IN_CPI_YOY_M",
        "indicator_b": "FRED_IN_CALL_RATE_M",
        "default_region": "IND",
        "default_frequency": "M",
        "default_transform_a": "level",
        "default_transform_b": "level",
        "default_lag": 1,
        "expected_direction": "positive",
        "economic_theory": (
            "Under Taylor-rule and flexible inflation targeting frameworks, sustained upward deviations in CPI inflation lead central banks to raise short-term policy rates, lifting overnight interbank money-market rates."
        ),
        "expected_mechanism": "Higher CPI Inflation → MPC Repo/Corridor Tightening → Higher Overnight Call/Money-Market Rate → Tighter Financial Conditions.",
        "confounding_variables": [
            "Administered interest-rate regimes prior to post-1991 financial liberalisation",
            "Global monetary conditions (US Fed funds rate) and banking-system excess liquidity (SDF/VRRR)",
            "Temporary supply shocks from erratic monsoons or global crude oil spikes",
        ],
        "limitations": [
            "Uses official OECD/RBI Monthly Overnight Interbank Call Rate (operating policy target) because direct daily RBI DBIE Repo tables remain NON_COMMERCIAL_ONLY.",
        ],
        "missing_domestic_note": "Direct daily RBI Policy Repo Rate series awaits RBI DBIE non-commercial clearance; Overnight Call Rate captures the monthly policy corridor cleanly.",
    },
    {
        "template_code": "rate_vs_credit",
        "title": "Lending Interest Rate vs Private Credit Growth",
        "category": "Credit & Banking Channel",
        "indicator_a": "WB_LENDING_INTEREST_RATE_PCT",
        "indicator_b": "WB_PRIVATE_CREDIT_PCT_GDP",
        "default_region": "IND",
        "default_frequency": "A",
        "default_transform_a": "level",
        "default_transform_b": "yoy_growth",
        "default_lag": 1,
        "expected_direction": "negative",
        "economic_theory": (
            "Higher commercial bank lending rates raise debt-servicing costs and corporate hurdle rates, tending to moderate private credit expansion over subsequent periods."
        ),
        "expected_mechanism": "Higher Lending Rate → Higher Corporate/Household Borrowing Cost → Slower Demand for Bank Loans → Lower Credit Growth.",
        "confounding_variables": [
            "Non-performing asset (NPA) cleanup cycles and risk-weight regulation (e.g. 2015–2018 Asset Quality Review)",
            "Corporate bond disintermediation and domestic GDP denominator effects",
        ],
        "limitations": [
            "Annual World Bank lending rate & credit-to-GDP averages smooth intra-year EBLR/MCLR repricing lags.",
        ],
        "missing_domestic_note": "RBI DBIE sectoral non-food credit & repo corridor tables await legal clearance.",
    },
    {
        "template_code": "crude_vs_cpi",
        "title": "Crude Oil Prices vs Headline CPI Inflation",
        "category": "External Supply Shock",
        "indicator_a": "FRED_BRENT_CRUDE_M",
        "indicator_b": "FRED_IN_CPI_YOY_M",
        "default_region": "IND",
        "default_frequency": "M",
        "default_transform_a": "yoy_growth",
        "default_transform_b": "level",
        "default_lag": 1,
        "expected_direction": "positive",
        "economic_theory": (
            "As India imports ~85% of crude requirements, rising international Brent spot prices can pass through to domestic transport fuel, freight logistics, and industrial petrochemical costs."
        ),
        "expected_mechanism": "Brent Crude YoY Surge → Higher Landed Oil Import Bill → Fuel/Logistics Cost Push → Higher CPI Inflation.",
        "confounding_variables": [
            "Government excise duty cuts/hikes and OMC retail price freezes buffering domestic pass-through",
            "Agricultural food-price cycles carrying ~46% weight in Indian CPI",
        ],
        "limitations": [
            "Brent monthly series aggregates U.S. EIA daily Europe FOB settlements via arithmetic monthly mean (min 15 trading days/month).",
        ],
        "missing_domestic_note": None,
    },
    {
        "template_code": "usdinr_vs_imports",
        "title": "USD/INR Exchange Rate vs Imports (% of GDP)",
        "category": "External Trade & FX",
        "indicator_a": "WB_FX_INR_PER_USD",
        "indicator_b": "WB_IMPORTS_PCT_GDP",
        "default_region": "IND",
        "default_frequency": "A",
        "default_transform_a": "pct_change",
        "default_transform_b": "diff",
        "default_lag": 0,
        "expected_direction": "mixed",
        "economic_theory": (
            "Rupee depreciation raises the local-currency cost of imports (expenditure-switching lowers real volume if elastic, while price-inelastic energy/capital imports inflate INR/nominal import value)."
        ),
        "expected_mechanism": "USD/INR Depreciation → Higher Import Price in INR → Inelastic Oil/Gold Invoice Valuation vs Demand Compression.",
        "confounding_variables": [
            "Post-1991 trade liberalisation and global commodity super-cycles",
            "Domestic investment booms driving capital-goods imports concurrently",
        ],
        "limitations": [
            "Annual official exchange rate vs aggregate Imports (% GDP); HS-chapter merchandise unit-value import prices await DGCI&S TradeStat clearance.",
        ],
        "missing_domestic_note": "Direct DGCI&S TradeStat Import Price Deflator awaits PERMISSION_REQUIRED portal onboarding.",
    },
    {
        "template_code": "gdp_vs_unemployment",
        "title": "Real GDP Growth vs Unemployment Rate",
        "category": "Output & Labour Market",
        "indicator_a": "WB_GDP_GROWTH_PCT",
        "indicator_b": "WB_UNEMPLOYMENT_ILO_PCT",
        "default_region": "IND",
        "default_frequency": "A",
        "default_transform_a": "level",
        "default_transform_b": "level",
        "default_lag": 0,
        "expected_direction": "negative",
        "economic_theory": (
            "Okun's Law posits an inverse association between real output growth and unemployment rates, though high informal and agricultural employment shares in India weaken headline Okun sensitivity."
        ),
        "expected_mechanism": "Stronger Real GDP Expansion → Higher Labour Demand → Lower Open Unemployment (moderated by informal underemployment).",
        "confounding_variables": [
            "Structural transition out of agriculture into informal services or self-employment",
            "Youth labour-force participation rate swings during recessions ('discouraged worker effect')",
        ],
        "limitations": [
            "Uses Annual ILO harmonized unemployment estimates (1991–2018 in PostgreSQL); MoSPI quarterly PLFS covers 2025-26 Q1–Q2 only and cannot mix frequencies with Annual GDP.",
        ],
        "missing_domestic_note": "Historical annual pre-2025 MoSPI PLFS labour series requires e-Sankhyiki API credentials.",
    },
    {
        "template_code": "fiscal_vs_gdp_growth",
        "title": "Central Tax Revenue Mobilization vs GDP Growth",
        "category": "Fiscal Policy & Growth",
        "indicator_a": "WB_TAX_REVENUE_PCT_GDP",
        "indicator_b": "WB_GDP_GROWTH_PCT",
        "default_region": "IND",
        "default_frequency": "A",
        "default_transform_a": "diff",
        "default_transform_b": "level",
        "default_lag": 0,
        "expected_direction": "positive",
        "economic_theory": (
            "Pro-cyclical tax buoyancy lifts tax-to-GDP ratios during economic expansions, while higher revenue capacity creates fiscal space for public infrastructure spending."
        ),
        "expected_mechanism": "GDP Growth / Formalization → Buoyant Direct & Indirect Tax Receipts → Higher Tax-to-GDP Ratio & Fiscal Headroom.",
        "confounding_variables": [
            "Corporate/income tax rate reforms (1991, 2019 corporate tax cut) and GST rollout (2017)",
            "Discretionary counter-cyclical stimulus or deficit monetization",
        ],
        "limitations": [
            "Uses Central Tax Revenue (% GDP) as verified fiscal benchmark; CGA monthly Capital Expenditure series awaits legal/format clearance.",
        ],
        "missing_domestic_note": "Direct CGA Monthly Government Capital Expenditure awaits CGA_MONTHLY_ACCOUNTS parser clearance.",
    },
    {
        "template_code": "cpi_vs_10y_gsec_monthly",
        "title": "CPI Inflation vs 10-Year Sovereign Bond Yield",
        "category": "Inflation Expectations & Bond Market",
        "indicator_a": "FRED_IN_CPI_YOY_M",
        "indicator_b": "FRED_IN_GSEC10Y_M",
        "default_region": "IND",
        "default_frequency": "M",
        "default_transform_a": "level",
        "default_transform_b": "level",
        "default_lag": 0,
        "expected_direction": "positive",
        "economic_theory": (
            "The Fisher equation links long-term nominal bond yields to expected real returns plus expected inflation; persistent CPI inflation typically lifts sovereign yield demands."
        ),
        "expected_mechanism": "Higher CPI Inflation → Higher Expected Policy Rates & Inflation Risk Premia → Higher 10Y G-Sec Yield.",
        "confounding_variables": [
            "Central government gross borrowing supply and RBI Open Market Operations (OMO/G-SAP)",
            "Global US Treasury 10Y yield movements and FAR bond index inflows",
        ],
        "limitations": [
            "OECD monthly 10Y sovereign yield series begins in recent decade/reporting window; food sub-index MoSPI CFPI awaits e-Sankhyiki credentials.",
        ],
        "missing_domestic_note": "Granular MoSPI Food & Beverages CPI sub-index awaits MOSPI_ESANKHYIKI_EMAIL/PASSWORD.",
    },
    {
        "template_code": "fixed_investment_gdp",
        "title": "Fixed Capital Investment (GFCF) vs Real GDP Growth",
        "category": "Investment & Growth Accelerator",
        "indicator_a": "WB_GFCF_PCT_GDP",
        "indicator_b": "WB_GDP_GROWTH_PCT",
        "default_region": "IND",
        "default_frequency": "A",
        "default_transform_a": "diff",
        "default_transform_b": "level",
        "default_lag": 0,
        "expected_direction": "positive",
        "economic_theory": (
            "Gross Fixed Capital Formation boosts immediate aggregate demand (Keynesian multiplier) and expands long-run productive capital stock and potential output."
        ),
        "expected_mechanism": "Rising Fixed Investment Share → Infrastructure/Machinery Demand → Higher Output Growth & Productive Capacity.",
        "confounding_variables": [
            "Public vs private capex composition and capital utilization lags",
            "Global credit cycles and domestic banking balance-sheet health",
        ],
        "limitations": [
            "Aggregate GFCF (% GDP) does not separate public infrastructure capex from private corporate investment.",
        ],
        "missing_domestic_note": "Institutional breakdown of Public vs Private GFCF awaits MoSPI NAS API verification.",
    },
    {
        "template_code": "crude_vs_usdinr_monthly",
        "title": "Brent Crude Oil vs USD/INR Exchange Rate (Monthly)",
        "category": "Oil Import Bill & Currency",
        "indicator_a": "FRED_BRENT_CRUDE_M",
        "indicator_b": "FRED_USDINR_M",
        "default_region": "IND",
        "default_frequency": "M",
        "default_transform_a": "yoy_growth",
        "default_transform_b": "yoy_growth",
        "default_lag": 0,
        "expected_direction": "positive",
        "economic_theory": (
            "Large crude oil price increases widen India's monthly USD import bill, raising net FX demand and pressuring INR unless absorbed by services surpluses or FPI inflows."
        ),
        "expected_mechanism": "Crude Oil YoY Increase → Larger Oil Import Invoice → Increased USD Demand → INR Depreciation Pressure.",
        "confounding_variables": [
            "US Dollar Index (DXY) cycles driven by Federal Reserve tightening",
            "RBI FX reserve interventions smoothing spot volatility",
        ],
        "limitations": [
            "Uses Federal Reserve H.10 Noon Buying Rate aggregated to monthly arithmetic mean (distinct from RBI/FBIL 13:30 IST onshore reference fix).",
        ],
        "missing_domestic_note": None,
    },
)


def _compute_ar1(vals: Sequence[float]) -> Optional[float]:
    if len(vals) < 6:
        return None
    r, _ = compute_pearson_and_pvalue(list(vals[:-1]), list(vals[1:]))
    return round(r, 4) if r is not None else None


def _compute_ols_regression(xs: Sequence[float], ys: Sequence[float]) -> Dict[str, Any]:
    n = len(xs)
    if n < 10 or n != len(ys):
        return {
            "computed": False,
            "ols_appropriate": False,
            "appropriateness_note": f"Simple OLS regression requires at least 10 aligned non-missing pairs (found N={n}).",
        }
    mx = sum(xs) / n
    my = sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    if sxx <= 1e-12 or syy <= 1e-12:
        return {
            "computed": False,
            "ols_appropriate": False,
            "appropriateness_note": "Zero variance in X or Y prevents OLS slope estimation.",
        }

    beta = sxy / sxx
    alpha = my - beta * mx
    r_sq = max(0.0, min(1.0, (sxy ** 2) / (sxx * syy)))
    residuals = [y - (alpha + beta * x) for x, y in zip(xs, ys)]
    rss = sum(e * e for e in residuals)
    dof = n - 2
    s_err = math.sqrt(rss / dof) if dof > 0 else 0.0
    slope_se = s_err / math.sqrt(sxx) if sxx > 0 else 0.0
    t_stat = beta / slope_se if slope_se > 1e-12 else 0.0
    res_ar1 = _compute_ar1(residuals)

    x_min, x_max = min(xs), max(xs)
    return {
        "computed": True,
        "ols_appropriate": True,
        "appropriateness_note": "OLS fitted across paired observations (non-causal descriptive linear fit).",
        "slope_beta": round(beta, 4),
        "intercept_alpha": round(alpha, 4),
        "r_squared": round(r_sq, 4),
        "slope_std_err": round(slope_se, 4),
        "t_stat": round(t_stat, 3),
        "residual_std_err": round(s_err, 4),
        "line_points": [
            {"x": round(x_min, 4), "y_hat": round(alpha + beta * x_min, 4)},
            {"x": round(x_max, 4), "y_hat": round(alpha + beta * x_max, 4)},
        ],
        "residual_ar1": res_ar1,
    }


def _fisher_ci_95(r: Optional[float], n: int) -> Tuple[Optional[float], Optional[float]]:
    if r is None or n < 10 or abs(r) >= 0.9999:
        return None, None
    z = 0.5 * math.log((1.0 + r) / (1.0 - r))
    se = 1.0 / math.sqrt(n - 3)
    z_low = z - 1.96 * se
    z_high = z + 1.96 * se
    r_low = math.tanh(z_low)
    r_high = math.tanh(z_high)
    return round(r_low, 4), round(r_high, 4)


def _apply_transform(
    raw_series: List[Tuple[date, date, str, Optional[float], Optional[str]]],
    transform: str,
    freq_code: str,
) -> List[Tuple[date, date, str, Optional[float], Optional[float], Optional[str]]]:
    """
    Returns (period_start, period_end, label, raw_val, transformed_val, obs_id).
    Never interpolates or fills across missing gaps.
    """
    out: List[Tuple[date, date, str, Optional[float], Optional[float], Optional[str]]] = []
    if transform == "level":
        for sd, ed, lbl, rv, oid in raw_series:
            out.append((sd, ed, lbl, rv, rv, oid))
        return out

    if transform == "index_100":
        first_valid = next((rv for _, _, _, rv, _ in raw_series if rv is not None), None)
        if first_valid is None:
            return [(sd, ed, lbl, rv, None, oid) for sd, ed, lbl, rv, oid in raw_series]
        all_positive = first_valid > 0 and all(rv > 0 for _, _, _, rv, _ in raw_series if rv is not None)
        for sd, ed, lbl, rv, oid in raw_series:
            if rv is None:
                tv = None
            elif all_positive:
                tv = round(100.0 * (rv / first_valid), 4)
            else:
                tv = round(100.0 + (rv - first_valid), 4)
            out.append((sd, ed, lbl, rv, tv, oid))
        return out

    max_step_days = 42 if freq_code == "M" else (110 if freq_code == "Q" else 400)

    if transform in {"pct_change", "diff"}:
        for i, (sd, ed, lbl, rv, oid) in enumerate(raw_series):
            if i == 0 or rv is None:
                out.append((sd, ed, lbl, rv, None, oid))
                continue
            prev_sd, _, _, prev_rv, _ = raw_series[i - 1]
            if prev_rv is None or (sd - prev_sd).days > max_step_days:
                out.append((sd, ed, lbl, rv, None, oid))
                continue
            if transform == "diff":
                out.append((sd, ed, lbl, rv, round(rv - prev_rv, 4), oid))
            else:
                if abs(prev_rv) <= 1e-9 or (prev_rv < 0):
                    out.append((sd, ed, lbl, rv, None, oid))
                else:
                    out.append((sd, ed, lbl, rv, round(((rv - prev_rv) / prev_rv) * 100.0, 4), oid))
        return out

    if transform == "yoy_growth":
        lookback = 12 if freq_code == "M" else (4 if freq_code == "Q" else 1)
        by_idx_offset = 400 if freq_code in {"M", "Q", "A"} else 400
        for i, (sd, ed, lbl, rv, oid) in enumerate(raw_series):
            src_i = i - lookback
            if src_i < 0 or rv is None:
                out.append((sd, ed, lbl, rv, None, oid))
                continue
            p_sd, _, _, p_rv, _ = raw_series[src_i]
            gap = (sd - p_sd).days
            if p_rv is None or gap < 300 or gap > by_idx_offset:
                out.append((sd, ed, lbl, rv, None, oid))
                continue
            if abs(p_rv) <= 1e-9 or p_rv < 0:
                out.append((sd, ed, lbl, rv, None, oid))
            else:
                out.append((sd, ed, lbl, rv, round(((rv - p_rv) / p_rv) * 100.0, 4), oid))
        return out

    # Default fallback level
    for sd, ed, lbl, rv, oid in raw_series:
        out.append((sd, ed, lbl, rv, rv, oid))
    return out


class TransmissionExplorerService:
    """Provides relationship catalog, paired alignment, OLS/stationarity diagnostics, and event context."""

    @classmethod
    def get_catalog(cls, db: Session, *, region_code: str = "IND") -> Dict[str, Any]:
        # 1. PostgreSQL indicators with actual observation counts for region_code
        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()
        reg_id = reg.id if reg else None

        obs_stats: Dict[Any, Tuple[int, Optional[str], Optional[str]]] = {}
        if reg_id is not None:
            rows = db.execute(
                select(
                    EconomicObservation.indicator_id,
                    func.count(EconomicObservation.id),
                    func.min(EconomicObservation.reference_period_label),
                    func.max(EconomicObservation.reference_period_label),
                )
                .where(
                    EconomicObservation.region_id == reg_id,
                    EconomicObservation.is_latest_for_period.is_(True),
                    EconomicObservation.is_missing.is_(False),
                )
                .group_by(EconomicObservation.indicator_id)
            ).all()
            for ind_id, cnt, min_p, max_p in rows:
                obs_stats[ind_id] = (int(cnt), min_p, max_p)

        db_inds = db.execute(
            select(EconomicIndicator)
            .options(
                selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                selectinload(EconomicIndicator.canonical_unit),
                selectinload(EconomicIndicator.canonical_frequency),
            )
            .where(EconomicIndicator.is_public.is_(True))
            .order_by(EconomicIndicator.priority_tier.asc(), EconomicIndicator.indicator_code.asc())
        ).scalars().all()

        catalog_items: List[Dict[str, Any]] = []

        # Include verified Official Monthly Provider indicators first when region is IND
        if region_code == "IND":
            for code, meta in MONTHLY_SERIES_CATALOG.items():
                _, pts, _ = TransmissionMonthlyProvider.get_series(code)
                catalog_items.append(
                    {
                        "indicator_code": meta.indicator_code,
                        "title": meta.title,
                        "short_label": meta.short_label,
                        "domain_category": meta.domain_category,
                        "source_layer": "OFFICIAL_MONTHLY_PROVIDER",
                        "unit_code": meta.unit_code,
                        "unit_symbol": meta.unit_symbol,
                        "freq_code": meta.freq_code,
                        "frequency_name": meta.frequency_name,
                        "institution_name": meta.institution_name,
                        "dataset_code": meta.dataset_code,
                        "base_year": meta.base_year,
                        "alignment_note": meta.alignment_note,
                        "observation_count": len(pts),
                        "earliest_period": pts[0].period_label if pts else None,
                        "latest_period": pts[-1].period_label if pts else None,
                    }
                )

        for ind in db_inds:
            cnt, min_p, max_p = obs_stats.get(ind.id, (0, None, None))
            if cnt == 0:
                continue
            catalog_items.append(
                {
                    "indicator_code": ind.indicator_code,
                    "title": ind.title,
                    "short_label": ind.short_label,
                    "domain_category": ind.domain_category,
                    "source_layer": "CORE_POSTGRES",
                    "unit_code": ind.canonical_unit.unit_code,
                    "unit_symbol": ind.canonical_unit.display_symbol,
                    "freq_code": ind.canonical_frequency.freq_code,
                    "frequency_name": ind.canonical_frequency.name,
                    "institution_name": ind.primary_dataset.institution.name,
                    "dataset_code": ind.primary_dataset.dataset_code,
                    "base_year": None,
                    "alignment_note": f"Canonical Core PostgreSQL series ({ind.canonical_frequency.name}, {ind.canonical_unit.display_symbol}).",
                    "observation_count": cnt,
                    "earliest_period": min_p,
                    "latest_period": max_p,
                }
            )

        return {
            "indicators": catalog_items,
            "templates": list(RELATIONSHIP_TEMPLATES),
        }

    @classmethod
    def _load_indicator_series(
        cls,
        db: Session,
        indicator_code: str,
        region_code: str,
    ) -> Tuple[Dict[str, Any], List[Tuple[date, date, str, Optional[float], Optional[str]]]]:
        if indicator_code in MONTHLY_SERIES_CATALOG:
            if region_code != "IND":
                raise ValueError(
                    f"Official monthly feed '{indicator_code}' applies strictly to India (IND), not '{region_code}'."
                )
            meta, pts, ret_at = TransmissionMonthlyProvider.get_series(indicator_code)
            raw_list = [(p.period_start_date, p.period_end_date, p.period_label, p.value, p.observation_id) for p in pts]
            info = {
                "indicator_code": meta.indicator_code,
                "title": meta.title,
                "short_label": meta.short_label,
                "source_layer": "OFFICIAL_MONTHLY_PROVIDER",
                "institution_name": meta.institution_name,
                "dataset_code": meta.dataset_code,
                "unit_code": meta.unit_code,
                "unit_symbol": meta.unit_symbol,
                "freq_code": meta.freq_code,
                "frequency_name": meta.frequency_name,
                "base_year": meta.base_year,
                "methodology_code": meta.methodology_code,
                "alignment_convention": meta.alignment_note,
                "total_raw_observations": len([x for x in raw_list if x[3] is not None]),
                "earliest_period": pts[0].period_label if pts else None,
                "latest_period": pts[-1].period_label if pts else None,
                "retrieved_at": ret_at,
            }
            return info, raw_list

        ind = db.execute(
            select(EconomicIndicator)
            .options(
                selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                selectinload(EconomicIndicator.canonical_unit),
                selectinload(EconomicIndicator.canonical_frequency),
            )
            .where(EconomicIndicator.indicator_code == indicator_code, EconomicIndicator.is_public.is_(True))
        ).scalar_one_or_none()
        if ind is None:
            raise ValueError(f"Unknown public indicator code '{indicator_code}'.")

        segs = EconomicAnalyticsEngine.compute_indicator_series(
            db,
            indicator_code=indicator_code,
            region_code=region_code,
            include_missing=True,
        )
        seg = max(segs, key=lambda s: sum(1 for p in s.points if not p.is_missing), default=None)
        if seg is None:
            info = {
                "indicator_code": ind.indicator_code,
                "title": ind.title,
                "short_label": ind.short_label,
                "source_layer": "CORE_POSTGRES",
                "institution_name": ind.primary_dataset.institution.name,
                "dataset_code": ind.primary_dataset.dataset_code,
                "unit_code": ind.canonical_unit.unit_code,
                "unit_symbol": ind.canonical_unit.display_symbol,
                "freq_code": ind.canonical_frequency.freq_code,
                "frequency_name": ind.canonical_frequency.name,
                "base_year": None,
                "methodology_code": None,
                "alignment_convention": "Canonical Core PostgreSQL observations aligned strictly on official reference period dates without cross-base-year concatenation.",
                "total_raw_observations": 0,
                "earliest_period": None,
                "latest_period": None,
                "retrieved_at": None,
            }
            return info, []

        raw_list = []
        non_miss = []
        for p in seg.points:
            v: Optional[float] = None
            if not p.is_missing:
                raw_v = p.normalized_value if p.normalized_value is not None else p.original_value
                if raw_v is not None:
                    v = float(raw_v)
                    non_miss.append(p)
            raw_list.append((p.period_start_date, p.period_end_date, p.reference_period_label, v, str(p.observation_id)))

        info = {
            "indicator_code": ind.indicator_code,
            "title": ind.title,
            "short_label": ind.short_label,
            "source_layer": "CORE_POSTGRES",
            "institution_name": ind.primary_dataset.institution.name,
            "dataset_code": ind.primary_dataset.dataset_code,
            "unit_code": seg.canonical_unit_code,
            "unit_symbol": seg.canonical_unit_symbol,
            "freq_code": seg.freq_code,
            "frequency_name": seg.frequency_name,
            "base_year": seg.base_year,
            "methodology_code": seg.methodology_code,
            "alignment_convention": (
                f"Core PostgreSQL methodology segment '{seg.methodology_code}' ({seg.frequency_name})"
                + (f", Base Year {seg.base_year}." if seg.base_year else ".")
            ),
            "total_raw_observations": len(non_miss),
            "earliest_period": non_miss[0].reference_period_label if non_miss else None,
            "latest_period": non_miss[-1].reference_period_label if non_miss else None,
            "retrieved_at": None,
        }
        return info, raw_list

    @classmethod
    def analyze(
        cls,
        db: Session,
        *,
        indicator_a: str,
        indicator_b: str,
        region_code: str = "IND",
        transform_a: str = "level",
        transform_b: str = "level",
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        lag_periods: int = 0,
        template_code: Optional[str] = None,
    ) -> Dict[str, Any]:
        if indicator_a == indicator_b:
            raise ValueError("Indicator A and Indicator B must be distinct indicators.")

        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()
        if reg is None:
            raise ValueError(f"Unknown geographic region_code '{region_code}'.")

        ta = transform_a if transform_a in TRANSFORM_LABELS else "level"
        tb = transform_b if transform_b in TRANSFORM_LABELS else "level"
        lag_k = max(-4, min(4, int(lag_periods)))

        info_a, raw_a = cls._load_indicator_series(db, indicator_a, region_code)
        info_b, raw_b = cls._load_indicator_series(db, indicator_b, region_code)
        info_a["transform_applied"] = ta
        info_a["transform_label"] = TRANSFORM_LABELS[ta]
        info_b["transform_applied"] = tb
        info_b["transform_label"] = TRANSFORM_LABELS[tb]

        template = next((t for t in RELATIONSHIP_TEMPLATES if t["template_code"] == template_code), None)
        limitations: List[str] = [CAUSALITY_DISCLAIMER]
        if template:
            limitations.extend(template.get("limitations", []))

        freq_a = info_a["freq_code"]
        freq_b = info_b["freq_code"]
        if freq_a != freq_b:
            msg = (
                f"Frequency mismatch ({info_a['frequency_name']} vs {info_b['frequency_name']}): "
                f"direct correlation and OLS regression are blocked rather than fabricating interpolated intermediate periods."
            )
            limitations.insert(1, msg)
            return cls._blocked_response(
                status="INCOMPATIBLE_FREQUENCIES",
                region_code=region_code,
                region_name=reg.name,
                template=template,
                lag_k=lag_k,
                info_a=info_a,
                info_b=info_b,
                limitations=limitations,
                reason=msg,
            )

        # Compute transformation BEFORE date-window slicing so lag-1 / YoY boundary periods stay accurate, then slice window
        trans_a = _apply_transform(raw_a, ta, freq_a)
        trans_b = _apply_transform(raw_b, tb, freq_b)

        def _filter_win(seq):
            return [
                item for item in seq
                if (start_date is None or item[0] >= start_date) and (end_date is None or item[1] <= end_date)
            ]

        win_a = _filter_win(trans_a)
        win_b = _filter_win(trans_b)

        # Build contemporaneous grid for chart timeline & indexed trajectory
        map_a = {(sd, ed): (lbl, rv, tv) for sd, ed, lbl, rv, tv, _ in win_a}
        map_b = {(sd, ed): (lbl, rv, tv) for sd, ed, lbl, rv, tv, _ in win_b}
        all_keys = sorted(set(map_a.keys()) | set(map_b.keys()))

        # Rebase Index=100 at first overlapping valid point inside selected window
        first_common_key = next(
            (
                k for k in all_keys
                if k in map_a and k in map_b and map_a[k][2] is not None and map_b[k][2] is not None
            ),
            None,
        )
        base_a = map_a[first_common_key][2] if first_common_key else None
        base_b = map_b[first_common_key][2] if first_common_key else None
        a_pos_all = base_a is not None and base_a > 0 and all(
            map_a[k][2] > 0 for k in all_keys if k in map_a and map_a[k][2] is not None
        )
        b_pos_all = base_b is not None and base_b > 0 and all(
            map_b[k][2] > 0 for k in all_keys if k in map_b and map_b[k][2] is not None
        )

        # Apply lag_k cleanly over sorted contiguous periods (B shifted by +k relative to A: pair A(t) with B(t+k))
        b_sorted = sorted([(sd, ed, lbl, rv, tv) for (sd, ed), (lbl, rv, tv) in map_b.items()], key=lambda x: x[0])
        b_idx_map = {item[0]: idx for idx, item in enumerate(b_sorted)}
        max_lag_days = 42 if freq_a == "M" else (110 if freq_a == "Q" else 400)

        timeline: List[Dict[str, Any]] = []
        paired_xs: List[float] = []
        paired_ys: List[float] = []
        paired_labels: List[str] = []
        paired_dates: List[date] = []

        for k in all_keys:
            pa = map_a.get(k)
            pb_same = map_b.get(k)
            lbl = (pa[0] if pa else None) or (pb_same[0] if pb_same else str(k[0]))
            ra = pa[1] if pa else None
            va = pa[2] if pa else None

            # Contemporaneous B value on timeline grid + shifted value_b for selected lag_k if inside grid
            rb = pb_same[1] if pb_same else None
            vb = pb_same[2] if pb_same else None

            idx_a = None
            if va is not None and base_a is not None:
                idx_a = round((100.0 * (va / base_a)) if a_pos_all else (100.0 + (va - base_a)), 4)
            idx_b = None
            if vb is not None and base_b is not None:
                idx_b = round((100.0 * (vb / base_b)) if b_pos_all else (100.0 + (vb - base_b)), 4)

            timeline.append(
                {
                    "period_label": lbl,
                    "period_start_date": k[0],
                    "period_end_date": k[1],
                    "raw_a": ra,
                    "raw_b": rb,
                    "value_a": va,
                    "value_b": vb,
                    "index_a": idx_a,
                    "index_b": idx_b,
                    "is_missing_a": va is None,
                    "is_missing_b": vb is None,
                }
            )

            # Lagged regression/correlation pairing: A(t) vs B(t + lag_k)
            if va is not None and k[0] in b_idx_map:
                b_target_idx = b_idx_map[k[0]] + lag_k
                if 0 <= b_target_idx < len(b_sorted):
                    b_target = b_sorted[b_target_idx]
                    if b_target[4] is not None:
                        if lag_k == 0 or abs((b_target[0] - k[0]).days) <= abs(lag_k) * max_lag_days:
                            paired_xs.append(float(va))
                            paired_ys.append(float(b_target[4]))
                            paired_labels.append(lbl if lag_k == 0 else f"{lbl}→{b_target[2]}")
                            paired_dates.append(k[0])

        n_aligned = len(paired_xs)
        can_corr = n_aligned >= MIN_CORRELATION_SAMPLE_SIZE
        sig_reliable = n_aligned >= 10

        pearson_r, pearson_p = compute_pearson_and_pvalue(paired_xs, paired_ys) if can_corr else (None, None)
        spearman_rho, spearman_p = compute_spearman_and_pvalue(paired_xs, paired_ys) if can_corr else (None, None)
        ci_low, ci_high = _fisher_ci_95(pearson_r, n_aligned)

        direction = (
            "positive"
            if pearson_r is not None and pearson_r >= 0.15
            else ("negative" if pearson_r is not None and pearson_r <= -0.15 else ("weak_or_flat" if pearson_r is not None else "unavailable"))
        )
        abs_r = abs(pearson_r) if pearson_r is not None else 0.0
        strength = (
            "strong" if abs_r >= 0.7 else ("moderate" if abs_r >= 0.4 else ("weak" if abs_r >= 0.2 else "negligible"))
        ) if pearson_r is not None else "insufficient_data"

        # Regression + Stationarity AR(1) Diagnostics
        ols = _compute_ols_regression(paired_xs, paired_ys)
        ar1_a = _compute_ar1(paired_xs)
        ar1_b = _compute_ar1(paired_ys)
        spurious_risk = (
            ta == "level"
            and tb == "level"
            and ar1_a is not None
            and ar1_b is not None
            and ar1_a >= 0.85
            and ar1_b >= 0.85
        )
        if spurious_risk:
            res_ar1 = ols.get("residual_ar1")
            if res_ar1 is not None and res_ar1 < 0.65:
                stat_note = (
                    f"High level persistence (AR1_A={ar1_a}, AR1_B={ar1_b}), but OLS residuals mean-revert (residual AR1={res_ar1}) "
                    "consistent with potential long-run cointegration — test First Difference or % Change to verify."
                )
            else:
                stat_note = (
                    f"SPURIOUS REGRESSION WARNING: Both raw level series exhibit high persistence (AR1_A={ar1_a}, AR1_B={ar1_b}, residual AR1={res_ar1}). "
                    "Switch Transformations above to First Difference (Δ) or YoY / % Change before drawing conclusions."
                )
        else:
            stat_note = (
                f"Series persistence within non-explosive bounds (AR1_A={ar1_a}, AR1_B={ar1_b})."
                if ar1_a is not None and ar1_b is not None
                else "Insufficient sample size for AR(1) persistence diagnostics."
            )
        ols["ar1_a"] = ar1_a
        ols["ar1_b"] = ar1_b
        ols["spurious_regression_risk"] = spurious_risk
        ols["stationarity_note"] = stat_note
        if spurious_risk:
            ols["ols_appropriate"] = False
            ols["appropriateness_note"] = "OLS line suppressed on raw persistent levels (AR1 >= 0.85) to prevent misleading spurious trend lines; switch to % Change, YoY Growth, or Diff."
            ols["line_points"] = []

        # Cross-correlation spectrum across lags -4..+4 (on contiguous zero-missing overlaps)
        cross_corrs = cls._compute_cross_correlations(win_a, win_b, info_a["short_label"], info_b["short_label"], freq_a)

        # Rolling correlation over contemporaneous non-missing pairs
        contemp_pairs = [
            (pt["period_label"], pt["value_a"], pt["value_b"], pt["period_start_date"])
            for pt in timeline
            if pt["value_a"] is not None and pt["value_b"] is not None
        ]
        roll_win, roll_pts, roll_reason = cls._compute_rolling(contemp_pairs, freq_a)

        # Structural break sub-period test (when N >= 20)
        struct_break = cls._compute_structural_break(paired_xs, paired_ys, paired_labels, paired_dates)

        # Match historical economic shock events strictly against real observed dates
        hist_events = cls._match_historical_events(timeline)

        # Alignment documentation
        align_method = (
            f"Aligned on exact {info_a['frequency_name'].lower()} reference periods "
            f"(transform A={TRANSFORM_LABELS[ta]}, transform B={TRANSFORM_LABELS[tb]}, lag k={lag_k:+d}). "
            f"{info_a['alignment_convention']}"
        )

        # Plain-English interpretation & Theory vs Observed comparison
        if can_corr and pearson_r is not None:
            lag_phrase = (
                f"with {info_a['short_label']} leading {info_b['short_label']} by {lag_k} period(s)"
                if lag_k > 0
                else (
                    f"with {info_b['short_label']} leading {info_a['short_label']} by {abs(lag_k)} period(s)"
                    if lag_k < 0
                    else "contemporaneously (lag = 0)"
                )
            )
            plain_summary = (
                f"Across N={n_aligned} aligned periods ({paired_labels[0]} to {paired_labels[-1]}), "
                f"{info_a['short_label']} ({TRANSFORM_LABELS[ta]}) and {info_b['short_label']} ({TRANSFORM_LABELS[tb]}) "
                f"exhibit a {strength} {direction.replace('_', ' ')} statistical association {lag_phrase} "
                f"(Pearson r = {pearson_r:.3f}, Spearman ρ = {spearman_rho:.3f}). "
                f"This reflects observed co-movement, not proof that one variable caused the other."
            )
        else:
            plain_summary = (
                f"Fewer than {MIN_CORRELATION_SAMPLE_SIZE} aligned non-missing pairs (N={n_aligned}) were available; "
                "correlations and regressions are suppressed to prevent unreliable estimates."
            )

        theory_vs_obs = cls._build_theory_comparison(
            template=template,
            pearson_r=pearson_r,
            direction=direction,
            n_aligned=n_aligned,
            struct_break=struct_break,
            spurious_risk=spurious_risk,
        )

        return {
            "status": "AVAILABLE" if can_corr else "INSUFFICIENT_DATA",
            "region_code": region_code,
            "region_name": reg.name,
            "template_code": template_code,
            "selected_lag": lag_k,
            "series_a": info_a,
            "series_b": info_b,
            "units_differ": (info_a["unit_code"] != info_b["unit_code"]) or (ta != tb),
            "frequencies_compatible": True,
            "shared_frequency": freq_a,
            "alignment_methodology": align_method,
            "insufficiency_reason": None if can_corr else f"Need at least {MIN_CORRELATION_SAMPLE_SIZE} paired observations (found N={n_aligned}).",
            "sample_size": n_aligned,
            "common_start_period": paired_labels[0].split("→")[0] if paired_labels else None,
            "common_end_period": paired_labels[-1].split("→")[-1] if paired_labels else None,
            "pearson_r": round(pearson_r, 4) if pearson_r is not None else None,
            "pearson_p_value": round(pearson_p, 6) if (pearson_p is not None and sig_reliable) else None,
            "pearson_ci_95_low": ci_low,
            "pearson_ci_95_high": ci_high,
            "spearman_rho": round(spearman_rho, 4) if spearman_rho is not None else None,
            "spearman_p_value": round(spearman_p, 6) if (spearman_p is not None and sig_reliable) else None,
            "significance_reliable": sig_reliable,
            "direction": direction,
            "strength": strength,
            "plain_english_summary": plain_summary,
            "causality_disclaimer": CAUSALITY_DISCLAIMER,
            "regression": ols,
            "structural_break": struct_break,
            "cross_correlations": cross_corrs,
            "rolling_window_size": roll_win,
            "rolling_correlations": roll_pts,
            "rolling_insufficiency_reason": roll_reason,
            "timeline": timeline,
            "historical_events": hist_events,
            "theory_vs_observed": theory_vs_obs,
            "limitations": limitations,
        }

    @staticmethod
    def _compute_cross_correlations(
        win_a: List[Any],
        win_b: List[Any],
        label_a: str,
        label_b: str,
        freq_code: str,
    ) -> List[Dict[str, Any]]:
        b_by_sd = {item[0]: item for item in win_b}
        b_list = sorted(win_b, key=lambda x: x[0])
        b_pos = {item[0]: idx for idx, item in enumerate(b_list)}
        max_step = 42 if freq_code == "M" else (110 if freq_code == "Q" else 400)
        unit_w = "mo" if freq_code == "M" else ("qtr" if freq_code == "Q" else "yr")
        out: List[Dict[str, Any]] = []
        for k in range(-4, 5):
            xs: List[float] = []
            ys: List[float] = []
            for sd, _, _, _, tv_a, _ in win_a:
                if tv_a is None or sd not in b_pos:
                    continue
                ti = b_pos[sd] + k
                if 0 <= ti < len(b_list):
                    b_it = b_list[ti]
                    if b_it[4] is not None:
                        if k == 0 or abs((b_it[0] - sd).days) <= abs(k) * max_step:
                            xs.append(float(tv_a))
                            ys.append(float(b_it[4]))
            r_val, p_val = compute_pearson_and_pvalue(xs, ys) if len(xs) >= MIN_CORRELATION_SAMPLE_SIZE else (None, None)
            lbl = (
                "Contemporaneous (k=0)"
                if k == 0
                else (f"{label_a} leads +{k} {unit_w}" if k > 0 else f"{label_b} leads {abs(k)} {unit_w}")
            )
            out.append(
                {
                    "lag_periods": k,
                    "lag_label": lbl,
                    "sample_size": len(xs),
                    "pearson_r": round(r_val, 4) if r_val is not None else None,
                    "p_value": round(p_val, 6) if (p_val is not None and len(xs) >= 10) else None,
                    "available": r_val is not None,
                    "note": f"Pairs A(t) vs B(t{k:+d}).",
                }
            )
        return out

    @staticmethod
    def _compute_rolling(
        contemp_pairs: List[Tuple[str, float, float, date]],
        freq_code: str,
    ) -> Tuple[Optional[int], List[Dict[str, Any]], Optional[str]]:
        n = len(contemp_pairs)
        win = 24 if (freq_code == "M" and n >= 36) else (12 if (freq_code == "M" and n >= 18) else (10 if n >= 15 else (5 if n >= 10 else None)))
        if win is None:
            return None, [], f"Rolling correlation requires at least 10 aligned pairs (found N={n})."
        pts: List[Dict[str, Any]] = []
        for idx in range(win - 1, n):
            sl = contemp_pairs[idx - win + 1 : idx + 1]
            r_v, _ = compute_pearson_and_pvalue([x[1] for x in sl], [x[2] for x in sl])
            if r_v is not None:
                pts.append({"period_label": sl[-1][0], "rolling_r": round(r_v, 4), "window_n": win})
        return win, pts, None if pts else "Zero variance inside rolling windows."

    @staticmethod
    def _compute_structural_break(
        xs: List[float],
        ys: List[float],
        labels: List[str],
        dates: List[date],
    ) -> Dict[str, Any]:
        n = len(xs)
        if n < 20:
            return {
                "tested": False,
                "summary": f"Sub-period structural break test requires N >= 20 paired observations (found N={n}).",
            }
        # Prefer India's 2016 Inflation Targeting / Structural Break point if >= 8 obs sit on both sides, else midpoint split
        split_idx = n // 2
        idx_2016 = next((i for i, d in enumerate(dates) if d >= date(2016, 1, 1)), None)
        if idx_2016 is not None and 8 <= idx_2016 <= n - 8:
            split_idx = idx_2016
        r1, _ = compute_pearson_and_pvalue(xs[:split_idx], ys[:split_idx])
        r2, _ = compute_pearson_and_pvalue(xs[split_idx:], ys[split_idx:])
        early_w = f"{labels[0].split('→')[0]}–{labels[split_idx - 1].split('→')[0]}"
        late_w = f"{labels[split_idx].split('→')[0]}–{labels[-1].split('→')[0]}"
        if r1 is not None and r2 is not None:
            diff_r = r2 - r1
            sign_flip = (r1 > 0.15 and r2 < -0.15) or (r1 < -0.15 and r2 > 0.15)
            msg = (
                f"Regime shift detected: correlation flipped sign from r={r1:.3f} ({early_w}) to r={r2:.3f} ({late_w})."
                if sign_flip
                else f"Sub-period comparison: r={r1:.3f} in {early_w} (N={split_idx}) vs r={r2:.3f} in {late_w} (N={n - split_idx}; Δr={diff_r:+.3f})."
            )
        else:
            msg = "Unable to compute regime correlation due to zero variance in a sub-period."
        return {
            "tested": True,
            "split_period": labels[split_idx].split("→")[0],
            "early_window": early_w,
            "early_n": split_idx,
            "early_r": round(r1, 4) if r1 is not None else None,
            "late_window": late_w,
            "late_n": n - split_idx,
            "late_r": round(r2, 4) if r2 is not None else None,
            "summary": msg,
        }

    @staticmethod
    def _match_historical_events(timeline: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        matched: List[Dict[str, Any]] = []
        for ev in VERIFIED_HISTORICAL_EVENTS:
            pts = [
                p for p in timeline
                if p["period_end_date"] >= ev["start_date"] and p["period_start_date"] <= ev["end_date"]
                and (p["value_a"] is not None or p["value_b"] is not None)
            ]
            if not pts:
                continue
            vals_a = [p["value_a"] for p in pts if p["value_a"] is not None]
            vals_b = [p["value_b"] for p in pts if p["value_b"] is not None]
            avg_a = round(sum(vals_a) / len(vals_a), 3) if vals_a else None
            avg_b = round(sum(vals_b) / len(vals_b), 3) if vals_b else None
            note_parts = []
            if vals_a:
                max_p = max([p for p in pts if p["value_a"] is not None], key=lambda x: x["value_a"])
                min_p = min([p for p in pts if p["value_a"] is not None], key=lambda x: x["value_a"])
                note_parts.append(f"Indicator A ranged from {min_p['value_a']:.2f} ({min_p['period_label']}) to {max_p['value_a']:.2f} ({max_p['period_label']})")
            if vals_b:
                max_pb = max([p for p in pts if p["value_b"] is not None], key=lambda x: x["value_b"])
                min_pb = min([p for p in pts if p["value_b"] is not None], key=lambda x: x["value_b"])
                note_parts.append(f"Indicator B ranged from {min_pb['value_b']:.2f} ({min_pb['period_label']}) to {max_pb['value_b']:.2f} ({max_pb['period_label']})")
            matched.append(
                {
                    "event_code": ev["event_code"],
                    "title": ev["title"],
                    "date_window": f"{ev['start_date'].isoformat()} to {ev['end_date'].isoformat()}",
                    "description": ev["description"],
                    "periods_matched": len(pts),
                    "avg_value_a": avg_a,
                    "avg_value_b": avg_b,
                    "peak_or_trough_note": "; ".join(note_parts) + "." if note_parts else "Observed during event window.",
                }
            )
        return matched

    @staticmethod
    def _build_theory_comparison(
        *,
        template: Optional[Dict[str, Any]],
        pearson_r: Optional[float],
        direction: str,
        n_aligned: int,
        struct_break: Dict[str, Any],
        spurious_risk: bool,
    ) -> Dict[str, Any]:
        if template is None:
            return {
                "has_template": False,
                "verdict": "CUSTOM_EXPLORATION",
                "verdict_label": "Custom Indicator Pair (Empirical Inspection Only)",
                "economic_theory": "Evaluate empirical co-movement without a fixed theoretical prior. Inspect transformations and confounders before inferring economic mechanisms.",
                "expected_mechanism": "Custom statistical pairing across selected transformation and lag horizon.",
                "observed_vs_theory": f"Empirical sample shows {direction.replace('_', ' ')} association (r={pearson_r if pearson_r is not None else 'N/A'}, N={n_aligned}).",
                "confounding_variables": [
                    "Shared business-cycle or external global liquidity shocks",
                    "Concurrent monetary/fiscal policy adjustments",
                ],
                "regime_behavior": struct_break.get("summary", ""),
                "missing_domestic_note": None,
            }

        exp_dir = template["expected_direction"]
        if spurious_risk:
            verdict = "CAUTION_SPURIOUS_LEVELS"
            verdict_label = "Caution: Persistent Level Trend Risk"
            obs_text = "Raw levels exhibit high persistence (AR1 >= 0.85); compare First Difference (Δ) or YoY / % Change transformations to evaluate whether co-movement holds beyond shared secular trends."
        elif pearson_r is None or n_aligned < MIN_CORRELATION_SAMPLE_SIZE:
            verdict = "INSUFFICIENT"
            verdict_label = "Insufficient Observations"
            obs_text = "Sample size is insufficient to test theoretical alignment."
        elif exp_dir == "mixed":
            verdict = "MIXED_CONSISTENT"
            verdict_label = "Observed Evidence Aligned with Multi-Channel Theory"
            obs_text = f"Theory permits both valuation and volume channels; sample exhibits {direction.replace('_', ' ')} correlation (r={pearson_r:.3f})."
        elif (exp_dir == "positive" and direction == "positive") or (exp_dir == "negative" and direction == "negative"):
            verdict = "SUPPORTS_THEORY"
            verdict_label = "Observed Data Supports Expected Direction"
            obs_text = f"Sample sign ({direction}, r={pearson_r:.3f}) aligns with standard {exp_dir} theoretical expectation, though confounding shocks also influence dynamics."
        elif direction == "weak_or_flat":
            verdict = "WEAK_EMPIRICAL_LINK"
            verdict_label = "Weak / Policy-Buffered in Full Sample"
            obs_text = f"Contemporaneous correlation (r={pearson_r:.3f}) is weak/flat across the full period—often due to structural breaks, policy interventions, or lagged adjustment."
        else:
            verdict = "DIFFERS_FROM_THEORY"
            verdict_label = "Differs from Simple Theoretical Sign"
            obs_text = f"Observed sign ({direction}, r={pearson_r:.3f}) differs from simple {exp_dir} theoretical sign—reflecting confounding supply shocks, counter-cyclical policy, or lag offsets."

        return {
            "has_template": True,
            "verdict": verdict,
            "verdict_label": verdict_label,
            "economic_theory": template["economic_theory"],
            "expected_mechanism": template["expected_mechanism"],
            "observed_vs_theory": obs_text,
            "confounding_variables": template["confounding_variables"],
            "regime_behavior": struct_break.get("summary", ""),
            "missing_domestic_note": template.get("missing_domestic_note"),
        }

    @classmethod
    def _blocked_response(
        cls,
        *,
        status: str,
        region_code: str,
        region_name: str,
        template: Optional[Dict[str, Any]],
        lag_k: int,
        info_a: Dict[str, Any],
        info_b: Dict[str, Any],
        limitations: List[str],
        reason: str,
    ) -> Dict[str, Any]:
        return {
            "status": status,
            "region_code": region_code,
            "region_name": region_name,
            "template_code": template["template_code"] if template else None,
            "selected_lag": lag_k,
            "series_a": info_a,
            "series_b": info_b,
            "units_differ": True,
            "frequencies_compatible": False,
            "shared_frequency": None,
            "alignment_methodology": reason,
            "insufficiency_reason": reason,
            "sample_size": 0,
            "common_start_period": None,
            "common_end_period": None,
            "pearson_r": None,
            "pearson_p_value": None,
            "pearson_ci_95_low": None,
            "pearson_ci_95_high": None,
            "spearman_rho": None,
            "spearman_p_value": None,
            "significance_reliable": False,
            "direction": "unavailable",
            "strength": "insufficient_data",
            "plain_english_summary": reason,
            "causality_disclaimer": CAUSALITY_DISCLAIMER,
            "regression": {
                "computed": False,
                "ols_appropriate": False,
                "appropriateness_note": reason,
                "spurious_regression_risk": False,
                "stationarity_note": reason,
            },
            "structural_break": {"tested": False, "summary": reason},
            "cross_correlations": [],
            "rolling_window_size": None,
            "rolling_correlations": [],
            "rolling_insufficiency_reason": reason,
            "timeline": [],
            "historical_events": [],
            "theory_vs_observed": cls._build_theory_comparison(
                template=template,
                pearson_r=None,
                direction="unavailable",
                n_aligned=0,
                struct_break={"summary": reason},
                spurious_risk=False,
            ),
            "limitations": limitations,
        }
