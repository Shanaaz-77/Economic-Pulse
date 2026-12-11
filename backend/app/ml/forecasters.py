"""Phase 7.3 Modular Statistical & ML Economic Forecasting Engine (pure-Python, WDAC-compliant)."""

from __future__ import annotations

import calendar
from dataclasses import dataclass
from datetime import date
import math
import random
from statistics import mean, pstdev
from typing import Any, Dict, List, Optional, Sequence, Tuple


def advance_period(last_start: date, last_end: date, freq_code: str, steps: int) -> Tuple[date, date, str]:
    """Advance period boundaries by `steps` strictly matching underlying data frequency."""
    if steps <= 0:
        raise ValueError("Forecast horizon steps must be >= 1.")
    if freq_code == "A":
        yr = last_start.year + steps
        return date(yr, 1, 1), date(yr, 12, 31), str(yr)
    if freq_code == "Q":
        start_q = (last_start.year * 4) + ((last_start.month - 1) // 3)
        tgt_q = start_q + steps
        yr = tgt_q // 4
        q_idx = (tgt_q % 4) + 1
        start_m = (q_idx - 1) * 3 + 1
        end_m = start_m + 2
        end_day = calendar.monthrange(yr, end_m)[1]
        return date(yr, start_m, 1), date(yr, end_m, end_day), f"{yr} Q{q_idx}"
    if freq_code == "M":
        start_m_total = (last_start.year * 12) + (last_start.month - 1)
        tgt_m_total = start_m_total + steps
        yr = tgt_m_total // 12
        m = (tgt_m_total % 12) + 1
        end_day = calendar.monthrange(yr, m)[1]
        return date(yr, m, 1), date(yr, m, end_day), f"{yr}-{m:02d}"
    raise ValueError(f"Unsupported forecasting frequency '{freq_code}'.")


def _solve_linear_system(a: List[List[float]], b: List[float]) -> List[float]:
    """Gaussian elimination with partial pivoting for small ridge/OLS normal equations."""
    n = len(b)
    mat = [row[:] + [b[i]] for i, row in enumerate(a)]
    for col in range(n):
        pivot_row = max(range(col, n), key=lambda r: abs(mat[r][col]))
        mat[col], mat[pivot_row] = mat[pivot_row], mat[col]
        if abs(mat[col][col]) < 1e-12:
            mat[col][col] = 1e-12
        piv = mat[col][col]
        for j in range(col, n + 1):
            mat[col][j] /= piv
        for r in range(n):
            if r == col:
                continue
            factor = mat[r][col]
            for j in range(col, n + 1):
                mat[r][j] -= factor * mat[col][j]
    return [mat[i][n] for i in range(n)]


@dataclass
class _TreeNode:
    feature_idx: Optional[int] = None
    threshold: Optional[float] = None
    left: Optional["_TreeNode"] = None
    right: Optional["_TreeNode"] = None
    value: float = 0.0
    n_samples: int = 0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "f": self.feature_idx,
            "t": self.threshold,
            "v": self.value,
            "n": self.n_samples,
            "l": self.left.to_dict() if self.left else None,
            "r": self.right.to_dict() if self.right else None,
        }

    @classmethod
    def from_dict(cls, d: Dict[str, Any]) -> "_TreeNode":
        return cls(
            feature_idx=d.get("f"),
            threshold=d.get("t"),
            value=float(d["v"]),
            n_samples=int(d.get("n", 0)),
            left=cls.from_dict(d["l"]) if d.get("l") else None,
            right=cls.from_dict(d["r"]) if d.get("r") else None,
        )


def _fit_regression_tree(
    X: List[List[float]],
    y: List[float],
    *,
    max_depth: int = 3,
    min_samples_leaf: int = 2,
    feature_subset: Optional[List[int]] = None,
    l2_lambda: float = 0.0,
) -> _TreeNode:
    """Fit a deterministic CART / L2-regularized regression tree using MSE/gain objective."""
    n_features = len(X[0]) if X else 0
    feat_candidates = feature_subset if feature_subset is not None else list(range(n_features))

    def _leaf_val(targets: List[float]) -> float:
        if not targets:
            return 0.0
        if l2_lambda > 0.0:
            return sum(targets) / (len(targets) + l2_lambda)
        return sum(targets) / len(targets)

    def _build(indices: List[int], depth: int) -> _TreeNode:
        targets = [y[i] for i in indices]
        val = _leaf_val(targets)
        if (
            depth >= max_depth
            or len(indices) < 2 * min_samples_leaf
            or pstdev(targets) < 1e-12
        ):
            return _TreeNode(value=val, n_samples=len(indices))

        total_sum = sum(targets)
        total_cnt = len(targets)
        parent_score = (total_sum * total_sum) / (total_cnt + l2_lambda)

        best_gain = 1e-12
        best_split: Optional[Tuple[int, float, List[int], List[int]]] = None

        for f_idx in feat_candidates:
            vals = sorted({X[i][f_idx] for i in indices})
            if len(vals) < 2:
                continue
            for v_idx in range(len(vals) - 1):
                thresh = 0.5 * (vals[v_idx] + vals[v_idx + 1])
                left_idx = [i for i in indices if X[i][f_idx] <= thresh]
                right_idx = [i for i in indices if X[i][f_idx] > thresh]
                if len(left_idx) < min_samples_leaf or len(right_idx) < min_samples_leaf:
                    continue
                s_l = sum(y[i] for i in left_idx)
                s_r = total_sum - s_l
                score_l = (s_l * s_l) / (len(left_idx) + l2_lambda)
                score_r = (s_r * s_r) / (len(right_idx) + l2_lambda)
                gain = score_l + score_r - parent_score
                if gain > best_gain:
                    best_gain = gain
                    best_split = (f_idx, thresh, left_idx, right_idx)

        if best_split is None:
            return _TreeNode(value=val, n_samples=len(indices))

        f_idx, thresh, left_idx, right_idx = best_split
        return _TreeNode(
            feature_idx=f_idx,
            threshold=thresh,
            value=val,
            n_samples=len(indices),
            left=_build(left_idx, depth + 1),
            right=_build(right_idx, depth + 1),
        )

    return _build(list(range(len(X))), 0)


def _predict_tree(node: _TreeNode, row: List[float]) -> float:
    curr = node
    while curr.feature_idx is not None and curr.threshold is not None:
        curr = curr.left if row[curr.feature_idx] <= curr.threshold else curr.right  # type: ignore[assignment]
        if curr is None:
            break
    return curr.value if curr is not None else 0.0


def build_causal_next_features(
    history_vals: Sequence[float],
    *,
    next_start: date,
    freq_code: str,
    step_idx: int,
    feature_names: Sequence[str],
) -> Dict[str, float]:
    """Compute causal next-step feature vector from known/recursively generated history only."""
    v1 = history_vals[-1]
    v2 = history_vals[-2] if len(history_vals) >= 2 else v1
    v3 = history_vals[-3] if len(history_vals) >= 3 else v2
    feats: Dict[str, float] = {
        "lag_1": v1,
        "lag_2": v2,
        "rolling_mean_3": mean([v1, v2, v3]),
        "rolling_std_3": pstdev([v1, v2, v3]),
        "delta_1": v1 - v2,
        "trend_idx": float(step_idx),
    }
    if "season_sin" in feature_names or "season_cos" in feature_names:
        period_num = ((next_start.month - 1) // 3) + 1 if freq_code == "Q" else next_start.month
        period_cycle = 4.0 if freq_code == "Q" else 12.0
        angle = 2.0 * math.pi * (period_num / period_cycle)
        feats["season_sin"] = math.sin(angle)
        feats["season_cos"] = math.cos(angle)
    return {k: feats[k] for k in feature_names}


class BaseEconometricForecaster:
    """Common interface for Phase 7.3 statistical baselines and ML models."""

    model_code: str = ""
    model_name: str = ""
    model_family: str = ""
    is_complex_ml: bool = False
    supports_shap: bool = False

    def __init__(self, params: Optional[Dict[str, Any]] = None) -> None:
        self.params = dict(params or {})
        self.state: Dict[str, Any] = {}

    def fit(
        self,
        *,
        series_values: Sequence[float],
        freq_code: str,
        X_train: Optional[List[List[float]]] = None,
        y_train: Optional[List[float]] = None,
        feature_names: Sequence[str] = (),
    ) -> None:
        raise NotImplementedError

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        feature_names: Sequence[str] = (),
    ) -> List[Tuple[date, date, str, float]]:
        raise NotImplementedError

    def to_dict(self) -> Dict[str, Any]:
        return {
            "model_code": self.model_code,
            "model_family": self.model_family,
            "params": self.params,
            "state": self.state,
        }

    @classmethod
    def from_dict(cls, payload: Dict[str, Any]) -> "BaseEconometricForecaster":
        inst = cls(params=payload.get("params"))
        inst.state = dict(payload.get("state") or {})
        return inst


class NaiveForecaster(BaseEconometricForecaster):
    model_code = "BASELINE_NAIVE"
    model_name = "Naive Persistence Baseline"
    model_family = "statistical_naive"
    is_complex_ml = False
    supports_shap = False

    def fit(self, *, series_values: Sequence[float], freq_code: str, **_kwargs: Any) -> None:
        self.state = {"last_value": float(series_values[-1]), "freq_code": freq_code}

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        **_kwargs: Any,
    ) -> List[Tuple[date, date, str, float]]:
        anchor = float(history_values[-1])
        out = []
        for h in range(1, horizon_steps + 1):
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            out.append((s_d, e_d, lbl, anchor))
        return out


class SeasonalNaiveForecaster(BaseEconometricForecaster):
    model_code = "BASELINE_SEASONAL_NAIVE"
    model_name = "Seasonal Naive Baseline"
    model_family = "statistical_seasonal_naive"
    is_complex_ml = False
    supports_shap = False

    def fit(self, *, series_values: Sequence[float], freq_code: str, **_kwargs: Any) -> None:
        season_len = 4 if freq_code == "Q" else (12 if freq_code == "M" else 1)
        self.state = {
            "season_len": season_len,
            "tail": [float(v) for v in series_values[-season_len:]],
        }

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        **_kwargs: Any,
    ) -> List[Tuple[date, date, str, float]]:
        season_len = 4 if freq_code == "Q" else (12 if freq_code == "M" else 1)
        vals = [float(v) for v in history_values]
        out = []
        for h in range(1, horizon_steps + 1):
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            idx = len(vals) - season_len + ((h - 1) % season_len)
            pred = vals[max(0, idx)]
            out.append((s_d, e_d, lbl, pred))
        return out


class MovingAverageForecaster(BaseEconometricForecaster):
    model_code = "BASELINE_MOVING_AVG"
    model_name = "Trailing Moving Average Baseline (k=3)"
    model_family = "statistical_moving_average"
    is_complex_ml = False
    supports_shap = True  # Explicit additive lag weights (1/k each)

    def fit(self, *, series_values: Sequence[float], freq_code: str, **_kwargs: Any) -> None:
        window = int(self.params.get("window", 3))
        self.state = {"window": window, "last_mean": float(mean(series_values[-window:]))}

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        **_kwargs: Any,
    ) -> List[Tuple[date, date, str, float]]:
        window = int(self.params.get("window", 3))
        hist = [float(v) for v in history_values]
        out = []
        for h in range(1, horizon_steps + 1):
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            pred = float(mean(hist[-window:]))
            hist.append(pred)
            out.append((s_d, e_d, lbl, pred))
        return out


class ExponentialSmoothingForecaster(BaseEconometricForecaster):
    """Holt's damped linear exponential smoothing (transparent statistical baseline)."""

    model_code = "STAT_EXP_SMOOTHING"
    model_name = "Damped Holt Exponential Smoothing"
    model_family = "statistical_ets"
    is_complex_ml = False
    supports_shap = True  # Additive level + trend decomposition

    def fit(self, *, series_values: Sequence[float], freq_code: str, **_kwargs: Any) -> None:
        vals = [float(v) for v in series_values]
        alpha = float(self.params.get("alpha", 0.55))
        beta = float(self.params.get("beta", 0.25))
        phi = float(self.params.get("phi", 0.85))
        level = vals[0]
        trend = (vals[1] - vals[0]) if len(vals) >= 2 else 0.0
        for y_t in vals[1:]:
            prev_level = level
            level = alpha * y_t + (1.0 - alpha) * (level + phi * trend)
            trend = beta * (level - prev_level) + (1.0 - beta) * phi * trend
        self.state = {"level": level, "trend": trend, "phi": phi, "alpha": alpha, "beta": beta}

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        **_kwargs: Any,
    ) -> List[Tuple[date, date, str, float]]:
        # Refit cleanly on supplied history_values during walk-forward calls
        self.fit(series_values=history_values, freq_code=freq_code)
        level = float(self.state["level"])
        trend = float(self.state["trend"])
        phi = float(self.state["phi"])
        out = []
        cum_phi = 0.0
        for h in range(1, horizon_steps + 1):
            cum_phi += phi ** h
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            out.append((s_d, e_d, lbl, level + cum_phi * trend))
        return out


class ArimaOlsForecaster(BaseEconometricForecaster):
    """AR(2) on first differences (ARIMA(2,1,0) exact ridge OLS solver)."""

    model_code = "STAT_ARIMA_210"
    model_name = "ARIMA(2,1,0) Ridge-OLS"
    model_family = "statistical_arima"
    is_complex_ml = False
    supports_shap = True

    def fit(self, *, series_values: Sequence[float], freq_code: str, **_kwargs: Any) -> None:
        vals = [float(v) for v in series_values]
        diffs = [vals[i] - vals[i - 1] for i in range(1, len(vals))]
        if len(diffs) < 4:
            self.state = {"coeffs": [0.0, 0.0, 0.0], "fallback_last": vals[-1]}
            return
        # Fit dy_t = c0 + phi1*dy_{t-1} + phi2*dy_{t-2} with small L2 regularization
        ridge = float(self.params.get("ridge", 1e-2))
        x_rows = [[1.0, diffs[i - 1], diffs[i - 2]] for i in range(2, len(diffs))]
        y_vec = [diffs[i] for i in range(2, len(diffs))]
        k = 3
        xtx = [[0.0] * k for _ in range(k)]
        xty = [0.0] * k
        for row, yt in zip(x_rows, y_vec):
            for i in range(k):
                xty[i] += row[i] * yt
                for j in range(k):
                    xtx[i][j] += row[i] * row[j]
        for i in range(1, k):
            xtx[i][i] += ridge
        coeffs = _solve_linear_system(xtx, xty)
        # Enforce stationarity dampening if |phi1| + |phi2| >= 0.98
        s_abs = abs(coeffs[1]) + abs(coeffs[2])
        if s_abs >= 0.98:
            scale = 0.95 / s_abs
            coeffs[1] *= scale
            coeffs[2] *= scale
        self.state = {"coeffs": coeffs, "fallback_last": vals[-1]}

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        **_kwargs: Any,
    ) -> List[Tuple[date, date, str, float]]:
        self.fit(series_values=history_values, freq_code=freq_code)
        c0, phi1, phi2 = self.state["coeffs"]
        vals = [float(v) for v in history_values]
        d1 = vals[-1] - vals[-2] if len(vals) >= 2 else 0.0
        d2 = vals[-2] - vals[-3] if len(vals) >= 3 else d1
        curr_val = vals[-1]
        out = []
        for h in range(1, horizon_steps + 1):
            next_d = c0 + phi1 * d1 + phi2 * d2
            curr_val = curr_val + next_d
            d2, d1 = d1, next_d
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            out.append((s_d, e_d, lbl, curr_val))
        return out


class RandomForestEconometricForecaster(BaseEconometricForecaster):
    model_code = "ML_RANDOM_FOREST"
    model_name = "Random Forest Regressor"
    model_family = "ml_random_forest"
    is_complex_ml = True
    supports_shap = True

    def __init__(self, params: Optional[Dict[str, Any]] = None) -> None:
        super().__init__(params)
        self._trees: List[_TreeNode] = []

    def fit(
        self,
        *,
        series_values: Sequence[float],
        freq_code: str,
        X_train: Optional[List[List[float]]] = None,
        y_train: Optional[List[float]] = None,
        feature_names: Sequence[str] = (),
    ) -> None:
        if not X_train or not y_train:
            raise ValueError("RandomForestEconometricForecaster requires engineered X_train and y_train.")
        n_estimators = int(self.params.get("n_estimators", 25))
        max_depth = int(self.params.get("max_depth", 3))
        min_leaf = int(self.params.get("min_samples_leaf", 2))
        seed = int(self.params.get("seed", 42))

        rng = random.Random(seed)
        n = len(X_train)
        n_feats = len(X_train[0])
        mtry = max(1, int(math.ceil(math.sqrt(n_feats))))
        self._trees = []
        for _ in range(n_estimators):
            boot_idx = [rng.randrange(n) for _ in range(n)]
            xb = [X_train[i] for i in boot_idx]
            yb = [y_train[i] for i in boot_idx]
            f_sub = sorted(rng.sample(range(n_feats), k=min(mtry, n_feats)))
            tree = _fit_regression_tree(
                xb, yb, max_depth=max_depth, min_samples_leaf=min_leaf, feature_subset=f_sub
            )
            self._trees.append(tree)

        self.state = {
            "trees": [t.to_dict() for t in self._trees],
            "feature_names": list(feature_names),
            "base_step_idx": len(series_values),
            "n_estimators": n_estimators,
        }

    def _ensure_trees(self) -> List[_TreeNode]:
        if not self._trees and self.state.get("trees"):
            self._trees = [_TreeNode.from_dict(d) for d in self.state["trees"]]
        return self._trees

    def predict_row(self, row: List[float]) -> float:
        trees = self._ensure_trees()
        return mean(_predict_tree(t, row) for t in trees) if trees else 0.0

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        feature_names: Sequence[str] = (),
    ) -> List[Tuple[date, date, str, float]]:
        hist = [float(v) for v in history_values]
        f_names = tuple(feature_names) or tuple(self.state.get("feature_names") or ())
        out = []
        base_step = len(hist)
        for h in range(1, horizon_steps + 1):
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            f_map = build_causal_next_features(
                hist, next_start=s_d, freq_code=freq_code, step_idx=base_step + h - 1, feature_names=f_names
            )
            row = [f_map[name] for name in f_names]
            pred = self.predict_row(row)
            hist.append(pred)
            out.append((s_d, e_d, lbl, pred))
        return out


class GradientBoostingEconometricForecaster(BaseEconometricForecaster):
    model_code = "ML_GRADIENT_BOOSTING"
    model_name = "Gradient Boosted Trees Regressor"
    model_family = "ml_gradient_boosting"
    is_complex_ml = True
    supports_shap = True

    def __init__(self, params: Optional[Dict[str, Any]] = None) -> None:
        super().__init__(params)
        self._trees: List[_TreeNode] = []

    def fit(
        self,
        *,
        series_values: Sequence[float],
        freq_code: str,
        X_train: Optional[List[List[float]]] = None,
        y_train: Optional[List[float]] = None,
        feature_names: Sequence[str] = (),
    ) -> None:
        if not X_train or not y_train:
            raise ValueError("GradientBoosting requires engineered X_train and y_train.")
        n_estimators = int(self.params.get("n_estimators", 30))
        learning_rate = float(self.params.get("learning_rate", 0.12))
        max_depth = int(self.params.get("max_depth", 2))
        l2_lambda = float(self.params.get("l2_lambda", 0.0))

        base_pred = mean(y_train)
        preds = [base_pred] * len(y_train)
        self._trees = []
        for _ in range(n_estimators):
            residuals = [yt - yp for yt, yp in zip(y_train, preds)]
            tree = _fit_regression_tree(
                X_train,
                residuals,
                max_depth=max_depth,
                min_samples_leaf=2,
                l2_lambda=l2_lambda,
            )
            self._trees.append(tree)
            for i in range(len(X_train)):
                preds[i] += learning_rate * _predict_tree(tree, X_train[i])

        self.state = {
            "base_prediction": base_pred,
            "learning_rate": learning_rate,
            "trees": [t.to_dict() for t in self._trees],
            "feature_names": list(feature_names),
        }

    def _ensure_trees(self) -> List[_TreeNode]:
        if not self._trees and self.state.get("trees"):
            self._trees = [_TreeNode.from_dict(d) for d in self.state["trees"]]
        return self._trees

    def predict_row(self, row: List[float]) -> float:
        trees = self._ensure_trees()
        base_pred = float(self.state.get("base_prediction", 0.0))
        lr = float(self.state.get("learning_rate", 0.12))
        return base_pred + sum(lr * _predict_tree(t, row) for t in trees)

    def forecast(
        self,
        *,
        history_values: Sequence[float],
        last_start: date,
        last_end: date,
        freq_code: str,
        horizon_steps: int,
        feature_names: Sequence[str] = (),
    ) -> List[Tuple[date, date, str, float]]:
        hist = [float(v) for v in history_values]
        f_names = tuple(feature_names) or tuple(self.state.get("feature_names") or ())
        out = []
        base_step = len(hist)
        for h in range(1, horizon_steps + 1):
            s_d, e_d, lbl = advance_period(last_start, last_end, freq_code, h)
            f_map = build_causal_next_features(
                hist, next_start=s_d, freq_code=freq_code, step_idx=base_step + h - 1, feature_names=f_names
            )
            row = [f_map[name] for name in f_names]
            pred = self.predict_row(row)
            hist.append(pred)
            out.append((s_d, e_d, lbl, pred))
        return out


class RegularizedXGBoostForecaster(GradientBoostingEconometricForecaster):
    """L2-regularized gradient boosted decision trees (XGBoost-style gain objective)."""

    model_code = "ML_XGBOOST_REG"
    model_name = "L2-Regularized Boosted Trees (XGBoost-Style)"
    model_family = "ml_xgboost"

    def __init__(self, params: Optional[Dict[str, Any]] = None) -> None:
        merged = {"n_estimators": 35, "learning_rate": 0.1, "max_depth": 2, "l2_lambda": 1.5}
        if params:
            merged.update(params)
        super().__init__(merged)


FORECASTER_REGISTRY = {
    NaiveForecaster.model_code: NaiveForecaster,
    SeasonalNaiveForecaster.model_code: SeasonalNaiveForecaster,
    MovingAverageForecaster.model_code: MovingAverageForecaster,
    ExponentialSmoothingForecaster.model_code: ExponentialSmoothingForecaster,
    ArimaOlsForecaster.model_code: ArimaOlsForecaster,
    RandomForestEconometricForecaster.model_code: RandomForestEconometricForecaster,
    GradientBoostingEconometricForecaster.model_code: GradientBoostingEconometricForecaster,
    RegularizedXGBoostForecaster.model_code: RegularizedXGBoostForecaster,
}
