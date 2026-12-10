"""Phase 6.2 Economic Indicator Analytics Engine using compatible canonical observations."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import logging
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.db.models.analytics_layer import AnalyticsIndicatorSnapshot
from app.db.models.core_metadata import (
    DatasetRegistry,
    DataSourceInstitution,
    DataVintage,
    EconomicIndicator,
    FrequencyDefinition,
    GeographicRegion,
    MethodologyVersion,
    UnitAndCurrency,
)
from app.db.models.core_observations import EconomicObservation

logger = logging.getLogger("economic_pulse.analytics_engine")

_QUANT_8 = Decimal("0.00000001")
_QUANT_4 = Decimal("0.0001")


class IncompatibleSeriesError(ValueError):
    """Raised when a calculation attempts to mix incompatible frequencies, units, or base years."""


@dataclass(frozen=True)
class DerivedObservationPoint:
    observation_id: uuid.UUID
    reference_period_label: str
    period_start_date: date
    period_end_date: date
    original_value: Optional[Decimal]
    original_unit_code: str
    normalized_value: Optional[Decimal]
    normalized_unit_code: str
    is_missing: bool
    is_outlier_flagged: bool
    is_ytd_cumulative: bool
    validation_status: str
    data_status: str
    vintage_tag: str
    vintage_date: date
    revision_status: str
    yoy_abs_change: Optional[Decimal] = None
    yoy_pct_change: Optional[Decimal] = None
    yoy_base_observation_id: Optional[uuid.UUID] = None
    qoq_abs_change: Optional[Decimal] = None
    qoq_pct_change: Optional[Decimal] = None
    qoq_base_observation_id: Optional[uuid.UUID] = None
    derivation_note: Optional[str] = None


@dataclass(frozen=True)
class IndicatorSeriesSegment:
    indicator_code: str
    indicator_title: str
    domain_category: str
    region_code: str
    region_name: str
    freq_code: str
    frequency_name: str
    methodology_code: str
    base_year: Optional[str]
    price_basis: str
    calendar_system: str
    institution_code: str
    institution_name: str
    dataset_code: str
    canonical_unit_code: str
    canonical_unit_symbol: str
    latest_observation: Optional[DerivedObservationPoint]
    points: Tuple[DerivedObservationPoint, ...]
    missing_period_count: int
    coverage_start: Optional[date]
    coverage_end: Optional[date]
    limitations: Tuple[str, ...] = field(default_factory=tuple)


@dataclass(frozen=True)
class SnapshotRefreshSummary:
    snapshots_upserted: int
    segments_evaluated: int
    skipped_missing_only: int


class EconomicAnalyticsEngine:
    """
    Reproducible, methodology-isolated indicator calculation service.

    Guarantees:
      - Never computes YoY/QoQ growth across different methodology_id or frequency_id values.
      - Never computes growth across skipped/missing intermediate periods or YTD cumulative flows.
      - Never silently replaces NULL missing observations with zero.
    """

    @staticmethod
    def _is_expected_step(prev_start: date, curr_start: date, freq_code: str, step_count: int = 1) -> bool:
        """Check whether curr_start represents exact expected chronological step from prev_start."""
        if freq_code == "A":
            return curr_start.year - prev_start.year == step_count
        if freq_code == "Q":
            prev_q_idx = prev_start.year * 4 + ((prev_start.month - 1) // 3)
            curr_q_idx = curr_start.year * 4 + ((curr_start.month - 1) // 3)
            return curr_q_idx - prev_q_idx == step_count
        if freq_code == "M":
            prev_m_idx = prev_start.year * 12 + (prev_start.month - 1)
            curr_m_idx = curr_start.year * 12 + (curr_start.month - 1)
            return curr_m_idx - prev_m_idx == step_count
        return False

    @staticmethod
    def _derive_change(
        curr_val: Optional[Decimal],
        prev_val: Optional[Decimal],
        *,
        is_rate_or_index_delta: bool,
    ) -> Tuple[Optional[Decimal], Optional[Decimal], Optional[str]]:
        if curr_val is None or prev_val is None:
            return None, None, "Missing prior or current official value; not interpolated."
        abs_diff = (curr_val - prev_val).quantize(_QUANT_8, rounding=ROUND_HALF_UP)
        if is_rate_or_index_delta:
            # For growth rates / inflation rates, report percentage-point change cleanly without dividing by small rates
            return abs_diff, None, None
        if prev_val == Decimal("0"):
            return abs_diff, None, "Prior period baseline is zero; percentage change undefined."
        pct = (((curr_val - prev_val) / abs(prev_val)) * Decimal("100")).quantize(
            _QUANT_4, rounding=ROUND_HALF_UP
        )
        return abs_diff, pct, None

    @classmethod
    def compute_indicator_series(
        cls,
        db: Session,
        *,
        indicator_code: str,
        region_code: str = "IND",
        methodology_code: Optional[str] = None,
        freq_code: Optional[str] = None,
        start_date: Optional[date] = None,
        end_date: Optional[date] = None,
        as_of_vintage_date: Optional[date] = None,
        include_missing: bool = True,
    ) -> List[IndicatorSeriesSegment]:
        """Return methodology-compatible series segments with reproducible YoY/QoQ calculations."""
        ind = db.execute(
            select(EconomicIndicator)
            .options(
                selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                selectinload(EconomicIndicator.canonical_unit),
            )
            .where(EconomicIndicator.indicator_code == indicator_code)
        ).scalar_one_or_none()
        if ind is None:
            return []

        region = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()
        if region is None:
            return []

        stmt = (
            select(
                EconomicObservation,
                FrequencyDefinition,
                MethodologyVersion,
                DataVintage,
                UnitAndCurrency,
            )
            .join(FrequencyDefinition, FrequencyDefinition.id == EconomicObservation.frequency_id)
            .join(MethodologyVersion, MethodologyVersion.id == EconomicObservation.methodology_id)
            .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
            .join(UnitAndCurrency, UnitAndCurrency.id == EconomicObservation.original_unit_id)
            .where(
                EconomicObservation.indicator_id == ind.id,
                EconomicObservation.region_id == region.id,
            )
        )
        if methodology_code:
            stmt = stmt.where(MethodologyVersion.methodology_code == methodology_code)
        if freq_code:
            stmt = stmt.where(FrequencyDefinition.freq_code == freq_code)
        if start_date:
            stmt = stmt.where(EconomicObservation.period_end_date >= start_date)
        if end_date:
            stmt = stmt.where(EconomicObservation.period_start_date <= end_date)
        if as_of_vintage_date:
            stmt = stmt.where(DataVintage.vintage_date <= as_of_vintage_date)
        else:
            stmt = stmt.where(EconomicObservation.is_latest_for_period.is_(True))

        stmt = stmt.order_by(
            MethodologyVersion.methodology_code.asc(),
            FrequencyDefinition.freq_code.asc(),
            EconomicObservation.period_start_date.asc(),
            DataVintage.vintage_date.desc(),
            DataVintage.created_at.desc(),
        )
        rows = db.execute(stmt).all()
        if not rows:
            return []

        # Deduplicate point-in-time vintage per period when as_of_vintage_date is passed
        grouped: Dict[Tuple[uuid.UUID, uuid.UUID], Dict[str, Any]] = {}
        for obs, freq_obj, meth_obj, vin_obj, orig_unit in rows:
            if not include_missing and obs.is_missing:
                continue
            seg_key = (meth_obj.id, freq_obj.id)
            if seg_key not in grouped:
                grouped[seg_key] = {
                    "freq": freq_obj,
                    "meth": meth_obj,
                    "seen_periods": set(),
                    "items": [],
                }
            p_key = (obs.period_start_date, obs.period_end_date)
            if p_key in grouped[seg_key]["seen_periods"]:
                continue
            grouped[seg_key]["seen_periods"].add(p_key)
            grouped[seg_key]["items"].append((obs, vin_obj, orig_unit))

        segments: List[IndicatorSeriesSegment] = []
        norm_unit_map = {
            u.id: u for u in db.execute(select(UnitAndCurrency)).scalars().all()
        }

        for _seg_key, seg_data in grouped.items():
            freq_obj: FrequencyDefinition = seg_data["freq"]
            meth_obj: MethodologyVersion = seg_data["meth"]
            items = seg_data["items"]

            is_rate = meth_obj.price_basis == "rate_pct"
            yoy_step_map = {"A": 1, "Q": 4, "M": 12}
            yoy_steps = yoy_step_map.get(freq_obj.freq_code)

            derived_points: List[DerivedObservationPoint] = []
            missing_cnt = 0
            limitations: List[str] = []
            if meth_obj.base_year:
                limitations.append(
                    f"Series constrained to base year '{meth_obj.base_year}' ({meth_obj.price_basis}); do not concatenate across methodologies."
                )

            for idx, (obs, vin_obj, orig_unit) in enumerate(items):
                if obs.is_missing:
                    missing_cnt += 1

                norm_unit = norm_unit_map.get(obs.normalized_unit_id, orig_unit)
                curr_calc_val = obs.normalized_value if obs.normalized_value is not None else obs.original_value

                yoy_abs: Optional[Decimal] = None
                yoy_pct: Optional[Decimal] = None
                yoy_base_id: Optional[uuid.UUID] = None
                qoq_abs: Optional[Decimal] = None
                qoq_pct: Optional[Decimal] = None
                qoq_base_id: Optional[uuid.UUID] = None
                notes: List[str] = []

                if obs.is_ytd_cumulative:
                    notes.append("Cumulative YTD flow; standalone period growth not computed.")
                else:
                    # YoY calculation
                    if yoy_steps is not None and not obs.is_missing:
                        # Look backward for compatible contiguous lag matching expected calendar offset
                        yoy_match: Optional[EconomicObservation] = None
                        for back_idx in range(idx - 1, -1, -1):
                            prev_obs = items[back_idx][0]
                            if cls._is_expected_step(
                                prev_obs.period_start_date,
                                obs.period_start_date,
                                freq_obj.freq_code,
                                yoy_steps,
                            ):
                                yoy_match = prev_obs
                                break
                        if yoy_match is not None:
                            prev_val = (
                                yoy_match.normalized_value
                                if yoy_match.normalized_value is not None
                                else yoy_match.original_value
                            )
                            yoy_abs, yoy_pct, note = cls._derive_change(
                                curr_calc_val,
                                prev_val,
                                is_rate_or_index_delta=is_rate,
                            )
                            yoy_base_id = yoy_match.id if not yoy_match.is_missing else None
                            if note:
                                notes.append(note)

                    # QoQ calculation (strictly for quarterly Q contiguous periods)
                    if freq_obj.freq_code == "Q" and idx > 0 and not obs.is_missing:
                        prev_obs = items[idx - 1][0]
                        if cls._is_expected_step(
                            prev_obs.period_start_date, obs.period_start_date, "Q", 1
                        ):
                            prev_val = (
                                prev_obs.normalized_value
                                if prev_obs.normalized_value is not None
                                else prev_obs.original_value
                            )
                            qoq_abs, qoq_pct, q_note = cls._derive_change(
                                curr_calc_val,
                                prev_val,
                                is_rate_or_index_delta=is_rate,
                            )
                            qoq_base_id = prev_obs.id if not prev_obs.is_missing else None
                            if q_note:
                                notes.append(q_note)

                derived_points.append(
                    DerivedObservationPoint(
                        observation_id=obs.id,
                        reference_period_label=obs.reference_period_label,
                        period_start_date=obs.period_start_date,
                        period_end_date=obs.period_end_date,
                        original_value=obs.original_value,
                        original_unit_code=orig_unit.unit_code,
                        normalized_value=obs.normalized_value,
                        normalized_unit_code=norm_unit.unit_code,
                        is_missing=obs.is_missing,
                        is_outlier_flagged=obs.is_outlier_flagged,
                        is_ytd_cumulative=obs.is_ytd_cumulative,
                        validation_status=obs.validation_status,
                        data_status=obs.data_status,
                        vintage_tag=vin_obj.vintage_tag,
                        vintage_date=vin_obj.vintage_date,
                        revision_status=vin_obj.revision_status,
                        yoy_abs_change=yoy_abs,
                        yoy_pct_change=yoy_pct,
                        yoy_base_observation_id=yoy_base_id,
                        qoq_abs_change=qoq_abs,
                        qoq_pct_change=qoq_pct,
                        qoq_base_observation_id=qoq_base_id,
                        derivation_note="; ".join(notes) if notes else None,
                    )
                )

            non_missing = [pt for pt in derived_points if not pt.is_missing]
            latest_pt = non_missing[-1] if non_missing else (derived_points[-1] if derived_points else None)
            if missing_cnt > 0:
                limitations.append(
                    f"{missing_cnt} official missing period(s) preserved as NULL without interpolation."
                )

            ds = ind.primary_dataset
            inst = ds.institution
            segments.append(
                IndicatorSeriesSegment(
                    indicator_code=ind.indicator_code,
                    indicator_title=ind.title,
                    domain_category=ind.domain_category,
                    region_code=region.region_code,
                    region_name=region.name,
                    freq_code=freq_obj.freq_code,
                    frequency_name=freq_obj.name,
                    methodology_code=meth_obj.methodology_code,
                    base_year=meth_obj.base_year,
                    price_basis=meth_obj.price_basis,
                    calendar_system=meth_obj.calendar_system,
                    institution_code=inst.code,
                    institution_name=inst.name,
                    dataset_code=ds.dataset_code,
                    canonical_unit_code=ind.canonical_unit.unit_code,
                    canonical_unit_symbol=ind.canonical_unit.display_symbol,
                    latest_observation=latest_pt,
                    points=tuple(derived_points),
                    missing_period_count=missing_cnt,
                    coverage_start=derived_points[0].period_start_date if derived_points else None,
                    coverage_end=derived_points[-1].period_end_date if derived_points else None,
                    limitations=tuple(limitations),
                )
            )

        return segments

    @classmethod
    def refresh_indicator_snapshots(
        cls,
        db: Session,
        *,
        commit: bool = True,
    ) -> SnapshotRefreshSummary:
        """Compute and persist reproducible snapshots into analytics.analytics_indicator_snapshots."""
        pairs = db.execute(
            select(
                EconomicIndicator.indicator_code,
                GeographicRegion.region_code,
                MethodologyVersion.methodology_code,
                EconomicObservation.indicator_id,
                EconomicObservation.region_id,
                EconomicObservation.methodology_id,
            )
            .join(EconomicIndicator, EconomicIndicator.id == EconomicObservation.indicator_id)
            .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
            .join(MethodologyVersion, MethodologyVersion.id == EconomicObservation.methodology_id)
            .where(EconomicObservation.is_latest_for_period.is_(True))
            .distinct()
        ).all()

        upserted = 0
        skipped_missing = 0
        now_utc = datetime.now(timezone.utc)

        for ind_code, reg_code, meth_code, ind_id, reg_id, meth_id in pairs:
            segments = cls.compute_indicator_series(
                db,
                indicator_code=ind_code,
                region_code=reg_code,
                methodology_code=meth_code,
            )
            if not segments:
                continue
            seg = segments[0]
            non_missing_pts = [p for p in seg.points if not p.is_missing]
            if not non_missing_pts:
                skipped_missing += 1
                continue

            latest_pt = non_missing_pts[-1]
            latest_val = (
                latest_pt.normalized_value
                if latest_pt.normalized_value is not None
                else latest_pt.original_value
            )
            yoy_delta_val = (
                latest_pt.yoy_abs_change
                if seg.price_basis == "rate_pct"
                else latest_pt.yoy_pct_change
            )
            qoq_delta_val = (
                latest_pt.qoq_abs_change
                if seg.price_basis == "rate_pct"
                else latest_pt.qoq_pct_change
            )

            sparkline = [
                {
                    "period": pt.reference_period_label,
                    "period_start_date": pt.period_start_date.isoformat(),
                    "observation_id": str(pt.observation_id),
                    "value": (
                        float(pt.normalized_value)
                        if pt.normalized_value is not None
                        else (float(pt.original_value) if pt.original_value is not None else None)
                    ),
                    "is_missing": pt.is_missing,
                    "yoy_pct": float(pt.yoy_pct_change) if pt.yoy_pct_change is not None else None,
                    "yoy_pp": float(pt.yoy_abs_change) if seg.price_basis == "rate_pct" and pt.yoy_abs_change is not None else None,
                    "vintage_tag": pt.vintage_tag,
                }
                for pt in seg.points
            ]

            existing = db.execute(
                select(AnalyticsIndicatorSnapshot).where(
                    AnalyticsIndicatorSnapshot.indicator_id == ind_id,
                    AnalyticsIndicatorSnapshot.region_id == reg_id,
                    AnalyticsIndicatorSnapshot.methodology_id == meth_id,
                )
            ).scalar_one_or_none()

            if existing is None:
                db.add(
                    AnalyticsIndicatorSnapshot(
                        indicator_id=ind_id,
                        region_id=reg_id,
                        methodology_id=meth_id,
                        latest_observation_id=latest_pt.observation_id,
                        latest_value=latest_val,
                        yoy_delta=yoy_delta_val,
                        qoq_delta=qoq_delta_val,
                        sparkline_json=sparkline,
                        updated_at=now_utc,
                    )
                )
            else:
                existing.latest_observation_id = latest_pt.observation_id
                existing.latest_value = latest_val
                existing.yoy_delta = yoy_delta_val
                existing.qoq_delta = qoq_delta_val
                existing.sparkline_json = sparkline
                existing.updated_at = now_utc
            upserted += 1

        if commit:
            db.commit()
        else:
            db.flush()

        logger.info(
            "Refreshed analytics_indicator_snapshots: upserted=%d segments=%d skipped_missing=%d",
            upserted,
            len(pairs),
            skipped_missing,
        )
        return SnapshotRefreshSummary(
            snapshots_upserted=upserted,
            segments_evaluated=len(pairs),
            skipped_missing_only=skipped_missing,
        )

    @classmethod
    def compute_data_coverage(
        cls,
        db: Session,
        *,
        region_code: Optional[str] = "IND",
        indicator_code: Optional[str] = None,
    ) -> List[Dict[str, Any]]:
        """Compute Phase 8.2 coverage diagnostics without mixing incompatible methodologies."""
        from app.db.models.staging_dq import StagingObservation

        q = (
            select(EconomicIndicator)
            .options(
                selectinload(EconomicIndicator.primary_dataset).selectinload(DatasetRegistry.institution),
                selectinload(EconomicIndicator.canonical_frequency),
                selectinload(EconomicIndicator.canonical_unit),
            )
            .where(EconomicIndicator.is_public.is_(True))
            .order_by(EconomicIndicator.priority_tier.asc(), EconomicIndicator.indicator_code.asc())
        )
        if indicator_code:
            q = q.where(EconomicIndicator.indicator_code == indicator_code)
        indicators = db.execute(q).scalars().all()

        reg_target = region_code or "IND"
        quarantined_rows = db.execute(
            select(StagingObservation).where(
                StagingObservation.region_code == reg_target,
                StagingObservation.dq_state == "QUARANTINED",
            )
        ).scalars().all()
        quarantined_by_ind: Dict[str, List[str]] = {}
        for q_row in quarantined_rows:
            quarantined_by_ind.setdefault(q_row.indicator_code, []).append(
                q_row.reference_period_label
            )

        vintage_rows = db.execute(
            select(
                EconomicIndicator.indicator_code,
                GeographicRegion.region_code,
                DataVintage.vintage_tag,
                DataVintage.vintage_date,
                DataVintage.revision_status,
            )
            .join(EconomicObservation, EconomicObservation.indicator_id == EconomicIndicator.id)
            .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
            .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
            .where(GeographicRegion.region_code == reg_target)
            .distinct()
        ).all()
        vintages_by_ind: Dict[str, List[Tuple[str, date, str]]] = {}
        for i_c, _r_c, v_tag, v_date, rev_st in vintage_rows:
            vintages_by_ind.setdefault(i_c, []).append((v_tag, v_date, rev_st))

        items: List[Dict[str, Any]] = []
        for ind in indicators:
            segs = cls.compute_indicator_series(
                db, indicator_code=ind.indicator_code, region_code=reg_target
            )
            ds = ind.primary_dataset
            inst = ds.institution
            q_periods = sorted(set(quarantined_by_ind.get(ind.indicator_code, [])))
            v_list = sorted(vintages_by_ind.get(ind.indicator_code, []), key=lambda x: x[1], reverse=True)

            if not segs:
                items.append(
                    {
                        "indicator_code": ind.indicator_code,
                        "indicator_title": ind.title,
                        "domain_category": ind.domain_category,
                        "region_code": reg_target,
                        "region_name": reg_target,
                        "frequency_code": ind.canonical_frequency.freq_code,
                        "first_period": None,
                        "latest_period": None,
                        "observation_count": 0,
                        "missing_period_count": 0,
                        "missing_periods": [],
                        "quarantined_count": len(q_periods),
                        "quarantined_periods": q_periods,
                        "institution_code": inst.code,
                        "dataset_code": ds.dataset_code,
                        "methodology_code": None,
                        "base_year": None,
                        "price_basis": None,
                        "latest_vintage_tag": None,
                        "latest_vintage_date": None,
                        "vintage_count": 0,
                        "coverage_status": "AWAITING_OFFICIAL_DATA",
                    }
                )
                continue

            for seg in segs:
                non_missing = [p for p in seg.points if not p.is_missing]
                missing_labels = [p.reference_period_label for p in seg.points if p.is_missing]
                latest_pt = seg.latest_observation
                items.append(
                    {
                        "indicator_code": seg.indicator_code,
                        "indicator_title": seg.indicator_title,
                        "domain_category": seg.domain_category,
                        "region_code": seg.region_code,
                        "region_name": seg.region_name,
                        "frequency_code": seg.freq_code,
                        "first_period": seg.points[0].reference_period_label if seg.points else None,
                        "latest_period": non_missing[-1].reference_period_label if non_missing else None,
                        "observation_count": len(non_missing),
                        "missing_period_count": len(missing_labels),
                        "missing_periods": missing_labels,
                        "quarantined_count": len(q_periods),
                        "quarantined_periods": q_periods,
                        "institution_code": seg.institution_code,
                        "dataset_code": seg.dataset_code,
                        "methodology_code": seg.methodology_code,
                        "base_year": seg.base_year,
                        "price_basis": seg.price_basis,
                        "latest_vintage_tag": latest_pt.vintage_tag if latest_pt else (v_list[0][0] if v_list else None),
                        "latest_vintage_date": latest_pt.vintage_date if latest_pt else (v_list[0][1] if v_list else None),
                        "vintage_count": len(v_list) or 1,
                        "coverage_status": "AVAILABLE" if non_missing else "MISSING_VALUES_ONLY",
                    }
                )
        return items

    @classmethod
    def compare_indicator_vintages(
        cls,
        db: Session,
        *,
        indicator_code: str,
        region_code: str = "IND",
    ) -> Dict[str, Any]:
        """Compare all preserved historical data vintages for an indicator without overwriting."""
        ind = db.execute(
            select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
        ).scalar_one_or_none()
        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()
        if ind is None or reg is None:
            return {
                "indicator_code": indicator_code,
                "region_code": region_code,
                "vintages": [],
                "revisions_detected": [],
                "note": "Indicator or region not found.",
            }

        rows = db.execute(
            select(EconomicObservation, DataVintage, MethodologyVersion)
            .join(DataVintage, DataVintage.id == EconomicObservation.vintage_id)
            .join(MethodologyVersion, MethodologyVersion.id == EconomicObservation.methodology_id)
            .where(
                EconomicObservation.indicator_id == ind.id,
                EconomicObservation.region_id == reg.id,
            )
            .order_by(DataVintage.vintage_date.asc(), EconomicObservation.period_start_date.asc())
        ).all()

        vintage_buckets: Dict[str, Dict[str, Any]] = {}
        by_period_meth: Dict[Tuple[str, str], List[Tuple[str, date, Optional[float]]]] = {}
        for obs, vin, meth in rows:
            b = vintage_buckets.setdefault(
                vin.vintage_tag,
                {
                    "vintage_tag": vin.vintage_tag,
                    "vintage_date": vin.vintage_date.isoformat(),
                    "revision_status": vin.revision_status,
                    "methodology_code": meth.methodology_code,
                    "base_year": meth.base_year,
                    "observation_count": 0,
                    "latest_period": None,
                },
            )
            b["observation_count"] += 1
            b["latest_period"] = obs.reference_period_label
            val = float(obs.normalized_value) if obs.normalized_value is not None else (
                float(obs.original_value) if obs.original_value is not None else None
            )
            by_period_meth.setdefault((meth.methodology_code, obs.reference_period_label), []).append(
                (vin.vintage_tag, vin.vintage_date, val)
            )

        revisions: List[Dict[str, Any]] = []
        for (meth_code, period_lbl), entries in sorted(by_period_meth.items()):
            distinct_vals = {round(e[2], 8) if e[2] is not None else None for e in entries}
            if len(distinct_vals) > 1:
                revisions.append(
                    {
                        "methodology_code": meth_code,
                        "period": period_lbl,
                        "history": [
                            {"vintage_tag": e[0], "vintage_date": e[1].isoformat(), "value": e[2]}
                            for e in entries
                        ],
                    }
                )

        return {
            "indicator_code": indicator_code,
            "region_code": region_code,
            "vintages": list(vintage_buckets.values()),
            "revisions_detected": revisions,
            "note": (
                f"{len(revisions)} historical period revision(s) across {len(vintage_buckets)} preserved vintage(s)."
                if revisions
                else f"All values consistent across {len(vintage_buckets)} preserved vintage(s); no historical revision deltas."
            ),
        }
