"""Phase 7.2 Leakage-Free Economic Dataset Engineering & Suitability Assessment."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timezone
import hashlib
import json
import math
from statistics import mean, pstdev
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.db.models.core_metadata import (
    DataVintage,
    EconomicIndicator,
    GeographicRegion,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.ml_layer import TrainingDatasetSnapshot
from app.db.models.staging_dq import StagingObservation
from app.services.analytics_engine_service import (
    DerivedObservationPoint,
    EconomicAnalyticsEngine,
    IndicatorSeriesSegment,
)

MIN_STATISTICAL_BASELINE_OBS = 8
MIN_COMPLEX_ML_OBS = 20


@dataclass(frozen=True)
class EngineeredSample:
    observation_id: uuid.UUID
    period_start_date: date
    period_end_date: date
    reference_period_label: str
    target_y: float
    features: Dict[str, float]


@dataclass(frozen=True)
class DatasetSuitabilityAssessment:
    indicator_code: str
    indicator_title: str
    region_code: str
    region_name: str
    frequency_code: str
    methodology_code: Optional[str]
    base_year: Optional[str]
    price_basis: Optional[str]
    unit_code: str
    total_periods: int
    usable_observations: int
    missing_periods: int
    quarantined_periods: int
    revision_vintages_count: int
    structural_breaks: List[str]
    baseline_suitable: bool
    complex_ml_suitable: bool
    suitability_status: str  # "SUITABLE_FOR_ML" | "SUITABLE_BASELINE_ONLY" | "INSUFFICIENT_DATA"
    required_observations_note: str


@dataclass(frozen=True)
class PreparedEconomicDataset:
    assessment: DatasetSuitabilityAssessment
    snapshot: Optional[TrainingDatasetSnapshot]
    as_of_vintage_date: date
    latest_vintage_tag: Optional[str]
    feature_names: Tuple[str, ...]
    raw_series: Tuple[Tuple[date, date, str, float, uuid.UUID], ...]
    samples: Tuple[EngineeredSample, ...]
    train_samples: Tuple[EngineeredSample, ...]
    val_samples: Tuple[EngineeredSample, ...]
    test_samples: Tuple[EngineeredSample, ...]


class EconomicDatasetEngineer:
    """Extracts canonical point-in-time series and builds leakage-free ML feature sets."""

    @staticmethod
    def _is_contiguous(prev_d: date, curr_d: date, freq_code: str) -> bool:
        return EconomicAnalyticsEngine._is_expected_step(prev_d, curr_d, freq_code, 1)

    @staticmethod
    def assess_coverage(
        db: Session,
        *,
        indicator_code: str,
        region_code: str = "IND",
        methodology_code: Optional[str] = None,
        as_of_vintage_date: Optional[date] = None,
    ) -> Tuple[Optional[IndicatorSeriesSegment], DatasetSuitabilityAssessment]:
        ind = db.execute(
            select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
        ).scalar_one_or_none()
        reg = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one_or_none()

        if ind is None or reg is None:
            return None, DatasetSuitabilityAssessment(
                indicator_code=indicator_code,
                indicator_title=ind.title if ind else indicator_code,
                region_code=region_code,
                region_name=reg.name if reg else region_code,
                frequency_code="UNKNOWN",
                methodology_code=methodology_code,
                base_year=None,
                price_basis=None,
                unit_code="UNKNOWN",
                total_periods=0,
                usable_observations=0,
                missing_periods=0,
                quarantined_periods=0,
                revision_vintages_count=0,
                structural_breaks=[],
                baseline_suitable=False,
                complex_ml_suitable=False,
                suitability_status="INSUFFICIENT_DATA",
                required_observations_note="Indicator or geographic region is not registered.",
            )

        segs = EconomicAnalyticsEngine.compute_indicator_series(
            db,
            indicator_code=indicator_code,
            region_code=region_code,
            methodology_code=methodology_code,
            as_of_vintage_date=as_of_vintage_date,
            include_missing=True,
        )
        if not segs:
            return None, DatasetSuitabilityAssessment(
                indicator_code=indicator_code,
                indicator_title=ind.title,
                region_code=region_code,
                region_name=reg.name,
                frequency_code=ind.canonical_frequency.freq_code,
                methodology_code=methodology_code,
                base_year=None,
                price_basis=None,
                unit_code=ind.canonical_unit.unit_code,
                total_periods=0,
                usable_observations=0,
                missing_periods=0,
                quarantined_periods=0,
                revision_vintages_count=0,
                structural_breaks=[],
                baseline_suitable=False,
                complex_ml_suitable=False,
                suitability_status="INSUFFICIENT_DATA",
                required_observations_note=(
                    f"Zero verified observations found; minimum {MIN_STATISTICAL_BASELINE_OBS} needed for baselines "
                    f"and {MIN_COMPLEX_ML_OBS}+ for supervised ML models."
                ),
            )

        seg = segs[0]
        non_missing = [p for p in seg.points if not p.is_missing and p.original_value is not None]
        quarantined_rows = db.execute(
            select(StagingObservation).where(
                StagingObservation.indicator_code == indicator_code,
                StagingObservation.region_code == region_code,
                StagingObservation.dq_state == "QUARANTINED",
            )
        ).scalars().all()
        structural_breaks = [
            f"Excluded QUARANTINED point {q.reference_period_label} ({q.parsed_original_value}) awaiting review"
            for q in quarantined_rows
        ]
        # Flag extreme statistical outliers already approved in core
        for pt in non_missing:
            if pt.is_outlier_flagged:
                structural_breaks.append(
                    f"Approved extreme shock at {pt.reference_period_label} ({pt.original_value})"
                )

        rev_vintages_cnt = int(
            db.scalar(
                select(func.count(func.distinct(EconomicObservation.vintage_id))).where(
                    EconomicObservation.indicator_id == ind.id,
                    EconomicObservation.region_id == reg.id,
                )
            )
            or 0
        )

        # Evaluate longest contiguous usable trailing window without missing period jumps
        contiguous_tail: List[DerivedObservationPoint] = []
        for pt in reversed(seg.points):
            if pt.is_missing or pt.original_value is None:
                break
            if contiguous_tail:
                prev_newer = contiguous_tail[-1]
                if not EconomicAnalyticsEngine._is_expected_step(
                    pt.period_start_date, prev_newer.period_start_date, seg.freq_code, 1
                ):
                    break
            contiguous_tail.append(pt)
        contiguous_n = len(contiguous_tail)

        usable_n = len(non_missing)
        baseline_ok = contiguous_n >= MIN_STATISTICAL_BASELINE_OBS
        complex_ml_ok = contiguous_n >= MIN_COMPLEX_ML_OBS

        if complex_ml_ok:
            status_str = "SUITABLE_FOR_ML"
            req_note = f"{contiguous_n} contiguous compatible {seg.freq_code} observations satisfy both statistical and supervised ML training."
        elif baseline_ok:
            status_str = "SUITABLE_BASELINE_ONLY"
            req_note = (
                f"{contiguous_n} contiguous compatible {seg.freq_code} observations support simple statistical baselines only; "
                f"complex ML (Random Forest / Gradient Boosting) requires >= {MIN_COMPLEX_ML_OBS} contiguous periods "
                f"(status for ML: INSUFFICIENT_DATA)."
            )
        else:
            status_str = "INSUFFICIENT_DATA"
            reasons = []
            if contiguous_n < usable_n:
                reasons.append(f"trailing contiguous block is only {contiguous_n} periods due to missing/quarantined gaps")
            else:
                reasons.append(f"only {contiguous_n} usable periods available")
            req_note = (
                f"Insufficient historical coverage ({'; '.join(reasons)}): require >= {MIN_STATISTICAL_BASELINE_OBS} "
                f"contiguous observations for baselines and >= {MIN_COMPLEX_ML_OBS} for supervised ML."
            )

        return seg, DatasetSuitabilityAssessment(
            indicator_code=indicator_code,
            indicator_title=seg.indicator_title,
            region_code=region_code,
            region_name=seg.region_name,
            frequency_code=seg.freq_code,
            methodology_code=seg.methodology_code,
            base_year=seg.base_year,
            price_basis=seg.price_basis,
            unit_code=seg.canonical_unit_code,
            total_periods=len(seg.points),
            usable_observations=usable_n,
            missing_periods=seg.missing_period_count,
            quarantined_periods=len(quarantined_rows),
            revision_vintages_count=rev_vintages_cnt,
            structural_breaks=structural_breaks,
            baseline_suitable=baseline_ok,
            complex_ml_suitable=complex_ml_ok,
            suitability_status=status_str,
            required_observations_note=req_note,
        )

    @classmethod
    def prepare_dataset(
        cls,
        db: Session,
        *,
        indicator_code: str,
        region_code: str = "IND",
        methodology_code: Optional[str] = None,
        as_of_vintage_date: Optional[date] = None,
        persist_snapshot: bool = True,
    ) -> PreparedEconomicDataset:
        """
        Build chronological lag/rolling/trend/seasonal features using strictly causal lookbacks.
        Never leaks future rows and never imputes missing official values with zero.
        """
        cutoff = as_of_vintage_date or datetime.now(timezone.utc).date()
        seg, assessment = cls.assess_coverage(
            db,
            indicator_code=indicator_code,
            region_code=region_code,
            methodology_code=methodology_code,
            as_of_vintage_date=cutoff,
        )
        if seg is None:
            return PreparedEconomicDataset(
                assessment=assessment,
                snapshot=None,
                as_of_vintage_date=cutoff,
                latest_vintage_tag=None,
                feature_names=(),
                raw_series=(),
                samples=(),
                train_samples=(),
                val_samples=(),
                test_samples=(),
            )

        non_missing = [
            pt for pt in seg.points if not pt.is_missing and pt.original_value is not None
        ]
        # Prefer normalized_value if available consistently, otherwise original_value
        use_norm = all(pt.normalized_value is not None for pt in non_missing)
        raw_series_tuples = tuple(
            (
                pt.period_start_date,
                pt.period_end_date,
                pt.reference_period_label,
                float(pt.normalized_value if use_norm and pt.normalized_value is not None else pt.original_value),
                pt.observation_id,
            )
            for pt in non_missing
        )
        latest_vintage_tag = non_missing[-1].vintage_tag if non_missing else None

        is_seasonal = seg.freq_code in {"Q", "M"}
        base_feature_names = [
            "lag_1",
            "lag_2",
            "rolling_mean_3",
            "rolling_std_3",
            "delta_1",
            "trend_idx",
        ]
        if is_seasonal:
            base_feature_names.extend(["season_sin", "season_cos"])

        # Strict causal lag engineering: require 3 prior contiguous observations [idx-3, idx-2, idx-1]
        samples: List[EngineeredSample] = []
        for idx in range(3, len(non_missing)):
            curr = non_missing[idx]
            p1 = non_missing[idx - 1]
            p2 = non_missing[idx - 2]
            p3 = non_missing[idx - 3]
            if not (
                cls._is_contiguous(p3.period_start_date, p2.period_start_date, seg.freq_code)
                and cls._is_contiguous(p2.period_start_date, p1.period_start_date, seg.freq_code)
                and cls._is_contiguous(p1.period_start_date, curr.period_start_date, seg.freq_code)
            ):
                # Do NOT interpolate across missing periods
                continue

            v_curr = raw_series_tuples[idx][3]
            v1 = raw_series_tuples[idx - 1][3]
            v2 = raw_series_tuples[idx - 2][3]
            v3 = raw_series_tuples[idx - 3][3]

            feats: Dict[str, float] = {
                "lag_1": v1,
                "lag_2": v2,
                "rolling_mean_3": mean([v1, v2, v3]),
                "rolling_std_3": pstdev([v1, v2, v3]),
                "delta_1": v1 - v2,
                "trend_idx": float(idx),
            }
            if is_seasonal:
                period_num = (
                    ((curr.period_start_date.month - 1) // 3) + 1
                    if seg.freq_code == "Q"
                    else curr.period_start_date.month
                )
                period_cycle = 4.0 if seg.freq_code == "Q" else 12.0
                angle = 2.0 * math.pi * (period_num / period_cycle)
                feats["season_sin"] = math.sin(angle)
                feats["season_cos"] = math.cos(angle)

            samples.append(
                EngineeredSample(
                    observation_id=curr.observation_id,
                    period_start_date=curr.period_start_date,
                    period_end_date=curr.period_end_date,
                    reference_period_label=curr.reference_period_label,
                    target_y=v_curr,
                    features=feats,
                )
            )

        # Chronological 70% train / 15% val / 15% test split (never shuffled!)
        n_samp = len(samples)
        if n_samp >= 6:
            n_test = max(1, int(round(n_samp * 0.15)))
            n_val = max(1, int(round(n_samp * 0.15)))
            n_train = max(1, n_samp - n_val - n_test)
            train_s = tuple(samples[:n_train])
            val_s = tuple(samples[n_train : n_train + n_val])
            test_s = tuple(samples[n_train + n_val :])
        else:
            train_s = tuple(samples)
            val_s = ()
            test_s = ()

        snapshot_obj: Optional[TrainingDatasetSnapshot] = None
        if persist_snapshot:
            ind_obj = db.execute(
                select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
            ).scalar_one()
            reg_obj = db.execute(
                select(GeographicRegion).where(GeographicRegion.region_code == region_code)
            ).scalar_one()

            manifest = {
                "indicator_code": indicator_code,
                "region_code": region_code,
                "methodology_code": seg.methodology_code,
                "base_year": seg.base_year,
                "frequency_code": seg.freq_code,
                "as_of_vintage_date": cutoff.isoformat(),
                "latest_vintage_tag": latest_vintage_tag,
                "feature_columns": base_feature_names,
                "suitability_status": assessment.suitability_status,
                "usable_observations": assessment.usable_observations,
                "missing_periods": assessment.missing_periods,
                "quarantined_periods": assessment.quarantined_periods,
                "structural_breaks": assessment.structural_breaks,
                "required_observations_note": assessment.required_observations_note,
                "train_count": len(train_s),
                "val_count": len(val_s),
                "test_count": len(test_s),
                "sample_fingerprint": [
                    {
                        "obs_id": str(s.observation_id),
                        "period": s.reference_period_label,
                        "y": s.target_y,
                    }
                    for s in samples
                ],
            }
            snap_hash = hashlib.sha256(
                json.dumps(manifest, sort_keys=True).encode("utf-8")
            ).hexdigest()
            snapshot_obj = db.execute(
                select(TrainingDatasetSnapshot).where(
                    TrainingDatasetSnapshot.snapshot_sha256 == snap_hash
                )
            ).scalar_one_or_none()
            if snapshot_obj is None:
                snapshot_obj = TrainingDatasetSnapshot(
                    target_indicator_id=ind_obj.id,
                    region_id=reg_obj.id,
                    as_of_vintage_date=cutoff,
                    feature_manifest_json=manifest,
                    imputation_policy="STRICT_NO_FABRICATION_DROP_MISSING",
                    snapshot_sha256=snap_hash,
                    row_count=len(raw_series_tuples),
                )
                db.add(snapshot_obj)
                db.commit()

        return PreparedEconomicDataset(
            assessment=assessment,
            snapshot=snapshot_obj,
            as_of_vintage_date=cutoff,
            latest_vintage_tag=latest_vintage_tag,
            feature_names=tuple(base_feature_names),
            raw_series=raw_series_tuples,
            samples=tuple(samples),
            train_samples=train_s,
            val_samples=val_s,
            test_samples=test_s,
        )
