"""Phase 7.5 Walk-Forward Backtesting, Residual Analysis & Baseline Benchmarking."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date
import math
from statistics import mean, pstdev
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from app.ml.dataset_engineering import PreparedEconomicDataset
from app.ml.forecasters import BaseEconometricForecaster, NaiveForecaster


@dataclass(frozen=True)
class BacktestFoldResult:
    fold_id: str
    origin_period_label: str
    evaluation_window_start: date
    evaluation_window_end: date
    horizon_steps: int
    actual_value: float
    predicted_value: float
    baseline_predicted_value: float
    error: float
    abs_error: float


@dataclass(frozen=True)
class BacktestSummary:
    validation_scheme: str  # "expanding_window" | "rolling_window"
    model_code: str
    folds_evaluated: int
    mae: float
    rmse: float
    mape: Optional[float]
    mape_note: Optional[str]
    smape: float
    r2: Optional[float]
    directional_accuracy: Optional[float]
    residual_mean: float
    residual_std: float
    max_abs_error: float
    baseline_mae: float
    baseline_rmse: float
    beats_or_matches_baseline: bool
    instability_warning: Optional[str]
    sample_size_warning: Optional[str]
    fold_results: Tuple[BacktestFoldResult, ...] = ()


def _compute_regression_metrics(
    actuals: List[float],
    preds: List[float],
    prev_actuals: List[Optional[float]],
) -> Dict[str, Any]:
    n = len(actuals)
    if n == 0:
        return {
            "mae": 0.0,
            "rmse": 0.0,
            "mape": None,
            "mape_note": "Zero folds evaluated.",
            "smape": 0.0,
            "r2": None,
            "directional_accuracy": None,
            "residual_mean": 0.0,
            "residual_std": 0.0,
            "max_abs_error": 0.0,
        }
    errors = [a - p for a, p in zip(actuals, preds)]
    abs_errors = [abs(e) for e in errors]
    mae = mean(abs_errors)
    rmse = math.sqrt(mean([e * e for e in errors]))
    max_abs = max(abs_errors)
    res_mean = mean(errors)
    res_std = pstdev(errors) if n > 1 else 0.0

    # MAPE strictly suppressed if any actual is zero or near-zero (< 1e-3) or spans zero
    if all(abs(a) >= 1e-3 for a in actuals) and not (min(actuals) < 0 < max(actuals)):
        mape: Optional[float] = mean([abs(a - p) / abs(a) * 100.0 for a, p in zip(actuals, preds)])
        mape_note = None
    else:
        mape = None
        mape_note = "MAPE omitted because observations cross or approach zero."

    smape_terms = []
    for a, p in zip(actuals, preds):
        denom = abs(a) + abs(p)
        smape_terms.append(0.0 if denom < 1e-12 else (2.0 * abs(a - p) / denom) * 100.0)
    smape = mean(smape_terms)

    y_bar = mean(actuals)
    ss_tot = sum((a - y_bar) ** 2 for a in actuals)
    ss_res = sum(e * e for e in errors)
    r2 = (1.0 - (ss_res / ss_tot)) if ss_tot > 1e-12 else None

    dir_hits = 0
    dir_total = 0
    for a, p, prev in zip(actuals, preds, prev_actuals):
        if prev is None:
            continue
        dir_total += 1
        if (a - prev) * (p - prev) > 0 or (abs(a - prev) < 1e-9 and abs(p - prev) < 1e-9):
            dir_hits += 1
    dir_acc = (dir_hits / dir_total) * 100.0 if dir_total > 0 else None

    return {
        "mae": mae,
        "rmse": rmse,
        "mape": mape,
        "mape_note": mape_note,
        "smape": smape,
        "r2": r2,
        "directional_accuracy": dir_acc,
        "residual_mean": res_mean,
        "residual_std": res_std,
        "max_abs_error": max_abs,
    }


def run_walk_forward_backtest(
    *,
    forecaster_cls: type[BaseEconometricForecaster],
    params: Optional[Dict[str, Any]],
    prepared: PreparedEconomicDataset,
    validation_scheme: str = "expanding_window",
    min_train_obs: int = 5,
    rolling_window_size: Optional[int] = None,
    horizon_steps: int = 1,
) -> BacktestSummary:
    """
    Execute chronological walk-forward validation across multiple historical forecast origins.
    Strictly prevents future data leakage and benchmarks every model against Naive Persistence.
    """
    raw = prepared.raw_series
    freq_code = prepared.assessment.frequency_code
    feature_names = prepared.feature_names
    n_total = len(raw)

    # Check contiguity and origin bounds
    effective_min = max(min_train_obs, 7 if forecaster_cls.is_complex_ml else 5)
    if n_total < effective_min + horizon_steps:
        raise ValueError(
            f"Insufficient observations ({n_total}) for {forecaster_cls.model_code} walk-forward backtest "
            f"(need >= {effective_min + horizon_steps})."
        )

    folds: List[BacktestFoldResult] = []
    actuals: List[float] = []
    preds: List[float] = []
    base_preds: List[float] = []
    prev_actuals: List[Optional[float]] = []

    sample_by_obs_id = {s.observation_id: s for s in prepared.samples}
    baseline_model = NaiveForecaster()

    for origin_end_idx in range(effective_min, n_total - horizon_steps + 1):
        target_idx = origin_end_idx + horizon_steps - 1
        train_start_idx = (
            max(0, origin_end_idx - (rolling_window_size or effective_min))
            if validation_scheme == "rolling_window"
            else 0
        )
        train_slice = raw[train_start_idx:origin_end_idx]
        train_vals = [r[3] for r in train_slice]
        last_start, last_end, origin_lbl, _last_val, _obs_id = train_slice[-1]
        tgt_start, tgt_end, _tgt_lbl, tgt_val, _tgt_id = raw[target_idx]

        model = forecaster_cls(params=params)
        if model.is_complex_ml:
            train_obs_ids = {r[4] for r in train_slice}
            x_tr: List[List[float]] = []
            y_tr: List[float] = []
            for r in train_slice:
                samp = sample_by_obs_id.get(r[4])
                if samp is not None and r[4] in train_obs_ids:
                    x_tr.append([samp.features[fn] for fn in feature_names])
                    y_tr.append(samp.target_y)
            if len(x_tr) < 4:
                continue
            model.fit(
                series_values=train_vals,
                freq_code=freq_code,
                X_train=x_tr,
                y_train=y_tr,
                feature_names=feature_names,
            )
        else:
            model.fit(series_values=train_vals, freq_code=freq_code)

        fcast_steps = model.forecast(
            history_values=train_vals,
            last_start=last_start,
            last_end=last_end,
            freq_code=freq_code,
            horizon_steps=horizon_steps,
            feature_names=feature_names,
        )
        pred_val = float(fcast_steps[-1][3])

        baseline_model.fit(series_values=train_vals, freq_code=freq_code)
        b_steps = baseline_model.forecast(
            history_values=train_vals,
            last_start=last_start,
            last_end=last_end,
            freq_code=freq_code,
            horizon_steps=horizon_steps,
        )
        b_pred = float(b_steps[-1][3])

        err = tgt_val - pred_val
        actuals.append(tgt_val)
        preds.append(pred_val)
        base_preds.append(b_pred)
        prev_actuals.append(train_vals[-1])
        folds.append(
            BacktestFoldResult(
                fold_id=f"{validation_scheme}_{origin_end_idx}_h{horizon_steps}",
                origin_period_label=origin_lbl,
                evaluation_window_start=tgt_start,
                evaluation_window_end=tgt_end,
                horizon_steps=horizon_steps,
                actual_value=tgt_val,
                predicted_value=pred_val,
                baseline_predicted_value=b_pred,
                error=err,
                abs_error=abs(err),
            )
        )

    m_metrics = _compute_regression_metrics(actuals, preds, prev_actuals)
    b_metrics = _compute_regression_metrics(actuals, base_preds, prev_actuals)

    beats_baseline = m_metrics["mae"] <= (b_metrics["mae"] + 1e-9)
    sample_warning = (
        f"Small backtest sample ({len(folds)} historical origins); metrics carry elevated variance."
        if len(folds) < 8
        else None
    )
    instability_warning = (
        f"Fold absolute error dispersion (max={m_metrics['max_abs_error']:.4f}, std={m_metrics['residual_std']:.4f}) "
        "indicates sensitivity to shock periods or regime shifts."
        if m_metrics["mae"] > 0 and m_metrics["max_abs_error"] > 2.5 * m_metrics["mae"]
        else None
    )

    return BacktestSummary(
        validation_scheme=validation_scheme,
        model_code=forecaster_cls.model_code,
        folds_evaluated=len(folds),
        mae=m_metrics["mae"],
        rmse=m_metrics["rmse"],
        mape=m_metrics["mape"],
        mape_note=m_metrics["mape_note"],
        smape=m_metrics["smape"],
        r2=m_metrics["r2"],
        directional_accuracy=m_metrics["directional_accuracy"],
        residual_mean=m_metrics["residual_mean"],
        residual_std=m_metrics["residual_std"],
        max_abs_error=m_metrics["max_abs_error"],
        baseline_mae=b_metrics["mae"],
        baseline_rmse=b_metrics["rmse"],
        beats_or_matches_baseline=beats_baseline,
        instability_warning=instability_warning,
        sample_size_warning=sample_warning,
        fold_results=tuple(folds),
    )
