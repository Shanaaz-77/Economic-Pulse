"""End-to-End ML Training, Backtesting, Forecast Generation & XAI Persistence Pipeline."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
import math
from statistics import mean
from typing import Any, Dict, List, Optional
import uuid

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.ml_layer import (
    ForecastRecord,
    ForecastUncertaintyInterval,
    ModelEvaluation,
    ModelRegistry,
    XaiExplanation,
)
from app.ml.dataset_engineering import EconomicDatasetEngineer, PreparedEconomicDataset
from app.ml.evaluation import BacktestSummary, run_walk_forward_backtest
from app.ml.explainability import compute_model_explanation
from app.ml.forecasters import (
    FORECASTER_REGISTRY,
    BaseEconometricForecaster,
    build_causal_next_features,
)
from app.ml.governance import MlGovernanceService, ModelArtifactStore

_QUANT_8 = Decimal("0.00000001")
_QUANT_4 = Decimal("0.0001")
_QUANT_6 = Decimal("0.000001")


@dataclass(frozen=True)
class TrainingPipelineResult:
    model_id: uuid.UUID
    model_code: str
    version_tag: str
    lifecycle_state: str
    artifact_uri: str
    artifact_sha256: str
    snapshot_id: uuid.UUID
    expanding_backtest: BacktestSummary
    rolling_backtest: BacktestSummary
    forecast_ids: tuple[uuid.UUID, ...]
    xai_explanation_id: Optional[uuid.UUID]


class MlTrainingPipeline:
    """Executes leakage-free training, dual walk-forward evaluation, artifact serialization, forecasts, and XAI."""

    def __init__(self, *, artifact_store: Optional[ModelArtifactStore] = None) -> None:
        self._store = artifact_store or ModelArtifactStore()

    def train_and_evaluate(
        self,
        db: Session,
        *,
        indicator_code: str,
        region_code: str = "IND",
        model_code: str = "STAT_EXP_SMOOTHING",
        version_tag: Optional[str] = None,
        methodology_code: Optional[str] = None,
        as_of_vintage_date: Optional[date] = None,
        horizon_steps: int = 2,
        hyperparameters: Optional[Dict[str, Any]] = None,
    ) -> TrainingPipelineResult:
        if model_code not in FORECASTER_REGISTRY:
            raise AppError(
                code="UNKNOWN_FORECAST_MODEL",
                message=f"Unsupported model_code '{model_code}'. Available: {sorted(FORECASTER_REGISTRY.keys())}",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        forecaster_cls = FORECASTER_REGISTRY[model_code]
        prepared: PreparedEconomicDataset = EconomicDatasetEngineer.prepare_dataset(
            db,
            indicator_code=indicator_code,
            region_code=region_code,
            methodology_code=methodology_code,
            as_of_vintage_date=as_of_vintage_date,
            persist_snapshot=True,
        )

        if prepared.snapshot is None or not prepared.assessment.baseline_suitable:
            raise AppError(
                code="INSUFFICIENT_DATA",
                message=prepared.assessment.required_observations_note,
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details={
                    "suitability_status": prepared.assessment.suitability_status,
                    "usable_observations": prepared.assessment.usable_observations,
                },
            )

        if forecaster_cls.is_complex_ml and not prepared.assessment.complex_ml_suitable:
            raise AppError(
                code="INSUFFICIENT_DATA_FOR_COMPLEX_ML",
                message=prepared.assessment.required_observations_note,
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                details={
                    "model_code": model_code,
                    "suitability_status": prepared.assessment.suitability_status,
                    "usable_observations": prepared.assessment.usable_observations,
                },
            )

        if model_code == "BASELINE_SEASONAL_NAIVE" and prepared.assessment.frequency_code == "A":
            raise AppError(
                code="UNSUPPORTED_SEASONALITY_FREQUENCY",
                message="Seasonal Naive requires sub-annual frequency (Q or M); annual series have no intra-year seasonality.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )

        ind_obj = db.execute(
            select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
        ).scalar_one()
        reg_obj = db.execute(
            select(GeographicRegion).where(GeographicRegion.region_code == region_code)
        ).scalar_one()

        resolved_ver = version_tag or f"v{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}_{uuid.uuid4().hex[:6]}"
        reg_model_code = f"{model_code}__{indicator_code}__{region_code}"[:80]

        limitations = [
            "Forecasts are model estimates derived from historical series; never treat them as official observations.",
            "Prediction intervals reflect historical residual dispersion under stationarity assumptions, not guarantees.",
        ]
        if prepared.assessment.structural_breaks:
            limitations.extend(prepared.assessment.structural_breaks)

        model = MlGovernanceService.register_model(
            db,
            model_code=reg_model_code,
            version_tag=resolved_ver[:48],
            model_family=forecaster_cls.model_family,
            model_name=forecaster_cls.model_name,
            target_indicator_id=ind_obj.id,
            training_snapshot_id=prepared.snapshot.id,
            hyperparameters=hyperparameters,
            feature_list=list(prepared.feature_names),
            training_period_start=prepared.raw_series[0][0].isoformat(),
            training_period_end=prepared.raw_series[-1][1].isoformat(),
            training_data_vintage=prepared.latest_vintage_tag or prepared.as_of_vintage_date.isoformat(),
            limitations=limitations,
        )

        MlGovernanceService.transition_state(db, model=model, next_state="TRAINING")

        # Run dual walk-forward validation (h=1 across expanding and rolling windows)
        expanding_bt = run_walk_forward_backtest(
            forecaster_cls=forecaster_cls,
            params=hyperparameters,
            prepared=prepared,
            validation_scheme="expanding_window",
            horizon_steps=1,
        )
        rolling_bt = run_walk_forward_backtest(
            forecaster_cls=forecaster_cls,
            params=hyperparameters,
            prepared=prepared,
            validation_scheme="rolling_window",
            rolling_window_size=max(6, len(prepared.raw_series) // 2),
            horizon_steps=1,
        )

        for fold in list(expanding_bt.fold_results) + list(rolling_bt.fold_results):
            db.add(
                ModelEvaluation(
                    model_id=model.id,
                    fold_id=fold.fold_id[:48],
                    evaluation_window_start=fold.evaluation_window_start,
                    evaluation_window_end=fold.evaluation_window_end,
                    horizon_steps=fold.horizon_steps,
                    rmse=Decimal(str(round(fold.abs_error, 8))).quantize(_QUANT_8),
                    mae=Decimal(str(round(fold.abs_error, 8))).quantize(_QUANT_8),
                    mape=(
                        Decimal(str(round(abs(fold.error) / abs(fold.actual_value) * 100.0, 6))).quantize(_QUANT_6)
                        if abs(fold.actual_value) >= 1e-3
                        else None
                    ),
                    directional_accuracy=None,
                )
            )

        # Fit final model on complete prepared history (strictly <= as_of_vintage_date)
        all_vals = [r[3] for r in prepared.raw_series]
        all_starts = [r[0] for r in prepared.raw_series]
        all_ends = [r[1] for r in prepared.raw_series]
        all_labels = [r[2] for r in prepared.raw_series]
        all_obs_ids = [r[4] for r in prepared.raw_series]

        final_forecaster: BaseEconometricForecaster = forecaster_cls(params=hyperparameters)
        x_all = [[s.features[fn] for fn in prepared.feature_names] for s in prepared.samples]
        y_all = [s.target_y for s in prepared.samples]
        if final_forecaster.is_complex_ml:
            final_forecaster.fit(
                series_values=all_vals,
                freq_code=prepared.assessment.frequency_code,
                X_train=x_all,
                y_train=y_all,
                feature_names=prepared.feature_names,
            )
        else:
            final_forecaster.fit(
                series_values=all_vals,
                freq_code=prepared.assessment.frequency_code,
            )

        artifact_uri, artifact_sha = self._store.save_artifact(
            model_code=model.model_code,
            version_tag=model.version_tag,
            payload={
                "model_code": model.model_code,
                "version_tag": model.version_tag,
                "snapshot_sha256": prepared.snapshot.snapshot_sha256,
                "forecaster": final_forecaster.to_dict(),
            },
        )
        model.artifact_uri = artifact_uri

        # Generate multi-step forecasts matching series frequency + 80%/95% intervals
        fcast_points = final_forecaster.forecast(
            history_values=all_vals,
            last_start=all_starts[-1],
            last_end=all_ends[-1],
            freq_code=prepared.assessment.frequency_code,
            horizon_steps=horizon_steps,
            feature_names=prepared.feature_names,
        )

        # Residual sigma from expanding backtest (fallback small percentage if sigma==0)
        sigma = expanding_bt.rmse if expanding_bt.rmse > 0 else max(abs(mean(all_vals)) * 0.01, 1e-4)
        forecast_ids: List[uuid.UUID] = []
        first_forecast_id: Optional[uuid.UUID] = None
        for step_idx, (f_start, f_end, _lbl, pt_pred) in enumerate(fcast_points, start=1):
            f_rec = ForecastRecord(
                model_id=model.id,
                target_indicator_id=ind_obj.id,
                region_id=reg_obj.id,
                forecast_reference_start=f_start,
                forecast_reference_end=f_end,
                horizon_step=step_idx,
                point_forecast=Decimal(str(pt_pred)).quantize(_QUANT_8, rounding=ROUND_HALF_UP),
                unit_id=ind_obj.canonical_unit_id,
                data_status="Derived_Model",
            )
            db.add(f_rec)
            db.flush()
            if first_forecast_id is None:
                first_forecast_id = f_rec.id
            forecast_ids.append(f_rec.id)

            step_sigma = sigma * math.sqrt(float(step_idx))
            for conf_pct, z_val in ((80, 1.2816), (95, 1.96)):
                half_w = step_sigma * z_val
                db.add(
                    ForecastUncertaintyInterval(
                        forecast_id=f_rec.id,
                        confidence_level_pct=conf_pct,
                        lower_bound=Decimal(str(pt_pred - half_w)).quantize(_QUANT_8, rounding=ROUND_HALF_UP),
                        upper_bound=Decimal(str(pt_pred + half_w)).quantize(_QUANT_8, rounding=ROUND_HALF_UP),
                    )
                )

        # Generate & persist XAI explanation (for 1-step ahead prediction)
        next_start = fcast_points[0][0]
        next_feat_map = build_causal_next_features(
            all_vals,
            next_start=next_start,
            freq_code=prepared.assessment.frequency_code,
            step_idx=len(all_vals),
            feature_names=prepared.feature_names,
        )
        instance_row = [next_feat_map[fn] for fn in prepared.feature_names]
        xai_res = compute_model_explanation(
            forecaster=final_forecaster,
            feature_names=prepared.feature_names,
            background_X=x_all,
            instance_X=instance_row,
            y_eval=y_all,
            history_labels=all_labels,
            history_values=all_vals,
            history_obs_ids=all_obs_ids,
        )
        xai_id: Optional[uuid.UUID] = None
        if xai_res["supported"] and xai_res["explanation_type"]:
            x_obj = XaiExplanation(
                model_id=model.id,
                forecast_id=first_forecast_id,
                explanation_type=xai_res["explanation_type"],
                base_value=(
                    Decimal(str(xai_res["base_value"])).quantize(_QUANT_8)
                    if xai_res["base_value"] is not None
                    else None
                ),
                attributions_json=xai_res["attributions_json"],
            )
            db.add(x_obj)
            db.flush()
            xai_id = x_obj.id

        eval_summary = {
            "expanding_window": {
                "folds": expanding_bt.folds_evaluated,
                "mae": round(expanding_bt.mae, 6),
                "rmse": round(expanding_bt.rmse, 6),
                "mape": round(expanding_bt.mape, 4) if expanding_bt.mape is not None else None,
                "mape_note": expanding_bt.mape_note,
                "smape": round(expanding_bt.smape, 4),
                "r2": round(expanding_bt.r2, 4) if expanding_bt.r2 is not None else None,
                "directional_accuracy": round(expanding_bt.directional_accuracy, 2)
                if expanding_bt.directional_accuracy is not None
                else None,
                "residual_mean": round(expanding_bt.residual_mean, 6),
                "residual_std": round(expanding_bt.residual_std, 6),
                "max_abs_error": round(expanding_bt.max_abs_error, 6),
                "sample_size_warning": expanding_bt.sample_size_warning,
                "instability_warning": expanding_bt.instability_warning,
            },
            "rolling_window": {
                "folds": rolling_bt.folds_evaluated,
                "mae": round(rolling_bt.mae, 6),
                "rmse": round(rolling_bt.rmse, 6),
                "smape": round(rolling_bt.smape, 4),
            },
        }
        baseline_cmp = {
            "baseline_model": "BASELINE_NAIVE",
            "baseline_mae": round(expanding_bt.baseline_mae, 6),
            "baseline_rmse": round(expanding_bt.baseline_rmse, 6),
            "model_mae": round(expanding_bt.mae, 6),
            "model_rmse": round(expanding_bt.rmse, 6),
            "beats_or_matches_baseline": expanding_bt.beats_or_matches_baseline,
        }
        MlGovernanceService.transition_state(
            db,
            model=model,
            next_state="EVALUATED",
            updates={
                "artifact_sha256": artifact_sha,
                "evaluation_summary": eval_summary,
                "baseline_comparison": baseline_cmp,
                "xai_supported": xai_res["supported"],
                "xai_note": (
                    xai_res["attributions_json"].get("reason")
                    if not xai_res["supported"]
                    else xai_res["attributions_json"].get("method")
                ),
            },
        )
        db.commit()

        return TrainingPipelineResult(
            model_id=model.id,
            model_code=model.model_code,
            version_tag=model.version_tag,
            lifecycle_state="EVALUATED",
            artifact_uri=artifact_uri,
            artifact_sha256=artifact_sha,
            snapshot_id=prepared.snapshot.id,
            expanding_backtest=expanding_bt,
            rolling_backtest=rolling_bt,
            forecast_ids=tuple(forecast_ids),
            xai_explanation_id=xai_id,
        )
