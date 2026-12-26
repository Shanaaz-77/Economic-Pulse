# Economic Pulse — Macroeconomic Scenario Laboratory Overhaul Report

## 1. Executive Summary
The `#scenarios` module in `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git` (branch `feature/official-economic-datasets`) has been rebuilt from a minimal 9-template static form into an empirically grounded **Macroeconomic Scenario Laboratory** powered by dedicated FastAPI endpoints (`/api/v1/scenarios/*`), Core PostgreSQL series (`38` public indicator definitions / `35` national & global verified indicators), verified official monthly FRED feeds (`5` monthly indicators), and modular React/Recharts workspace components.

All hypothetical outputs are explicitly separated from observed baselines, historical correlations, and statistical forecasts. Scenarios missing official domestic datasets (`RBI_POLICY_REPO_RATE`, `RBI_BANK_CREDIT_GROWTH`, `TRADESTAT_MERCHANDISE_IMPORTS`, `CGA_GOVT_CAPEX_PCT_GDP`, `CGA_FISCAL_DEFICIT_PCT_GDP`, `MOSPI_CFPI_FOOD_PCT`, `MOSPI_PLFS_UR_PCT`) are transparently gated as `SOURCE_NOT_ONBOARDED` with zero fabricated elasticities or synthetic baselines.

---

## 2. Audit of Prior Implementation
Before modifying code, audit of the previous implementation identified six core gaps:
1. **Limited Scenario Surface:** [ScenariosPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Scenarios/ScenariosPage.jsx) exposed only `9` flat templates from `/api/v1/ml/scenarios` (`4` of which always returned `UNAVAILABLE_DOMESTIC_DATA`) with no category filtering, custom pair builder, or monthly FRED coverage (`FRED_BRENT_CRUDE_M`, `FRED_IN_CPI_YOY_M`, `FRED_IN_CALL_RATE_M`, `FRED_IN_GSEC10Y_M`, `FRED_USDINR_M`).
2. **Legacy Mock Reference:** `frontend/src/data/scenariosData.js` still held static demo numbers (`oilPrice: 74.20`, `usdInr: 83.82`).
3. **Missing Parameter Controls:** Users could only edit a single scalar `shock_delta` without unit selection (`%`, `pp`, `bps`, `abs`), shock profile (`sustained`, `temporary`, `tapered`), duration, transmission lag, or simulation horizon.
4. **No Visualizations or Multi-Target Spillovers:** Outcomes rendered only three plain boxes with no trajectory charts, sensitivity curves, secondary spillover targets, transmission pathway maps, or plain-English explanations.
5. **No Scenario Comparator:** Users could not compare two hypothetical policy or external shocks side by side.
6. **Incomplete Workspace Persistence:** Saved scenarios listed only name and date (`created_at`), without reopen, rename, duplicate, compare, or delete controls.

*(Compatibility Note: Existing `/api/v1/ml/scenarios*` endpoints in [ml.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/ml.py) and `app/ml/scenarios.py` were intentionally preserved unchanged so existing Phase 7 & Phase 8 governance tests remain intact.)*

---

## 3. Architecture & Implemented Files

### Backend (`/api/v1/scenarios/*`)
- [scenarios.py (Schemas)](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/scenarios.py) — Pydantic v2 schemas for directory catalogs, unit-typed shock requests (`%`, `pp`, `bps`, `abs`), primary/secondary impacts, trajectory points, sensitivity sweep curves, transmission channel nodes, plain-English explanations, scenario comparisons, and saved workspace items.
- [scenario_lab_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/scenario_lab_service.py) — Core empirical Scenario Laboratory engine & PostgreSQL persistence manager:
  - **8 Scenario Categories & 28 Templates:** `external_sector`, `monetary_policy`, `fiscal_policy`, `investment_growth`, `employment_labour`, `food_commodity`, `inflation_yields`, and `custom_experiment` (`22` empirically computable across live PostgreSQL + FRED monthly feeds; `6` honestly gated as `SOURCE_NOT_ONBOARDED`).
  - **Unit-Safe Validation & Conversion:** Enforces compatible shock units by indicator family (`rate_pct` accepts `pp`, `bps`, `%`; price/FX benchmarks accept `%`, `abs`), checks laboratory stress bounds after unit normalization, converts `100 bps == 1 pp`, and rejects incompatible requests with HTTP `400` (`INVALID_SHOCK_UNIT` / `INVALID_SCENARIO_PARAMETERS`).
  - **Empirical Sensitivity & Lag Alignment:** Aligns same-frequency non-missing observations (`core.economic_observations` via `EconomicAnalyticsEngine` and `TransmissionMonthlyProvider`) without frequency blending or interpolation; computes OLS slope (`β`), standard error, Pearson `r`, `R²`, p-value, residual `AR(1)` check, and companion first-difference OLS (`diff_slope_beta`, `diff_r_squared`), plus explicit `ml.model_registry` governance status (`Method C` reported honestly as candidate univariate models awaiting approval).
  - **Trajectories & Sensitivity Sweeps:** Produces horizon counterfactual paths (`t0` observed anchor through `t+H` hypothetical bounds with `lag_periods`, `duration_periods`, and `sustained` / `temporary` / `tapered` profiles) and multi-point sensitivity curves with 95% confidence bounds.
  - **RBAC Workspace Persistence (`ml.policy_simulations`):** Saves computable scenarios only (`400 SCENARIO_NOT_COMPUTABLE` on blocked scenarios) with user FK ownership, timestamps, methodology version (`scenario_lab_v2.0`), rename, duplicate, and delete operations.
- [scenarios.py (Endpoints)](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/scenarios.py) & [api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/api.py) — Exposes:
  - `GET /api/v1/scenarios/catalog`
  - `POST /api/v1/scenarios/evaluate`
  - `POST /api/v1/scenarios/compare`
  - `GET /api/v1/scenarios/saved`, `POST /api/v1/scenarios/saved`, `GET /api/v1/scenarios/saved/{scenario_id}`, `PATCH /api/v1/scenarios/saved/{scenario_id}`, `POST /api/v1/scenarios/saved/{scenario_id}/duplicate`, `DELETE /api/v1/scenarios/saved/{scenario_id}` (requiring `Permission.ANALYTICS_USE`, CSRF token on mutations, and owner/admin isolation).

### Frontend (`#scenarios`)
- [scenarioService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/scenarioService.js) — HTTP client wrappers over `/api/v1/scenarios/*` using `apiRequest` with `credentials: 'include'` and CSRF token handling.
- [ScenarioConfigPanel.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioConfigPanel.jsx) — 8-category filter pills, search box, `READY`/`GATED` template cards, custom frequency-matched indicator builder, unit-safe shock inputs/slider, profile/duration/lag/horizon controls, and login/save actions.
- [ScenarioResultsWorkspace.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioResultsWorkspace.jsx) — Stale-input banner when parameters change before re-evaluation, executive KPI cards with `ProvenanceModal` inspection links, 4 Recharts/diagram tabs (`Horizon Trajectory`, `Shock Sensitivity Curve`, `All Targets`, `Transmission Pathway`), and structured 6-part Plain-English Explanation Panel.
- [ScenarioComparatorPanel.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioComparatorPanel.jsx) — Side-by-side Scenario A vs B bar chart, spread diagnostics, and shared target table.
- [SavedScenariosWorkspace.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/SavedScenariosWorkspace.jsx) — Personal authenticated scenario management (reopen, compare, inline rename, duplicate, delete).
- [ScenariosPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Scenarios/ScenariosPage.jsx) — Integrated page orchestrating catalog load, initial evaluation, parameter invalidation, comparator, and saved scenarios.

---

## 4. Verification Results

### 4.1 Automated Backend Tests
- **New Test Suite:** [test_scenarios_lab.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_scenarios_lab.py)
  - Covers catalog categories (8) and un-onboarded template blocking (`SOURCE_NOT_ONBOARDED`), exact `pp` ↔ `bps` unit equivalence (`1.5 pp == 150 bps`), invalid unit/pair rejections (`400`), insufficient overlap gating (`INSUFFICIENT_DATA`), multi-scenario comparison, guest `401` and missing-CSRF `403` enforcement, blocked-scenario save rejection (`400`), and cross-user isolation (`403`) across get/rename/duplicate/delete.
  - Result against `economic_pulse_test`: `4 passed in 7.23s`.
- **Full Regression Suite (`pytest -q`):**
  - Executed across `backend/tests/` against PostgreSQL `economic_pulse_test`.
  - Result: **`91 passed, 12 warnings in 112.47s`** (zero failures, zero skipped).

### 4.2 Frontend Production Build
- Executed `npm run build` in `frontend/`:
  - Result: Exited `0` (`✓ 2437 modules transformed`, `✓ built in 11.43s`).

### 4.3 Live Browser UI & API Verification (`http://127.0.0.1:3000/#scenarios`)
- Verified cleanly with zero uncaught JS console errors and HTTP `200` on `/api/v1/scenarios/catalog?region_code=IND` and `/api/v1/scenarios/evaluate`:
  - All 8 category filters + 28 templates (`22` ready across templates + `35` custom indicators) rendered accurately.
  - Horizon trajectory chart, sensitivity curve chart, multi-target comparison table, and transmission pathway diagram rendered cleanly.
  - Parameter changes flagged stale banner until `Run Scenario Simulation` was clicked.
  - Side-by-side Scenario A (`GFCF +3 pp`) vs Scenario B (`GFCF -2 pp`) comparison table and bar chart computed and rendered cleanly.
  - Gated template `RBI Policy Repo Hike → Scheduled Bank Credit Growth` displayed `SOURCE_NOT_ONBOARDED` honesty guard without synthetic numbers.
  - `Custom Policy Experiment` dynamically filtered compatible frequency targets (`Annual` vs `Monthly`).
  - Clicking `Sign in to Save` opened the `Sign In to Economic Pulse` modal cleanly, and cross-page navigation to `#evidence` passed with zero regressions.

---

## 5. Pending Official Domestic Datasets (Transparently Gated)
Until non-commercial API/parser clearance and ETL onboarding complete, the following domestic sources remain explicitly gated (`SOURCE_NOT_ONBOARDED`):
- `RBI_POLICY_REPO_RATE` & `RBI_BANK_CREDIT_GROWTH` (RBI DBIE portal)
- `TRADESTAT_MERCHANDISE_IMPORTS` (DGCI&S TradeStat)
- `CGA_GOVT_CAPEX_PCT_GDP` & `CGA_FISCAL_DEFICIT_PCT_GDP` (CGA Monthly Accounts)
- `MOSPI_CFPI_FOOD_PCT` & historical quarterly `MOSPI_PLFS_UR_PCT` (MoSPI e-Sankhyiki API)
