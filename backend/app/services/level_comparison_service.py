"""Geographic Level Comparison service comparing a single verified indicator across India, States/UTs, and peers."""

from __future__ import annotations

from datetime import date
from typing import Any, Dict, List, Optional, Sequence, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.core_metadata import DatasetRegistry, EconomicIndicator, GeographicRegion
from app.db.models.staging_dq import StagingObservation
from app.services.analytics_engine_service import (
    EconomicAnalyticsEngine,
    IndicatorSeriesSegment,
)


class GeographicLevelComparisonService:
    """Compare one indicator strictly across compatible geographical entities without data substitution."""

    @classmethod
    def analyze(
        cls,
        db: Session,
        *,
        indicator_code: str,
        region_codes: Sequence[str],
        freq_code: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> Dict[str, Any]:
        unique_regions = list(dict.fromkeys(r.strip() for r in region_codes if r and r.strip()))
        if len(unique_regions) < 1 or len(unique_regions) > 6:
            raise ValueError("Provide between 1 and 6 unique geographic region codes.")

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
            raise ValueError(f"Unknown public indicator '{indicator_code}'.")

        regs = {
            r.region_code: r
            for r in db.execute(
                select(GeographicRegion).where(GeographicRegion.region_code.in_(unique_regions))
            )
            .scalars()
            .all()
        }
        unknown_regs = [rc for rc in unique_regions if rc not in regs]
        if unknown_regs:
            raise ValueError(f"Unknown geographic region_code(s): {', '.join(unknown_regs)}.")

        region_entries: List[Dict[str, Any]] = []
        available_segments: List[Tuple[str, GeographicRegion, IndicatorSeriesSegment]] = []
        limitations: List[str] = [
            "Missing observations remain blank gaps; national data is never substituted for missing state records (and vice versa)."
        ]

        for rc in unique_regions:
            reg = regs[rc]
            segs = EconomicAnalyticsEngine.compute_indicator_series(
                db,
                indicator_code=indicator_code,
                region_code=rc,
                freq_code=freq_code,
                start_date=start_date,
                end_date=end_date,
                include_missing=True,
            )
            seg = max(segs, key=lambda s: sum(1 for p in s.points if not p.is_missing), default=None)
            q_cnt = int(
                db.scalar(
                    select(func.count(StagingObservation.id)).where(
                        StagingObservation.indicator_code == indicator_code,
                        StagingObservation.region_code == rc,
                        StagingObservation.dq_state == "QUARANTINED",
                    )
                )
                or 0
            )

            non_missing = [p for p in seg.points if not p.is_missing] if seg else []
            if seg is None or not non_missing:
                if q_cnt > 0:
                    entry_status = "QUARANTINED"
                    reason = (
                        f"{q_cnt} staging observation(s) exist for {reg.name} ({rc}) but remain QUARANTINED awaiting analyst verification."
                    )
                else:
                    entry_status = "AWAITING_OFFICIAL_DATA"
                    reason = (
                        f"Verified official observations for {ind.short_label} are unavailable for {reg.name} ({rc}) in Core PostgreSQL; "
                        f"no substitute or interpolated figures are displayed."
                    )
                region_entries.append(
                    {
                        "region_code": rc,
                        "region_name": reg.name,
                        "region_level": reg.region_level,
                        "status": entry_status,
                        "observation_count": 0,
                        "unit_symbol": ind.canonical_unit.display_symbol,
                        "freq_code": ind.canonical_frequency.freq_code,
                        "frequency_name": ind.canonical_frequency.name,
                        "methodology_code": None,
                        "base_year": None,
                        "price_basis": None,
                        "earliest_period": None,
                        "latest_period": None,
                        "latest_value": None,
                        "period_change": None,
                        "quarantined_count": q_cnt,
                        "latest_observation_id": None,
                        "unavailable_reason": reason,
                    }
                )
                continue

            available_segments.append((rc, reg, seg))

        # Check frequency / methodology / base-year compatibility across available segments
        if available_segments:
            freqs = {s.freq_code for _, _, s in available_segments}
            base_years = {s.base_year for _, _, s in available_segments}
            price_bases = {s.price_basis for _, _, s in available_segments}
            if len(freqs) > 1 or len(base_years) > 1 or len(price_bases) > 1:
                reason = (
                    f"Selected regions contain incompatible methodologies/frequencies "
                    f"(frequencies={sorted(freqs)}, base_years={sorted(str(b) for b in base_years)}, price_bases={sorted(price_bases)})."
                )
                limitations.append(reason)
                for rc, reg, seg in available_segments:
                    region_entries.append(
                        {
                            "region_code": rc,
                            "region_name": reg.name,
                            "region_level": reg.region_level,
                            "status": "INCOMPATIBLE",
                            "observation_count": sum(1 for p in seg.points if not p.is_missing),
                            "unit_symbol": seg.canonical_unit_symbol,
                            "freq_code": seg.freq_code,
                            "frequency_name": seg.frequency_name,
                            "methodology_code": seg.methodology_code,
                            "base_year": seg.base_year,
                            "price_basis": seg.price_basis,
                            "earliest_period": None,
                            "latest_period": None,
                            "latest_value": None,
                            "period_change": None,
                            "quarantined_count": 0,
                            "latest_observation_id": None,
                            "unavailable_reason": reason,
                        }
                    )
                return {
                    "status": "INCOMPATIBLE",
                    "indicator_code": ind.indicator_code,
                    "indicator_title": ind.title,
                    "short_label": ind.short_label,
                    "unit_code": ind.canonical_unit.unit_code,
                    "unit_symbol": ind.canonical_unit.display_symbol,
                    "institution_name": ind.primary_dataset.institution.name,
                    "dataset_code": ind.primary_dataset.dataset_code,
                    "shared_frequency": None,
                    "shared_frequency_name": None,
                    "shared_base_year": None,
                    "shared_price_basis": None,
                    "index_methodology_note": reason,
                    "regions": region_entries,
                    "timeline": [],
                    "summary_facts": [reason],
                    "limitations": limitations,
                }

        # Build entries and period-aligned timeline for compatible regions
        series_maps: Dict[str, Dict[Tuple[date, date], Tuple[str, Optional[float]]]] = {}
        first_baseline_by_region: Dict[str, Optional[float]] = {}
        is_mult_index = True

        for rc, reg, seg in available_segments:
            non_missing = [p for p in seg.points if not p.is_missing]
            q_cnt = int(
                db.scalar(
                    select(func.count(StagingObservation.id)).where(
                        StagingObservation.indicator_code == indicator_code,
                        StagingObservation.region_code == rc,
                        StagingObservation.dq_state == "QUARANTINED",
                    )
                )
                or 0
            )
            first_pt = non_missing[0]
            last_pt = non_missing[-1]
            v_first = float(first_pt.normalized_value if first_pt.normalized_value is not None else first_pt.original_value)
            v_last = float(last_pt.normalized_value if last_pt.normalized_value is not None else last_pt.original_value)
            if seg.price_basis == "rate_pct" or any(
                (float(p.normalized_value if p.normalized_value is not None else p.original_value) <= 0)
                for p in non_missing
                if (p.normalized_value if p.normalized_value is not None else p.original_value) is not None
            ):
                is_mult_index = False

            region_entries.append(
                {
                    "region_code": rc,
                    "region_name": reg.name,
                    "region_level": reg.region_level,
                    "status": "AVAILABLE",
                    "observation_count": len(non_missing),
                    "unit_symbol": seg.canonical_unit_symbol,
                    "freq_code": seg.freq_code,
                    "frequency_name": seg.frequency_name,
                    "methodology_code": seg.methodology_code,
                    "base_year": seg.base_year,
                    "price_basis": seg.price_basis,
                    "earliest_period": first_pt.reference_period_label,
                    "latest_period": last_pt.reference_period_label,
                    "latest_value": round(v_last, 4),
                    "period_change": round(v_last - v_first, 4),
                    "quarantined_count": q_cnt,
                    "latest_observation_id": str(last_pt.observation_id),
                    "unavailable_reason": None,
                }
            )
            rmap: Dict[Tuple[date, date], Tuple[str, Optional[float]]] = {}
            for pt in seg.points:
                val: Optional[float] = None
                if not pt.is_missing:
                    raw = pt.normalized_value if pt.normalized_value is not None else pt.original_value
                    if raw is not None:
                        val = float(raw)
                rmap[(pt.period_start_date, pt.period_end_date)] = (pt.reference_period_label, val)
            series_maps[rc] = rmap

        # Sort region entries back in user-selected order
        order_idx = {rc: idx for idx, rc in enumerate(unique_regions)}
        region_entries.sort(key=lambda e: order_idx.get(e["region_code"], 999))

        all_date_keys = sorted(
            set().union(*(rmap.keys() for rmap in series_maps.values()))
        ) if series_maps else []

        # Baseline for each region is its earliest available value inside the selected window
        for rc, rmap in series_maps.items():
            first_val = next((rmap[dk][1] for dk in all_date_keys if dk in rmap and rmap[dk][1] is not None), None)
            first_baseline_by_region[rc] = first_val

        timeline: List[Dict[str, Any]] = []
        for dk in all_date_keys:
            lbl = ""
            vals: Dict[str, Optional[float]] = {}
            idxs: Dict[str, Optional[float]] = {}
            for rc in unique_regions:
                if rc in series_maps and dk in series_maps[rc]:
                    p_lbl, v = series_maps[rc][dk]
                    if p_lbl:
                        lbl = p_lbl
                    vals[rc] = round(v, 4) if v is not None else None
                    base_v = first_baseline_by_region.get(rc)
                    if v is not None and base_v is not None:
                        idxs[rc] = round(
                            (100.0 * (v / base_v)) if is_mult_index else (100.0 + (v - base_v)),
                            4,
                        )
                    else:
                        idxs[rc] = None
                else:
                    vals[rc] = None
                    idxs[rc] = None
            timeline.append(
                {
                    "period_label": lbl or str(dk[0]),
                    "period_start_date": dk[0],
                    "period_end_date": dk[1],
                    "values": vals,
                    "indexed_values": idxs,
                }
            )

        avail_count = len(available_segments)
        overall_status = (
            "AVAILABLE"
            if avail_count == len(unique_regions)
            else ("PARTIAL" if avail_count > 0 else "INSUFFICIENT_DATA")
        )

        shared_seg = available_segments[0][2] if available_segments else None
        index_note = (
            "Indexed comparison sets each geography's first observed period in the selected window = 100 "
            + ("using proportional ratios (100 × value / base)." if is_mult_index else "using percentage-point shifts (100 + value − base).")
            if available_segments
            else "Indexed comparison unavailable because no selected geography has verified observations."
        )

        facts: List[str] = []
        if available_segments:
            latest_ranked = sorted(
                [e for e in region_entries if e["status"] == "AVAILABLE" and e["latest_value"] is not None],
                key=lambda e: -e["latest_value"],
            )
            if len(latest_ranked) >= 2:
                top_r = latest_ranked[0]
                low_r = latest_ranked[-1]
                spread = top_r["latest_value"] - low_r["latest_value"]
                facts.append(
                    f"Latest observed spread across verified geographies: {top_r['region_name']} ({top_r['latest_value']:,.2f} {top_r['unit_symbol']} in {top_r['latest_period']}) "
                    f"exceeds {low_r['region_name']} ({low_r['latest_value']:,.2f} {low_r['unit_symbol']} in {low_r['latest_period']}) by {spread:,.2f}."
                )
            elif len(latest_ranked) == 1:
                only_r = latest_ranked[0]
                facts.append(
                    f"Only {only_r['region_name']} ({only_r['region_code']}) has verified PostgreSQL observations ({only_r['observation_count']} periods, latest {only_r['latest_period']} = {only_r['latest_value']:,.2f})."
                )
        missing_names = [f"{e['region_name']} ({e['region_code']})" for e in region_entries if e["status"] != "AVAILABLE"]
        if missing_names:
            facts.append(
                f"Official observations are absent/quarantined for: {', '.join(missing_names)} — excluded cleanly with zero substitution."
            )

        return {
            "status": overall_status,
            "indicator_code": ind.indicator_code,
            "indicator_title": ind.title,
            "short_label": ind.short_label,
            "unit_code": ind.canonical_unit.unit_code,
            "unit_symbol": ind.canonical_unit.display_symbol,
            "institution_name": ind.primary_dataset.institution.name,
            "dataset_code": ind.primary_dataset.dataset_code,
            "shared_frequency": shared_seg.freq_code if shared_seg else ind.canonical_frequency.freq_code,
            "shared_frequency_name": shared_seg.frequency_name if shared_seg else ind.canonical_frequency.name,
            "shared_base_year": shared_seg.base_year if shared_seg else None,
            "shared_price_basis": shared_seg.price_basis if shared_seg else None,
            "index_methodology_note": index_note,
            "regions": region_entries,
            "timeline": timeline,
            "summary_facts": facts,
            "limitations": limitations,
        }
