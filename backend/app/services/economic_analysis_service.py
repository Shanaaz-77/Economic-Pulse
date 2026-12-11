"""Phase 6.3 Economic Analysis Engine (GDP, Inflation, Regional, and Compatibility-Guarded Comparison)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal
from typing import Any, Dict, List, Optional, Sequence
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.core_metadata import DatasetRegistry, EconomicIndicator, GeographicRegion
from app.db.models.core_observations import EconomicObservation
from app.db.models.staging_dq import StagingObservation
from app.services.analytics_engine_service import (
    EconomicAnalyticsEngine,
    IncompatibleSeriesError,
    IndicatorSeriesSegment,
)


@dataclass(frozen=True)
class GdpBenchmarkPair:
    period_label: str
    india_value: Optional[Decimal]
    benchmark_value: Optional[Decimal]
    unit_code: str
    methodology_code: str


@dataclass(frozen=True)
class GdpAnalysisResult:
    region_code: str
    nominal_gdp: Optional[IndicatorSeriesSegment]
    real_gdp_2015: Optional[IndicatorSeriesSegment]
    real_gdp_growth: Optional[IndicatorSeriesSegment]
    gdp_per_capita: Optional[IndicatorSeriesSegment]
    india_vs_world_nominal: List[GdpBenchmarkPair]
    india_vs_usa_nominal: List[GdpBenchmarkPair]
    quarantined_notices: List[str]
    limitations: List[str]


@dataclass(frozen=True)
class InflationRegimePoint:
    period_label: str
    cpi_inflation_pct: Optional[Decimal]
    pp_change: Optional[Decimal]
    direction: str  # "accelerating", "decelerating", "stable", "unavailable"
    observation_id: uuid.UUID


@dataclass(frozen=True)
class InflationAnalysisResult:
    region_code: str
    headline_series: Optional[IndicatorSeriesSegment]
    regime_timeline: List[InflationRegimePoint]
    latest_rate_pct: Optional[Decimal]
    latest_direction: str
    historical_min_pct: Optional[Decimal]
    historical_max_pct: Optional[Decimal]
    category_breakdown_available: bool
    missing_categories: List[str]
    limitations: List[str]


@dataclass(frozen=True)
class RegionalRegionSummary:
    region_code: str
    region_name: str
    region_level: str
    iso_code: Optional[str]
    lgd_code: Optional[str]
    valid_from: date
    observation_count: int
    status: str  # "AVAILABLE" | "AWAITING_OFFICIAL_DATA" (legacy contract)
    latest_metrics: List[Dict[str, Any]] = field(default_factory=list)
    coverage_classification: str = "OFFICIAL_EXISTS_AWAITING_INGESTION"
    quarantined_count: int = 0
    missing_official_count: int = 0
    quarantined_periods: List[Dict[str, Any]] = field(default_factory=list)
    domain_coverage: List[Dict[str, Any]] = field(default_factory=list)


@dataclass(frozen=True)
class RegionalAnalysisResult:
    status: str  # "AVAILABLE" | "AWAITING_OFFICIAL_DATA"
    state_observations_available: int
    subnational_regions: List[RegionalRegionSummary]
    country_benchmarks: List[RegionalRegionSummary]
    message: str
    limitations: List[str]


@dataclass(frozen=True)
class SeriesComparisonResult:
    segments: List[IndicatorSeriesSegment]
    compatible: bool
    shared_frequency: Optional[str]
    shared_base_year: Optional[str]
    limitations: List[str]


class EconomicAnalysisService:
    """Implements domain analysis modules strictly over verified canonical observations."""

    @staticmethod
    def _pair_nominal_benchmarks(
        primary: Optional[IndicatorSeriesSegment],
        benchmark: Optional[IndicatorSeriesSegment],
    ) -> List[GdpBenchmarkPair]:
        if primary is None or benchmark is None:
            return []
        if primary.methodology_code != benchmark.methodology_code or primary.freq_code != benchmark.freq_code:
            return []
        bench_by_period = {
            p.period_start_date: p for p in benchmark.points
        }
        paired: List[GdpBenchmarkPair] = []
        for pt in primary.points:
            b_pt = bench_by_period.get(pt.period_start_date)
            if b_pt is None:
                continue
            ind_v = pt.normalized_value if pt.normalized_value is not None else pt.original_value
            ben_v = b_pt.normalized_value if b_pt.normalized_value is not None else b_pt.original_value
            paired.append(
                GdpBenchmarkPair(
                    period_label=pt.reference_period_label,
                    india_value=ind_v,
                    benchmark_value=ben_v,
                    unit_code=pt.normalized_unit_code,
                    methodology_code=primary.methodology_code,
                )
            )
        return paired

    @classmethod
    def analyze_gdp(cls, db: Session, *, region_code: str = "IND") -> GdpAnalysisResult:
        def _first_seg(ind_code: str, reg: str) -> Optional[IndicatorSeriesSegment]:
            segs = EconomicAnalyticsEngine.compute_indicator_series(
                db, indicator_code=ind_code, region_code=reg
            )
            return segs[0] if segs else None

        nom = _first_seg("WB_GDP_CURRENT_USD", region_code)
        real = _first_seg("WB_GDP_CONSTANT_2015_USD", region_code)
        growth = _first_seg("WB_GDP_GROWTH_PCT", region_code)
        pcap = _first_seg("WB_GDP_PER_CAPITA_CURRENT_USD", region_code)

        # Cross-country comparisons require primary India series + peer nominal series
        ind_nom = nom if region_code == "IND" else _first_seg("WB_GDP_CURRENT_USD", "IND")
        wld_nom = _first_seg("WB_GDP_CURRENT_USD", "WLD")
        usa_nom = _first_seg("WB_GDP_CURRENT_USD", "USA")

        ind_vs_wld = cls._pair_nominal_benchmarks(ind_nom, wld_nom)
        ind_vs_usa = cls._pair_nominal_benchmarks(ind_nom, usa_nom)

        quarantined_rows = db.execute(
            select(StagingObservation).where(
                StagingObservation.region_code == region_code,
                StagingObservation.indicator_code.in_(
                    (
                        "WB_GDP_CURRENT_USD",
                        "WB_GDP_CONSTANT_2015_USD",
                        "WB_GDP_GROWTH_PCT",
                        "WB_GDP_PER_CAPITA_CURRENT_USD",
                    )
                ),
                StagingObservation.dq_state == "QUARANTINED",
            )
        ).scalars().all()

        q_notices = [
            f"{q.indicator_code} period {q.reference_period_label} (raw value {q.parsed_original_value}) is currently QUARANTINED awaiting authorized analyst review and excluded from analytics."
            for q in quarantined_rows
        ]
        limitations = [
            "Nominal GDP (current US$) and Real GDP (constant 2015 US$) use distinct methodologies and are presented separately.",
            "World Bank WDI annual figures use Calendar Year (Jan-Dec); MoSPI quarterly/FY India National Accounts require verified e-Sankhyiki endpoints.",
        ]
        if not ind_vs_wld:
            limitations.append("World benchmark nominal GDP series not currently available in PostgreSQL.")
        if not ind_vs_usa:
            limitations.append("United States benchmark nominal GDP series not currently available in PostgreSQL.")

        return GdpAnalysisResult(
            region_code=region_code,
            nominal_gdp=nom,
            real_gdp_2015=real,
            real_gdp_growth=growth,
            gdp_per_capita=pcap,
            india_vs_world_nominal=ind_vs_wld,
            india_vs_usa_nominal=ind_vs_usa,
            quarantined_notices=q_notices,
            limitations=limitations,
        )

    @classmethod
    def analyze_inflation(cls, db: Session, *, region_code: str = "IND") -> InflationAnalysisResult:
        segs = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code="WB_INFLATION_CPI_PCT", region_code=region_code
        )
        headline = segs[0] if segs else None
        timeline: List[InflationRegimePoint] = []
        valid_rates: List[Decimal] = []

        if headline:
            for pt in headline.points:
                val = pt.original_value
                if val is not None:
                    valid_rates.append(val)
                if pt.is_missing or val is None:
                    direction = "unavailable"
                elif pt.yoy_abs_change is None:
                    direction = "baseline"
                elif pt.yoy_abs_change > Decimal("0"):
                    direction = "accelerating"
                elif pt.yoy_abs_change < Decimal("0"):
                    direction = "decelerating"
                else:
                    direction = "stable"

                timeline.append(
                    InflationRegimePoint(
                        period_label=pt.reference_period_label,
                        cpi_inflation_pct=val,
                        pp_change=pt.yoy_abs_change,
                        direction=direction,
                        observation_id=pt.observation_id,
                    )
                )

        latest_rate = valid_rates[-1] if valid_rates else None
        latest_dir = timeline[-1].direction if timeline else "unavailable"
        hist_min = min(valid_rates) if valid_rates else None
        hist_max = max(valid_rates) if valid_rates else None

        missing_cats = [
            "CFPI Food & Beverages CPI (MoSPI CPI sub-index awaiting credentials/ingestion)",
            "Fuel & Light CPI (MoSPI CPI sub-index awaiting credentials/ingestion)",
            "Housing & Core Ex-Food/Fuel CPI (MoSPI CPI sub-index awaiting credentials/ingestion)",
        ]
        limitations = [
            "Category-level CPI decomposition (Food, Fuel, Core) is not currently available until MoSPI e-Sankhyiki CPI credentials/endpoints are ingested.",
            "Annual World Bank WDI CPI headline % reflects calendar-year average changes and preserves base/source provenance separately from monthly MoSPI 2012=100 / 2024=100 series.",
        ]

        return InflationAnalysisResult(
            region_code=region_code,
            headline_series=headline,
            regime_timeline=timeline,
            latest_rate_pct=latest_rate,
            latest_direction=latest_dir,
            historical_min_pct=hist_min,
            historical_max_pct=hist_max,
            category_breakdown_available=False,
            missing_categories=missing_cats,
            limitations=limitations,
        )

    @staticmethod
    def _build_state_domain_coverage(
        *,
        reg: GeographicRegion,
        obs_by_indicator: Dict[str, List[EconomicObservation]],
        missing_by_indicator: Dict[str, List[EconomicObservation]],
        quarantined_by_indicator: Dict[str, List[StagingObservation]],
    ) -> List[Dict[str, Any]]:
        """Classify all 6 sub-national macroeconomic pillars across 4 explicit coverage states."""
        rc = reg.region_code
        es_income_excluded_uts = {"IN-DN", "IN-DD", "IN-DH", "IN-LD"}
        is_post_2020_merged_poly = rc in {"IN-DN", "IN-DD"}

        def _period_span(rows: Sequence[Any]) -> Optional[str]:
            labels = [getattr(r, "reference_period_label", None) for r in rows if getattr(r, "reference_period_label", None)]
            if not labels:
                return None
            ordered = sorted(set(labels))
            return ordered[0] if len(ordered) == 1 else f"{ordered[0]} to {ordered[-1]}"

        def _classify_ingested_pillar(
            *,
            domain_key: str,
            domain_label: str,
            indicator_codes: Sequence[str],
            official_source_ref: str,
            awaiting_ingestion_note: str,
            unavailable_note: Optional[str] = None,
        ) -> Dict[str, Any]:
            valid_rows: List[EconomicObservation] = []
            miss_rows: List[EconomicObservation] = []
            q_rows: List[StagingObservation] = []
            for ic in indicator_codes:
                valid_rows.extend(obs_by_indicator.get(ic, []))
                miss_rows.extend(missing_by_indicator.get(ic, []))
                q_rows.extend(quarantined_by_indicator.get(ic, []))

            if valid_rows:
                note = "Verified official observations integrated into Core layer (base-year & vintage isolated)."
                if q_rows:
                    note += f" {len(q_rows)} observation(s) remain staged/quarantined awaiting shock validation."
                if miss_rows:
                    note += f" {len(miss_rows)} official NA cell(s) preserved as missing (NULL)."
                return {
                    "domain_key": domain_key,
                    "domain_label": domain_label,
                    "status_code": "INTEGRATED_OFFICIAL_DATA",
                    "status_label": "Official Data Integrated",
                    "observation_count": len(valid_rows),
                    "quarantined_count": len(q_rows),
                    "missing_count": len(miss_rows),
                    "period_span": _period_span(valid_rows),
                    "source_reference": official_source_ref,
                    "note": note,
                }
            if q_rows:
                return {
                    "domain_key": domain_key,
                    "domain_label": domain_label,
                    "status_code": "AWAITING_VALIDATION",
                    "status_label": "Awaiting Validation (Staged / Quarantined)",
                    "observation_count": 0,
                    "quarantined_count": len(q_rows),
                    "missing_count": len(miss_rows),
                    "period_span": _period_span(q_rows),
                    "source_reference": official_source_ref,
                    "note": "Observations exist in staging_observations but remain quarantined by DQ rules.",
                }
            if unavailable_note:
                return {
                    "domain_key": domain_key,
                    "domain_label": domain_label,
                    "status_code": "GENUINELY_UNAVAILABLE",
                    "status_label": "Genuinely Unavailable",
                    "observation_count": 0,
                    "quarantined_count": 0,
                    "missing_count": len(miss_rows),
                    "period_span": None,
                    "source_reference": official_source_ref,
                    "note": unavailable_note,
                }
            return {
                "domain_key": domain_key,
                "domain_label": domain_label,
                "status_code": "OFFICIAL_EXISTS_AWAITING_INGESTION",
                "status_label": "Official Data Exists (Awaiting Ingestion)",
                "observation_count": 0,
                "quarantined_count": 0,
                "missing_count": len(miss_rows),
                "period_span": None,
                "source_reference": official_source_ref,
                "note": awaiting_ingestion_note,
            }

        nsdp_unavail = (
            "Economic Survey / RBI HBS state macro tables do not publish separate standalone series for pre-2020 UT polygons IN-DN/IN-DD or Lakshadweep."
            if rc in es_income_excluded_uts
            else None
        )
        pillars = [
            _classify_ingested_pillar(
                domain_key="nsdp_current",
                domain_label="NSDP & Growth (Current Prices, 2011-12 Base)",
                indicator_codes=("IN_STATE_NSDP_CURRENT_INR", "IN_STATE_NSDP_GROWTH_PCT"),
                official_source_ref="State DES / MoSPI via Economic Survey 2025-26 Tables 1.10A & 1.10B; RBI HBS",
                awaiting_ingestion_note="Official NSDP series published by State DES, MoSPI & RBI Handbook of Statistics on Indian States; awaiting pipeline run.",
                unavailable_note=nsdp_unavail,
            ),
            _classify_ingested_pillar(
                domain_key="pc_nsdp_current",
                domain_label="Per-Capita NSDP & Growth (2011-12 Base)",
                indicator_codes=("IN_STATE_PC_NSDP_CURRENT_INR", "IN_STATE_PC_NSDP_GROWTH_PCT"),
                official_source_ref="State DES / MoSPI via Economic Survey 2025-26 Tables 1.11A & 1.11B; RBI HBS Table 19T",
                awaiting_ingestion_note="Official Per-Capita NSDP published by State DES, MoSPI & RBI HBS (Nov 30, 2026 edition); awaiting pipeline ingestion.",
                unavailable_note=nsdp_unavail,
            ),
            _classify_ingested_pillar(
                domain_key="gsdp_const_growth",
                domain_label="Real GSDP Growth (Constant 2011-12 Prices)",
                indicator_codes=("IN_STATE_GSDP_CONST_GROWTH_PCT",),
                official_source_ref="MoSPI / State DES via Economic Survey 2025-26 Table 8.9A; RBI HBS Table 22T",
                awaiting_ingestion_note=(
                    f"Real GSDP growth for {reg.name} is published in RBI Handbook of Statistics on Indian States (Table 22T) and MoSPI NAS/State DES, "
                    "outside the 20-state Economic Survey Table 8.9A subset (RBI bulk PDFs carry Akamai bot gating / legal review)."
                    if not is_post_2020_merged_poly
                    else None
                ),
                unavailable_note=(
                    "Administratively merged into Dadra & Nagar Haveli and Daman & Diu (IN-DH) on Jan 26, 2020; no post-merger separate polygon GSDP."
                    if is_post_2020_merged_poly
                    else ("No official GSDP constant series published for Lakshadweep." if rc == "IN-LD" else None)
                ),
            ),
            _classify_ingested_pillar(
                domain_key="plfs_employment",
                domain_label="Labour Force & Unemployment (PLFS 15+ CWS)",
                indicator_codes=("IN_STATE_PLFS_LFPR_CWS_PCT", "IN_STATE_PLFS_WPR_CWS_PCT", "IN_STATE_PLFS_UR_CWS_PCT"),
                official_source_ref="MoSPI NSO Quarterly PLFS via Economic Survey 2025-26 Tables 8.10–8.12",
                awaiting_ingestion_note=(
                    "Quarterly PLFS state tables (Tables 8.10–8.12) cover 22 major states/UTs; annual/unit-level MoSPI PLFS microdata exists awaiting ingestion."
                    if rc not in {"IN-LD", "IN-DN", "IN-DD"}
                    else None
                ),
                unavailable_note=(
                    "Merged polygon / island UT omitted from sub-national quarterly PLFS bulletin breakdown."
                    if rc in {"IN-LD", "IN-DN", "IN-DD"}
                    else None
                ),
            ),
            {
                "domain_key": "gsdp_nominal_sectoral_gva",
                "domain_label": "GSDP Nominal Levels & Sectoral GVA (Agri / Ind / Services)",
                "status_code": "GENUINELY_UNAVAILABLE" if rc == "IN-LD" or is_post_2020_merged_poly else "OFFICIAL_EXISTS_AWAITING_INGESTION",
                "status_label": (
                    "Genuinely Unavailable"
                    if rc == "IN-LD" or is_post_2020_merged_poly
                    else "Official Data Exists (Awaiting Ingestion)"
                ),
                "observation_count": 0,
                "quarantined_count": 0,
                "missing_count": 0,
                "period_span": None,
                "source_reference": "RBI Handbook of Statistics on Indian States (Tables 21T–25T, Nov 30, 2026); MoSPI e-Sankhyiki (/api/nas/)",
                "note": (
                    "Separate pre-2020 polygon series unavailable post-merger."
                    if is_post_2020_merged_poly
                    else (
                        "Official Lakshadweep sectoral GSVA tables not published in RBI/MoSPI national compendium."
                        if rc == "IN-LD"
                        else "Official state GSDP levels & sectoral GVA exist in RBI HBS (Akamai-protected / NON_COMMERCIAL_ONLY review) & MoSPI e-Sankhyiki (awaiting verified API endpoint params)."
                    )
                ),
            },
            {
                "domain_key": "nas_2022_23_rebased",
                "domain_label": "State Accounts (2022-23 Rebased Series)",
                "status_code": "GENUINELY_UNAVAILABLE" if is_post_2020_merged_poly else "OFFICIAL_EXISTS_AWAITING_INGESTION",
                "status_label": "Genuinely Unavailable" if is_post_2020_merged_poly else "Official Data Exists (Awaiting Ingestion)",
                "observation_count": 0,
                "quarantined_count": 0,
                "missing_count": 0,
                "period_span": None,
                "source_reference": "MoSPI National Accounts Rebasing (2022-23 Base, Feb 2026+)",
                "note": (
                    "Strictly isolated from integrated 2011-12 NSDP/GSDP series to prevent base-year concatenation; 2022-23 state back-series awaiting MoSPI NAS portal ingestion."
                ),
            },
        ]
        return pillars

    @classmethod
    def analyze_regional(cls, db: Session, *, region_code: Optional[str] = None) -> RegionalAnalysisResult:
        regions = db.execute(
            select(GeographicRegion).order_by(GeographicRegion.region_level.asc(), GeographicRegion.region_code.asc())
        ).scalars().all()
        if region_code:
            regions = [r for r in regions if r.region_code == region_code]

        subnational_levels = {"state", "ut", "district", "city", "station_or_mandi"}
        subnational_summaries: List[RegionalRegionSummary] = []
        country_summaries: List[RegionalRegionSummary] = []
        state_obs_total = 0

        # Preload staging/quarantined rows by region_code for honest AWAITING_VALIDATION classification
        q_staging_rows = db.execute(
            select(StagingObservation).where(
                StagingObservation.dq_state.in_(("PENDING", "QUARANTINED"))
            )
        ).scalars().all()
        quarantined_by_region: Dict[str, List[StagingObservation]] = {}
        for st_row in q_staging_rows:
            quarantined_by_region.setdefault(st_row.region_code, []).append(st_row)

        for reg in regions:
            all_obs_rows = db.execute(
                select(EconomicObservation, EconomicIndicator)
                .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
                .options(
                    selectinload(EconomicObservation.normalized_unit),
                    selectinload(EconomicObservation.original_unit),
                    selectinload(EconomicObservation.methodology),
                    selectinload(EconomicObservation.vintage),
                    selectinload(EconomicObservation.frequency),
                    selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                )
                .where(
                    EconomicObservation.region_id == reg.id,
                    EconomicObservation.is_latest_for_period.is_(True),
                )
                .order_by(EconomicObservation.period_start_date.desc())
            ).all()

            obs_rows = [(o, i) for o, i in all_obs_rows if not o.is_missing]
            missing_rows = [(o, i) for o, i in all_obs_rows if o.is_missing]
            reg_q_rows = quarantined_by_region.get(reg.region_code, [])

            obs_by_ind: Dict[str, List[EconomicObservation]] = {}
            for o, i in obs_rows:
                obs_by_ind.setdefault(i.indicator_code, []).append(o)
            missing_by_ind: Dict[str, List[EconomicObservation]] = {}
            for o, i in missing_rows:
                missing_by_ind.setdefault(i.indicator_code, []).append(o)
            q_by_ind: Dict[str, List[StagingObservation]] = {}
            for st_r in reg_q_rows:
                q_by_ind.setdefault(st_r.indicator_code, []).append(st_r)

            obs_count = len(obs_rows)
            seen_ind = set()
            latest_metrics: List[Dict[str, Any]] = []
            for obs, ind in obs_rows:
                if ind.indicator_code in seen_ind:
                    continue
                seen_ind.add(ind.indicator_code)
                use_norm = obs.normalized_value is not None
                unit_obj = obs.normalized_unit if use_norm else obs.original_unit
                display_val = obs.normalized_value if use_norm else obs.original_value
                ds = ind.primary_dataset
                inst = ds.institution if ds else None
                meth = obs.methodology
                vin = obs.vintage
                freq = obs.frequency
                latest_metrics.append(
                    {
                        "observation_id": str(obs.id),
                        "indicator_code": ind.indicator_code,
                        "indicator_title": ind.title,
                        "short_label": ind.short_label,
                        "domain_category": ind.domain_category,
                        "period": obs.reference_period_label,
                        "value": str(display_val) if display_val is not None else None,
                        "original_value": str(obs.original_value) if obs.original_value is not None else None,
                        "unit_code": unit_obj.unit_code if unit_obj else None,
                        "unit_symbol": unit_obj.display_symbol if unit_obj else None,
                        "frequency_code": freq.freq_code if freq else None,
                        "source_institution": inst.name if inst else None,
                        "institution_code": inst.code if inst else None,
                        "dataset_code": ds.dataset_code if ds else None,
                        "vintage_tag": vin.vintage_tag if vin else None,
                        "vintage_date": vin.vintage_date.isoformat() if vin and vin.vintage_date else None,
                        "methodology_code": meth.methodology_code if meth else None,
                        "methodology_summary": meth.methodology_summary if meth else None,
                        "base_year": meth.base_year if meth else None,
                        "price_basis": meth.price_basis if meth else None,
                    }
                )

            domain_coverage = (
                cls._build_state_domain_coverage(
                    reg=reg,
                    obs_by_indicator=obs_by_ind,
                    missing_by_indicator=missing_by_ind,
                    quarantined_by_indicator=q_by_ind,
                )
                if reg.region_level in subnational_levels
                else []
            )

            if obs_count > 0:
                cov_class = "INTEGRATED_OFFICIAL_DATA"
            elif reg_q_rows:
                cov_class = "AWAITING_VALIDATION"
            elif reg.region_code in {"IN-DN", "IN-DD", "IN-LD"}:
                cov_class = "GENUINELY_UNAVAILABLE"
            else:
                cov_class = "OFFICIAL_EXISTS_AWAITING_INGESTION"

            q_summaries = [
                {
                    "indicator_code": st_r.indicator_code,
                    "period": st_r.reference_period_label,
                    "value": st_r.raw_value_text,
                    "dq_state": st_r.dq_state,
                    "vintage_tag": st_r.vintage_tag,
                }
                for st_r in sorted(reg_q_rows, key=lambda r: (r.indicator_code, r.reference_period_label))
            ]

            summary = RegionalRegionSummary(
                region_code=reg.region_code,
                region_name=reg.name,
                region_level=reg.region_level,
                iso_code=reg.iso_code,
                lgd_code=reg.lgd_code,
                valid_from=reg.valid_from,
                observation_count=obs_count,
                status="AVAILABLE" if obs_count > 0 else "AWAITING_OFFICIAL_DATA",
                latest_metrics=latest_metrics,
                coverage_classification=cov_class,
                quarantined_count=len(reg_q_rows),
                missing_official_count=len(missing_rows),
                quarantined_periods=q_summaries,
                domain_coverage=domain_coverage,
            )
            if reg.region_level in subnational_levels:
                state_obs_total += obs_count
                subnational_summaries.append(summary)
            else:
                country_summaries.append(summary)

        has_state_data = state_obs_total > 0
        limitations = (
            [
                "Sub-national NSDP, Per-Capita NSDP (2011-12 base, Economic Survey 2025-26 Tables 1.10A-1.11B As on 01.08.2025), selected Real GSDP growth (Table 8.9A), and Quarterly PLFS 15+ CWS series (Tables 8.10-8.12) are integrated from GOI/State DES/MoSPI sources; state nominal GSDP levels, sectoral GVA, and 2022-23 rebased series remain OFFICIAL_EXISTS_AWAITING_INGESTION (RBI HBS / MoSPI e-Sankhyiki).",
                "FY 2020-21 COVID-19 macroeconomic contraction rows flagged by automated MAD outlier detection remain explicitly AWAITING_VALIDATION in staging quarantine until shock review.",
                "Pre-2014 standalone Telangana (IN-TG) and pre-2019 separate Ladakh (IN-LA) records, alongside official NA tail cells and merged IN-DN/IN-DD boundaries, are GENUINELY_UNAVAILABLE.",
                "National and cross-state comparisons strictly isolate 2011-12 vs 2022-23 base years and never generate synthetic estimates or composite state rankings.",
            ]
            if has_state_data
            else [
                "Registered Indian States/UTs distinguish OFFICIAL_EXISTS_AWAITING_INGESTION (published by RBI HBS, MoSPI, Economic Survey, and State DES) from GENUINELY_UNAVAILABLE historical periods.",
                "Pre-2014 Andhra Pradesh aggregates are structurally discontinuous after the June 2, 2014 Telangana bifurcation.",
                "National and cross-state comparisons must isolate 2011-12 vs 2022-23 MoSPI base-year series and reference periods without arbitrary composite ranking scores.",
                "No synthetic state-level figures are generated when official observations are absent.",
            ]
        )

        return RegionalAnalysisResult(
            status="AVAILABLE" if has_state_data else "AWAITING_OFFICIAL_DATA",
            state_observations_available=state_obs_total,
            subnational_regions=subnational_summaries,
            country_benchmarks=country_summaries,
            message=(
                f"Integrated {state_obs_total} verified sub-national official observations across State DES / MoSPI Economic Survey series; pending RBI/MoSPI sectoral tables remain explicitly classified."
                if has_state_data
                else "Awaiting official state-level dataset ingestion (RBI HBS / MoSPI NAS / Economic Survey / State DES); no synthetic state figures generated."
            ),
            limitations=limitations,
        )

    @classmethod
    def compare_series(
        cls,
        db: Session,
        *,
        indicator_codes: Sequence[str],
        region_codes: Sequence[str],
        freq_code: Optional[str] = None,
        methodology_code: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        require_compatible_base_year: bool = True,
    ) -> SeriesComparisonResult:
        """
        Compare indicator/region series while rejecting incompatible frequency or base-year pairings.
        """
        collected: List[IndicatorSeriesSegment] = []
        for ind_code in indicator_codes:
            for reg_code in region_codes:
                segs = EconomicAnalyticsEngine.compute_indicator_series(
                    db,
                    indicator_code=ind_code,
                    region_code=reg_code,
                    methodology_code=methodology_code,
                    freq_code=freq_code,
                    start_date=start_date,
                    end_date=end_date,
                )
                collected.extend(segs)

        if not collected:
            return SeriesComparisonResult(
                segments=[],
                compatible=True,
                shared_frequency=freq_code,
                shared_base_year=None,
                limitations=["No official observations matched the requested selection criteria."],
            )

        freqs = {s.freq_code for s in collected}
        if len(freqs) > 1:
            raise IncompatibleSeriesError(
                f"Cannot combine series with incompatible frequencies: {sorted(freqs)}. Filter explicitly by freq_code."
            )

        base_years = {s.base_year for s in collected}
        if require_compatible_base_year and len(base_years) > 1:
            raise IncompatibleSeriesError(
                f"Cannot combine series with incompatible base years / methodologies: {sorted(str(b) for b in base_years)}."
            )

        price_bases = {s.price_basis for s in collected}
        if require_compatible_base_year and len(price_bases) > 1:
            raise IncompatibleSeriesError(
                f"Cannot combine series with incompatible price bases ({sorted(price_bases)}), e.g. nominal current prices vs constant prices."
            )

        shared_freq = next(iter(freqs))
        shared_base = next(iter(base_years)) if len(base_years) == 1 else None
        limitations = [
            "Comparisons align strictly by matching frequency and compatible base-year/price-basis rules."
        ]
        return SeriesComparisonResult(
            segments=collected,
            compatible=True,
            shared_frequency=shared_freq,
            shared_base_year=shared_base,
            limitations=limitations,
        )

    @classmethod
    def analyze_intelligence_domains(cls, db: Session, *, region_code: str = "IND") -> Dict[str, Any]:
        """Phase 8.3 integrated 8-pillar macroeconomic intelligence analysis."""
        domain_specs = (
            {
                "domain_code": "monetary_policy",
                "title": "Monetary Policy & Banking",
                "indicator_codes": (
                    "WB_LENDING_INTEREST_RATE_PCT",
                    "WB_REAL_INTEREST_RATE_PCT",
                    "WB_BROAD_MONEY_PCT_GDP",
                    "WB_PRIVATE_CREDIT_PCT_GDP",
                    "WB_FX_RESERVES_USD",
                    "WB_FX_INR_PER_USD",
                ),
                "missing_feeds": ("RBI_POLICY_REPO_RATE corridor & scheduled bank deposit growth (awaiting RBI DBIE legal clearance)",),
                "interpretation_note": "Rates, credit penetration, broad money, and reserve buffers show monetary stance context; not causal identification.",
            },
            {
                "domain_code": "inflation_decomposition",
                "title": "Inflation Decomposition & Price Indices",
                "indicator_codes": ("WB_INFLATION_CPI_PCT", "WB_CPI_INDEX_2010", "WB_GDP_DEFLATOR_PCT"),
                "missing_feeds": (
                    "MoSPI CPI Food/Fuel/Core sub-indices (2024=100 base awaiting API credentials)",
                    "DPIIT WPI primary/manufactured baskets (eaindustry.nic.in TLS/endpoint pending)",
                ),
                "interpretation_note": "Compares retail CPI percentage changes, harmonized CPI index levels, and economy-wide GDP deflator.",
            },
            {
                "domain_code": "fiscal_analysis",
                "title": "Fiscal Revenue & Sovereign Debt",
                "indicator_codes": ("WB_TAX_REVENUE_PCT_GDP", "WB_CENTRAL_GOVT_DEBT_PCT_GDP"),
                "missing_feeds": ("CGA Monthly Accounts Fiscal Deficit, Revenue Deficit & Capex (awaiting legal/format clearance)",),
                "interpretation_note": "Reflects central government tax mobilization and debt stock relative to nominal GDP.",
            },
            {
                "domain_code": "external_sector",
                "title": "External Sector & Balance of Payments",
                "indicator_codes": (
                    "WB_EXPORTS_PCT_GDP",
                    "WB_IMPORTS_PCT_GDP",
                    "WB_CURRENT_ACCOUNT_PCT_GDP",
                    "WB_FDI_NET_INFLOWS_USD",
                    "WB_FX_RESERVES_USD",
                ),
                "missing_feeds": ("Monthly HS-chapter TradeStat merchandise trade & RBI quarterly BoP services breakdown",),
                "interpretation_note": "Tracks trade openness, current account balance (% GDP), FDI inflows, and official reserve cover.",
            },
            {
                "domain_code": "industrial_performance",
                "title": "Industrial & Manufacturing Performance",
                "indicator_codes": ("WB_GVA_INDUSTRY_PCT_GDP", "WB_GVA_MFG_PCT_GDP", "WB_MFG_GROWTH_PCT"),
                "missing_feeds": ("MoSPI Monthly Index of Industrial Production (2022-23 base) & ASI factory value added",),
                "interpretation_note": "Tracks structural industrial share of GVA alongside constant-price manufacturing expansion.",
            },
            {
                "domain_code": "employment_analysis",
                "title": "Employment & Labour Force",
                "indicator_codes": ("WB_UNEMPLOYMENT_ILO_PCT", "WB_LABOR_FORCE_TOTAL"),
                "missing_feeds": ("MoSPI PLFS Quarterly/Monthly LFPR, WPR, and Rural/Urban Unemployment (awaiting credentials)",),
                "interpretation_note": "Uses ILO modeled harmonization; strictly separate from MoSPI PLFS Usual Status / CWS series.",
            },
            {
                "domain_code": "consumption_investment",
                "title": "Investment, Savings & Sectoral Structure",
                "indicator_codes": (
                    "WB_GFCF_PCT_GDP",
                    "WB_GROSS_SAVINGS_PCT_GDP",
                    "WB_GVA_AGRI_PCT_GDP",
                    "WB_GVA_SERVICES_PCT_GDP",
                ),
                "missing_feeds": ("MoSPI Quarterly PFCE & GFCE nominal/constant shares (awaiting NAS credentials)",),
                "interpretation_note": "Measures fixed capital formation vs domestic savings and long-run structural shift across Agriculture & Services.",
            },
            {
                "domain_code": "economic_cycle",
                "title": "Economic Cycle & Descriptive Momentum",
                "indicator_codes": ("WB_GDP_GROWTH_PCT", "WB_MFG_GROWTH_PCT"),
                "missing_feeds": ("OECD Composite Leading Indicator (blocked HTTP 403/406) & quarterly GDP cyclical filter",),
                "interpretation_note": "Descriptive deviation of latest growth relative to trailing 5-year historical average; purely observational.",
            },
        )

        domains_out: List[Dict[str, Any]] = []
        for spec in domain_specs:
            indicators_summary: List[Dict[str, Any]] = []
            for code in spec["indicator_codes"]:
                segs = EconomicAnalyticsEngine.compute_indicator_series(
                    db, indicator_code=code, region_code=region_code
                )
                if not segs or not segs[0].latest_observation:
                    indicators_summary.append(
                        {
                            "indicator_code": code,
                            "status": "AWAITING_OFFICIAL_DATA",
                            "observation_count": 0,
                            "latest_period": None,
                            "latest_value": None,
                            "unit_symbol": None,
                            "yoy_delta": None,
                        }
                    )
                    continue
                seg = segs[0]
                non_missing = [p for p in seg.points if not p.is_missing]
                pt = seg.latest_observation
                val = pt.normalized_value if pt.normalized_value is not None else pt.original_value
                delta = pt.yoy_abs_change if seg.price_basis == "rate_pct" else pt.yoy_pct_change
                trailing_5y_avg = None
                if spec["domain_code"] == "economic_cycle" and len(non_missing) >= 5:
                    recent_vals = [
                        float(p.normalized_value if p.normalized_value is not None else p.original_value)
                        for p in non_missing[-5:]
                        if (p.normalized_value if p.normalized_value is not None else p.original_value) is not None
                    ]
                    if recent_vals:
                        trailing_5y_avg = round(sum(recent_vals) / len(recent_vals), 3)
                indicators_summary.append(
                    {
                        "indicator_code": seg.indicator_code,
                        "title": seg.indicator_title,
                        "status": "AVAILABLE" if val is not None else "MISSING",
                        "observation_count": len(non_missing),
                        "first_period": seg.points[0].reference_period_label if seg.points else None,
                        "latest_period": pt.reference_period_label,
                        "latest_value": float(val) if val is not None else None,
                        "unit_symbol": seg.canonical_unit_symbol,
                        "yoy_delta": float(delta) if delta is not None else None,
                        "trailing_5y_avg": trailing_5y_avg,
                        "vintage_tag": pt.vintage_tag,
                    }
                )

            available_cnt = sum(1 for i in indicators_summary if i["status"] == "AVAILABLE")
            domains_out.append(
                {
                    "domain_code": spec["domain_code"],
                    "title": spec["title"],
                    "status": "AVAILABLE" if available_cnt > 0 else "AWAITING_OFFICIAL_DATA",
                    "available_indicators_count": available_cnt,
                    "total_indicators_count": len(indicators_summary),
                    "indicators": indicators_summary,
                    "missing_domestic_feeds": list(spec["missing_feeds"]),
                    "interpretation_note": spec["interpretation_note"],
                }
            )

        return {
            "region_code": region_code,
            "total_domains": len(domains_out),
            "domains": domains_out,
        }
