"""Dedicated two-indicator historical comparison and relationship analytics service."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
import math
from typing import Any, Dict, List, Optional, Sequence, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db.models.core_metadata import (
    DatasetPublication,
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    GeographicRegion,
)
from app.db.models.staging_dq import StagingObservation
from app.services.analytics_engine_service import (
    EconomicAnalyticsEngine,
    IndicatorSeriesSegment,
)
from app.services.transmission_service import (
    MIN_CORRELATION_SAMPLE_SIZE,
    compute_pearson_and_pvalue,
)


RELATIONSHIP_CAUSALITY_DISCLAIMER = (
    "Correlation describes statistical association. It does not establish that one indicator "
    "causes changes in another."
)


def _average_ranks(values: Sequence[float]) -> List[float]:
    """Compute fractional average ranks (1..n) cleanly handling ties for Spearman rho."""
    indexed = sorted(enumerate(values), key=lambda pair: pair[1])
    ranks = [0.0] * len(values)
    i = 0
    while i < len(indexed):
        j = i
        while j + 1 < len(indexed) and indexed[j + 1][1] == indexed[i][1]:
            j += 1
        avg_rank = ((i + 1) + (j + 1)) / 2.0
        for k in range(i, j + 1):
            ranks[indexed[k][0]] = avg_rank
        i = j + 1
    return ranks


def compute_spearman_and_pvalue(
    xs: Sequence[float], ys: Sequence[float]
) -> Tuple[Optional[float], Optional[float]]:
    """Compute tie-aware Spearman rank correlation rho and approximate two-tailed p-value."""
    if len(xs) < 3 or len(xs) != len(ys):
        return None, None
    return compute_pearson_and_pvalue(_average_ranks(xs), _average_ranks(ys))


def _classify_strength(abs_r: float) -> str:
    if abs_r >= 0.7:
        return "strong"
    if abs_r >= 0.4:
        return "moderate"
    if abs_r >= 0.2:
        return "weak"
    return "negligible"


def _max_days_per_step(freq_code: str) -> int:
    if freq_code == "Q":
        return 110
    if freq_code == "M":
        return 40
    return 400


def _compute_lagged_correlations(
    raw_timeline: List[Dict[str, Any]],
    label_a: str,
    label_b: str,
    freq_code: str,
) -> List[Dict[str, Any]]:
    """
    Compute association across lags k in (-2, -1, 0, +1, +2) on contiguous periods.
    Convention: B(t) paired with A(t + k). Thus k = -1 compares A(t-1) with B(t) ('A leads B by 1').
    """
    max_step = _max_days_per_step(freq_code)
    unit_word = "qtr" if freq_code == "Q" else ("mo" if freq_code == "M" else "yr")
    results: List[Dict[str, Any]] = []
    for k in (-2, -1, 0, 1, 2):
        xs: List[float] = []
        ys: List[float] = []
        for idx, pt_b in enumerate(raw_timeline):
            src_idx = idx + k
            if src_idx < 0 or src_idx >= len(raw_timeline):
                continue
            pt_a = raw_timeline[src_idx]
            if pt_a["value_a"] is None or pt_b["value_b"] is None:
                continue
            if k != 0:
                gap_days = abs((pt_b["period_start_date"] - pt_a["period_start_date"]).days)
                if gap_days == 0 or gap_days > abs(k) * max_step:
                    continue
            xs.append(float(pt_a["value_a"]))
            ys.append(float(pt_b["value_b"]))

        if k == 0:
            lag_label = "Contemporaneous (t = 0)"
            note = f"Measures simultaneous co-movement of {label_a}(t) and {label_b}(t)."
        elif k < 0:
            lag_label = f"{label_a} leads by {abs(k)} {unit_word}"
            note = f"Tests whether {label_a}(t−{abs(k)}) is associated with {label_b}(t) (exploratory, non-causal)."
        else:
            lag_label = f"{label_b} leads by {k} {unit_word}"
            note = f"Tests whether {label_b}(t) precedes {label_a}(t+{k}) (exploratory, non-causal)."

        r_val, p_val = (
            compute_pearson_and_pvalue(xs, ys) if len(xs) >= MIN_CORRELATION_SAMPLE_SIZE else (None, None)
        )
        results.append(
            {
                "lag_periods": k,
                "lag_label": lag_label,
                "sample_size": len(xs),
                "pearson_r": round(r_val, 4) if r_val is not None else None,
                "p_value": round(p_val, 6) if p_val is not None else None,
                "available": r_val is not None,
                "note": note if r_val is not None else f"Insufficient contiguous aligned pairs (N={len(xs)} < {MIN_CORRELATION_SAMPLE_SIZE}).",
            }
        )
    return results


def _compute_rolling_correlations(
    common_non_missing: List[Dict[str, Any]],
) -> Tuple[Optional[int], List[Dict[str, Any]], Optional[str]]:
    """Compute trailing rolling Pearson correlation when sufficient paired observations exist."""
    n = len(common_non_missing)
    if n < 12:
        return (
            None,
            [],
            f"Rolling correlation requires at least 12 overlapping observations to avoid spurious window noise (found N={n}).",
        )
    window = 10 if n >= 15 else 5
    pts: List[Dict[str, Any]] = []
    for end_idx in range(window - 1, n):
        slice_pts = common_non_missing[end_idx - window + 1 : end_idx + 1]
        xs = [float(p["value_a"]) for p in slice_pts]
        ys = [float(p["value_b"]) for p in slice_pts]
        r_val, _ = compute_pearson_and_pvalue(xs, ys)
        if r_val is not None:
            pts.append(
                {
                    "period_label": slice_pts[-1]["period_label"],
                    "rolling_r": round(r_val, 4),
                    "window_n": window,
                }
            )
    if not pts:
        return window, [], "Rolling correlation could not be computed due to zero variance within sliding windows."
    return window, pts, None


def _detect_unusual_periods(
    common_non_missing: List[Dict[str, Any]],
    ind_a: EconomicIndicator,
    ind_b: EconomicIndicator,
    unit_a: str,
    unit_b: str,
) -> List[str]:
    """Identify statistical outlier periods (|z| >= 1.75) strictly from verified values."""
    if len(common_non_missing) < 5:
        return []
    vals_a = [float(p["value_a"]) for p in common_non_missing]
    vals_b = [float(p["value_b"]) for p in common_non_missing]
    mean_a = sum(vals_a) / len(vals_a)
    mean_b = sum(vals_b) / len(vals_b)
    sd_a = math.sqrt(sum((v - mean_a) ** 2 for v in vals_a) / len(vals_a))
    sd_b = math.sqrt(sum((v - mean_b) ** 2 for v in vals_b) / len(vals_b))

    findings: List[Tuple[float, str]] = []
    for p in common_non_missing:
        za = abs(float(p["value_a"]) - mean_a) / sd_a if sd_a > 1e-9 else 0.0
        zb = abs(float(p["value_b"]) - mean_b) / sd_b if sd_b > 1e-9 else 0.0
        peak_z = max(za, zb)
        if peak_z >= 1.75:
            notes: List[str] = []
            if za >= 1.75:
                notes.append(f"{ind_a.short_label} = {p['value_a']:.2f} {unit_a} ({za:.1f}σ from series mean)")
            if zb >= 1.75:
                notes.append(f"{ind_b.short_label} = {p['value_b']:.2f} {unit_b} ({zb:.1f}σ from series mean)")
            findings.append((peak_z, f"{p['period_label']}: {'; '.join(notes)}."))
    findings.sort(key=lambda item: -item[0])
    return [item[1] for item in findings[:4]]


def _series_meta_dict(
    db: Session,
    *,
    ind: EconomicIndicator,
    reg: Optional[GeographicRegion],
    seg: Optional[IndicatorSeriesSegment],
    region_code: str,
) -> Dict[str, Any]:
    ds = ind.primary_dataset
    inst = ds.institution
    q_cnt = int(
        db.scalar(
            select(func.count(StagingObservation.id)).where(
                StagingObservation.indicator_code == ind.indicator_code,
                StagingObservation.region_code == region_code,
                StagingObservation.dq_state == "QUARANTINED",
            )
        )
        or 0
    )

    pub_date: Optional[date] = None
    latest_pt = seg.latest_observation if seg else None
    has_data = latest_pt is not None and not latest_pt.is_missing
    if has_data and latest_pt:
        pub_row = db.execute(
            select(DatasetPublication.publication_date)
            .join(DataVintage, DataVintage.publication_id == DatasetPublication.id)
            .where(DataVintage.dataset_id == ds.id, DataVintage.vintage_tag == latest_pt.vintage_tag)
        ).scalar_one_or_none()
        pub_date = pub_row

    if has_data:
        avail_status = "AVAILABLE"
    elif q_cnt > 0:
        avail_status = "QUARANTINED"
    elif not ds.is_active or ds.redistribution_status in {
        "COMMERCIAL_LICENSE_REQUIRED",
        "PERMISSION_REQUIRED",
    }:
        avail_status = "SOURCE_NOT_ONBOARDED"
    else:
        avail_status = "AWAITING_OFFICIAL_DATA"

    geo_scope = (
        "subnational"
        if ind.indicator_code.startswith("IN_STATE_") and "PLFS" not in ind.indicator_code
        else ("mixed" if "PLFS" in ind.indicator_code else "national")
    )

    return {
        "indicator_code": ind.indicator_code,
        "title": ind.title,
        "short_label": ind.short_label,
        "domain_category": ind.domain_category,
        "geographic_scope": geo_scope,
        "region_code": region_code,
        "region_name": reg.name if reg else region_code,
        "unit_code": seg.canonical_unit_code if seg else ind.canonical_unit.unit_code,
        "unit_symbol": seg.canonical_unit_symbol if seg else ind.canonical_unit.display_symbol,
        "freq_code": seg.freq_code if seg else ind.canonical_frequency.freq_code,
        "frequency_name": seg.frequency_name if seg else ind.canonical_frequency.name,
        "institution_code": inst.code,
        "institution_name": inst.name,
        "dataset_code": ds.dataset_code,
        "methodology_code": seg.methodology_code if seg else None,
        "base_year": seg.base_year if seg else None,
        "price_basis": seg.price_basis if seg else None,
        "latest_period_label": latest_pt.reference_period_label if has_data and latest_pt else None,
        "latest_value": (
            float(latest_pt.normalized_value if latest_pt.normalized_value is not None else latest_pt.original_value)
            if has_data and latest_pt and (latest_pt.normalized_value is not None or latest_pt.original_value is not None)
            else None
        ),
        "publication_date": pub_date,
        "vintage_tag": latest_pt.vintage_tag if has_data and latest_pt else None,
        "validation_status": latest_pt.validation_status if has_data and latest_pt else avail_status,
        "availability_status": avail_status,
        "quarantined_count": q_cnt,
        "missing_period_count": seg.missing_period_count if seg else 0,
        "latest_observation_id": str(latest_pt.observation_id) if has_data and latest_pt else None,
    }


def _mechanism_notes(code_a: str, code_b: str, domain_a: str, domain_b: str) -> Tuple[List[str], List[str]]:
    """Provide neutral, documented economic theory hypotheses and causal evidence gaps."""
    pair = {code_a, code_b}
    domains = {domain_a, domain_b}

    if "WB_INFLATION_CPI_PCT" in pair and ("WB_GDP_GROWTH_PCT" in pair or "IN_STATE_GSDP_CONST_GROWTH_PCT" in pair):
        mechanisms = [
            "Demand-pull vs. supply-shock duality: buoyant aggregate demand can raise both output growth and CPI inflation together, whereas commodity or food supply shocks typically raise inflation while dampening real growth.",
            "Monetary policy feedback: persistent CPI acceleration above tolerance bands can prompt tighter financial conditions that moderate subsequent growth with a lag.",
        ]
        evidence_gaps = [
            "Supply-shock vs. demand-shock identification using core/food CPI sub-indices and high-frequency output gap measures.",
            "Lag-structure regression controlling for monetary policy rates, fiscal impulse, and global commodity prices.",
        ]
        return mechanisms, evidence_gaps

    if ("WB_LENDING_INTEREST_RATE_PCT" in pair or "WB_REAL_INTEREST_RATE_PCT" in pair) and (
        "WB_PRIVATE_CREDIT_PCT_GDP" in pair or "WB_BROAD_MONEY_PCT_GDP" in pair
    ):
        mechanisms = [
            "Credit-cost transmission channel: higher borrowing rates raise debt-service costs for households and enterprises, which can restrain private credit expansion relative to GDP.",
            "Credit-demand cyclicality: strong investment cycles can simultaneously expand private credit and push real lending rates upward.",
        ]
        evidence_gaps = [
            "Granular RBI repo rate, weighted average lending rate (WALR), and sectoral bank credit deployment series.",
            "Liquidity and non-performing asset (NPA) controls to isolate credit demand from bank balance-sheet supply constraints.",
        ]
        return mechanisms, evidence_gaps

    if ("WB_CENTRAL_GOVT_DEBT_PCT_GDP" in pair or "WB_TAX_REVENUE_PCT_GDP" in pair) and (
        "WB_GDP_GROWTH_PCT" in pair or "WB_GFCF_PCT_GDP" in pair
    ):
        mechanisms = [
            "Fiscal multiplier and automatic stabilizers: tax-to-GDP tends to move pro-cyclically with growth, while public debt-to-GDP ratios fall when nominal GDP growth (g) exceeds effective borrowing rates (r).",
            "Counter-cyclical fiscal support during recessions can lift debt ratios temporarily precisely when output growth dips.",
        ]
        evidence_gaps = [
            "Disaggregated central/state revenue vs. capital expenditure accounts (CGA monthly fiscal flows and Union/State budgets).",
            "Cyclically adjusted primary balance estimates to separate discretionary policy from automatic recession effects.",
        ]
        return mechanisms, evidence_gaps

    if ("WB_UNEMPLOYMENT_ILO_PCT" in pair or "IN_STATE_PLFS_UR_CWS_PCT" in pair) and (
        "WB_GDP_GROWTH_PCT" in pair or "IN_STATE_NSDP_GROWTH_PCT" in pair or "IN_STATE_GSDP_CONST_GROWTH_PCT" in pair
    ):
        mechanisms = [
            "Okun-type labour absorption hypothesis: sustained expansions in real output typically raise labour demand, though structural informality and agricultural labour shifts in India can dampen year-to-year elasticity.",
            "Labour force participation shifts (LFPR movements) can temporarily alter measured unemployment even when overall employment expands.",
        ]
        evidence_gaps = [
            "Quarterly PLFS formal vs. informal sector hiring breakdowns alongside sectoral GVA shares.",
            "Demographic dependency and migration controls across comparable survey rounds.",
        ]
        return mechanisms, evidence_gaps

    if "WB_GFCF_PCT_GDP" in pair or ("external" in domains and "growth" in domains) or len(domains) >= 1:
        mechanisms = [
            "Capital-accumulation and structural co-movement: shifts in investment share, external openness, or sectoral value added frequently move alongside aggregate income across business cycles.",
            "Both indicators can respond concurrently to global trade shocks, financial conditions, or demographic transitions without one directly causing the other.",
        ]
        evidence_gaps = [
            "Sub-component disaggregation (e.g., public vs. private capital formation, sectoral GVA, or basket weights) and natural-experiment / structural VAR controls.",
            "Explicit lag testing and out-of-sample stability checks across policy regimes.",
        ]
        return mechanisms, evidence_gaps

    return (
        ["Observed co-movements may reflect shared business-cycle sensitivity or structural macroeconomic transitions."],
        ["Granular sub-series, policy controls, and lag-structure econometric testing before inferring directional causality."],
    )


class IndicatorRelationshipService:
    """Computes aligned historical comparison, indexing, correlation, and grounded interpretation."""

    @classmethod
    def analyze(
        cls,
        db: Session,
        *,
        indicator_a_code: str,
        indicator_b_code: str,
        region_code: str = "IND",
        freq_code: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
    ) -> Dict[str, Any]:
        if indicator_a_code == indicator_b_code:
            raise ValueError(
                "Indicator A and Indicator B must be distinct; use Level Comparison to compare the same indicator across geographies."
            )
        inds = {
            row.indicator_code: row
            for row in db.execute(
                select(EconomicIndicator)
                .options(
                    selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                    selectinload(EconomicIndicator.canonical_unit),
                    selectinload(EconomicIndicator.canonical_frequency),
                )
                .where(EconomicIndicator.indicator_code.in_((indicator_a_code, indicator_b_code)))
            )
            .scalars()
            .all()
        }
        ind_a = inds.get(indicator_a_code)
        ind_b = inds.get(indicator_b_code)
        if ind_a is None or ind_b is None:
            missing = [c for c in (indicator_a_code, indicator_b_code) if c not in inds]
            raise ValueError(f"Unknown indicator code(s): {', '.join(missing)}.")

        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()
        if reg is None:
            raise ValueError(f"Unknown geographic region_code '{region_code}'.")

        segs_a = EconomicAnalyticsEngine.compute_indicator_series(
            db,
            indicator_code=indicator_a_code,
            region_code=region_code,
            freq_code=freq_code,
            start_date=start_date,
            end_date=end_date,
            include_missing=True,
        )
        segs_b = EconomicAnalyticsEngine.compute_indicator_series(
            db,
            indicator_code=indicator_b_code,
            region_code=region_code,
            freq_code=freq_code,
            start_date=start_date,
            end_date=end_date,
            include_missing=True,
        )

        # Prefer segment with highest non-missing observation count without concatenating distinct base years
        seg_a = max(segs_a, key=lambda s: sum(1 for p in s.points if not p.is_missing), default=None)
        seg_b = max(segs_b, key=lambda s: sum(1 for p in s.points if not p.is_missing), default=None)

        meta_a = _series_meta_dict(db, ind=ind_a, reg=reg, seg=seg_a, region_code=region_code)
        meta_b = _series_meta_dict(db, ind=ind_b, reg=reg, seg=seg_b, region_code=region_code)

        limitations: List[str] = [RELATIONSHIP_CAUSALITY_DISCLAIMER]
        if len(segs_a) > 1:
            limitations.append(
                f"{indicator_a_code} contains {len(segs_a)} methodology/base-year segments; isolated to primary segment '{seg_a.methodology_code}' without cross-base concatenation."
            )
        if len(segs_b) > 1:
            limitations.append(
                f"{indicator_b_code} contains {len(segs_b)} methodology/base-year segments; isolated to primary segment '{seg_b.methodology_code}' without cross-base concatenation."
            )
        if meta_a["quarantined_count"] > 0 or meta_b["quarantined_count"] > 0:
            limitations.append(
                f"Quarantined staging outliers excluded: {indicator_a_code} ({meta_a['quarantined_count']}), {indicator_b_code} ({meta_b['quarantined_count']})."
            )

        freq_a = seg_a.freq_code if seg_a else ind_a.canonical_frequency.freq_code
        freq_b = seg_b.freq_code if seg_b else ind_b.canonical_frequency.freq_code
        frequencies_compatible = freq_a == freq_b

        if not frequencies_compatible:
            limitations.append(
                f"Frequency mismatch ({freq_a} vs {freq_b}): statistical alignment and correlation are blocked rather than interpolating or aggregating mismatched frequencies silently."
            )
            return cls._empty_or_blocked_result(
                status="INCOMPATIBLE_FREQUENCIES",
                region_code=region_code,
                region_name=reg.name,
                meta_a=meta_a,
                meta_b=meta_b,
                limitations=limitations,
                insufficiency_reason=(
                    f"Cannot align {ind_a.short_label} ({ind_a.canonical_frequency.name}) with "
                    f"{ind_b.short_label} ({ind_b.canonical_frequency.name}) directly without an explicit frequency transformation."
                ),
            )

        pts_a_by_date: Dict[Tuple[date, date], Any] = (
            {(p.period_start_date, p.period_end_date): p for p in seg_a.points} if seg_a else {}
        )
        pts_b_by_date: Dict[Tuple[date, date], Any] = (
            {(p.period_start_date, p.period_end_date): p for p in seg_b.points} if seg_b else {}
        )

        all_keys = sorted(set(pts_a_by_date.keys()) | set(pts_b_by_date.keys()))
        if not all_keys:
            return cls._empty_or_blocked_result(
                status="INSUFFICIENT_DATA",
                region_code=region_code,
                region_name=reg.name,
                meta_a=meta_a,
                meta_b=meta_b,
                limitations=limitations,
                insufficiency_reason=(
                    f"Verified observations are unavailable in Core PostgreSQL for one or both selected indicators in {reg.name} ({region_code})."
                ),
            )

        # Build aligned timeline points (missing observations remain NULL, never zero)
        raw_timeline: List[Dict[str, Any]] = []
        common_non_missing: List[Dict[str, Any]] = []
        for p_key in all_keys:
            pa = pts_a_by_date.get(p_key)
            pb = pts_b_by_date.get(p_key)
            lbl = (pa.reference_period_label if pa else None) or (pb.reference_period_label if pb else "")

            val_a: Optional[float] = None
            if pa is not None and not pa.is_missing:
                raw_va = pa.normalized_value if pa.normalized_value is not None else pa.original_value
                if raw_va is not None:
                    val_a = float(raw_va)

            val_b: Optional[float] = None
            if pb is not None and not pb.is_missing:
                raw_vb = pb.normalized_value if pb.normalized_value is not None else pb.original_value
                if raw_vb is not None:
                    val_b = float(raw_vb)

            entry = {
                "period_label": lbl,
                "period_start_date": p_key[0],
                "period_end_date": p_key[1],
                "value_a": val_a,
                "value_b": val_b,
                "index_a": None,
                "index_b": None,
                "yoy_a": float(pa.yoy_abs_change if seg_a and seg_a.price_basis == "rate_pct" else pa.yoy_pct_change)
                if pa and not pa.is_missing and (pa.yoy_abs_change is not None or pa.yoy_pct_change is not None)
                else None,
                "yoy_b": float(pb.yoy_abs_change if seg_b and seg_b.price_basis == "rate_pct" else pb.yoy_pct_change)
                if pb and not pb.is_missing and (pb.yoy_abs_change is not None or pb.yoy_pct_change is not None)
                else None,
                "obs_id_a": str(pa.observation_id) if pa and not pa.is_missing else None,
                "obs_id_b": str(pb.observation_id) if pb and not pb.is_missing else None,
                "is_missing_a": val_a is None,
                "is_missing_b": val_b is None,
            }
            raw_timeline.append(entry)
            if val_a is not None and val_b is not None:
                common_non_missing.append(entry)

        # Compute Indexed Movement (Base = 100 anchored at first common observation)
        index_note: str
        if common_non_missing:
            anchor = common_non_missing[0]
            base_a = anchor["value_a"]
            base_b = anchor["value_b"]
            a_is_mult = (
                seg_a is not None
                and seg_a.price_basis != "rate_pct"
                and base_a is not None
                and base_a > 0
                and all(pt["value_a"] > 0 for pt in raw_timeline if pt["value_a"] is not None)
            )
            b_is_mult = (
                seg_b is not None
                and seg_b.price_basis != "rate_pct"
                and base_b is not None
                and base_b > 0
                and all(pt["value_b"] > 0 for pt in raw_timeline if pt["value_b"] is not None)
            )
            for pt in raw_timeline:
                if pt["value_a"] is not None:
                    pt["index_a"] = round(
                        (100.0 * (pt["value_a"] / base_a)) if a_is_mult else (100.0 + (pt["value_a"] - base_a)),
                        4,
                    )
                if pt["value_b"] is not None:
                    pt["index_b"] = round(
                        (100.0 * (pt["value_b"] / base_b)) if b_is_mult else (100.0 + (pt["value_b"] - base_b)),
                        4,
                    )
            a_mode = "ratio 100 × (value / base)" if a_is_mult else "anchored change 100 + (value − base)"
            b_mode = "ratio 100 × (value / base)" if b_is_mult else "anchored change 100 + (value − base)"
            index_note = (
                f"Both series anchored at common baseline {anchor['period_label']} = 100 "
                f"({ind_a.short_label}: {a_mode}; {ind_b.short_label}: {b_mode})."
            )
        else:
            index_note = "Indexed comparison unavailable because the two series share no common non-missing observation period."

        # Statistical Relationship Analysis (strictly on aligned non-missing pairs)
        n_aligned = len(common_non_missing)
        xs = [float(p["value_a"]) for p in common_non_missing]
        ys = [float(p["value_b"]) for p in common_non_missing]

        pearson_r, pearson_p = (
            compute_pearson_and_pvalue(xs, ys) if n_aligned >= MIN_CORRELATION_SAMPLE_SIZE else (None, None)
        )
        spearman_rho, spearman_p = (
            compute_spearman_and_pvalue(xs, ys) if n_aligned >= MIN_CORRELATION_SAMPLE_SIZE else (None, None)
        )

        can_corr = pearson_r is not None and n_aligned >= MIN_CORRELATION_SAMPLE_SIZE
        strength = _classify_strength(abs(pearson_r)) if pearson_r is not None else "insufficient_data"
        direction = (
            "positive"
            if pearson_r is not None and pearson_r >= 0.15
            else ("negative" if pearson_r is not None and pearson_r <= -0.15 else ("weak_or_flat" if pearson_r is not None else "unavailable"))
        )

        # Compute period-to-period co-movement direction & notable divergence periods
        same_dir = 0
        opp_dir = 0
        divergences: List[Tuple[float, str, float, float]] = []
        for idx in range(1, len(common_non_missing)):
            prev_p = common_non_missing[idx - 1]
            curr_p = common_non_missing[idx]
            da = curr_p["value_a"] - prev_p["value_a"]
            db_v = curr_p["value_b"] - prev_p["value_b"]
            if (da > 0 and db_v > 0) or (da < 0 and db_v < 0):
                same_dir += 1
            elif da != 0 and db_v != 0:
                opp_dir += 1
            if curr_p["index_a"] is not None and curr_p["index_b"] is not None:
                spread = abs(curr_p["index_a"] - curr_p["index_b"])
                divergences.append((spread, curr_p["period_label"], curr_p["value_a"], curr_p["value_b"]))

        divergences.sort(key=lambda item: -item[0])

        # Build historical spotlight periods (real periods only)
        priority_labels = {"2016-17", "2019-20", "2020-21", "2022-23", "2016", "2019", "2020", "2022"}
        spotlights: List[Dict[str, Any]] = []
        seen_spots: set[str] = set()
        if common_non_missing:
            # First common, notable milestone years present, max divergence, and most recent common
            candidates = [common_non_missing[0]]
            for pt in common_non_missing:
                if pt["period_label"] in priority_labels:
                    candidates.append(pt)
            if divergences:
                div_lbl = divergences[0][1]
                div_pt = next((p for p in common_non_missing if p["period_label"] == div_lbl), None)
                if div_pt:
                    candidates.append(div_pt)
            candidates.append(common_non_missing[-1])

            for pt in candidates:
                lbl = pt["period_label"]
                if lbl in seen_spots:
                    continue
                seen_spots.add(lbl)
                spotlights.append(
                    {
                        "period_label": lbl,
                        "value_a": pt["value_a"],
                        "value_b": pt["value_b"],
                        "index_a": pt["index_a"],
                        "index_b": pt["index_b"],
                        "note": (
                            "Largest relative divergence on indexed scale."
                            if divergences and lbl == divergences[0][1]
                            else ("Most recent common verified observation." if lbl == common_non_missing[-1]["period_label"] else "Observed historical milestone.")
                        ),
                    }
                )

        # Data-driven Economic Interpretation ("What Does This Relationship Tell Us?")
        observed_facts: List[str] = []
        summary_a: Optional[str] = None
        summary_b: Optional[str] = None
        co_movement_summary: Optional[str] = None
        divergence_summary: Optional[str] = None
        unusual_periods = _detect_unusual_periods(
            common_non_missing, ind_a, ind_b, meta_a["unit_symbol"], meta_b["unit_symbol"]
        )

        # Compute full trajectory summary even if only one series exists cleanly
        non_miss_a = [p for p in raw_timeline if p["value_a"] is not None]
        non_miss_b = [p for p in raw_timeline if p["value_b"] is not None]
        if non_miss_a:
            a0, a_last = non_miss_a[0], non_miss_a[-1]
            a_min = min(non_miss_a, key=lambda x: x["value_a"])
            a_max = max(non_miss_a, key=lambda x: x["value_a"])
            summary_a = (
                f"Over {len(non_miss_a)} verified periods ({a0['period_label']} to {a_last['period_label']}) in {reg.name}, "
                f"{ind_a.short_label} moved from {a0['value_a']:.2f} to {a_last['value_a']:.2f} {meta_a['unit_symbol']} "
                f"(range: low of {a_min['value_a']:.2f} in {a_min['period_label']} to high of {a_max['value_a']:.2f} in {a_max['period_label']})."
            )
        else:
            summary_a = f"No verified observations exist in Core PostgreSQL for {ind_a.short_label} in {reg.name}."

        if non_miss_b:
            b0, b_last = non_miss_b[0], non_miss_b[-1]
            b_min = min(non_miss_b, key=lambda x: x["value_b"])
            b_max = max(non_miss_b, key=lambda x: x["value_b"])
            summary_b = (
                f"Over {len(non_miss_b)} verified periods ({b0['period_label']} to {b_last['period_label']}) in {reg.name}, "
                f"{ind_b.short_label} moved from {b0['value_b']:.2f} to {b_last['value_b']:.2f} {meta_b['unit_symbol']} "
                f"(range: low of {b_min['value_b']:.2f} in {b_min['period_label']} to high of {b_max['value_b']:.2f} in {b_max['period_label']})."
            )
        else:
            summary_b = f"No verified observations exist in Core PostgreSQL for {ind_b.short_label} in {reg.name}."

        if n_aligned >= 2:
            first_p = common_non_missing[0]
            last_p = common_non_missing[-1]
            diff_a = last_p["value_a"] - first_p["value_a"]
            diff_b = last_p["value_b"] - first_p["value_b"]
            observed_facts.append(
                f"Across {n_aligned} aligned {meta_a['frequency_name'].lower()} observations from {first_p['period_label']} to {last_p['period_label']} in {reg.name}, "
                f"{ind_a.short_label} moved from {first_p['value_a']:.2f} to {last_p['value_a']:.2f} ({diff_a:+.2f} {meta_a['unit_symbol']}) "
                f"and {ind_b.short_label} moved from {first_p['value_b']:.2f} to {last_p['value_b']:.2f} ({diff_b:+.2f} {meta_b['unit_symbol']})."
            )
            total_transitions = same_dir + opp_dir
            if total_transitions > 0:
                pct_same = round(100.0 * same_dir / total_transitions, 1)
                co_movement_summary = (
                    f"Across {total_transitions} period-to-period transitions, both series moved in the same direction "
                    f"{same_dir} times ({pct_same}%) and in opposite directions {opp_dir} times ({round(100.0 - pct_same, 1)}%)."
                )
                observed_facts.append(
                    f"Period-to-period direction: both series moved in the same direction in {same_dir} of {total_transitions} transitions "
                    f"({pct_same}%) and in opposite directions in {opp_dir} transitions."
                )
            if can_corr and pearson_r is not None and spearman_rho is not None:
                observed_facts.append(
                    f"Statistical association shows a {strength} {direction.replace('_', ' ')} linear correlation (Pearson r = {pearson_r:.3f}, p = {pearson_p:.4f}; Spearman rho = {spearman_rho:.3f})."
                )
            if divergences and divergences[0][0] > 0:
                top_d = divergences[0]
                second_d = divergences[1] if len(divergences) > 1 and divergences[1][0] > 0 else None
                divergence_summary = (
                    f"Widest indexed divergence occurred in {top_d[1]} (indexed gap = {top_d[0]:.2f} pts; {ind_a.short_label} = {top_d[2]:.2f}, {ind_b.short_label} = {top_d[3]:.2f})"
                    + (f", followed by {second_d[1]} ({second_d[0]:.2f} pts)." if second_d else ".")
                )
                observed_facts.append(
                    f"Notable divergence occurred around {top_d[1]} (index spread = {top_d[0]:.2f} pts), with {ind_a.short_label} = {top_d[2]:.2f} and {ind_b.short_label} = {top_d[3]:.2f}."
                )
            else:
                divergence_summary = "No measurable indexed spread divergence detected across available overlapping periods."
        else:
            observed_facts.append(
                f"Only {n_aligned} common non-missing period(s) align between {ind_a.short_label} and {ind_b.short_label} in {reg.name}; trend and correlation statistics are suppressed below N={MIN_CORRELATION_SAMPLE_SIZE}."
            )
            co_movement_summary = "Insufficient overlapping non-missing transitions to assess directional co-movement."
            divergence_summary = "Insufficient overlapping periods to quantify relative indexed divergence."

        lagged_corrs = _compute_lagged_correlations(raw_timeline, ind_a.short_label, ind_b.short_label, freq_a)
        rolling_win, rolling_pts, rolling_reason = _compute_rolling_correlations(common_non_missing)
        sig_reliable = can_corr and n_aligned >= 10
        sig_note = (
            f"Sample size N={n_aligned} supports p-value interpretation (assuming stationary paired series)."
            if sig_reliable
            else (
                f"Small sample caveat (N={n_aligned} < 10): p-values have low statistical power and must be interpreted cautiously."
                if can_corr
                else f"Statistical significance is withheld below N={MIN_CORRELATION_SAMPLE_SIZE}."
            )
        )

        mechanisms, evidence_gaps = _mechanism_notes(
            ind_a.indicator_code,
            ind_b.indicator_code,
            ind_a.domain_category,
            ind_b.domain_category,
        )

        insufficiency_reason: Optional[str] = None
        if n_aligned < MIN_CORRELATION_SAMPLE_SIZE:
            insufficiency_reason = (
                f"Correlation requires at least {MIN_CORRELATION_SAMPLE_SIZE} overlapping non-missing periods; "
                f"found {n_aligned} common period(s) for {ind_a.short_label} and {ind_b.short_label} in {reg.name}."
            )

        return {
            "status": "AVAILABLE" if can_corr else ("INSUFFICIENT_DATA" if raw_timeline else "NO_COMMON_DATA"),
            "region_code": region_code,
            "region_name": reg.name,
            "indicator_a": meta_a,
            "indicator_b": meta_b,
            "units_differ": meta_a["unit_code"] != meta_b["unit_code"],
            "frequencies_compatible": True,
            "shared_frequency": freq_a,
            "can_compute_correlation": can_corr,
            "insufficiency_reason": insufficiency_reason,
            "sample_size": n_aligned,
            "common_start_period": common_non_missing[0]["period_label"] if common_non_missing else None,
            "common_end_period": common_non_missing[-1]["period_label"] if common_non_missing else None,
            "pearson_r": round(pearson_r, 4) if pearson_r is not None else None,
            "pearson_p_value": round(pearson_p, 6) if pearson_p is not None else None,
            "spearman_rho": round(spearman_rho, 4) if spearman_rho is not None else None,
            "spearman_p_value": round(spearman_p, 6) if spearman_p is not None else None,
            "significance_reliable": sig_reliable,
            "significance_note": sig_note,
            "trend_direction": direction,
            "relationship_strength": strength,
            "same_direction_pct": round(100.0 * same_dir / (same_dir + opp_dir), 1)
            if (same_dir + opp_dir) > 0
            else None,
            "lagged_correlations": lagged_corrs,
            "rolling_window_size": rolling_win,
            "rolling_correlations": rolling_pts,
            "rolling_insufficiency_reason": rolling_reason,
            "index_methodology_note": index_note,
            "causality_disclaimer": RELATIONSHIP_CAUSALITY_DISCLAIMER,
            "aligned_points": raw_timeline,
            "historical_spotlights": spotlights,
            "interpretation": {
                "observed_facts": observed_facts,
                "possible_mechanisms": mechanisms,
                "causal_evidence_required": evidence_gaps,
                "summary_a": summary_a,
                "summary_b": summary_b,
                "co_movement_summary": co_movement_summary,
                "divergence_summary": divergence_summary,
                "unusual_periods": unusual_periods,
                "interpretation_limitations": list(limitations),
            },
            "limitations": limitations,
        }

    @staticmethod
    def _empty_or_blocked_result(
        *,
        status: str,
        region_code: str,
        region_name: str,
        meta_a: Dict[str, Any],
        meta_b: Dict[str, Any],
        limitations: List[str],
        insufficiency_reason: str,
    ) -> Dict[str, Any]:
        return {
            "status": status,
            "region_code": region_code,
            "region_name": region_name,
            "indicator_a": meta_a,
            "indicator_b": meta_b,
            "units_differ": meta_a["unit_code"] != meta_b["unit_code"],
            "frequencies_compatible": False if status == "INCOMPATIBLE_FREQUENCIES" else True,
            "shared_frequency": None if status == "INCOMPATIBLE_FREQUENCIES" else meta_a["freq_code"],
            "can_compute_correlation": False,
            "insufficiency_reason": insufficiency_reason,
            "sample_size": 0,
            "common_start_period": None,
            "common_end_period": None,
            "pearson_r": None,
            "pearson_p_value": None,
            "spearman_rho": None,
            "spearman_p_value": None,
            "significance_reliable": False,
            "significance_note": "Statistical significance is unavailable for blocked or empty comparisons.",
            "trend_direction": "unavailable",
            "relationship_strength": "insufficient_data",
            "same_direction_pct": None,
            "lagged_correlations": [],
            "rolling_window_size": None,
            "rolling_correlations": [],
            "rolling_insufficiency_reason": insufficiency_reason,
            "index_methodology_note": insufficiency_reason,
            "causality_disclaimer": RELATIONSHIP_CAUSALITY_DISCLAIMER,
            "aligned_points": [],
            "historical_spotlights": [],
            "interpretation": {
                "observed_facts": [insufficiency_reason],
                "possible_mechanisms": [],
                "causal_evidence_required": [
                    "Verified overlapping observations across compatible frequencies in Core PostgreSQL."
                ],
                "summary_a": f"{meta_a['short_label']} ({meta_a['frequency_name']} • {meta_a['unit_symbol']}) availability in {region_name}: {meta_a['availability_status']}.",
                "summary_b": f"{meta_b['short_label']} ({meta_b['frequency_name']} • {meta_b['unit_symbol']}) availability in {region_name}: {meta_b['availability_status']}.",
                "co_movement_summary": insufficiency_reason,
                "divergence_summary": insufficiency_reason,
                "unusual_periods": [],
                "interpretation_limitations": list(limitations),
            },
            "limitations": limitations,
        }
