# Economic Pulse — Scenario Lab Comprehensive Audit Report (Part 1)

**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Active Branch:** `feature/official-economic-datasets`  
**Audit Date:** 2026-12-09  

---

## 1. Audited Files, Services & Infrastructure
- **Frontend UI & Clients:**
  - [ScenariosPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Scenarios/ScenariosPage.jsx), [ScenarioConfigPanel.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioConfigPanel.jsx), [ScenarioResultsWorkspace.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioResultsWorkspace.jsx), [ScenarioComparatorPanel.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/ScenarioComparatorPanel.jsx), [SavedScenariosWorkspace.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/scenarios/SavedScenariosWorkspace.jsx)
  - [scenarioService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/scenarioService.js), [mlService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/mlService.js), [apiService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/apiService.js), [scenariosData.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/data/scenariosData.js)
  - Reusable provenance & UI chrome: [ProvenanceMetaBar.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/common/ProvenanceMetaBar.jsx), [ProvenanceModal.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/common/ProvenanceModal.jsx), [App.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/App.jsx)
- **Backend APIs, Engines & Schemas:**
  - [scenarios.py (Endpoints)](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/scenarios.py), [scenario_lab_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/scenario_lab_service.py), [scenarios.py (Schemas)](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/scenarios.py)
  - Legacy ML scenarios: [ml.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/ml.py), `backend/app/ml/scenarios.py`, `backend/app/schemas/ml.py`
  - Shared data/econometric services: [analytics_engine_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/analytics_engine_service.py), [transmission_explorer_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/transmission_explorer_service.py), [transmission_monthly_provider.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/transmission_monthly_provider.py), [economy.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/economy.py)
- **Database, Migrations & Tests:**
  - [ml_layer.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/db/models/ml_layer.py) (`ml.policy_simulations`, `ml.model_registry`), [core_metadata.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/db/models/core_metadata.py), [core_observations.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/db/models/core_observations.py)
  - Migrations: `0001_initial_auth_and_audit.py`, `0002_canonical_economic_schema.py` (`test_canonical_economic_schema.py` asserts head == `0002_canonical_economic_schema`)
  - Tests: [test_scenarios_lab.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_scenarios_lab.py), [test_ml_api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_ml_api.py), [test_phase8_readiness.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_phase8_readiness.py) (Full `pytest`: `91 passed`).
- **Environment Constraints Observed:**
  - `backend/.venv` does NOT include external PDF packages (`reportlab`, `fpdf2`, `weasyprint`, `matplotlib`); PDF generation must be implemented cleanly in pure Python (standard ISO `%PDF-1.4` writer) or avoid failing on missing system binaries.
  - PostgreSQL `economic_pulse` holds `38` Core public indicator definitions (`35` national/global non-state + `8` state-level `IN_STATE_*` 2025-26/recent snapshots), plus `5` verified FRED monthly feeds (`FRED_IN_CPI_YOY_M`, `FRED_IN_CALL_RATE_M`, `FRED_IN_GSEC10Y_M`, `FRED_BRENT_CRUDE_M`, `FRED_USDINR_M`). All `ml.model_registry` entries currently have `status = 'candidate'` (univariate forecast candidates, none approved).

---

## 2. Diagnostic Breakdown (7 Required Audit Questions)

### 1. What Currently Works
- `/api/v1/scenarios/*` supports single-shock scenario evaluation (`28` templates across `8` categories, `22` computable + `6` gated), custom single-driver-to-target evaluation, `%` / `pp` / `bps` / `abs` type-safe validation, lagged aligned OLS with `R²` / `Pearson r` / `p-value` / `95%` confidence bounds / first-difference diagnostics, horizon trajectories, sensitivity curves, A vs B comparator, and authenticated workspace CRUD (`ml.policy_simulations`) with CSRF + RBAC owner isolation.
- Core `ProvenanceModal` (`observation_id`) and explicit `UNAVAILABLE_DOMESTIC_DATA` / `SOURCE_NOT_ONBOARDED` honesty gating are active.

### 2. What Is Incomplete Against Full Scenario Lab Specification
- **No Multiple Simultaneous Shocks (Part 2):** Users can only inject ONE shock driver per scenario rather than composing multi-shock policy/macro packages (e.g., Crude Oil `+15%` + INR `-3%` + Call Rate `+50 bps` + Export slowdown simultaneously) with explicit attribution per driver and independence caveats.
- **No Formal Input Role Tagging (Part 2):** Scenario parameters do not tag every individual field explicitly as `Official Observed Baseline`, `User-Defined Assumption`, `Historical Reference`, `Model Parameter`, or `Illustrative Value`.
- **Static Transmission View Instead of Interactive Channel Explorer (Part 3):** Current `Transmission Pathway` tab only lists `3–4` fixed step strings without distinguishing Economic Theory vs Observed Statistical Relationship vs Model-Based Estimate vs Causal Evidence vs Hypothetical Assumption, nor inspecting missing intermediate domestic links node-by-node.
- **No Multidimensional Sectoral Impact Explorer (Part 4):** No structured view across Households, Agriculture, Manufacturing, Transport, Services, Government Finances, External Sector, Businesses, Employment, and Investment showing where verified official data exists vs where only macro/aggregate coverage exists.
- **No Policy Decision Arena (Part 5):** Users cannot simulate or compare alternative policy responses (Fuel Tax Cuts, Targeted Household Support, Capex Adjustment, Monetary Tightening, Import Diversification, Strategic Reserves, Alternative Energy Investment) with transparent objectives, costs, fiscal/distributional trade-offs, and non-ranking safeguards.
- **No Historical Reality Check (Part 6):** Scenario results do not automatically pair against historical crisis/shock episodes (`VERIFIED_HISTORICAL_EVENTS` from `1991_bop_reforms`, `2008_gfc`, `2013_taper_tantrum`, `2016_inflation_targeting`, `2020_covid_shock`, `2022_commodity_tightening`) with actual observed indicator values, comparable conditions, structural differences, data gaps, and original base-year/vintage preservation.
- **Incomplete Comparison Dimensions (Part 7):** Comparator compares only baseline/projected values & deltas (`A` vs `B`), omitting side-by-side comparison of assumptions, policy responses, distributional exposure, historical episode references, and data availability gaps.
- **No Research Brief Generator or PDF Export (Part 8):** No 12-section structured research brief endpoint, traceability audit table, or downloadable `.pdf` export.

### 3. What Is Still Hardcoded or Simulated
- [scenariosData.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/data/scenariosData.js) and `ApiService.simulateScenario` in [apiService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/apiService.js) remain legacy hardcoded static demo structures (kept unused by `ScenariosPage.jsx`).
- Inside `ScenarioLabService`: theoretical transmission narratives/mechanisms and horizon time-paths (`t+1..t+H`) are explicitly illustrative linear OLS counterfactuals (`sustained` / `temporary` / `tapered` scaling applied to `slope_beta`), NOT dynamic DSGE or structural VAR causal simulations.

### 4. What Uses Real Official Observations
- National/Global Annual benchmarks in Core PostgreSQL `core.economic_observations` (e.g., `WB_GDP_GROWTH_PCT`, `WB_INFLATION_CPI_PCT`, `WB_GFCF_PCT_GDP`, `WB_TAX_REVENUE_PCT_GDP`, `WB_CENTRAL_GOVT_DEBT_PCT_GDP`, `WB_EXPORTS_PCT_GDP`, `WB_IMPORTS_PCT_GDP`, `WB_CURRENT_ACCOUNT_PCT_GDP`, `WB_FX_INR_PER_USD`, `WB_LENDING_INTEREST_RATE_PCT`, `WB_REAL_INTEREST_RATE_PCT`, `WB_BROAD_MONEY_PCT_GDP`, `WB_PRIVATE_CREDIT_PCT_GDP`, `WB_GROSS_SAVINGS_PCT_GDP`, `WB_GVA_AGRI_PCT_GDP`, `WB_GVA_INDUSTRY_PCT_GDP`, `WB_GVA_MFG_PCT_GDP`, `WB_GVA_SERVICES_PCT_GDP`, `WB_MFG_GROWTH_PCT`, `WB_UNEMPLOYMENT_ILO_PCT`, `WB_LABOR_FORCE_TOTAL`).
- Monthly high-frequency feeds via `TransmissionMonthlyProvider` (`FRED_BRENT_CRUDE_M`, `FRED_USDINR_M`, `FRED_IN_CPI_YOY_M`, `FRED_IN_CALL_RATE_M`, `FRED_IN_GSEC10Y_M`).
- Full provenance lineage (`/api/v1/economy/provenance/{observation_id}`), original units, frequency definitions, methodology versions, and vintages preserved in Core PostgreSQL.

### 5. What Analytical Methods Are Actually Implemented
- Exact unit normalization (`%` relative, `pp`, `bps`, `abs`).
- Frequency-safe exact period alignment (zero resampling/blending across `A` vs `M`).
- Aligned lagged OLS (`Y_t ~ X_{t-lag}`), Pearson `r`, `p-value`, `R²`, `slope_beta`, `slope_std_err`, `95%` confidence bounds (`±1.96 × SE × |ΔX|`), residual `AR(1)` persistence check, and companion first-difference OLS (`ΔY_t ~ ΔX_{t-lag}`).
- **Unavailable / Gated Method:** Multivariate ML (`Method C`) is unavailable because registered `ml.model_registry` artifacts are all unapproved univariate time-series forecast candidates; no causal inference / RCT / structural VAR solver exists in backend packages (`statsmodels` / `scikit-learn` cross-shock estimators are not deployed).

### 6. What Functionality Is Merely Represented by UI (vs Needs Backend Backing)
- Sectoral/distributional exposure cards, policy trade-off comparison, historical reality check comparison, interactive transmission link inspection, full 12-section research brief generation, and downloadable PDF export do not yet exist in the UI or backend.

### 7. What Cannot Currently Be Calculated Because Official Data Is Missing
- Daily/announcement **RBI Policy Repo Rate** & **Scheduled Bank Sectoral Credit Growth** (`RBI_POLICY_REPO_RATE`, `RBI_BANK_CREDIT_GROWTH` — monthly overnight call rate serves only as an explicit proxy).
- **DGCI&S TradeStat HS-level Oil & Merchandise Imports** (`TRADESTAT_MERCHANDISE_IMPORTS`).
- **CGA Monthly Government Capital Expenditure & Gross Fiscal Deficit** (`CGA_GOVT_CAPEX_PCT_GDP`, `CGA_FISCAL_DEFICIT_PCT_GDP`).
- **MoSPI Food CPI (CFPI)** & historical multi-year national quarterly **PLFS Unemployment / Rural Wage** series (`MOSPI_CFPI_FOOD_PCT`, `MOSPI_PLFS_UR_PCT`, `MOSPI_WAGE_INDEX`), plus household micro-quintile consumption & retail pump-price excise pass-through schedules.
