# Economic Pulse — Phase 7.6 Report
## Honest Economic Scenario Simulation Engine

**Date:** December 6, 2026  
**Branch:** `feature/official-economic-datasets`  
**Status:** Complete

---

### 1. Summary

Phase 7.6 implemented [scenarios.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/ml/scenarios.py) (`EconomicScenarioService`, `SCENARIO_TEMPLATES`) to evaluate conditional macroeconomic shock scenarios strictly from aligned official datasets without fabricating hardcoded macroeconomic multipliers.

### 2. Scenario Templates (`SCENARIO_TEMPLATES`)

| Scenario Code | Driver Indicator | Target Indicator | Live `economic_pulse` Status |
|---|---|---|---|
| `crude_oil_increase` | `GLOBAL_BRENT_CRUDE_USD` | `WB_INFLATION_CPI_PCT` | `UNAVAILABLE_DOMESTIC_DATA` (Brent series awaits official ingestion) |
| `interest_rate_increase` | `RBI_POLICY_REPO_RATE` | `WB_GDP_GROWTH_PCT` | `UNAVAILABLE_DOMESTIC_DATA` (RBI DBIE awaits legal clearance) |
| `exchange_rate_depreciation` | `RBI_USD_INR_REF_RATE` | `TRADESTAT_MERCHANDISE_IMPORTS` | `UNAVAILABLE_DOMESTIC_DATA` (RBI FX & TradeStat awaiting onboarding) |
| `govt_expenditure_increase` | `CGA_GOVT_CAPEX_PCT_GDP` | `WB_GDP_GROWTH_PCT` | `UNAVAILABLE_DOMESTIC_DATA` (CGA Monthly Accounts awaiting onboarding) |
| `food_price_shock` | `MOSPI_CFPI_FOOD_PCT` | `WB_INFLATION_CPI_PCT` | `UNAVAILABLE_DOMESTIC_DATA` (MoSPI CFPI awaits API credentials) |

### 3. Conditional OLS Estimation & Persistence Safeguards

- When both driver and target series exist with sufficient overlapping periods (or custom `driver_indicator_override` / `target_indicator_override` pairs are supplied), `EconomicScenarioService.run_scenario` computes empirical conditional OLS sensitivity (`beta`), 95% confidence bands, assumptions, limitations, and persists user simulations into `ml.policy_simulations`.
- When any required driver or target feed is missing or has insufficient aligned pairs, `run_scenario` returns `status = "UNAVAILABLE_DOMESTIC_DATA"` (`computed = False`) listing `missing_required_series` instead of inventing arbitrary policy elasticity numbers.
- All scenario responses include `SCENARIO_DISCLAIMER`: *"Hypothetical scenario simulation output. Scenarios reflect conditional sensitivity under simplifying linear assumptions and historical associations; they do NOT predict actual future events and do NOT prove economic causality."*
- Verified in [test_ml_core_pipeline.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_ml_core_pipeline.py) (`test_scenario_simulation_honesty_and_persistence`) and [test_ml_api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_ml_api.py) (`test_ml_scenarios_api_authorization_and_isolation`).
