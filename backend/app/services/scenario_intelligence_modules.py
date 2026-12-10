"""Analytical Intelligence Modules for Economic Pulse Scenario Laboratory:
1. Interactive Economic Transmission Explorer
2. Multidimensional Sectoral & Macro Impact Explorer (10 sectors)
3. Policy Decision Arena (7 non-ranked policy alternatives)
4. Historical Reality Check (paired against VERIFIED_HISTORICAL_EVENTS)
5. 12-Section Research Brief Generator with Full Numerical Traceability
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Sequence, Tuple

from sqlalchemy.orm import Session

from app.schemas.scenarios import (
    HistoricalEpisodeComparison,
    HistoricalEpisodeMetric,
    PolicyOptionAssessment,
    ProvenanceMetadataBadge,
    ResearchBriefResponse,
    ResearchBriefSection,
    ScenarioEvaluateResponse,
    ScenarioTargetImpact,
    SectoralExposureItem,
    ShockContributionBreakdown,
    TraceableNumberRecord,
    TransmissionChannelNode,
)
from app.services.transmission_explorer_service import VERIFIED_HISTORICAL_EVENTS

# Type signature matching ScenarioLabService._load_series_points_with_meta
SeriesLoaderFn = Callable[[Session, str, str], Tuple[Optional[Dict[str, Any]], List[Tuple[str, float, Optional[str]]]]]
TargetImpactFn = Callable[..., ScenarioTargetImpact]


def _make_provenance_badge(meta: Optional[Dict[str, Any]], *, period: str, region_code: str, classification: str, uncertainty: Optional[str] = None) -> Optional[ProvenanceMetadataBadge]:
    if not meta:
        return None
    return ProvenanceMetadataBadge(
        source=str(meta.get("institution_name", meta.get("source_scope", "Official Registry"))),
        dataset=str(meta.get("dataset_code", "VERIFIED_DATASET")),
        indicator=f"{meta.get('indicator_code')} — {meta.get('title')}",
        geography=region_code,
        period=period,
        frequency=str(meta.get("freq_code", "A")),
        unit=str(meta.get("unit_symbol", "units")),
        methodology=str(meta.get("methodology_code", "Canonical Official Methodology")),
        base_year_or_price_basis=f"Base: {meta.get('base_year') or 'N/A'} | Basis: {meta.get('price_basis') or 'reported'}",
        data_vintage=str(meta.get("vintage_tag") or "Latest Verified"),
        classification=classification,  # type: ignore[arg-type]
        uncertainty_note=uncertainty,
    )


def build_transmission_explorer_nodes(
    *,
    steps: Sequence[str],
    driver_meta: Optional[Dict[str, Any]],
    driver_baseline: Optional[float],
    driver_hypo: Optional[float],
    primary_impact: ScenarioTargetImpact,
    secondary_impacts: Sequence[ScenarioTargetImpact],
    theory: str,
    lag_periods: int,
    missing_sources: Sequence[str],
) -> List[TransmissionChannelNode]:
    nodes: List[TransmissionChannelNode] = []
    n = len(steps)
    sec_by_code = {s.target_indicator_code: s for s in secondary_impacts if s.status == "COMPUTED"}

    for idx, step_txt in enumerate(steps):
        if idx == 0:
            if driver_meta and driver_baseline is not None and driver_hypo is not None:
                direction = "up" if driver_hypo > driver_baseline else ("down" if driver_hypo < driver_baseline else "conditional")
                nodes.append(
                    TransmissionChannelNode(
                        step_order=1,
                        node_label=step_txt,
                        direction=direction,
                        channel_role="Originating Hypothetical Shock",
                        evidence_type="HYPOTHETICAL_ASSUMPTION",
                        empirical_status="EMPIRICAL_COMPUTED",
                        sample_size=primary_impact.sample_size,
                        lag_periods=0,
                        empirical_link_note=(
                            f"Observed official baseline {driver_baseline:.3f} {driver_meta['unit_symbol']} "
                            f"shifted hypothetically to {driver_hypo:.3f} {driver_meta['unit_symbol']}."
                        ),
                        non_causality_note="Shock magnitude is a user-defined hypothetical assumption, not an empirical forecast.",
                    )
                )
            else:
                nodes.append(
                    TransmissionChannelNode(
                        step_order=1,
                        node_label=step_txt,
                        direction="conditional",
                        channel_role="Blocked Originating Driver",
                        evidence_type="ECONOMIC_THEORY",
                        empirical_status="UNAVAILABLE_MISSING_DATA",
                        missing_indicators=list(missing_sources),
                        empirical_link_note="Required official originating indicator is not onboarded; only qualitative theory displayed.",
                    )
                )
        elif idx == n - 1:
            if primary_impact.status == "COMPUTED":
                d_val = primary_impact.delta_in_target_units or 0.0
                direction = "up" if d_val > 0 else ("down" if d_val < 0 else "conditional")
                nodes.append(
                    TransmissionChannelNode(
                        step_order=idx + 1,
                        node_label=step_txt,
                        direction=direction,
                        channel_role="Primary Target Conditional Sensitivity",
                        evidence_type="OBSERVED_STATISTICAL",
                        empirical_status="EMPIRICAL_COMPUTED",
                        pearson_r=primary_impact.pearson_r,
                        r_squared=primary_impact.r_squared,
                        sample_size=primary_impact.sample_size,
                        lag_periods=lag_periods,
                        empirical_link_note=primary_impact.channel_summary,
                        non_causality_note="Linear OLS sensitivity captures historical co-movement only; causality is not proven.",
                    )
                )
            else:
                nodes.append(
                    TransmissionChannelNode(
                        step_order=idx + 1,
                        node_label=step_txt,
                        direction="conditional",
                        channel_role="Blocked Outcome Link",
                        evidence_type="ECONOMIC_THEORY",
                        empirical_status="UNAVAILABLE_MISSING_DATA",
                        missing_indicators=[primary_impact.target_indicator_code],
                        empirical_link_note=primary_impact.channel_summary,
                    )
                )
        else:
            # Intermediate link: surface secondary computed proxy if relevant, else explicit Theory / Missing link
            matched_sec = None
            lower_step = step_txt.lower()
            for sc, imp in sec_by_code.items():
                if ("fx" in lower_step or "rupee" in lower_step or "exchange" in lower_step) and "USDINR" in sc:
                    matched_sec = imp
                elif ("yield" in lower_step or "g-sec" in lower_step or "borrowing" in lower_step) and ("GSEC" in sc or "LENDING" in sc):
                    matched_sec = imp
                elif ("inflation" in lower_step or "cpi" in lower_step) and "CPI" in sc:
                    matched_sec = imp
                elif ("import" in lower_step or "trade" in lower_step or "account" in lower_step) and ("IMPORT" in sc or "ACCOUNT" in sc or "EXPORT" in sc):
                    matched_sec = imp
                elif ("investment" in lower_step or "capex" in lower_step or "gfcf" in lower_step) and "GFCF" in sc:
                    matched_sec = imp

            if matched_sec is not None:
                d_s = matched_sec.delta_in_target_units or 0.0
                nodes.append(
                    TransmissionChannelNode(
                        step_order=idx + 1,
                        node_label=step_txt,
                        direction="up" if d_s > 0 else ("down" if d_s < 0 else "conditional"),
                        channel_role="Observed Intermediate Proxy",
                        evidence_type="OBSERVED_STATISTICAL",
                        empirical_status="EMPIRICAL_COMPUTED",
                        pearson_r=matched_sec.pearson_r,
                        r_squared=matched_sec.r_squared,
                        sample_size=matched_sec.sample_size,
                        lag_periods=lag_periods,
                        empirical_link_note=f"Secondary empirical channel ({matched_sec.target_indicator_code}): {matched_sec.channel_summary}",
                    )
                )
            else:
                missing_hint = [
                    m
                    for m in ("TRADESTAT_MERCHANDISE_IMPORTS", "RBI_BANK_CREDIT_GROWTH", "MOSPI_CFPI_FOOD_PCT", "CGA_GOVT_CAPEX_PCT_GDP")
                    if m in missing_sources or ("import" in lower_step and "TRADESTAT" in m) or ("credit" in lower_step and "CREDIT" in m) or ("food" in lower_step and "CFPI" in m) or ("capex" in lower_step and "CAPEX" in m)
                ]
                nodes.append(
                    TransmissionChannelNode(
                        step_order=idx + 1,
                        node_label=step_txt,
                        direction="conditional",
                        channel_role="Theoretical Mechanism Link",
                        evidence_type="ECONOMIC_THEORY",
                        empirical_status="UNAVAILABLE_MISSING_DATA" if missing_hint else "THEORY_ONLY",
                        missing_indicators=missing_hint,
                        empirical_link_note=(
                            f"Economic theory link: {theory}"
                            + (f" (Direct micro/domestic series {', '.join(missing_hint)} not yet onboarded.)" if missing_hint else "")
                        ),
                    )
                )
    return nodes


SECTOR_DEFINITIONS: Tuple[Dict[str, Any], ...] = (
    {
        "code": "households",
        "label": "Households & Purchasing Power",
        "proxy_A": "WB_INFLATION_CPI_PCT",
        "proxy_M": "FRED_IN_CPI_YOY_M",
        "mechanism": "Shifts in consumer price inflation and interest rates alter real disposable purchasing power, mortgage EMIs, and savings returns.",
        "limitation": "Macro CPI reflects aggregate national consumption basket; no official income-decile or rural/urban household micro panel is onboarded.",
        "higher_is_adverse": True,
    },
    {
        "code": "agriculture",
        "label": "Agriculture & Rural Economy",
        "proxy_A": "WB_GVA_AGRI_PCT_GDP",
        "proxy_M": None,
        "mechanism": "Exposed via diesel/transport costs, subsidized fertilizer outlays, food-price terms of trade, and monsoon rainfall variability.",
        "limitation": "Only annual aggregate Agriculture Value Added (% GDP) is ingested; farm-gate prices, MoSPI CFPI sub-indices, and fertilizer subsidy schedules are unavailable.",
        "higher_is_adverse": False,
    },
    {
        "code": "manufacturing",
        "label": "Manufacturing & Industry",
        "proxy_A": "WB_MFG_GROWTH_PCT",
        "proxy_M": None,
        "mechanism": "Sensitive to energy/raw-material input margins, working capital lending rates, and external export demand competitiveness.",
        "limitation": "Annual aggregate Manufacturing Value Added Growth (% YoY) is used; sub-industry IIP 2-digit margins and MSME balance sheets are unavailable.",
        "higher_is_adverse": False,
    },
    {
        "code": "transport",
        "label": "Transport, Freight & Energy Logistics",
        "proxy_A": None,
        "proxy_M": None,
        "mechanism": "Directly exposed to landed Brent crude / INR exchange-rate movements and retail excise/VAT diesel pass-through across supply chains.",
        "limitation": "No official disaggregated freight tariff, ATF, or retail petrol/diesel margin feed is onboarded; presented strictly as qualitative mechanism.",
        "higher_is_adverse": None,
    },
    {
        "code": "services",
        "label": "Services Sector",
        "proxy_A": "WB_GVA_SERVICES_PCT_GDP",
        "proxy_M": None,
        "mechanism": "Includes trade, hospitality, financial intermediation, and IT/GCC exports; responds to domestic urban demand and INR exchange-rate competitiveness.",
        "limitation": "Annual aggregate Services Value Added (% GDP) masks divergence between IT exports and contact-intensive domestic services.",
        "higher_is_adverse": False,
    },
    {
        "code": "government_finances",
        "label": "Government Finances & Sovereign Debt",
        "proxy_A": "WB_CENTRAL_GOVT_DEBT_PCT_GDP",
        "proxy_M": "FRED_IN_GSEC10Y_M",
        "mechanism": "Tax buoyancy, subsidy bills (food/fertilizer/LPG), and 10Y G-Sec sovereign borrowing yields govern primary fiscal space.",
        "limitation": "CGA monthly capital expenditure and fiscal deficit releases remain un-onboarded; annual Central Debt (% GDP) and monthly 10Y G-Sec yield serve as macro benchmarks.",
        "higher_is_adverse": True,
    },
    {
        "code": "external_sector",
        "label": "External Sector & Trade Balance",
        "proxy_A": "WB_CURRENT_ACCOUNT_PCT_GDP",
        "proxy_M": "FRED_USDINR_M",
        "mechanism": "Oil & commodity import invoices, merchandise exports, and USD/INR exchange-rate moves jointly determine external financing pressure.",
        "limitation": "Aggregate Current Account (% GDP) / Fed H.10 USD/INR available; HS-chapter TradeStat bilateral commodity trade is pending clearance.",
        "higher_is_adverse": None,
    },
    {
        "code": "businesses",
        "label": "Businesses & Corporate Credit",
        "proxy_A": "WB_PRIVATE_CREDIT_PCT_GDP",
        "proxy_M": "FRED_IN_CALL_RATE_M",
        "mechanism": "Enterprise margins depend on input cost pass-through while debt servicing tracks bank credit supply and money-market transmission.",
        "limitation": "Annual domestic private credit (% GDP) and overnight call rate reflect macro averages without firm-size or listed/MSME granularity.",
        "higher_is_adverse": False,
    },
    {
        "code": "employment",
        "label": "Employment & Labour Absorption",
        "proxy_A": "WB_UNEMPLOYMENT_ILO_PCT",
        "proxy_M": None,
        "mechanism": "Formal hiring responds with a lag to output growth and industrial capex; informal self-employment cushions headline open unemployment.",
        "limitation": "Core PostgreSQL ILO unemployment coverage ends at 2018; national historical quarterly PLFS and Labour Bureau wage series are not onboarded.",
        "higher_is_adverse": True,
    },
    {
        "code": "investment",
        "label": "Capital Investment (GFCF)",
        "proxy_A": "WB_GFCF_PCT_GDP",
        "proxy_M": None,
        "mechanism": "Fixed capital formation responds to borrowing hurdle rates, demand visibility, and public infrastructure crowding-in.",
        "limitation": "Aggregate GFCF (% GDP) does not disaggregate public capex from private corporate investment.",
        "higher_is_adverse": False,
    },
)


def build_sectoral_impact_explorer(
    db: Session,
    *,
    frequency: str,
    region_code: str,
    driver_meta: Optional[Dict[str, Any]],
    driver_pts: Sequence[Tuple[str, float, Optional[str]]],
    effective_driver_delta: Optional[float],
    lag_periods: int,
    primary_code: str,
    target_impact_fn: TargetImpactFn,
    load_series_fn: SeriesLoaderFn,
) -> List[SectoralExposureItem]:
    items: List[SectoralExposureItem] = []

    for sdef in SECTOR_DEFINITIONS:
        proxy_code = sdef["proxy_M"] if frequency == "M" else sdef["proxy_A"]
        if (
            not proxy_code
            or driver_meta is None
            or not driver_pts
            or effective_driver_delta is None
            or proxy_code == driver_meta["indicator_code"]
        ):
            # If this sector proxy IS the shock driver itself, or lacks a matching-frequency official series
            is_driver_self = driver_meta is not None and proxy_code == driver_meta["indicator_code"]
            items.append(
                SectoralExposureItem(
                    sector_code=sdef["code"],
                    sector_label=sdef["label"],
                    data_coverage_level="AGGREGATE_PROXY_ONLY" if is_driver_self else "QUALITATIVE_MECHANISM_ONLY",
                    indicator_code=proxy_code,
                    exposure_direction="mixed" if is_driver_self else "uncertain",
                    mechanism_note=sdef["mechanism"],
                    limitation_note=(
                        "This sector indicator serves directly as the originating shock variable in the current scenario."
                        if is_driver_self
                        else f"{sdef['limitation']} (No compatible {frequency}-frequency empirical proxy available for automated calculation.)"
                    ),
                )
            )
            continue

        impact = target_impact_fn(
            db,
            drv_meta=driver_meta,
            drv_pts=driver_pts,
            target_code=proxy_code,
            target_role="secondary",
            region_code=region_code,
            effective_driver_delta=effective_driver_delta,
            lag_periods=lag_periods,
        )
        t_meta, _ = load_series_fn(db, proxy_code, region_code)
        if impact.status != "COMPUTED" or impact.delta_in_target_units is None:
            items.append(
                SectoralExposureItem(
                    sector_code=sdef["code"],
                    sector_label=sdef["label"],
                    data_coverage_level="QUALITATIVE_MECHANISM_ONLY",
                    indicator_code=proxy_code,
                    indicator_title=impact.target_title,
                    unit_symbol=impact.target_unit,
                    exposure_direction="uncertain",
                    mechanism_note=sdef["mechanism"],
                    limitation_note=f"{sdef['limitation']} ({impact.channel_summary})",
                )
            )
            continue

        delta = impact.delta_in_target_units
        higher_adv = sdef["higher_is_adverse"]
        if abs(delta) < 1e-6:
            exp_dir = "mixed"
        elif higher_adv is True:
            exp_dir = "adverse" if delta > 0 else "favorable"
        elif higher_adv is False:
            exp_dir = "favorable" if delta > 0 else "adverse"
        else:
            exp_dir = "mixed"

        items.append(
            SectoralExposureItem(
                sector_code=sdef["code"],
                sector_label=sdef["label"],
                data_coverage_level="OFFICIAL_AGGREGATE_EMPIRICAL",
                indicator_code=proxy_code,
                indicator_title=impact.target_title,
                unit_symbol=impact.target_unit,
                baseline_value=impact.baseline_value,
                baseline_period=impact.baseline_period,
                hypothetical_value=impact.hypothetical_value,
                delta_in_units=impact.delta_in_target_units,
                lower_bound_95=impact.lower_bound_95,
                upper_bound_95=impact.upper_bound_95,
                exposure_direction=exp_dir,  # type: ignore[arg-type]
                mechanism_note=sdef["mechanism"],
                limitation_note=sdef["limitation"],
                metadata=_make_provenance_badge(
                    t_meta,
                    period=impact.baseline_period or "Latest",
                    region_code=region_code,
                    classification="ILLUSTRATIVE_VALUE",
                    uncertainty=f"OLS conditional 95% band [{impact.lower_bound_95}, {impact.upper_bound_95}] (n={impact.sample_size}, R²={impact.r_squared}). Aggregate indicator only.",
                ),
            )
        )
    return items


POLICY_DEFINITIONS: Tuple[Dict[str, Any], ...] = (
    {
        "policy_code": "fuel_excise_adjustment",
        "policy_name": "Temporary Fuel Excise / Duty Reduction",
        "policy_category": "Fiscal Tax Buffer",
        "intended_objective": "Cushion pass-through of global crude oil spikes into domestic retail petrol/diesel prices and freight inflation.",
        "transmission_mechanisms": [
            "Lower central excise duty -> Lower retail pump price -> Slower logistics & headline CPI spillover",
            "Lower indirect tax receipts -> Higher central borrowing requirement if uncompensated",
        ],
        "potential_benefits": [
            "Rapid near-term relief for transport, logistics, and inflation expectations.",
            "Simple administrative execution compared with targeted transfer rollouts.",
        ],
        "potential_costs": [
            "Direct central tax revenue forfeiture (~₹12,000–₹15,000+ Cr per ₹1/litre cut historically; exact budget estimate depends on consumption volume).",
            "Subsidizes fossil fuel consumption indiscriminately across income brackets.",
        ],
        "fiscal_implications": "Compresses indirect excise receipts; stresses gross fiscal deficit targets unless offset by disinvestment or expenditure reprioritization.",
        "distributional_implications": "Regressive in absolute rupee terms because upper-income urban households consume more private motor fuel, though freight relief indirectly helps lower-income food costs.",
        "implementation_challenges": "Oil marketing company margin alignment and state-level VAT coordination asymmetry.",
        "short_vs_long_term_tradeoffs": "Short-term inflation dampening vs medium-term fiscal slippage and delayed clean-mobility price signals.",
        "evidence_availability": "PARTIAL_OFFICIAL_DATA",
        "evidence_indicator_code": "WB_TAX_REVENUE_PCT_GDP",
        "uncertainty_level": "Moderate-High",
        "uncertainty_note": "Direct CGA monthly excise revenue series is not onboarded; annual WB_TAX_REVENUE_PCT_GDP reflects macro tax share only.",
    },
    {
        "policy_code": "targeted_household_support",
        "policy_name": "Targeted Vulnerable-Household Transfers (DBT / Food Buffer)",
        "policy_category": "Distributional Cushioning",
        "intended_objective": "Protect low-income rural and urban households against food or energy price erosion without distorting market prices.",
        "transmission_mechanisms": [
            "Direct benefit transfer / subsidized grain release -> Preserves staple caloric consumption -> Buffers poverty & demand floor",
        ],
        "potential_benefits": [
            "Concentrates fiscal resources strictly on vulnerable quintiles rather than universal price subsidies.",
            "Preserves energy conservation incentives for commercial users.",
        ],
        "potential_costs": [
            "Higher revenue expenditure without creating productive capital assets.",
            "Exclusion/inclusion errors in dynamic urban informal worker registries.",
        ],
        "fiscal_implications": "Raises revenue expenditure subsidy bill; magnitude scales with beneficiary count and duration.",
        "distributional_implications": "Progressive distributional impact protecting bottom-40% real purchasing power during inflation spikes.",
        "implementation_challenges": "Migrant worker portability, timely inflation indexation, and FCI/procurement stock coordination.",
        "short_vs_long_term_tradeoffs": "Preserves human capital and social stability now; requires credible sunset clauses to avoid entrenched revenue deficits.",
        "evidence_availability": "QUALITATIVE_ONLY_MISSING_DATA",
        "evidence_indicator_code": "MOSPI_CFPI_FOOD_PCT",
        "uncertainty_level": "High",
        "uncertainty_note": "No household consumption quintile panel or granular MoSPI CFPI item series is currently onboarded.",
    },
    {
        "policy_code": "fiscal_capex_reallocation",
        "policy_name": "Public Infrastructure Capex Prioritization / Reallocation",
        "policy_category": "Fiscal Expenditure Stance",
        "intended_objective": "Sustain growth momentum and supply-chain productivity during external demand slowdowns or private investment hesitancy.",
        "transmission_mechanisms": [
            "Public capital outlay -> Construction & logistics orderbooks -> Private crowding-in -> Supply-side productivity",
        ],
        "potential_benefits": [
            "Higher medium-term output multiplier than untargeted revenue transfers.",
            "Reduces structural logistics bottlenecks contributing to trend inflation.",
        ],
        "potential_costs": [
            "Multi-quarter execution lags; may raise sovereign G-Sec borrowing supply and crowd out private credit if debt is elevated.",
        ],
        "fiscal_implications": "Preserves capital asset creation per rupee spent; debt trajectory depends critically on nominal growth (r - g) dynamics.",
        "distributional_implications": "Generates blue-collar construction and allied manufacturing jobs with regional dispersion.",
        "implementation_challenges": "Land acquisition, state capex execution capacity, and tender disbursement timelines.",
        "short_vs_long_term_tradeoffs": "Slower short-run relief for household budgets vs higher durable potential GDP over 3–5 years.",
        "evidence_availability": "EMPIRICAL_PROXY_AVAILABLE",
        "evidence_indicator_code": "WB_GFCF_PCT_GDP",
        "uncertainty_level": "Moderate",
        "uncertainty_note": "Supported by aggregate annual WB_GFCF_PCT_GDP sensitivity; CGA monthly capex breakdown awaits onboarding.",
    },
    {
        "policy_code": "monetary_policy_stance",
        "policy_name": "Monetary Corridor / Interest-Rate Calibration",
        "policy_category": "Monetary Policy Response",
        "intended_objective": "Anchor second-round inflation expectations and support external INR stability under tightening global conditions.",
        "transmission_mechanisms": [
            "Policy rate adjustment -> Overnight call & G-Sec yield repricing -> Lending rates & INR carry -> Demand & inflation expectations",
        ],
        "potential_benefits": [
            "Prevents imported/food supply shocks from generalizing into persistent core inflation.",
            "Supports foreign portfolio debt stability when global yields rise.",
        ],
        "potential_costs": [
            "Higher borrowing costs slow private fixed investment (GFCF) and MSME working capital with 2–4 quarter lags.",
            "Limited direct effect on perishable food supply shocks.",
        ],
        "fiscal_implications": "Raises sovereign marginal borrowing costs (10Y G-Sec yield), increasing future interest-payment ratios.",
        "distributional_implications": "Hurts leveraged borrowers and housing EMI payers while benefiting net savers in deposits/small savings.",
        "implementation_challenges": "Avoiding over-tightening into purely supply-side shocks amid long transmission lags.",
        "short_vs_long_term_tradeoffs": "Near-term output moderation vs long-term price stability and macroeconomic credibility.",
        "evidence_availability": "EMPIRICAL_PROXY_AVAILABLE",
        "evidence_indicator_code": "FRED_IN_CALL_RATE_M",
        "uncertainty_level": "Moderate-High",
        "uncertainty_note": "Evaluated via OECD/RBI monthly overnight call rate proxy (FRED_IN_CALL_RATE_M); endogenous central-bank reaction introduces reverse-causality bias in unlagged OLS.",
    },
    {
        "policy_code": "import_diversification",
        "policy_name": "Import Diversification & Bilateral Trade Sourcing",
        "policy_category": "External Trade Resilience",
        "intended_objective": "Reduce concentration risk across crude oil grades, edible oils, and critical manufacturing intermediates.",
        "transmission_mechanisms": [
            "Diversified supplier contracts & INR/local settlement -> Lower landed discount volatility -> Reduced current-account shock amplitude",
        ],
        "potential_benefits": [
            "Lowers vulnerability to single-region geopolitical chokepoints without domestic fiscal subsidies.",
        ],
        "potential_costs": [
            "Refinery slate adaptation costs, shipping insurance premiums, and bilateral geopolitical friction.",
        ],
        "fiscal_implications": "Largely fiscally neutral for the central budget; commercial execution rests with public/private importers.",
        "distributional_implications": "Stabilizes energy/edible-oil input costs broadly across trade-exposed industries and households.",
        "implementation_challenges": "Long-term crude specification matching, payment clearing rails, and maritime insurance rules.",
        "short_vs_long_term_tradeoffs": "Modest near-term contracting lags vs durable external balance resilience.",
        "evidence_availability": "QUALITATIVE_ONLY_MISSING_DATA",
        "evidence_indicator_code": "TRADESTAT_MERCHANDISE_IMPORTS",
        "uncertainty_level": "High",
        "uncertainty_note": "Bilateral DGCI&S TradeStat HS-chapter source-country share tables are not yet onboarded.",
    },
    {
        "policy_code": "strategic_reserves_release",
        "policy_name": "Coordinated Strategic Petroleum Reserve (SPR) Release",
        "policy_category": "Buffer Stock Intervention",
        "intended_objective": "Smooth acute physical crude supply disruptions during short-lived geopolitical spikes.",
        "transmission_mechanisms": [
            "Temporary physical inventory drawdown -> Reduces spot import purchases -> Bridges short-duration disruption window",
        ],
        "potential_benefits": [
            "Buys immediate physical supply breathing room without permanent tax cuts or debt accumulation.",
        ],
        "potential_costs": [
            "Depletes emergency strategic defense cover and must be replenished later (creating future fiscal/import outlays).",
        ],
        "fiscal_implications": "Revenue-neutral if released at market price, or carries mark-to-market timing risk during replenishment.",
        "distributional_implications": "Neutral systemic energy-supply stabilization; most effective for temporary spikes rather than structural price shifts.",
        "implementation_challenges": "Small SPR capacity (~9–10 days of net imports) constrains sustained price impact compared with multi-quarter shocks.",
        "short_vs_long_term_tradeoffs": "Immediate short-term supply bridge vs lower security buffer if crisis persists.",
        "evidence_availability": "QUALITATIVE_ONLY_MISSING_DATA",
        "evidence_indicator_code": None,
        "uncertainty_level": "High",
        "uncertainty_note": "India SPR drawdown schedules are non-public operational records; evaluated purely as structural capacity mechanism.",
    },
    {
        "policy_code": "clean_energy_investment",
        "policy_name": "Grid Storage, Rail Freight & Clean Energy Capex",
        "policy_category": "Structural Energy Transition",
        "intended_objective": "Structurally reduce long-run fossil fuel import intensity and oil-price macro sensitivity.",
        "transmission_mechanisms": [
            "Electrification of freight & renewables capex -> Lower crude oil intensity per unit GDP -> Durable CAD insulation",
        ],
        "potential_benefits": [
            "Permanently compresses structural vulnerability to external crude and USD/INR shocks over a 5–10 year horizon.",
        ],
        "potential_costs": [
            "Zero immediate relief in 1–4 quarter oil crises; high upfront capital intensity and import dependence on solar/battery components.",
        ],
        "fiscal_implications": "Requires sustained multi-year viability-gap or PSU capital deployment alongside regulatory tariff reform.",
        "distributional_implications": "Creates skilled energy/grid jobs while requiring just-transition planning for coal/transport regions.",
        "implementation_challenges": "Discom financial health, land/transmission corridor clearances, and critical-mineral supply chains.",
        "short_vs_long_term_tradeoffs": "Minimal near-term shock buffer vs highest long-term structural resilience against commodity shocks.",
        "evidence_availability": "PARTIAL_OFFICIAL_DATA",
        "evidence_indicator_code": "WB_GFCF_PCT_GDP",
        "uncertainty_level": "Moderate-High",
        "uncertainty_note": "Structural investment elasticity visible in aggregate GFCF; fuel-intensity sub-sector series not yet onboarded.",
    },
)


def build_policy_decision_arena(
    db: Session,
    *,
    region_code: str,
    selected_policy_codes: Optional[Sequence[str]],
    load_series_fn: SeriesLoaderFn,
) -> List[PolicyOptionAssessment]:
    selected_set = set(selected_policy_codes or [])
    assessments: List[PolicyOptionAssessment] = []

    for pdef in POLICY_DEFINITIONS:
        ev_code = pdef["evidence_indicator_code"]
        quant_note = "Empirical proxy unavailable; evaluated strictly on documented economic trade-offs."
        if ev_code and not ev_code.startswith(("RBI_", "MOSPI_", "TRADESTAT_", "CGA_")):
            meta, pts = load_series_fn(db, ev_code, region_code)
            if meta and pts:
                latest_lbl, latest_val, _ = pts[-1]
                quant_note = (
                    f"Latest official anchor ({ev_code}): {latest_val:.3f} {meta['unit_symbol']} at {latest_lbl} "
                    f"(n={len(pts)} {meta['freq_code']} observations). Conditional policy effect cannot be isolated causally without structural model controls."
                )

        assessments.append(
            PolicyOptionAssessment(
                policy_code=pdef["policy_code"],
                policy_name=pdef["policy_name"],
                policy_category=pdef["policy_category"],
                is_selected=(pdef["policy_code"] in selected_set),
                intended_objective=pdef["intended_objective"],
                transmission_mechanisms=list(pdef["transmission_mechanisms"]),
                potential_benefits=list(pdef["potential_benefits"]),
                potential_costs=list(pdef["potential_costs"]),
                fiscal_implications=pdef["fiscal_implications"],
                distributional_implications=pdef["distributional_implications"],
                implementation_challenges=pdef["implementation_challenges"],
                short_vs_long_term_tradeoffs=pdef["short_vs_long_term_tradeoffs"],
                evidence_availability=pdef["evidence_availability"],
                evidence_indicator_code=ev_code,
                conditional_quantitative_note=quant_note,
                uncertainty_level=pdef["uncertainty_level"],
                uncertainty_note=pdef["uncertainty_note"],
            )
        )
    return assessments


def _match_period_in_window(lbl: str, freq: str, start_yr: int, start_mo: int, end_yr: int, end_mo: int) -> bool:
    try:
        if freq == "M" and len(lbl) >= 7:
            yr, mo = int(lbl[:4]), int(lbl[5:7])
            return (start_yr, start_mo) <= (yr, mo) <= (end_yr, end_mo)
        yr = int(lbl[:4])
        return start_yr <= yr <= end_yr
    except (ValueError, IndexError):
        return False


def build_historical_reality_check(
    db: Session,
    *,
    region_code: str,
    frequency: str,
    driver_code: str,
    target_code: str,
    load_series_fn: SeriesLoaderFn,
) -> List[HistoricalEpisodeComparison]:
    """Pairs scenario variables with real verified observations across VERIFIED_HISTORICAL_EVENTS."""
    series_pairs: List[Tuple[str, Optional[Dict[str, Any]], List[Tuple[str, float, Optional[str]]]]] = []
    for code in dict.fromkeys([driver_code, target_code, "FRED_IN_CPI_YOY_M" if frequency == "M" else "WB_GDP_GROWTH_PCT"]):
        if not code or code.startswith(("RBI_", "MOSPI_", "TRADESTAT_", "CGA_", "FERTILIZER_")):
            continue
        meta, pts = load_series_fn(db, code, region_code)
        if meta and pts:
            series_pairs.append((code, meta, pts))

    episodes: List[HistoricalEpisodeComparison] = []
    for ev in VERIFIED_HISTORICAL_EVENTS:
        sd = ev["start_date"]
        ed = ev["end_date"]
        metrics: List[HistoricalEpisodeMetric] = []
        gaps: List[str] = []

        for code, meta, pts in series_pairs:
            win = [
                (lbl, val)
                for lbl, val, _ in pts
                if _match_period_in_window(lbl, meta["freq_code"], sd.year, sd.month, ed.year, ed.month)
            ]
            if not win:
                gaps.append(f"{code} ({meta['freq_code']}): no verified observations covering {sd.year}–{ed.year}.")
                continue
            vals = [v for _, v in win]
            start_v = vals[0]
            end_v = vals[-1]
            # Report extreme peak or trough relative to start
            max_v, min_v = max(vals), min(vals)
            extreme_v = max_v if abs(max_v - start_v) >= abs(min_v - start_v) else min_v
            metrics.append(
                HistoricalEpisodeMetric(
                    indicator_code=code,
                    indicator_title=str(meta["title"]),
                    unit=str(meta["unit_symbol"]),
                    frequency=str(meta["freq_code"]),
                    period_span=f"{win[0][0]} to {win[-1][0]} ({len(win)} obs)",
                    start_value=round(start_v, 3),
                    peak_or_trough_value=round(extreme_v, 3),
                    end_value=round(end_v, 3),
                    period_change=round(end_v - start_v, 3),
                    base_year_or_price_basis=f"Base: {meta.get('base_year') or 'N/A'} | Basis: {meta.get('price_basis') or 'reported'}",
                    methodology=str(meta.get("methodology_code", "Official Methodology")),
                    data_vintage=str(meta.get("vintage_tag") or "Latest Verified"),
                )
            )

        if not metrics and not gaps:
            gaps.append("Required historical official datasets are not onboarded for episode cross-check.")

        episodes.append(
            HistoricalEpisodeComparison(
                event_code=ev["event_code"],
                title=ev["title"],
                period_label=f"{sd.strftime('%Y-%m')} to {ed.strftime('%Y-%m')}",
                description=ev["description"],
                relevance_score_note=(
                    "High relevance: contemporary monthly or annual observations verify how macro indicators co-moved during actual shock regimes."
                    if metrics
                    else "Limited quantitative verification: episode falls outside active dataset window."
                ),
                observed_metrics=metrics,
                comparable_conditions=[
                    "Multiple macro variables shifted simultaneously under external or domestic policy stress.",
                    "Policy trade-offs balanced inflation control against output growth and fiscal debt sustainability.",
                ],
                important_differences=[
                    "Historical RBI monetary framework (pre-2016 vs flexible inflation targeting), FX reserve adequacy, and import composition differ materially from today.",
                    "Multiple concurrent shocks and discretionary government fiscal buffers operated simultaneously in actual history.",
                ],
                data_gaps=gaps,
                methodological_limitations="Historical episodes are observational narratives preserving original units and vintages; they do NOT establish causal counterfactual elasticities.",
            )
        )
    return episodes


def build_research_brief(scenario: ScenarioEvaluateResponse) -> ResearchBriefResponse:
    p = scenario.primary_impact
    traceables: List[TraceableNumberRecord] = []

    if scenario.driver_baseline_value is not None:
        traceables.append(
            TraceableNumberRecord(
                metric_label=f"Driver Baseline ({scenario.driver_indicator_code})",
                value_display=f"{scenario.driver_baseline_value:.3f}",
                classification="OFFICIAL_OBSERVED_BASELINE",
                source_or_method=f"Observed latest record ({scenario.driver_observation_id or 'Verified Feed'})",
                period_and_unit=f"{scenario.driver_baseline_period} | {scenario.driver_unit}",
            )
        )
    if scenario.driver_hypothetical_value is not None:
        traceables.append(
            TraceableNumberRecord(
                metric_label=f"Hypothetical Driver Target ({scenario.driver_indicator_code})",
                value_display=f"{scenario.driver_hypothetical_value:.3f} (Δ {scenario.driver_effective_delta:+.3f})",
                classification="USER_DEFINED_ASSUMPTION",
                source_or_method=f"User shock: {scenario.shock_input.get('shock_value')} {scenario.shock_input.get('shock_unit')}",
                period_and_unit=f"{scenario.shock_input.get('shock_profile')} | {scenario.driver_unit}",
            )
        )
    if p.status == "COMPUTED":
        traceables.append(
            TraceableNumberRecord(
                metric_label=f"Primary Target Baseline ({p.target_indicator_code})",
                value_display=f"{p.baseline_value:.3f}",
                classification="OFFICIAL_OBSERVED_BASELINE",
                source_or_method=f"Observed record ({p.baseline_observation_id or 'Verified Feed'})",
                period_and_unit=f"{p.baseline_period} | {p.target_unit}",
            )
        )
        traceables.append(
            TraceableNumberRecord(
                metric_label=f"Primary Conditional Scenario Output ({p.target_indicator_code})",
                value_display=f"{p.hypothetical_value:.3f} (Δ {p.delta_in_target_units:+.4f})",
                classification="ILLUSTRATIVE_VALUE",
                source_or_method=f"{p.method_tier} | β={p.slope_beta}, SE={p.slope_std_err}, n={p.sample_size}",
                period_and_unit=f"95% CI [{p.lower_bound_95}, {p.upper_bound_95}] | {p.target_unit}",
            )
        )
        traceables.append(
            TraceableNumberRecord(
                metric_label="Empirical Fit Diagnostics",
                value_display=f"r={p.pearson_r}, R²={p.r_squared}, p={p.p_value}",
                classification="MODEL_PARAMETER",
                source_or_method=f"Aligned OLS ({p.aligned_start_period} to {p.aligned_end_period})",
                period_and_unit=f"n={p.sample_size} {scenario.frequency}-periods",
            )
        )

    for sb in scenario.shock_breakdown:
        if sb.target_contribution_delta is not None:
            traceables.append(
                TraceableNumberRecord(
                    metric_label=f"Multi-Shock Attribution ({sb.driver_indicator_code})",
                    value_display=f"Δ {sb.target_contribution_delta:+.4f}",
                    classification="ILLUSTRATIVE_VALUE",
                    source_or_method=f"Partial OLS β={sb.slope_beta}, R²={sb.r_squared}, lag={sb.lag_periods}",
                    period_and_unit=f"n={sb.sample_size} | {p.target_unit}",
                )
            )

    selected_policies = [pol for pol in scenario.policy_arena if pol.is_selected]
    policies_for_brief = selected_policies if selected_policies else scenario.policy_arena[:4]

    sections = [
        ResearchBriefSection(
            section_number=1,
            section_title="Executive Summary",
            content=f"{scenario.title} ({scenario.region_code}, {scenario.frequency}-frequency). {scenario.explanation.empirical_finding}",
            bullet_points=[
                f"Status: {scenario.status} ({scenario.data_distinction}).",
                scenario.explanation.historical_vs_hypothetical_boundary,
            ],
        ),
        ResearchBriefSection(
            section_number=2,
            section_title="Scenario Definition",
            content=f"Configured under category '{scenario.category_label}' with {'multiple simultaneous shocks' if scenario.is_multi_shock else 'single primary shock'}, profile '{scenario.shock_input.get('shock_profile')}', duration {scenario.shock_input.get('duration_periods')} periods, lag {scenario.shock_input.get('lag_periods')} periods.",
            bullet_points=[
                f"Shock {i+1}: {s.driver_indicator_code} = {s.shock_value:+.2f} {s.shock_unit} (lag {s.lag_periods})"
                for i, s in enumerate(scenario.shock_breakdown)
            ] or [f"Primary Shock: {scenario.driver_indicator_code} = {scenario.shock_input.get('shock_value')} {scenario.shock_input.get('shock_unit')}"],
        ),
        ResearchBriefSection(
            section_number=3,
            section_title="Baseline Economic Conditions (Observed)",
            content=f"Baseline anchors strictly preserve the latest verified official values without smoothing or extrapolation.",
            bullet_points=[
                f"Driver Baseline: {scenario.driver_baseline_value} {scenario.driver_unit} at {scenario.driver_baseline_period}" if scenario.driver_baseline_value is not None else "Driver baseline unavailable (SOURCE_NOT_ONBOARDED).",
                f"Primary Target Baseline: {p.baseline_value} {p.target_unit} at {p.baseline_period}" if p.baseline_value is not None else "Target baseline unavailable.",
            ],
        ),
        ResearchBriefSection(
            section_number=4,
            section_title="Explicit Assumptions & Classification",
            content="All user inputs, model parameters, and baseline anchors are strictly classified to prevent confusion between assumptions and empirical facts.",
            bullet_points=scenario.assumptions,
        ),
        ResearchBriefSection(
            section_number=5,
            section_title="Historical Evidence & Episode Reality Check",
            content=f"Cross-checked against {len(scenario.historical_reality_check)} verified historical shock episodes preserving original units and vintages.",
            bullet_points=[
                f"{ep.title} ({ep.period_label}): {len(ep.observed_metrics)} observed series spans recorded."
                for ep in scenario.historical_reality_check[:4]
            ],
        ),
        ResearchBriefSection(
            section_number=6,
            section_title="Transmission Mechanisms",
            content=scenario.explanation.economic_mechanism,
            bullet_points=[
                f"Step {node.step_order} [{node.evidence_type}]: {node.node_label} — {node.empirical_link_note}"
                for node in scenario.transmission_pathway
            ],
        ),
        ResearchBriefSection(
            section_number=7,
            section_title="Statistical Findings",
            content=scenario.explanation.empirical_finding,
            bullet_points=[
                f"Secondary Target ({sec.target_indicator_code}): {sec.channel_summary}"
                for sec in scenario.secondary_impacts
            ],
        ),
        ResearchBriefSection(
            section_number=8,
            section_title="Model Estimates & Governance Status",
            content=scenario.ml_status_note,
            bullet_points=[
                f"Methodology Version: {scenario.methodology_version}",
                scenario.explanation.methodological_basis,
            ],
        ),
        ResearchBriefSection(
            section_number=9,
            section_title="Policy Alternatives & Conditional Trade-Offs",
            content="Alternative policy responses are presented neutrally with explicit fiscal, distributional, and uncertainty trade-offs; no universal winner is ranked.",
            bullet_points=[
                f"{pol.policy_name}: Objective — {pol.intended_objective} | Fiscal: {pol.fiscal_implications} | Evidence: {pol.evidence_availability}"
                for pol in policies_for_brief
            ],
        ),
        ResearchBriefSection(
            section_number=10,
            section_title="Distributional & Sectoral Implications (10 Dimensions)",
            content="Aggregate official indicators are mapped where available; sectors lacking granular data remain explicitly flagged as aggregate-only or qualitative.",
            bullet_points=[
                f"{sec.sector_label} [{sec.data_coverage_level}]: "
                + (f"Baseline {sec.baseline_value} -> {sec.hypothetical_value} {sec.unit_symbol}" if sec.delta_in_units is not None else sec.limitation_note)
                for sec in scenario.sectoral_impacts[:6]
            ],
        ),
        ResearchBriefSection(
            section_number=11,
            section_title="Uncertainty & Methodological Limitations",
            content=scenario.explanation.confidence_and_caveats,
            bullet_points=scenario.limitations,
        ),
        ResearchBriefSection(
            section_number=12,
            section_title="Data Sources & Provenance Audit",
            content="Every numerical observation is traced directly to Core PostgreSQL or Verified Monthly FRED series.",
            bullet_points=[
                f"{rec.metric_label} = {rec.value_display} [{rec.classification}] | {rec.source_or_method}"
                for rec in traceables
            ],
        ),
    ]

    return ResearchBriefResponse(
        brief_title=f"Economic Pulse Research Brief — {scenario.title}",
        generated_at=datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        methodology_version=scenario.methodology_version,
        scenario_title=scenario.title,
        sections=sections,
        traceable_numbers=traceables,
        disclaimer=scenario.explanation.non_causality_notice,
    )
