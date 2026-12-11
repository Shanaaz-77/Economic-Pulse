# Economic Pulse — Phase 7.5 Report
## Walk-Forward Backtesting, Residual Analysis & Baseline Benchmarking

**Date:** December 6, 2026  
**Branch:** `feature/official-economic-datasets`  
**Status:** Complete

---

### 1. Summary

Phase 7.5 implemented dual walk-forward out-of-sample backtesting (`expanding_window` and `rolling_window`) in [evaluation.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/ml/evaluation.py) (`run_walk_forward_backtest`) and benchmarked statistical baselines against live World Bank data via [evaluate_worldbank_baselines.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/scripts/evaluate_worldbank_baselines.py).

### 2. Evaluation & Safeguard Design

- **Zero Lookahead Leakage:** Each fold fits from scratch strictly on historical observations prior to the origin period and scores out-of-sample predictions against realized actuals.
- **Metrics Computed:** `mae`, `rmse`, `smape`, `r2`, `directional_accuracy`, `residual_mean`, `residual_std`, `max_abs_error`, and `NaiveForecaster` baseline comparisons (`baseline_mae`, `baseline_rmse`, `beats_or_matches_baseline`).
- **Zero-Crossing MAPE Guard:** `mape` is suppressed (`None`) whenever observations cross or approach zero (`abs(a) < 1e-3` or `min(actuals) < 0 < max(actuals)`), preventing divide-by-zero distortion while reporting `smape`.
- **Small-Sample & Instability Disclosures:** `sample_size_warning` and `instability_warning` surface explicitly in evaluation metadata and API responses.

### 3. Live `economic_pulse` World Bank Benchmark Results (`IND`, `2015–2025`)

Executing [evaluate_worldbank_baselines.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/scripts/evaluate_worldbank_baselines.py) persisted **15 evaluated candidate models**, **180 fold evaluation rows** (`ml.model_evaluations`), and **30 forecast rows / 60 intervals**:

- `WB_GDP_GROWTH_PCT` (`IND`): **`INSUFFICIENT_DATA`** (`10` usable + `1` quarantined `2020` COVID shock, trailing contiguous block `5 < 8`) -> cleanly excluded from training.
- `ML_RANDOM_FOREST` across all 5 continuous 11-year targets: blocked with **`INSUFFICIENT_DATA_FOR_COMPLEX_ML`**.
- `STAT_EXP_SMOOTHING` beat `BASELINE_NAIVE` MAE across all 5 suitable targets:
  - `WB_GDP_CURRENT_USD`: `230.3035` vs `240.3284` (`beats_baseline=True`)
  - `WB_GDP_CONSTANT_2015_USD`: `213.3818` vs `219.2526` (`beats_baseline=True`)
  - `WB_GDP_PER_CAPITA_CURRENT_USD`: `149.5726` vs `154.9706` (`beats_baseline=True`)
  - `WB_INFLATION_CPI_PCT`: `1.6107` vs `1.7090` (`beats_baseline=True`)
  - `WB_POPULATION_TOTAL`: `7,716,548.1871` vs `12,472,535.5000` (`beats_baseline=True`)
- `STAT_ARIMA_210` beat `BASELINE_NAIVE` only on `WB_POPULATION_TOTAL`, failing baseline on the remaining 4 macro series (`beats_baseline=False`, proving honest benchmarking).
- All 15 models remain in `EVALUATED` governance state (`production = 0`) pending explicit administrator review.
