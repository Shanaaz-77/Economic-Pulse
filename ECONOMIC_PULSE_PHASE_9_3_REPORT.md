# Economic Pulse — Phase 9.3 Report
## Independent ML Model Governance Audit

**Date:** December 6, 2026  
**Database Audited:** `economic_pulse`

---

### 1. Independent Baseline Count & Integrity Verification

Live PostgreSQL audit across `ml.*` schema confirms exact baseline parity:
- `ml.training_dataset_snapshots`: **11**
- `ml.model_registry`: **51** (`production / DEPLOYED`: **0**)
- `ml.model_evaluations`: **4,488** walk-forward fold rows
- `ml.forecast_records`: **102** (`data_status = 'Derived_Model'`)
- `ml.forecast_uncertainty_intervals`: **204** (`80%` and `95%` intervals)
- `ml.xai_explanations`: **40** (statistical additive decompositions + TreeSHAP; naive persistence cleanly sets `supported = False`)
- **Artifact Integrity (`backend/model_artifacts/`):** **`0` missing artifacts**, **`0` SHA-256 mismatches** across all 51 registered models.

---

### 2. Portfolio Classification Across All 51 Registered Models

Audited via `ModelValidationService.evaluate_model_readiness` (`expanding_window` + `rolling_window`, baseline MAE benchmark, empirical `95%` interval coverage, fold stability, trend drift `z >= 2.0`, and XAI support):

| Validation Classification | Verdict Key | Count | Models & Scientific Assessment |
|---|---|---:|---|
| **Suitable for deployment** *(pending admin sign-off)* | `ELIGIBLE_FOR_APPROVAL` | **16** | Beat/match `BASELINE_NAIVE` with `>= 75%` empirical 95% interval coverage and acceptable stability:<br>- **Phase 7 (`2015–2025`):** `BASELINE_NAIVE` & `STAT_EXP_SMOOTHING` across `WB_GDP_CURRENT_USD` (`230.30` vs `240.33`), `WB_GDP_CONSTANT_2015_USD` (`213.38` vs `219.25`), `WB_GDP_PER_CAPITA_CURRENT_USD` (`149.57` vs `154.97`), and `WB_INFLATION_CPI_PCT` (`1.61` vs `1.71`).<br>- **Phase 8 (`1960–2025`, `n=65–66`):** `WB_INFLATION_CPI_PCT` (`ML_RANDOM_FOREST` **`2.890`**, `ML_XGBOOST_REG` `2.999`, `STAT_EXP_SMOOTHING` `3.009`, `ML_GRADIENT_BOOSTING` `3.050`, `BASELINE_NAIVE` `3.175`, all `91–93.3%` cov95, `drift=False`); `WB_FX_INR_PER_USD` (`STAT_EXP_SMOOTHING` `1.774` vs `1.826`); `WB_GFCF_PCT_GDP` (`BASELINE_NAIVE` `1.020`, `96.7%` cov95). |
| **Requires additional validation** | `REVIEW_CAUTION` | **11** | Beat baseline MAE, but trigger stability, CI coverage, or trend-drift cautions:<br>- `WB_POPULATION_TOTAL` (`v1`): `0%` CI coverage on linear drift.<br>- `WB_GDP_CURRENT_USD` / `WB_GDP_CONSTANT_2015_USD` (`v8`): `STAT_ARIMA_210` (`59.83`, `34.47`), `STAT_EXP_SMOOTHING`, `BASELINE_NAIVE` (`drift=True` on 65y nominal/real compounding levels; `WB_FX_INR_PER_USD` `STAT_ARIMA_210` `1.487`, `WB_EXPORTS_PCT_GDP` `BASELINE_NAIVE` `0.905`). |
| **Unsuitable for deployment** | `BELOW_BASELINE_REJECT` | **24** | Failed to match/beat `BASELINE_NAIVE` MAE out-of-sample:<br>- All tree ensembles (`ML_RANDOM_FOREST`, `ML_GRADIENT_BOOSTING`, `ML_XGBOOST_REG`) on trending unbounded level series (`WB_GDP_*`, `WB_FX_INR_PER_USD`) due to tree leaf boundary non-extrapolation.<br>- `STAT_ARIMA_210` on `WB_INFLATION_CPI_PCT` and all non-naive models on random-walk ratios (`WB_GFCF_PCT_GDP`, `WB_EXPORTS_PCT_GDP`). |
| **Insufficient data** | Blocked prior to registration | — | `WB_GDP_GROWTH_PCT` (`IND`): blocked dynamically at dataset gate (`trailing contiguous block < 8` due to quarantined `2020` COVID contraction). |

### 3. Governance Conclusion

- **Production deployments remain `0`** cleanly: no model is auto-approved or auto-deployed.
- For initial production promotion upon administrator authorization, **`ML_RANDOM_FOREST__WB_INFLATION_CPI_PCT__IND:v8_hist_20261206`** (`MAE 2.890` vs `3.175`, `93.1%` empirical 95% coverage, exact TreeSHAP explanations supported, zero drift) and **`STAT_EXP_SMOOTHING`** candidates represent the strongest evidence-backed models.
