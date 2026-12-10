"""Economic Geography, State Identity Profiles, Hotspots, and District Explorer Service."""

from __future__ import annotations

from datetime import datetime, timezone
from statistics import median
from typing import Any, Dict, List, Optional, Sequence
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.data.economic_hotspots_catalog import (
    HOTSPOT_CATEGORIES,
    EconomicHotspotDef,
    get_hotspots_for_region,
)
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.core_observations import EconomicObservation
from app.services.analytics_engine_service import EconomicAnalyticsEngine
from app.services.economic_analysis_service import EconomicAnalysisService


STATE_INDICATOR_CODES = (
    "IN_STATE_NSDP_CURRENT_INR",
    "IN_STATE_NSDP_GROWTH_PCT",
    "IN_STATE_PC_NSDP_CURRENT_INR",
    "IN_STATE_PC_NSDP_GROWTH_PCT",
    "IN_STATE_GSDP_CONST_GROWTH_PCT",
    "IN_STATE_PLFS_UR_CWS_PCT",
    "IN_STATE_PLFS_LFPR_CWS_PCT",
    "IN_STATE_PLFS_WPR_CWS_PCT",
)


def _hotspot_to_dict(h: EconomicHotspotDef) -> Dict[str, Any]:
    return {
        "hotspot_id": h.hotspot_id,
        "region_code": h.region_code,
        "district_hint": h.district_hint,
        "name": h.name,
        "lat": h.lat,
        "lon": h.lon,
        "category": h.category,
        "factual_description": h.factual_description,
        "economic_significance": h.economic_significance,
        "supporting_source": h.supporting_source,
        "reference_period": h.reference_period,
        "classification": h.classification,
        "quantitative_status": "PLANT_OUTPUT_UNAVAILABLE",
        "quantitative_note": h.quantitative_note,
    }


def _compute_peer_median_for_indicator(db: Session, indicator_code: str) -> Dict[str, Any]:
    """Computes latest-period cross-state median for compatible state indicators without mixing periods."""
    ind = db.execute(
        select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
    ).scalar_one_or_none()
    if ind is None:
        return {"period": None, "median_value": None, "state_count": 0}

    rows = db.execute(
        select(
            GeographicRegion.region_code,
            EconomicObservation.reference_period_label,
            EconomicObservation.period_start_date,
            EconomicObservation.normalized_value,
            EconomicObservation.original_value,
        )
        .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
        .where(
            EconomicObservation.indicator_id == ind.id,
            EconomicObservation.is_latest_for_period.is_(True),
            EconomicObservation.is_missing.is_(False),
            GeographicRegion.region_level.in_(("state", "ut")),
        )
        .order_by(EconomicObservation.period_start_date.desc())
    ).all()

    if not rows:
        return {"period": None, "median_value": None, "state_count": 0}

    # Restrict strictly to the most common / latest comparable period across states
    latest_date = max(r.period_start_date for r in rows)
    latest_rows = [r for r in rows if r.period_start_date == latest_date]
    vals = [
        float(r.normalized_value if r.normalized_value is not None else r.original_value)
        for r in latest_rows
        if (r.normalized_value is not None or r.original_value is not None)
    ]
    if not vals:
        return {"period": None, "median_value": None, "state_count": 0}
    return {
        "period": latest_rows[0].reference_period_label,
        "median_value": round(median(vals), 3),
        "state_count": len(vals),
    }


def _build_state_availability_matrix(
    *,
    reg: GeographicRegion,
    series_by_code: Dict[str, Any],
    domain_coverage: Sequence[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    def _from_seg(dim_key: str, title: str, code: str, missing_reason: str) -> Dict[str, Any]:
        seg = series_by_code.get(code)
        if seg and seg.get("points"):
            pts = seg["points"]
            return {
                "dimension_key": dim_key,
                "dimension_title": title,
                "status": "AVAILABLE",
                "indicator_code": code,
                "latest_period": seg.get("latest_period"),
                "latest_value": seg.get("latest_value"),
                "unit_symbol": seg.get("unit_symbol"),
                "frequency": seg.get("frequency_name"),
                "base_year": seg.get("base_year"),
                "source_institution": seg.get("institution_name"),
                "observation_count": len(pts),
                "missing_periods_note": None,
            }
        return {
            "dimension_key": dim_key,
            "dimension_title": title,
            "status": "UNAVAILABLE",
            "indicator_code": code,
            "latest_period": None,
            "latest_value": None,
            "unit_symbol": None,
            "frequency": None,
            "base_year": None,
            "source_institution": None,
            "observation_count": 0,
            "missing_periods_note": missing_reason,
        }

    return [
        _from_seg(
            "nsdp_level",
            "Net State Domestic Product (Current Prices)",
            "IN_STATE_NSDP_CURRENT_INR",
            "State NSDP levels unavailable for this UT boundary in Economic Survey Table 1.10A.",
        ),
        _from_seg(
            "gsdp_real_growth",
            "Real GSDP Growth (Constant 2011-12 Prices)",
            "IN_STATE_GSDP_CONST_GROWTH_PCT",
            f"Real GSDP constant growth omitted from 20-state Economic Survey Table 8.9A subset for {reg.name}; awaiting RBI HBS Table 22T ingestion.",
        ),
        _from_seg(
            "per_capita_nsdp",
            "Per-Capita NSDP & Annual Growth",
            "IN_STATE_PC_NSDP_CURRENT_INR",
            "Standalone Per-Capita NSDP unavailable for this UT boundary.",
        ),
        _from_seg(
            "plfs_employment",
            "Employment & Unemployment (PLFS CWS 15+)",
            "IN_STATE_PLFS_UR_CWS_PCT",
            "Quarterly PLFS (FY 2025-26 Q1-Q2) covers 22 major states/UTs; awaiting full MoSPI e-Sankhyiki state labour release.",
        ),
        {
            "dimension_key": "sectoral_composition",
            "dimension_title": "Sectoral GVA Composition (Agriculture / Manufacturing / Services)",
            "status": "UNAVAILABLE",
            "indicator_code": None,
            "latest_period": None,
            "latest_value": None,
            "unit_symbol": "% share of GSVA",
            "frequency": "Annual",
            "base_year": "2011-12 / 2022-23",
            "source_institution": "MoSPI State DES / RBI Handbook of Statistics (Tables 21T-25T)",
            "observation_count": 0,
            "missing_periods_note": "State-by-state Agriculture, Industry, and Services GVA shares await RBI HBS / MoSPI e-Sankhyiki API clearance; national WB_GVA_* shares are never substituted for states.",
        },
        {
            "dimension_key": "state_exports_fiscal_infra",
            "dimension_title": "Merchandise Exports, State Fiscal Deficit & Capex",
            "status": "UNAVAILABLE",
            "indicator_code": None,
            "latest_period": None,
            "latest_value": None,
            "unit_symbol": None,
            "frequency": "Annual / Monthly",
            "base_year": None,
            "source_institution": "DGCI&S State Exports; RBI State Finances; CAG",
            "observation_count": 0,
            "missing_periods_note": "State-level export values, fiscal deficit ratios, and capital outlay feeds await official institutional ingestion.",
        },
        {
            "dimension_key": "district_output",
            "dimension_title": "District Domestic Product (DDP) & Sub-State Statistics",
            "status": "UNAVAILABLE",
            "indicator_code": None,
            "latest_period": None,
            "latest_value": None,
            "unit_symbol": None,
            "frequency": "Annual",
            "base_year": "2011-12",
            "source_institution": "Respective State Directorates of Economics & Statistics (DES)",
            "observation_count": 0,
            "missing_periods_note": "Zero district-level quantitative observations exist in Core PostgreSQL; only genuine Survey/DataMeet district boundaries and verified cluster designations are mapped.",
        },
    ]


class RegionalGeographyService:
    """Powers Economic Geography Map, Hotspot Discovery, State Profiles, and District Explorer."""

    @classmethod
    def list_hotspots(cls, *, region_code: Optional[str] = None) -> Dict[str, Any]:
        items = [_hotspot_to_dict(h) for h in get_hotspots_for_region(region_code)]
        return {
            "region_code": region_code.upper() if region_code else "ALL",
            "total_hotspots": len(items),
            "categories": list(HOTSPOT_CATEGORIES),
            "hotspots": items,
            "methodology_note": (
                "Hotspots combine official industrial policy designations (DPIIT/NICDC, IPA/Sagarmala, STPI, Ministry of Textiles, Ministry of Mines) "
                "with descriptive economic geography; no synthetic factory output, TEU tonnage, or employment numbers are estimated."
            ),
        }

    @classmethod
    def get_state_profile(cls, db: Session, *, region_code: str) -> Dict[str, Any]:
        rc = region_code.strip().upper()
        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == rc)
        ).scalar_one_or_none()
        if reg is None:
            raise ValueError(f"Unknown geographic region '{region_code}'.")

        regional_summary = EconomicAnalysisService.analyze_regional(db, region_code=rc)
        reg_sum = regional_summary.subnational_regions[0] if regional_summary.subnational_regions else None

        series_by_code: Dict[str, Any] = {}
        timelines: List[Dict[str, Any]] = []

        for code in STATE_INDICATOR_CODES:
            segs = EconomicAnalyticsEngine.compute_indicator_series(
                db, indicator_code=code, region_code=rc, include_missing=True
            )
            if not segs:
                continue
            seg = segs[0]
            non_missing = [p for p in seg.points if not p.is_missing and p.original_value is not None]
            if not non_missing:
                continue

            pts_out = [
                {
                    "period_label": p.reference_period_label,
                    "period_start_date": p.period_start_date.isoformat(),
                    "value": float(p.normalized_value if p.normalized_value is not None else p.original_value)
                    if (not p.is_missing and p.original_value is not None)
                    else None,
                    "observation_id": str(p.observation_id),
                    "yoy_abs_change": float(p.yoy_abs_change) if p.yoy_abs_change is not None else None,
                    "yoy_pct_change": float(p.yoy_pct_change) if p.yoy_pct_change is not None else None,
                    "vintage_tag": p.vintage_tag,
                    "is_missing": p.is_missing,
                }
                for p in seg.points
            ]
            latest = non_missing[-1]
            latest_val = float(latest.normalized_value if latest.normalized_value is not None else latest.original_value)
            first = non_missing[0]
            first_val = float(first.normalized_value if first.normalized_value is not None else first.original_value)

            entry = {
                "indicator_code": seg.indicator_code,
                "title": seg.indicator_title,
                "unit_code": seg.canonical_unit_code,
                "unit_symbol": seg.canonical_unit_symbol,
                "freq_code": seg.freq_code,
                "frequency_name": seg.frequency_name,
                "methodology_code": seg.methodology_code,
                "base_year": seg.base_year,
                "price_basis": seg.price_basis,
                "institution_name": seg.institution_name,
                "dataset_code": seg.dataset_code,
                "latest_period": latest.reference_period_label,
                "latest_value": round(latest_val, 3),
                "earliest_period": first.reference_period_label,
                "earliest_value": round(first_val, 3),
                "net_change": round(latest_val - first_val, 3),
                "latest_observation_id": str(latest.observation_id),
                "vintage_tag": latest.vintage_tag,
                "observation_count": len(non_missing),
                "points": pts_out,
            }
            series_by_code[code] = entry
            timelines.append(entry)

        # Peer median positioning across compatible verified states
        peer_benchmarks: List[Dict[str, Any]] = []
        for code, label in (
            ("IN_STATE_PC_NSDP_CURRENT_INR", "Per-Capita NSDP vs 34-State Latest Median"),
            ("IN_STATE_NSDP_GROWTH_PCT", "Nominal NSDP Growth vs 34-State Latest Median"),
            ("IN_STATE_GSDP_CONST_GROWTH_PCT", "Real GSDP Growth vs 20-State Sub-Panel Median"),
            ("IN_STATE_PLFS_UR_CWS_PCT", "PLFS CWS Unemployment Rate vs 22-State Median"),
        ):
            st_entry = series_by_code.get(code)
            med_info = _compute_peer_median_for_indicator(db, code)
            if st_entry and med_info["median_value"] is not None:
                spread = round(st_entry["latest_value"] - med_info["median_value"], 3)
                peer_benchmarks.append(
                    {
                        "indicator_code": code,
                        "label": label,
                        "state_latest_value": st_entry["latest_value"],
                        "state_period": st_entry["latest_period"],
                        "peer_median_value": med_info["median_value"],
                        "peer_period": med_info["period"],
                        "peer_state_count": med_info["state_count"],
                        "spread_vs_median": spread,
                        "unit_symbol": st_entry["unit_symbol"],
                        "same_period_comparable": (st_entry["latest_period"] == med_info["period"]),
                    }
                )

        # National All-India growth reference (strictly segregated benchmark)
        nat_gdp = EconomicAnalyticsEngine.compute_indicator_series(
            db, indicator_code="WB_GDP_GROWTH_PCT", region_code="IND", include_missing=False
        )
        nat_ref = None
        if nat_gdp and nat_gdp[0].points:
            npts = nat_gdp[0].points[-8:]
            nat_ref = {
                "indicator_code": "WB_GDP_GROWTH_PCT",
                "title": nat_gdp[0].indicator_title,
                "unit_symbol": nat_gdp[0].canonical_unit_symbol,
                "institution_name": nat_gdp[0].institution_name,
                "methodology_note": "Calendar-year World Bank national GDP growth; NOT identical in fiscal calendar to Apr-Mar State GSDP.",
                "points": [
                    {
                        "period_label": p.reference_period_label,
                        "value": float(p.normalized_value if p.normalized_value is not None else p.original_value),
                    }
                    for p in npts
                    if p.original_value is not None
                ],
            }

        hotspots = [_hotspot_to_dict(h) for h in get_hotspots_for_region(rc)]

        # Tailored discovery prompts grounded strictly in this state's actual hotspots & available data
        discovery_prompts: List[Dict[str, str]] = []
        if hotspots:
            cat_str = ", ".join(sorted({h["category"] for h in hotspots})[:3])
            discovery_prompts.append(
                {
                    "prompt_code": "explore_hotspots",
                    "title": f"Explore {reg.name}'s Economic Clusters ({len(hotspots)} mapped)",
                    "description": f"Inspect verified centres across {cat_str} including {hotspots[0]['name']}.",
                    "target_action": "hotspots",
                }
            )
        if "IN_STATE_NSDP_CURRENT_INR" in series_by_code:
            nsdp_s = series_by_code["IN_STATE_NSDP_CURRENT_INR"]
            discovery_prompts.append(
                {
                    "prompt_code": "nsdp_trajectory",
                    "title": f"Inspect Multi-Year NSDP Expansion ({nsdp_s['earliest_period']}–{nsdp_s['latest_period']})",
                    "description": f"Latest nominal NSDP: {nsdp_s['latest_value']:,.1f} {nsdp_s['unit_symbol']}. Compare multi-year trajectory against peer states.",
                    "target_action": "trends",
                }
            )
        if "IN_STATE_PLFS_UR_CWS_PCT" in series_by_code:
            plfs_s = series_by_code["IN_STATE_PLFS_UR_CWS_PCT"]
            discovery_prompts.append(
                {
                    "prompt_code": "labour_dynamics",
                    "title": f"Examine Labour Participation & Unemployment ({plfs_s['latest_period']})",
                    "description": f"Official PLFS CWS unemployment rate recorded at {plfs_s['latest_value']}{plfs_s['unit_symbol']}.",
                    "target_action": "availability",
                }
            )
        else:
            discovery_prompts.append(
                {
                    "prompt_code": "missing_data_audit",
                    "title": f"Inspect Data Gaps for {reg.name}",
                    "description": "Quarterly PLFS or constant-price GSDP sub-tables are unavailable in this state's current release; inspect institutional status.",
                    "target_action": "availability",
                }
            )

        availability_matrix = _build_state_availability_matrix(
            reg=reg,
            series_by_code=series_by_code,
            domain_coverage=reg_sum.domain_coverage if reg_sum else [],
        )

        return {
            "region_code": reg.region_code,
            "region_name": reg.name,
            "region_level": reg.region_level,
            "lgd_code": reg.lgd_code,
            "valid_from": reg.valid_from.isoformat() if reg.valid_from else None,
            "coverage_classification": reg_sum.coverage_classification if reg_sum else "OFFICIAL_EXISTS_AWAITING_INGESTION",
            "observation_count": reg_sum.observation_count if reg_sum else 0,
            "quarantined_count": reg_sum.quarantined_count if reg_sum else 0,
            "quarantined_periods": reg_sum.quarantined_periods if reg_sum else [],
            "hotspots": hotspots,
            "timelines": timelines,
            "peer_benchmarks": peer_benchmarks,
            "national_growth_reference": nat_ref,
            "availability_matrix": availability_matrix,
            "discovery_prompts": discovery_prompts,
            "district_data_status": {
                "boundaries_available": True,
                "boundary_source": "DataMeet / Survey-derived District GeoJSON (2024+ split updated)",
                "quantitative_district_series_available": False,
                "notice": (
                    "District vector geometries are active for geographic exploration, while quantitative District Domestic Product (DDP) "
                    "and district-level ASI/labour statistics await State DES / MoSPI ingestion. State totals are never substituted as district data."
                ),
            },
        }

    @classmethod
    def get_district_profile(cls, db: Session, *, region_code: str, district_name: str) -> Dict[str, Any]:
        rc = region_code.strip().upper()
        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == rc)
        ).scalar_one_or_none()
        if reg is None:
            raise ValueError(f"Unknown geographic region '{region_code}'.")

        clean_dist = district_name.strip()
        d_lower = clean_dist.lower()
        state_hotspots = get_hotspots_for_region(rc)
        matched_hotspots = [
            _hotspot_to_dict(h)
            for h in state_hotspots
            if h.district_hint.lower() == d_lower
            or h.district_hint.lower() in d_lower
            or d_lower in h.district_hint.lower()
            or d_lower in h.name.lower()
        ]

        # Check explicitly if ANY district-level numeric observations exist in Core PostgreSQL
        dist_reg = db.execute(
            select(GeographicRegion).where(
                GeographicRegion.region_level == "district",
                func.lower(GeographicRegion.name) == d_lower,
            )
        ).scalar_one_or_none()

        dist_obs_count = 0
        if dist_reg is not None:
            dist_obs_count = int(
                db.scalar(
                    select(func.count(EconomicObservation.id)).where(
                        EconomicObservation.region_id == dist_reg.id,
                        EconomicObservation.is_missing.is_(False),
                    )
                )
                or 0
            )

        areas = [
            ("Agriculture & Cropping", "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "District crop area/yield (Ministry of Agriculture / DES) awaits district-level ETL ingestion."),
            ("Industries & Clusters", "HOTSPOT_POLICY_MAPPED" if matched_hotspots else "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "Mapped to DPIIT/MSME/IPA cluster designation where shown; ASI factory GVA awaits district release."),
            ("Employment & PLFS", "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "MoSPI PLFS publishes reliable estimates primarily at State/NSS-Region levels; district LFPR/UR unavailable."),
            ("Infrastructure & Logistics", "HOTSPOT_POLICY_MAPPED" if any(h["category"] in {"Port & Maritime Logistics", "Infrastructure Corridor"} for h in matched_hotspots) else "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "National corridor/port nodes linked geographically; district road/power capacity stats await ingestion."),
            ("Population & Demographics", "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "Official district Census figures (2011 historical / pending decennial update) not yet loaded in Core PostgreSQL."),
            ("Trade & Exports", "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", "DGFT / TradeStat Districts-as-Export-Hubs dataset awaiting automated onboarding."),
            ("District Domestic Product", "OFFICIAL_DISTRICT_DATA_UNAVAILABLE", f"{reg.name} DES District Domestic Product series awaits onboarding; parent state NSDP is never substituted for district output."),
        ]

        return {
            "region_code": rc,
            "state_name": reg.name,
            "district_name": clean_dist,
            "quantitative_observations_count": dist_obs_count,
            "status": "OFFICIAL_DISTRICT_DATA_AVAILABLE" if dist_obs_count > 0 else "OFFICIAL_DISTRICT_DATA_UNAVAILABLE",
            "matched_hotspots": matched_hotspots,
            "district_dimensions": [
                {
                    "area": a[0],
                    "status": a[1],
                    "note": a[2],
                }
                for a in areas
            ],
            "strict_non_substitution_notice": (
                f"Displayed boundaries for {clean_dist} ({reg.name}) use genuine district vectors. "
                "State-level NSDP and PLFS figures belong strictly to the parent state and are NEVER reported as district estimates."
            ),
        }
