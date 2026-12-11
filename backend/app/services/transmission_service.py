"""Phase 6.4 Economic Transmission Analysis with statistical humility and non-causality enforcement."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import math
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.models.analytics_layer import AnalyticsTransmissionMetric
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.services.analytics_engine_service import EconomicAnalyticsEngine

CAUSALITY_DISCLAIMER = (
    "Statistical correlation does not establish causation. Observed associations may reflect "
    "confounding macroeconomic shocks, bidirectional policy feedback, or simultaneous external trends."
)
MIN_CORRELATION_SAMPLE_SIZE = 5


@dataclass(frozen=True)
class TransmissionChannelDefinition:
    channel_code: str
    title: str
    source_indicator_code: str
    source_label: str
    target_indicator_code: str
    target_label: str
    lag_periods: int
    economic_theory: str
    limitations_and_alternatives: Tuple[str, ...]


TRANSMISSION_CHANNELS: Tuple[TransmissionChannelDefinition, ...] = (
    # --- Priority Empirical Multi-Decade Official Channels (Verified in Core PostgreSQL) ---
    TransmissionChannelDefinition(
        channel_code="lending_rate_fixed_investment",
        title="Borrowing Costs and Capital Formation",
        source_indicator_code="WB_LENDING_INTEREST_RATE_PCT",
        source_label="Commercial Bank Lending Interest Rate (%)",
        target_indicator_code="WB_GFCF_PCT_GDP",
        target_label="Gross Fixed Capital Formation (% of GDP)",
        lag_periods=1,
        economic_theory=(
            "Higher commercial borrowing rates raise the hurdle cost of capital, tending to dampen fixed asset "
            "investment over subsequent periods unless offset by strong expected returns or credit easing."
        ),
        limitations_and_alternatives=(
            "Investment share also depends on public infrastructure capex, corporate balance-sheet deleveraging, and global demand.",
            "Annual lending-rate averages do not capture intra-year RBI MPC corridor adjustments.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="fx_rate_imports_share",
        title="Exchange Rate and Import Share",
        source_indicator_code="WB_FX_INR_PER_USD",
        source_label="INR per US$ Exchange Rate (Annual Avg)",
        target_indicator_code="WB_IMPORTS_PCT_GDP",
        target_label="Imports of Goods & Services (% of GDP)",
        lag_periods=0,
        economic_theory=(
            "Rupee depreciation alters relative trade competitiveness and local-currency import bills for price-inelastic "
            "commodities such as crude oil, fertilizers, and electronics."
        ),
        limitations_and_alternatives=(
            "Trade openness expansion after 1991 liberalization drives secular co-movement alongside exchange-rate shifts.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="fx_rate_domestic_cpi",
        title="Exchange Rate and Domestic Consumer Inflation",
        source_indicator_code="WB_FX_INR_PER_USD",
        source_label="INR per US$ Exchange Rate (Annual Avg)",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        target_label="Consumer Price Inflation (% YoY)",
        lag_periods=0,
        economic_theory=(
            "Exchange-rate depreciation can transmit into domestic inflation via tradable intermediate inputs and "
            "imported fuel/edible-oil costs."
        ),
        limitations_and_alternatives=(
            "Inflation targeting (post-2016) and domestic monsoon food shocks heavily confound exchange-rate pass-through.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="manufacturing_gdp_activity",
        title="Industrial Manufacturing Cycle and Real GDP Growth",
        source_indicator_code="WB_MFG_GROWTH_PCT",
        source_label="Manufacturing Value Added Growth (% YoY)",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        target_label="Real GDP Growth (% YoY)",
        lag_periods=0,
        economic_theory=(
            "Industrial and manufacturing output fluctuations synchronize strongly with aggregate GDP cycles through "
            "inventory, freight, construction, and formal services linkages."
        ),
        limitations_and_alternatives=(
            "Manufacturing is itself a sub-component of GDP (~13-17% GVA), creating structural part-whole accounting correlation.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="exports_growth_activity",
        title="External Export Share and Real GDP Growth",
        source_indicator_code="WB_EXPORTS_PCT_GDP",
        source_label="Exports of Goods & Services (% of GDP)",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        target_label="Real GDP Growth (% YoY)",
        lag_periods=0,
        economic_theory=(
            "External export integration supports domestic productivity, FX earnings, and industrial capacity utilization."
        ),
        limitations_and_alternatives=(
            "Global trade recessions and domestic demand surges alter export-to-GDP ratios independently of real output growth.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="tax_revenue_fiscal_debt",
        title="Tax Revenue Mobilization and Sovereign Debt Ratio",
        source_indicator_code="WB_TAX_REVENUE_PCT_GDP",
        source_label="Central Government Tax Revenue (% of GDP)",
        target_indicator_code="WB_CENTRAL_GOVT_DEBT_PCT_GDP",
        target_label="Central Government Debt (% of GDP)",
        lag_periods=0,
        economic_theory=(
            "Higher tax buoyancy expands primary fiscal space and can moderate public debt accumulation relative to nominal GDP."
        ),
        limitations_and_alternatives=(
            "Debt-to-GDP also hinges on nominal GDP growth vs sovereign borrowing costs (r - g) and off-budget liabilities.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="unemployment_gdp_growth_ilo",
        title="GDP Growth and Unemployment (ILO Annual)",
        source_indicator_code="WB_GDP_GROWTH_PCT",
        source_label="Real GDP Growth (% YoY)",
        target_indicator_code="WB_UNEMPLOYMENT_ILO_PCT",
        target_label="Unemployment Rate (%, ILO Est.)",
        lag_periods=0,
        economic_theory=(
            "Okun's Law links stronger real output expansion with lower open unemployment, moderated in India by informal and agricultural labour absorption."
        ),
        limitations_and_alternatives=(
            "Uses Annual ILO modeled estimates (1991–2018); MoSPI PLFS Quarterly series awaits multi-year backfill.",
        ),
    ),
    # --- Licensed Domestic Channels Pending Portal Clearance ---
    TransmissionChannelDefinition(
        channel_code="inflation_interest_rates",
        title="Inflation and RBI Repo Rate (DBIE Feed Pending)",
        source_indicator_code="WB_INFLATION_CPI_PCT",
        source_label="Consumer Price Inflation (% YoY)",
        target_indicator_code="RBI_POLICY_REPO_RATE",
        target_label="RBI Policy Repo Rate (% p.a.)",
        lag_periods=0,
        economic_theory=(
            "Under flexible inflation targeting, monetary authorities typically raise policy rates when CPI "
            "inflation rises persistently above tolerance bands and ease rates during sustained disinflation."
        ),
        limitations_and_alternatives=(
            "Simultaneous supply shocks (e.g., food/energy prices) can temporarily invert contemporaneous rate-inflation co-movements.",
            "Direct RBI DBIE Repo series remains NON_COMMERCIAL_ONLY; see OECD/RBI Monthly Call Rate in the Transmission Explorer.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="interest_rates_borrowing",
        title="RBI Repo Rate and Scheduled Bank Credit (DBIE Pending)",
        source_indicator_code="RBI_POLICY_REPO_RATE",
        source_label="RBI Policy Repo Rate (% p.a.)",
        target_indicator_code="RBI_BANK_CREDIT_GROWTH",
        target_label="Scheduled Bank Credit Growth (% YoY)",
        lag_periods=1,
        economic_theory=(
            "Policy rate changes transmit through benchmark-linked lending rates (EBLR/MCLR), altering "
            "the cost of working capital and household loans with one to several periods of lag."
        ),
        limitations_and_alternatives=(
            "Credit expansion also depends on banking-system liquidity, risk appetite, and corporate bond substitution.",
            "RBI DBIE monetary & credit datasets require legal clearance before ingestion.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="exchange_rates_imports",
        title="RBI USD/INR Fix and DGCI&S Import Values (Portal Pending)",
        source_indicator_code="RBI_USD_INR_REF_RATE",
        source_label="USD/INR Reference Rate",
        target_indicator_code="TRADESTAT_MERCHANDISE_IMPORTS",
        target_label="Merchandise Import Value",
        lag_periods=0,
        economic_theory=(
            "Domestic currency depreciation raises landed local-currency costs for USD-invoiced energy, bullion, "
            "and capital-goods imports, potentially widening trade bills unless offset by volume compression."
        ),
        limitations_and_alternatives=(
            "Import values fluctuate with global commodity cycles and domestic demand independently of exchange rate moves.",
            "RBI FX reference rates and DGCI&S TradeStat import datasets are not yet active/ingested.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="crude_oil_domestic_inflation",
        title="Crude Oil Prices and Domestic Inflation (EIA Monthly Available in Explorer)",
        source_indicator_code="GLOBAL_BRENT_CRUDE_USD",
        source_label="Crude Oil Benchmark Price (USD/bbl)",
        target_indicator_code="WB_INFLATION_CPI_PCT",
        target_label="Consumer Price Inflation (% YoY)",
        lag_periods=0,
        economic_theory=(
            "Crude oil shocks can affect domestic inflation directly via petrol/diesel/LPG transport costs "
            "and indirectly through fertilizer, freight, and petrochemical input costs."
        ),
        limitations_and_alternatives=(
            "Pass-through depends heavily on domestic fuel excise taxes and administered retail pricing decisions.",
            "Monthly EIA Brent Crude vs CPI YoY (1987–2025) is directly available in the Transmission Explorer.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="gdp_growth_employment",
        title="GDP Growth and MoSPI PLFS Employment (Portal Pending)",
        source_indicator_code="WB_GDP_GROWTH_PCT",
        source_label="Real GDP Growth (annual %)",
        target_indicator_code="MOSPI_PLFS_UR_PCT",
        target_label="PLFS Unemployment Rate (%)",
        lag_periods=0,
        economic_theory=(
            "Macroeconomic expansions generally increase labour absorption across formal and informal sectors, "
            "while severe contractions raise underemployment or reverse-migration into low-productivity work."
        ),
        limitations_and_alternatives=(
            "In economies with high informal and agricultural employment shares, labour market stress can appear as falling earnings rather than headline unemployment.",
            "MoSPI PLFS annual history awaits e-Sankhyiki API verification (see ILO Annual series above).",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="food_inflation_purchasing_power",
        title="Food Inflation and Household Purchasing Power (CFPI Pending)",
        source_indicator_code="MOSPI_CFPI_FOOD_PCT",
        source_label="Consumer Food Price Inflation (% YoY)",
        target_indicator_code="WB_GDP_PER_CAPITA_CURRENT_USD",
        target_label="GDP per capita (current US$) / Real Consumption Proxy",
        lag_periods=0,
        economic_theory=(
            "Because food accounts for a large share of lower- and middle-income household budgets, food price spikes "
            "compress real discretionary purchasing power for non-food goods and services."
        ),
        limitations_and_alternatives=(
            "Household real purchasing power requires granular PFCE / rural-urban wage deflators alongside CFPI category series.",
            "Category-level MoSPI CFPI series awaits e-Sankhyiki API credentials/ingestion.",
        ),
    ),
    TransmissionChannelDefinition(
        channel_code="govt_expenditure_economic_activity",
        title="Government Capital Expenditure and GDP Growth (CGA Pending)",
        source_indicator_code="CGA_GOVT_CAPEX_PCT_GDP",
        source_label="Central Government Capital / Total Expenditure",
        target_indicator_code="WB_GDP_GROWTH_PCT",
        target_label="Real GDP Growth (annual %)",
        lag_periods=0,
        economic_theory=(
            "Public capital expenditure can stimulate near-term aggregate demand through construction/infrastructure spending "
            "and crowd in private investment over medium horizons, subject to fiscal multipliers and financing conditions."
        ),
        limitations_and_alternatives=(
            "Counter-cyclical stimulus often coincides with downturns, biasing simple contemporaneous correlations downward.",
            "CGA Monthly Accounts require legal/format parser onboarding before ingestion.",
        ),
    ),
)


def _betacf(a: float, b: float, x: float) -> float:
    """Continued fraction evaluation for regularized incomplete beta I_x(a, b)."""
    max_iter = 200
    eps = 3.0e-12
    fpmin = 1.0e-30
    qab = a + b
    qap = a + 1.0
    qam = a - 1.0
    c = 1.0
    d = 1.0 - qab * x / qap
    if abs(d) < fpmin:
        d = fpmin
    d = 1.0 / d
    h = d
    for m in range(1, max_iter + 1):
        m2 = 2 * m
        aa = m * (b - m) * x / ((qam + m2) * (a + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        h *= d * c
        aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2))
        d = 1.0 + aa * d
        if abs(d) < fpmin:
            d = fpmin
        c = 1.0 + aa / c
        if abs(c) < fpmin:
            c = fpmin
        d = 1.0 / d
        delta = d * c
        h *= delta
        if abs(delta - 1.0) < eps:
            break
    return h


def _regularized_incomplete_beta(a: float, b: float, x: float) -> float:
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0
    bt = math.exp(
        math.lgamma(a + b) - math.lgamma(a) - math.lgamma(b) + a * math.log(x) + b * math.log(1.0 - x)
    )
    if x < (a + 1.0) / (a + b + 2.0):
        return bt * _betacf(a, b, x) / a
    return 1.0 - bt * _betacf(b, a, 1.0 - x) / b


def compute_pearson_and_pvalue(xs: List[float], ys: List[float]) -> Tuple[Optional[float], Optional[float]]:
    """Compute exact sample Pearson correlation and two-tailed Student-t p-value."""
    n = len(xs)
    if n < 3 or n != len(ys):
        return None, None
    mx = sum(xs) / n
    my = sum(ys) / n
    sxx = sum((x - mx) ** 2 for x in xs)
    syy = sum((y - my) ** 2 for y in ys)
    sxy = sum((x - mx) * (y - my) for x, y in zip(xs, ys))
    if sxx <= 0.0 or syy <= 0.0:
        return None, None
    r = max(-1.0, min(1.0, sxy / math.sqrt(sxx * syy)))
    if abs(r) >= 1.0 - 1e-12:
        return (1.0 if r > 0 else -1.0), 0.0
    df = n - 2
    t_stat = abs(r) * math.sqrt(df / (1.0 - r * r))
    x_val = df / (df + t_stat * t_stat)
    p_val = max(0.0, min(1.0, _regularized_incomplete_beta(0.5 * df, 0.5, x_val)))
    return r, p_val


@dataclass(frozen=True)
class TransmissionObservationPair:
    period_label: str
    source_value: Optional[Decimal]
    target_value: Optional[Decimal]
    source_observation_id: str
    target_observation_id: str


@dataclass(frozen=True)
class TransmissionAnalysisReport:
    channel_code: str
    title: str
    region_code: str
    source_indicator_code: str
    source_label: str
    target_indicator_code: str
    target_label: str
    lag_periods: int
    evidence_status: str  # "SUFFICIENT_COMPATIBLE_DATA" | "INSUFFICIENT_DATA"
    sample_size: int
    window_start_date: Optional[date]
    window_end_date: Optional[date]
    observed_relationship: Optional[str]
    economic_theory: str
    statistical_association: Dict[str, Any]
    model_based_estimate: Optional[str]
    causal_evidence: str
    causal_disclaimer: str
    paired_observations: List[TransmissionObservationPair] = field(default_factory=list)
    missing_indicators: List[str] = field(default_factory=list)
    limitations_and_alternatives: List[str] = field(default_factory=list)
    citations: List[str] = field(default_factory=list)


class EconomicTransmissionService:
    """Evaluates theoretical transmission channels against compatible verified official observations."""

    @classmethod
    def analyze_channel(
        cls,
        db: Session,
        channel_def: TransmissionChannelDefinition,
        *,
        region_code: str = "IND",
        persist_metric: bool = True,
    ) -> TransmissionAnalysisReport:
        src_segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code=channel_def.source_indicator_code, region_code=region_code
        )
        tgt_segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code=channel_def.target_indicator_code, region_code=region_code
        )

        missing_inds: List[str] = []
        if not src_segs:
            missing_inds.append(f"{channel_def.source_indicator_code} ({channel_def.source_label})")
        if not tgt_segs:
            missing_inds.append(f"{channel_def.target_indicator_code} ({channel_def.target_label})")

        citations: List[str] = []
        if src_segs:
            citations.append(f"{src_segs[0].institution_code} — {src_segs[0].dataset_code}")
        if tgt_segs:
            citations.append(f"{tgt_segs[0].institution_code} — {tgt_segs[0].dataset_code}")

        paired_points: List[TransmissionObservationPair] = []
        xs: List[float] = []
        ys: List[float] = []
        win_start: Optional[date] = None
        win_end: Optional[date] = None
        compat_note = ""

        if src_segs and tgt_segs:
            src_seg = src_segs[0]
            tgt_seg = tgt_segs[0]
            if src_seg.freq_code != tgt_seg.freq_code:
                compat_note = (
                    f"Incompatible frequencies between {src_seg.indicator_code} ({src_seg.freq_code}) "
                    f"and {tgt_seg.indicator_code} ({tgt_seg.freq_code}); correlation suppressed."
                )
            else:
                src_pts = [p for p in src_seg.points if not p.is_missing and p.original_value is not None]
                tgt_pts = [p for p in tgt_seg.points if not p.is_missing and p.original_value is not None]
                tgt_by_date = {p.period_start_date: p for p in tgt_pts}

                lag = channel_def.lag_periods
                if lag == 0:
                    for s_pt in src_pts:
                        t_pt = tgt_by_date.get(s_pt.period_start_date)
                        if t_pt is None:
                            continue
                        s_v = s_pt.normalized_value if s_pt.normalized_value is not None else s_pt.original_value
                        t_v = t_pt.normalized_value if t_pt.normalized_value is not None else t_pt.original_value
                        if s_v is None or t_v is None:
                            continue
                        xs.append(float(s_v))
                        ys.append(float(t_v))
                        paired_points.append(
                            TransmissionObservationPair(
                                period_label=s_pt.reference_period_label,
                                source_value=s_v,
                                target_value=t_v,
                                source_observation_id=str(s_pt.observation_id),
                                target_observation_id=str(t_pt.observation_id),
                            )
                        )
                        win_start = min(win_start, s_pt.period_start_date) if win_start else s_pt.period_start_date
                        win_end = max(win_end, s_pt.period_end_date) if win_end else s_pt.period_end_date
                else:
                    # Discrete period-index lag over chronologically sorted non-missing source points
                    tgt_list = sorted(tgt_pts, key=lambda p: p.period_start_date)
                    tgt_idx_map = {p.period_start_date: idx for idx, p in enumerate(tgt_list)}
                    for s_pt in src_pts:
                        base_idx = tgt_idx_map.get(s_pt.period_start_date)
                        if base_idx is None or base_idx + lag < 0 or base_idx + lag >= len(tgt_list):
                            continue
                        t_pt = tgt_list[base_idx + lag]
                        s_v = s_pt.normalized_value if s_pt.normalized_value is not None else s_pt.original_value
                        t_v = t_pt.normalized_value if t_pt.normalized_value is not None else t_pt.original_value
                        if s_v is None or t_v is None:
                            continue
                        xs.append(float(s_v))
                        ys.append(float(t_v))
                        paired_points.append(
                            TransmissionObservationPair(
                                period_label=f"{s_pt.reference_period_label} -> {t_pt.reference_period_label}",
                                source_value=s_v,
                                target_value=t_v,
                                source_observation_id=str(s_pt.observation_id),
                                target_observation_id=str(t_pt.observation_id),
                            )
                        )
                        win_start = min(win_start, s_pt.period_start_date) if win_start else s_pt.period_start_date
                        win_end = max(win_end, t_pt.period_end_date) if win_end else t_pt.period_end_date

        n = len(paired_points)
        if n >= MIN_CORRELATION_SAMPLE_SIZE and not compat_note:
            r_val, p_val = compute_pearson_and_pvalue(xs, ys)
            evidence_status = "SUFFICIENT_COMPATIBLE_DATA"
            direction_txt = (
                "positive" if (r_val is not None and r_val > 0.15)
                else ("negative" if (r_val is not None and r_val < -0.15) else "weak/negligible")
            )
            observed_rel = (
                f"Across {n} aligned {region_code} periods ({win_start} to {win_end}), "
                f"observed linear correlation between {channel_def.source_label} and {channel_def.target_label} "
                f"is {direction_txt} (Pearson r={r_val:.4f}, two-tailed p={p_val:.4f})."
                if r_val is not None and p_val is not None
                else f"Across {n} aligned periods, sample variance is zero so linear correlation is undefined."
            )
            stat_assoc = {
                "computed": r_val is not None,
                "pearson_r": round(r_val, 6) if r_val is not None else None,
                "p_value": round(p_val, 8) if p_val is not None else None,
                "lag_periods": channel_def.lag_periods,
                "sample_size": n,
                "significance_note": "Descriptive statistical association only; non-causal.",
            }

            if persist_metric and r_val is not None and win_start and win_end:
                src_ind = db.execute(
                    select(EconomicIndicator).where(
                        EconomicIndicator.indicator_code == channel_def.source_indicator_code
                    )
                ).scalar_one_or_none()
                tgt_ind = db.execute(
                    select(EconomicIndicator).where(
                        EconomicIndicator.indicator_code == channel_def.target_indicator_code
                    )
                ).scalar_one_or_none()
                reg_obj = db.execute(
                    select(GeographicRegion).where(GeographicRegion.region_code == region_code)
                ).scalar_one_or_none()
                if src_ind and tgt_ind and reg_obj:
                    existing_metric = db.execute(
                        select(AnalyticsTransmissionMetric).where(
                            AnalyticsTransmissionMetric.source_indicator_id == src_ind.id,
                            AnalyticsTransmissionMetric.target_indicator_id == tgt_ind.id,
                            AnalyticsTransmissionMetric.region_id == reg_obj.id,
                            AnalyticsTransmissionMetric.lag_periods == channel_def.lag_periods,
                            AnalyticsTransmissionMetric.window_end_date == win_end,
                        )
                    ).scalar_one_or_none()
                    r_dec = Decimal(str(r_val)).quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP)
                    p_dec = (
                        Decimal(str(p_val)).quantize(Decimal("0.00000001"), rounding=ROUND_HALF_UP)
                        if p_val is not None
                        else None
                    )
                    if existing_metric is None:
                        db.add(
                            AnalyticsTransmissionMetric(
                                source_indicator_id=src_ind.id,
                                target_indicator_id=tgt_ind.id,
                                region_id=reg_obj.id,
                                lag_periods=channel_def.lag_periods,
                                window_start_date=win_start,
                                window_end_date=win_end,
                                pearson_r=r_dec,
                                p_value=p_dec,
                                sample_size=n,
                                methodology_note=f"Channel {channel_def.channel_code}; descriptive Pearson r (non-causal).",
                                computed_at=datetime.now(timezone.utc),
                            )
                        )
                    else:
                        existing_metric.pearson_r = r_dec
                        existing_metric.p_value = p_dec
                        existing_metric.sample_size = n
                        existing_metric.computed_at = datetime.now(timezone.utc)
                    db.commit()
        else:
            evidence_status = "INSUFFICIENT_DATA"
            observed_rel = None
            reason = (
                compat_note
                or (
                    f"Insufficient compatible paired observations (found {n}, minimum {MIN_CORRELATION_SAMPLE_SIZE} required)."
                    if not missing_inds
                    else f"Missing required official indicator series: {', '.join(missing_inds)}."
                )
            )
            stat_assoc = {
                "computed": False,
                "pearson_r": None,
                "p_value": None,
                "lag_periods": channel_def.lag_periods,
                "sample_size": n,
                "reason": reason,
            }

        limitations = list(channel_def.limitations_and_alternatives)
        if compat_note:
            limitations.insert(0, compat_note)

        return TransmissionAnalysisReport(
            channel_code=channel_def.channel_code,
            title=channel_def.title,
            region_code=region_code,
            source_indicator_code=channel_def.source_indicator_code,
            source_label=channel_def.source_label,
            target_indicator_code=channel_def.target_indicator_code,
            target_label=channel_def.target_label,
            lag_periods=channel_def.lag_periods,
            evidence_status=evidence_status,
            sample_size=n,
            window_start_date=win_start,
            window_end_date=win_end,
            observed_relationship=observed_rel,
            economic_theory=channel_def.economic_theory,
            statistical_association=stat_assoc,
            model_based_estimate=None,
            causal_evidence="Not independently established in observational time series.",
            causal_disclaimer=CAUSALITY_DISCLAIMER,
            paired_observations=paired_points,
            missing_indicators=missing_inds,
            limitations_and_alternatives=limitations,
            citations=citations,
        )

    @classmethod
    def analyze_all_channels(
        cls,
        db: Session,
        *,
        region_code: str = "IND",
        custom_channels: Optional[Tuple[TransmissionChannelDefinition, ...]] = None,
    ) -> List[TransmissionAnalysisReport]:
        channels = custom_channels or TRANSMISSION_CHANNELS
        return [
            cls.analyze_channel(db, ch, region_code=region_code, persist_metric=True)
            for ch in channels
        ]
