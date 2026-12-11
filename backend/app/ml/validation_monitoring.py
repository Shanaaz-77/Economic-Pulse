"""Phase 8.4 ML Model Validation Framework, Approval Readiness & Drift Monitoring."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone
import math
from statistics import mean, pstdev
from typing import Any, Dict, List, Optional
import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.db.models.audit import AuditEvent
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.ml_layer import (
    ForecastRecord,
    ModelEvaluation,
    ModelRegistry,
    TrainingDatasetSnapshot,
)
from app.ml.governance import MlGovernanceService
from app.services.analytics_engine_service import EconomicAnalyticsEngine


@dataclass(frozen=True)
class ModelValidationReport:
    model_id: uuid.UUID
    model_code: str
    model_name: str
    version_tag: str
    model_family: str
    lifecycle_state: str
    target_indicator_code: str
    region_code: str
    folds_total: int
    expanding_mae: Optional[float]
    rolling_mae: Optional[float]
    expanding_rmse: Optional[float]
    rolling_rmse: Optional[float]
    baseline_mae: Optional[float]
    beats_baseline: bool
    fold_stability_cov: Optional[float]
    residual_mean: Optional[float]
    interval_80_coverage_pct: Optional[float]
    interval_95_coverage_pct: Optional[float]
    early_vs_late_mae_ratio: Optional[float]
    training_period_start: Optional[str]
    training_period_end: Optional[str]
    training_data_vintage: Optional[str]
    latest_core_period: Optional[str]
    latest_core_vintage: Optional[str]
    retraining_eligible: bool
    retraining_reason: Optional[str]
    drift_detected: bool
    drift_z_score: Optional[float]
    drift_note: str
    validation_verdict: str  # "ELIGIBLE_FOR_APPROVAL" | "REVIEW_CAUTION" | "BELOW_BASELINE_REJECT"
    checks: List[Dict[str, Any]]
    limitations: List[str]


class ModelValidationService:
    """Computes objective validation, stability, coverage, retraining, and drift telemetry."""

    @staticmethod
    def _estimate_empirical_interval_coverage(
        fold_errors: List[float],
        half_width: float,
    ) -> Optional[float]:
        if not fold_errors or half_width <= 0:
            return None
        inside = sum(1 for e in fold_errors if e <= half_width)
        return round((inside / len(fold_errors)) * 100.0, 2)

    @classmethod
    def evaluate_model_readiness(
        cls,
        db: Session,
        *,
        model_id: uuid.UUID,
        model_obj: Optional[ModelRegistry] = None,
        ind_cache: Optional[Dict[uuid.UUID, EconomicIndicator]] = None,
        snap_cache: Optional[Dict[uuid.UUID, TrainingDatasetSnapshot]] = None,
        reg_cache: Optional[Dict[uuid.UUID, GeographicRegion]] = None,
        series_cache: Optional[Dict[tuple[str, str], Any]] = None,
    ) -> ModelValidationReport:
        model = model_obj or db.execute(
            select(ModelRegistry)
            .options(selectinload(ModelRegistry.evaluations))
            .where(ModelRegistry.id == model_id)
        ).scalar_one_or_none()
        if model is None:
            raise AppError(
                code="MODEL_NOT_FOUND",
                message=f"Model '{model_id}' not found.",
                status_code=status.HTTP_404_NOT_FOUND,
            )

        if ind_cache is not None and model.target_indicator_id in ind_cache:
            ind = ind_cache[model.target_indicator_id]
        else:
            ind = db.execute(
                select(EconomicIndicator).where(EconomicIndicator.id == model.target_indicator_id)
            ).scalar_one()
            if ind_cache is not None:
                ind_cache[model.target_indicator_id] = ind

        if snap_cache is not None and model.training_snapshot_id in snap_cache:
            snap = snap_cache[model.training_snapshot_id]
        else:
            snap = db.execute(
                select(TrainingDatasetSnapshot).where(
                    TrainingDatasetSnapshot.id == model.training_snapshot_id
                )
            ).scalar_one()
            if snap_cache is not None:
                snap_cache[model.training_snapshot_id] = snap

        if reg_cache is not None and snap.region_id in reg_cache:
            reg = reg_cache[snap.region_id]
        else:
            reg = db.execute(select(GeographicRegion).where(GeographicRegion.id == snap.region_id)).scalar_one()
            if reg_cache is not None:
                reg_cache[snap.region_id] = reg

        gov = MlGovernanceService.get_governance_meta(model)
        eval_summary = gov.get("evaluation_summary") or {}
        base_cmp = gov.get("baseline_comparison") or {}
        exp_summary = eval_summary.get("expanding_window") or eval_summary.get("expanding") or {}
        roll_summary = eval_summary.get("rolling_window") or eval_summary.get("rolling") or {}

        folds = sorted(
            model.evaluations,
            key=lambda e: (e.fold_id, e.evaluation_window_start),
        )
        fold_maes = [float(f.mae) for f in folds if f.mae is not None]
        exp_folds = [float(f.mae) for f in folds if f.fold_id.startswith("expanding") and f.mae is not None]
        if not exp_folds:
            exp_folds = fold_maes

        exp_mae = exp_summary.get("mae")
        if exp_mae is None and exp_folds:
            exp_mae = mean(exp_folds)
        roll_mae = roll_summary.get("mae")
        exp_rmse = exp_summary.get("rmse")
        roll_rmse = roll_summary.get("rmse")
        baseline_mae = base_cmp.get("baseline_mae")
        if baseline_mae is None:
            baseline_mae = base_cmp.get("expanding_baseline_mae")
        beats_baseline = bool(base_cmp.get("beats_or_matches_baseline", False))

        stability_cov: Optional[float] = None
        if len(exp_folds) >= 3 and mean(exp_folds) > 1e-9:
            stability_cov = round(pstdev(exp_folds) / mean(exp_folds), 4)

        early_vs_late: Optional[float] = None
        if len(exp_folds) >= 4:
            half = len(exp_folds) // 2
            early_m = mean(exp_folds[:half])
            late_m = mean(exp_folds[half:])
            if early_m > 1e-9:
                early_vs_late = round(late_m / early_m, 4)

        # Interval coverage evaluated empirically against forecast horizon-1 residual half-widths
        res_std = exp_summary.get("residual_std")
        cov_80: Optional[float] = None
        cov_95: Optional[float] = None
        if isinstance(res_std, (int, float)) and res_std > 0 and exp_folds:
            cov_80 = cls._estimate_empirical_interval_coverage(exp_folds, 1.2816 * float(res_std))
            cov_95 = cls._estimate_empirical_interval_coverage(exp_folds, 1.9600 * float(res_std))
        else:
            f_row = db.execute(
                select(ForecastRecord)
                .options(selectinload(ForecastRecord.uncertainty_intervals))
                .where(ForecastRecord.model_id == model.id, ForecastRecord.horizon_step == 1)
            ).scalars().first()
            if f_row and exp_folds:
                for iv in f_row.uncertainty_intervals:
                    hw = (float(iv.upper_bound) - float(iv.lower_bound)) / 2.0
                    if iv.confidence_level_pct == 80:
                        cov_80 = cls._estimate_empirical_interval_coverage(exp_folds, hw)
                    elif iv.confidence_level_pct == 95:
                        cov_95 = cls._estimate_empirical_interval_coverage(exp_folds, hw)

        # Check live core data for retraining eligibility & distribution drift (using per-call cache)
        s_key = (ind.indicator_code, reg.region_code)
        if series_cache is not None and s_key in series_cache:
            segs = series_cache[s_key]
        else:
            segs = EconomicAnalyticsEngine.compute_indicator_series(
                db, indicator_code=ind.indicator_code, region_code=reg.region_code
            )
            if series_cache is not None:
                series_cache[s_key] = segs
        latest_core_period: Optional[str] = None
        latest_core_vintage: Optional[str] = None
        retraining_eligible = False
        retraining_reason: Optional[str] = None
        drift_detected = False
        drift_z: Optional[float] = None
        drift_note = "Insufficient observations (< 20) to quantify statistical distribution drift."

        if segs:
            pts = [
                p for p in segs[0].points
                if not p.is_missing and (p.normalized_value is not None or p.original_value is not None)
            ]
            if pts:
                latest_pt = pts[-1]
                latest_core_period = latest_pt.reference_period_label
                latest_core_vintage = latest_pt.vintage_tag
                trained_end = gov.get("training_period_end")
                trained_vin = gov.get("training_data_vintage")
                if trained_end and latest_core_period > trained_end:
                    retraining_eligible = True
                    retraining_reason = f"New official period {latest_core_period} exceeds training end {trained_end}."
                elif trained_vin and latest_core_vintage and latest_core_vintage != trained_vin:
                    retraining_eligible = True
                    retraining_reason = f"New official vintage {latest_core_vintage} supersedes {trained_vin}."

                if len(pts) >= 20:
                    vals = [
                        float(p.normalized_value if p.normalized_value is not None else p.original_value)
                        for p in pts
                    ]
                    hist_ref = vals[:-5]
                    recent = vals[-5:]
                    sd = pstdev(hist_ref) if len(hist_ref) > 1 else 0.0
                    if sd > 1e-9:
                        drift_z = round(abs(mean(recent) - mean(hist_ref)) / sd, 3)
                        drift_detected = drift_z >= 2.0
                        drift_note = (
                            f"Recent 5-period mean deviates {drift_z:.2f} SD from historical baseline."
                            if drift_detected
                            else f"Recent 5-period shift within normal dispersion ({drift_z:.2f} SD)."
                        )

        checks: List[Dict[str, Any]] = [
            {
                "check": "walk_forward_folds",
                "passed": len(folds) >= 6,
                "detail": f"{len(folds)} out-of-sample walk-forward fold rows recorded.",
            },
            {
                "check": "beats_naive_baseline",
                "passed": beats_baseline,
                "detail": (
                    f"MAE {exp_mae:.4f} vs Naive {baseline_mae:.4f}"
                    if exp_mae is not None and baseline_mae is not None
                    else "Baseline comparison recorded."
                ),
            },
            {
                "check": "prediction_interval_95_coverage",
                "passed": cov_95 is None or cov_95 >= 75.0,
                "detail": f"Empirical 95% interval coverage: {cov_95}%" if cov_95 is not None else "Coverage unavailable.",
            },
            {
                "check": "training_data_sample_adequacy",
                "passed": snap.row_count >= 10,
                "detail": f"Snapshot contains {snap.row_count} training rows (SHA {snap.snapshot_sha256[:10]}).",
            },
        ]

        if not folds or not beats_baseline:
            verdict = "BELOW_BASELINE_REJECT"
        elif any(not c["passed"] for c in checks) or (early_vs_late is not None and early_vs_late > 2.2):
            verdict = "REVIEW_CAUTION"
        else:
            verdict = "ELIGIBLE_FOR_APPROVAL"

        return ModelValidationReport(
            model_id=model.id,
            model_code=model.model_code,
            model_name=gov.get("model_name", model.model_code),
            version_tag=model.version_tag,
            model_family=model.model_family,
            lifecycle_state=gov.get("lifecycle_state", "REGISTERED"),
            target_indicator_code=ind.indicator_code,
            region_code=reg.region_code,
            folds_total=len(folds),
            expanding_mae=round(exp_mae, 6) if exp_mae is not None else None,
            rolling_mae=round(roll_mae, 6) if roll_mae is not None else None,
            expanding_rmse=round(exp_rmse, 6) if exp_rmse is not None else None,
            rolling_rmse=round(roll_rmse, 6) if roll_rmse is not None else None,
            baseline_mae=round(baseline_mae, 6) if baseline_mae is not None else None,
            beats_baseline=beats_baseline,
            fold_stability_cov=stability_cov,
            residual_mean=round(float(exp_summary.get("residual_mean")), 6)
            if exp_summary.get("residual_mean") is not None
            else None,
            interval_80_coverage_pct=cov_80,
            interval_95_coverage_pct=cov_95,
            early_vs_late_mae_ratio=early_vs_late,
            training_period_start=gov.get("training_period_start"),
            training_period_end=gov.get("training_period_end"),
            training_data_vintage=gov.get("training_data_vintage"),
            latest_core_period=latest_core_period,
            latest_core_vintage=latest_core_vintage,
            retraining_eligible=retraining_eligible,
            retraining_reason=retraining_reason,
            drift_detected=drift_detected,
            drift_z_score=drift_z,
            drift_note=drift_note,
            validation_verdict=verdict,
            checks=checks,
            limitations=list(gov.get("limitations") or []),
        )

    @classmethod
    def get_governance_monitoring(cls, db: Session) -> Dict[str, Any]:
        """Return portfolio-wide model validation, retraining eligibility, drift, and deployment history."""
        models = db.execute(
            select(ModelRegistry)
            .options(selectinload(ModelRegistry.evaluations))
            .order_by(ModelRegistry.created_at.desc())
        ).scalars().all()
        ind_cache: Dict[uuid.UUID, EconomicIndicator] = {
            i.id: i for i in db.execute(select(EconomicIndicator)).scalars().all()
        }
        snap_cache: Dict[uuid.UUID, TrainingDatasetSnapshot] = {
            s.id: s for s in db.execute(select(TrainingDatasetSnapshot)).scalars().all()
        }
        reg_cache: Dict[uuid.UUID, GeographicRegion] = {
            r.id: r for r in db.execute(select(GeographicRegion)).scalars().all()
        }
        series_cache: Dict[tuple[str, str], Any] = {}
        reports = [
            cls.evaluate_model_readiness(
                db,
                model_id=m.id,
                model_obj=m,
                ind_cache=ind_cache,
                snap_cache=snap_cache,
                reg_cache=reg_cache,
                series_cache=series_cache,
            )
            for m in models
        ]

        audit_rows = db.execute(
            select(AuditEvent)
            .where(AuditEvent.action.in_(("ml.model.approve", "ml.model.deploy", "ml.model.retire")))
            .order_by(AuditEvent.created_at.desc())
            .limit(40)
        ).scalars().all()

        history = [
            {
                "id": str(ev.id),
                "action": ev.action,
                "target_id": ev.target_id,
                "actor_email": ev.actor_email,
                "created_at": ev.created_at.isoformat(),
                "metadata": ev.metadata_json,
            }
            for ev in audit_rows
        ]
        return {
            "total_models": len(reports),
            "production_count": sum(1 for r in reports if r.lifecycle_state == "DEPLOYED"),
            "approved_count": sum(1 for r in reports if r.lifecycle_state == "APPROVED"),
            "eligible_candidates_count": sum(
                1 for r in reports if r.lifecycle_state == "EVALUATED" and r.validation_verdict == "ELIGIBLE_FOR_APPROVAL"
            ),
            "retraining_eligible_count": sum(1 for r in reports if r.retraining_eligible),
            "drift_alerts_count": sum(1 for r in reports if r.drift_detected),
            "models": reports,
            "deployment_history": history,
            "checked_at": datetime.now(timezone.utc).isoformat(),
        }
