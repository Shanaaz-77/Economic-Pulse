"""Phase 7.4 Model Explainability (Exact TreeSHAP, Permutation Importance, Lag Attributions)."""

from __future__ import annotations

import math
import random
from statistics import mean, pstdev
from typing import Any, Dict, List, Optional, Sequence, Tuple
import uuid

from app.ml.forecasters import (
    ArimaOlsForecaster,
    BaseEconometricForecaster,
    ExponentialSmoothingForecaster,
    GradientBoostingEconometricForecaster,
    MovingAverageForecaster,
    RandomForestEconometricForecaster,
    _TreeNode,
    _predict_tree,
)

XAI_CAUSALITY_DISCLAIMER = (
    "SHAP and permutation importances explain how the model mathematically weighed historical input "
    "features; they never prove real-world economic causation."
)


def _exact_tree_interventional_shap(
    tree: _TreeNode,
    instance: List[float],
    background_X: List[List[float]],
    n_features: int,
) -> Tuple[float, List[float]]:
    """
    Compute exact interventional Shapley values over tree splits relative to background_X.
    Uses recursive feature-coalition expectation over tree structure so base + sum(phi) == f(instance).
    """
    if not background_X:
        val = _predict_tree(tree, instance)
        return val, [0.0] * n_features

    # Collect features actually used in this tree (trees have depth <= 3 so active feature set S is <= 7)
    used_feats: List[int] = []

    def _collect(node: Optional[_TreeNode]) -> None:
        if node is None or node.feature_idx is None:
            return
        if node.feature_idx not in used_feats:
            used_feats.append(node.feature_idx)
        _collect(node.left)
        _collect(node.right)

    _collect(tree)
    k = len(used_feats)
    if k == 0:
        return tree.value, [0.0] * n_features

    # Evaluate conditional expectation E[tree(x_S, X_{~S})] for every subset S of used_feats (2^k <= 128)
    subset_vals: Dict[int, float] = {}
    for mask in range(1 << k):
        preds_mask: List[float] = []
        for bg in background_X:
            hybrid = bg[:]
            for bit_i, f_idx in enumerate(used_feats):
                if mask & (1 << bit_i):
                    hybrid[f_idx] = instance[f_idx]
            preds_mask.append(_predict_tree(tree, hybrid))
        subset_vals[mask] = mean(preds_mask)

    base_val = subset_vals[0]
    phi = [0.0] * n_features
    fact_k = math.factorial(k)

    for bit_i, f_idx in enumerate(used_feats):
        bit = 1 << bit_i
        shap_i = 0.0
        for mask in range(1 << k):
            if mask & bit:
                continue
            s_size = mask.bit_count()
            weight = (math.factorial(s_size) * math.factorial(k - s_size - 1)) / fact_k
            shap_i += weight * (subset_vals[mask | bit] - subset_vals[mask])
        phi[f_idx] = shap_i

    return base_val, phi


def compute_model_explanation(
    *,
    forecaster: BaseEconometricForecaster,
    feature_names: Sequence[str],
    background_X: List[List[float]],
    instance_X: Optional[List[float]],
    y_eval: Optional[List[float]] = None,
    history_labels: Sequence[str] = (),
    history_values: Sequence[float] = (),
    history_obs_ids: Sequence[uuid.UUID] = (),
) -> Dict[str, Any]:
    """Generate structured SHAP / Permutation Importance or explicit unsupported explanation metadata."""
    if not forecaster.supports_shap:
        return {
            "supported": False,
            "explanation_type": None,
            "base_value": None,
            "predicted_value": float(history_values[-1]) if history_values else None,
            "attributions_json": {
                "supported": False,
                "reason": (
                    f"Model family '{forecaster.model_family}' uses direct persistence anchors and "
                    "does not support multivariate SHAP feature decomposition."
                ),
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        }

    # Tree-ensemble Exact Shapley + Permutation Importance
    if isinstance(forecaster, (RandomForestEconometricForecaster, GradientBoostingEconometricForecaster)):
        f_names = list(feature_names)
        n_feats = len(f_names)
        if not instance_X or not background_X:
            return {
                "supported": False,
                "explanation_type": None,
                "base_value": None,
                "attributions_json": {
                    "supported": False,
                    "reason": "Insufficient engineered samples to compute SHAP attributions.",
                    "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
                },
            }

        trees = forecaster._ensure_trees()
        total_phi = [0.0] * n_feats
        if isinstance(forecaster, RandomForestEconometricForecaster):
            bases = []
            for t in trees:
                b, p = _exact_tree_interventional_shap(t, instance_X, background_X, n_feats)
                bases.append(b)
                for j in range(n_feats):
                    total_phi[j] += p[j] / len(trees)
            base_value = mean(bases)
        else:
            lr = float(forecaster.state.get("learning_rate", 0.12))
            base_pred = float(forecaster.state.get("base_prediction", 0.0))
            base_sum = base_pred
            for t in trees:
                b, p = _exact_tree_interventional_shap(t, instance_X, background_X, n_feats)
                base_sum += lr * b
                for j in range(n_feats):
                    total_phi[j] += lr * p[j]
            base_value = base_sum

        pred_val = forecaster.predict_row(instance_X)

        # Permutation importance on evaluation/background rows + stability across 3 deterministic seeds
        perm_importance: Dict[str, float] = {name: 0.0 for name in f_names}
        perm_stability: Dict[str, float] = {name: 0.0 for name in f_names}
        if y_eval and len(y_eval) == len(background_X) and len(background_X) >= 3:
            baseline_preds = [forecaster.predict_row(r) for r in background_X]
            base_mae = mean(abs(yt - yp) for yt, yp in zip(y_eval, baseline_preds))
            for j, name in enumerate(f_names):
                deltas: List[float] = []
                for seed in (101, 202, 303):
                    rng = random.Random(seed + j)
                    col_vals = [r[j] for r in background_X]
                    rng.shuffle(col_vals)
                    perm_preds = []
                    for r_idx, row in enumerate(background_X):
                        r_copy = row[:]
                        r_copy[j] = col_vals[r_idx]
                        perm_preds.append(forecaster.predict_row(r_copy))
                    perm_mae = mean(abs(yt - yp) for yt, yp in zip(y_eval, perm_preds))
                    deltas.append(max(0.0, perm_mae - base_mae))
                perm_importance[name] = round(mean(deltas), 6)
                perm_stability[name] = round(pstdev(deltas), 6)

        contributions = sorted(
            [
                {
                    "feature": f_names[j],
                    "feature_value": round(instance_X[j], 6),
                    "shap_value": round(total_phi[j], 6),
                    "direction": "increase" if total_phi[j] >= 0 else "decrease",
                    "permutation_importance_mae": perm_importance[f_names[j]],
                    "permutation_std": perm_stability[f_names[j]],
                }
                for j in range(n_feats)
            ],
            key=lambda d: abs(d["shap_value"]),
            reverse=True,
        )

        # Global importance from mean |SHAP| across up to last 12 background points
        global_abs = [0.0] * n_feats
        subset_bg = background_X[-min(12, len(background_X)):]
        for row_bg in subset_bg:
            row_phi = [0.0] * n_feats
            if isinstance(forecaster, RandomForestEconometricForecaster):
                for t in trees:
                    _b, p = _exact_tree_interventional_shap(t, row_bg, background_X, n_feats)
                    for j in range(n_feats):
                        row_phi[j] += p[j] / len(trees)
            else:
                lr = float(forecaster.state.get("learning_rate", 0.12))
                for t in trees:
                    _b, p = _exact_tree_interventional_shap(t, row_bg, background_X, n_feats)
                    for j in range(n_feats):
                        row_phi[j] += lr * p[j]
            for j in range(n_feats):
                global_abs[j] += abs(row_phi[j]) / len(subset_bg)

        contributing_obs = [
            {
                "period": history_labels[-k] if len(history_labels) >= k else f"t-{k}",
                "value": history_values[-k] if len(history_values) >= k else None,
                "observation_id": str(history_obs_ids[-k]) if len(history_obs_ids) >= k else None,
                "role": f"lag_{k}",
            }
            for k in (1, 2, 3)
            if len(history_values) >= k
        ]

        return {
            "supported": True,
            "explanation_type": "shap_local",
            "base_value": round(base_value, 6),
            "predicted_value": round(pred_val, 6),
            "attributions_json": {
                "supported": True,
                "method": "Exact Interventional TreeSHAP + Permutation Importance",
                "base_value": round(base_value, 6),
                "predicted_value": round(pred_val, 6),
                "additivity_error": round(abs((base_value + sum(total_phi)) - pred_val), 8),
                "local_contributions": contributions,
                "global_importance": [
                    {
                        "feature": f_names[j],
                        "mean_abs_shap": round(global_abs[j], 6),
                        "permutation_importance_mae": perm_importance[f_names[j]],
                    }
                    for j in sorted(range(n_feats), key=lambda idx: global_abs[idx], reverse=True)
                ],
                "contributing_historical_observations": contributing_obs,
                "stability_summary": (
                    "Evaluated deterministic permutation stability across 3 seeds and exact Shapley values over background window."
                ),
                "limitations": [
                    "TreeSHAP assumes feature independence across background marginals; lag features are naturally autocorrelated.",
                    "Short macroeconomic samples increase variance in empirical importance rankings.",
                ],
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        }

    # Exact additive time-series decomposition for ETS / ARIMA / Moving Average
    if isinstance(forecaster, ExponentialSmoothingForecaster):
        level = float(forecaster.state.get("level", history_values[-1] if history_values else 0.0))
        trend = float(forecaster.state.get("trend", 0.0))
        phi = float(forecaster.state.get("phi", 0.85))
        trend_contrib = phi * trend
        pred = level + trend_contrib
        return {
            "supported": True,
            "explanation_type": "shap_local",
            "base_value": round(level, 6),
            "predicted_value": round(pred, 6),
            "attributions_json": {
                "supported": True,
                "method": "Additive Exponential Smoothing Decomposition (Level + Damped Trend)",
                "base_value": round(level, 6),
                "predicted_value": round(pred, 6),
                "local_contributions": [
                    {
                        "feature": "damped_trend_component",
                        "feature_value": round(trend, 6),
                        "shap_value": round(trend_contrib, 6),
                        "direction": "increase" if trend_contrib >= 0 else "decrease",
                    }
                ],
                "contributing_historical_observations": [
                    {
                        "period": history_labels[-k] if len(history_labels) >= k else f"t-{k}",
                        "value": history_values[-k] if len(history_values) >= k else None,
                        "observation_id": str(history_obs_ids[-k]) if len(history_obs_ids) >= k else None,
                        "role": f"lag_{k}",
                    }
                    for k in (1, 2, 3)
                    if len(history_values) >= k
                ],
                "limitations": [
                    "Represents linear level/trend smoothing weights rather than causal economic drivers."
                ],
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        }

    if isinstance(forecaster, MovingAverageForecaster):
        window = int(forecaster.state.get("window", 3))
        tail = list(history_values[-window:])
        base_anchor = float(tail[0]) if tail else 0.0
        pred = float(mean(tail)) if tail else 0.0
        contribs = [
            {
                "feature": f"lag_{i + 1}",
                "feature_value": round(tail[-1 - i], 6),
                "shap_value": round((tail[-1 - i] - base_anchor) / len(tail), 6),
                "direction": "increase" if tail[-1 - i] >= base_anchor else "decrease",
            }
            for i in range(len(tail))
        ]
        return {
            "supported": True,
            "explanation_type": "shap_local",
            "base_value": round(base_anchor, 6),
            "predicted_value": round(pred, 6),
            "attributions_json": {
                "supported": True,
                "method": f"Equal-Weight Trailing Window Decomposition (k={window})",
                "base_value": round(base_anchor, 6),
                "predicted_value": round(pred, 6),
                "local_contributions": contribs,
                "limitations": ["Simple equal lag weighting cannot capture structural shocks or regime shifts."],
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        }

    if isinstance(forecaster, ArimaOlsForecaster):
        c0, phi1, phi2 = forecaster.state.get("coeffs", [0.0, 0.0, 0.0])
        v1 = float(history_values[-1]) if history_values else 0.0
        d1 = v1 - float(history_values[-2]) if len(history_values) >= 2 else 0.0
        d2 = float(history_values[-2]) - float(history_values[-3]) if len(history_values) >= 3 else d1
        pred = v1 + c0 + phi1 * d1 + phi2 * d2
        return {
            "supported": True,
            "explanation_type": "shap_local",
            "base_value": round(v1 + c0, 6),
            "predicted_value": round(pred, 6),
            "attributions_json": {
                "supported": True,
                "method": "ARIMA(2,1,0) Additive Autoregressive Contribution",
                "base_value": round(v1 + c0, 6),
                "predicted_value": round(pred, 6),
                "local_contributions": [
                    {
                        "feature": "diff_lag_1",
                        "feature_value": round(d1, 6),
                        "shap_value": round(phi1 * d1, 6),
                        "direction": "increase" if phi1 * d1 >= 0 else "decrease",
                    },
                    {
                        "feature": "diff_lag_2",
                        "feature_value": round(d2, 6),
                        "shap_value": round(phi2 * d2, 6),
                        "direction": "increase" if phi2 * d2 >= 0 else "decrease",
                    },
                ],
                "limitations": ["Univariate autoregressive terms capture inertia only, not external policy drivers."],
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        }

    return {
        "supported": False,
        "explanation_type": None,
        "base_value": None,
        "attributions_json": {
            "supported": False,
            "reason": "Explanation not implemented for this model configuration.",
            "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
        },
    }
