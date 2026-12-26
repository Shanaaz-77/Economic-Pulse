# Economic Pulse — Phase 7.7 Report
## Public & Admin ML APIs (`/api/v1/ml/*` and `/api/v1/admin/ml/*`)

**Date:** December 6, 2026  
**Branch:** `feature/official-economic-datasets`  
**Status:** Complete

---

### 1. Summary

Phase 7.7 exposed typed Pydantic schemas ([ml.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/ml.py)) and 18 REST routes across [ml.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/ml.py) and [admin_ml.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/admin_ml.py), registered under [api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/api.py).

### 2. Implemented API Surface

#### Public & Authenticated User ML Endpoints (`/api/v1/ml/*` — 12 routes)
- `GET /api/v1/ml/models` — List registered models + live dataset suitability assessment (`DatasetSuitabilityItem`) across canonical indicators.
- `GET /api/v1/ml/models/{model_id}` — Detailed model metadata, training range, vintage, limitations, and approval/deployment audit timestamps.
- `GET /api/v1/ml/models/{model_id}/metrics` — Walk-forward backtest fold evaluations (`MlEvaluationFoldItem`).
- `GET /api/v1/ml/forecasts` — Model forecasts with `80%`/`95%` uncertainty intervals, `is_operational_forecast`, and `data_status = 'Derived_Model'`.
- `GET /api/v1/ml/forecasts/compare` — Side-by-side comparison across candidate/approved/deployed forecasters.
- `GET /api/v1/ml/forecasts/{forecast_id}` — Single forecast point inspection.
- `GET /api/v1/ml/explanations/{forecast_id}` — Exact TreeSHAP, additive statistical weights, or honest `supported = False` payload + causality disclaimer.
- `GET /api/v1/ml/backtests` — Directory of walk-forward backtest summaries.
- `GET /api/v1/ml/scenarios` — Scenario template catalog (`SCENARIO_TEMPLATES`) plus authenticated user's saved simulations.
- `POST /api/v1/ml/scenarios` — Execute and persist hypothetical scenario (`Permission.ANALYTICS_USE` required).
- `GET /api/v1/ml/scenarios/evaluate` — Read-only scenario preview without DB persistence.
- `GET /api/v1/ml/scenarios/{scenario_id}` — User-isolated saved scenario retrieval (`403 Forbidden` for cross-user access unless `admin`).

*(12 endpoints total in `/api/v1/ml/*`, plus 6 admin governance endpoints below = 18 routes overall.)*

#### Admin ML Governance Endpoints (`/api/v1/admin/ml/*` — 6 routes, `Permission.ML_MODELS_MANAGE` required)
- `GET /api/v1/admin/ml/models` — Full model governance inventory across `REGISTERED` / `EVALUATED` / `APPROVED` / `DEPLOYED` / `RETIRED`.
- `POST /api/v1/admin/ml/training-jobs` — Execute leakage-free `MlTrainingPipeline.train_and_evaluate` with suitability checks.
- `POST /api/v1/admin/ml/models/{model_id}/approve` — Enforce baseline verification and record administrator approval (`AuditService`).
- `POST /api/v1/admin/ml/models/{model_id}/deploy` — Promote an `APPROVED` model to `DEPLOYED` (`production`), retiring prior production versions safely.
- `POST /api/v1/admin/ml/models/{model_id}/retire` — Retire active or candidate model cleanly (`archived`).
- `GET /api/v1/admin/ml/evaluations` — Inspect stored walk-forward backtest fold metrics.

*(6 endpoints total in `/api/v1/admin/ml/*`.)*

### 3. Security & Authorization Verification

- Verified end-to-end in [test_ml_api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_ml_api.py) (`test_ml_admin_rbac_training_approval_deploy_and_public_apis`, `test_ml_scenarios_api_authorization_and_isolation`): unauthenticated/non-admin callers receive `401`/`403` on `/api/v1/admin/ml/*`, cross-user saved scenario access returns `403`, and workflow guards enforce `EVALUATED -> APPROVED -> DEPLOYED`.
