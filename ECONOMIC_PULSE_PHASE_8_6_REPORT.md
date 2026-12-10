# Economic Pulse — Phase 8.6 Report
## Advanced Economic Scenario Engine

**Date:** December 6, 2026  
**Branch:** `feature/official-economic-datasets`  
**Status:** Complete

---

### 1. Summary

Phase 8.6 upgraded [scenarios.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/ml/scenarios.py) (`EconomicScenarioService`) and [ScenariosPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Scenarios/ScenariosPage.jsx) to support both empirical multi-decade shock scenarios and honest unavailable-data gating across domestic policy templates.

### 2. Scenario Inventory & Empirical Rigor

1. **Empirical Historical Scenarios (Operational on Live `economic_pulse`):**
   - `exchange_rate_depreciation_fx`: `WB_FX_INR_PER_USD` -> `WB_IMPORTS_PCT_GDP` (`66` aligned annual pairs)
   - `lending_rate_investment_shock`: `WB_LENDING_INTEREST_RATE_PCT` -> `WB_GFCF_PCT_GDP` (`45` aligned pairs)
   - `export_demand_shock`: `WB_EXPORTS_PCT_GDP` -> `WB_GDP_GROWTH_PCT` (`65` aligned pairs)
   - `tax_revenue_fiscal_shock`: `WB_TAX_REVENUE_PCT_GDP` -> `WB_CENTRAL_GOVT_DEBT_PCT_GDP` (`29` aligned pairs)
2. **Gated Domestic Policy Templates (`UNAVAILABLE_DOMESTIC_DATA` until upstream sources clear):**
   - `crude_oil_increase` (`GLOBAL_BRENT_CRUDE_USD`)
   - `interest_rate_increase` (`RBI_POLICY_REPO_RATE`)
   - `exchange_rate_depreciation` (`RBI_USD_INR_REF_RATE` -> `TRADESTAT_MERCHANDISE_IMPORTS`)
   - `govt_expenditure_increase` (`CGA_GOVT_CAPEX_PCT_GDP`)
   - `food_price_shock` (`MOSPI_CFPI_FOOD_PCT`)
3. **Statistical Diagnostics & Epistemology:**
   - Computed scenarios return conditional OLS `slope_beta`, standard error `slope_se`, `r_squared`, `sample_size`, `95%` confidence bounds, explicit `SCENARIO_DISCLAIMER` distinguishing hypothetical conditional sensitivities from forecasts and causal claims, and user-isolated persistence (`ml.policy_simulations`).
