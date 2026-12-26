# Economic Pulse — Homepage Indicator Data Integration Report

**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Branch:** `feature/official-economic-datasets`  
**Date:** December 7, 2026  

---

## 1. Original Root Causes

Before this fix, visiting the Economic Pulse Homepage (`#home`) displayed **`"Not Available"` (`Awaiting Data`)** across its top 5 prominent cards even though **`1,302` Core state-level observations** (`1,259` non-missing state/UT + `6` `IND` PLFS + `37` official `NA` nulls) and **`30` World Bank WDI series** were already verified in PostgreSQL:

1. **Geographic Scope Mismatch (`IN_STATE_*` queried against `IND`):**  
   `HomePage.jsx` fetched `/api/v1/economy/indicators?region_code=IND&page_size=25`. Because `list_public_indicators` orders by `(priority_tier ASC, indicator_code ASC)`, the five `P0` state-only series (`IN_STATE_GSDP_CONST_GROWTH_PCT`, `IN_STATE_NSDP_CURRENT_INR`, `IN_STATE_NSDP_GROWTH_PCT`, `IN_STATE_PC_NSDP_CURRENT_INR`, `IN_STATE_PC_NSDP_GROWTH_PCT`) sorted alphabetically **first** ahead of all `WB_*` national series. Those 5 indicators contain zero `IND` country rows by design (their observations belong strictly to Indian States and UTs `IN-*`), causing cards #1–#5 on the Homepage to render `"Not Available"`.
2. **Pagination Truncation (`page_size=25` of `38` indicators):**  
   Because `page_size` was `25` out of `38` total indicators (`8` `IN_STATE_*` + `30` `WB_*`), `13` valid `P1` verified India national indicators (`WB_GVA_AGRI_PCT_GDP`, `WB_GVA_INDUSTRY_PCT_GDP`, `WB_GVA_SERVICES_PCT_GDP`, `WB_GVA_MFG_PCT_GDP`, `WB_MFG_GROWTH_PCT`, `WB_PRIVATE_CREDIT_PCT_GDP`, `WB_GDP_DEFLATOR_PCT`, `WB_GROSS_SAVINGS_PCT_GDP`, `WB_LABOR_FORCE_TOTAL`, `WB_BROAD_MONEY_PCT_GDP`, `WB_CPI_INDEX_2010`, `WB_FDI_NET_INFLOWS_USD`, `WB_REAL_INTEREST_RATE_PCT`) were cut off from the Homepage altogether.
3. **Lack of Sub-National State Section & Geographic Isolation:**  
   The Homepage had no dedicated sub-national card section or state selector (`IN-TG`, `IN-MH`, `IN-AP`, etc.) despite onboarding `1,259` valid state observations. Furthermore, selecting a state like `'tg'` elsewhere could bleed an unprefixed lowercase code into `HomePage` state without normalization.
4. **Incomplete Status Vocabulary, Missing Sparklines, & Missing Indian Unit Formatting:**  
   `PublicIndicatorSummary` lacked distinct status codes (`AVAILABLE`, `AWAITING_OFFICIAL_DATA`, `QUARANTINED`, `SOURCE_NOT_ONBOARDED`), `geographic_scope`, `quarantined_count`, `missing_period_count`, and `sparkline` series. `HomePage.jsx` also lacked formatters for `INR_CRORE`, `INR_PCAP`, `INR_PER_USD`, `INDEX_2010_100`, `USD_PCAP_CONST_2015`, and `USD_BN_FLOW_CURR`, and its `Explore` action did not pass the clicked indicator & region to `IndicatorsPage.jsx`.

---

## 2. Indicator-by-Indicator Availability Audit (`economic_pulse` PostgreSQL)

### 2A. National-Capable Indicators (`scope=national`, Evaluated on `IND` — `33 / 33 AVAILABLE`)

| # | Indicator Code | Source Dataset | Core Obs (`IND`) | Latest Period & Value (`IND`) | Quarantined Rows (`IND`) | Availability Status (`IND`) |
|---:|---|---|---:|---|---:|---|
| 1 | `IN_STATE_PLFS_LFPR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 2 | `2025-26 Q2`: `55.10%` | 0 | `AVAILABLE` (`mixed`) |
| 2 | `IN_STATE_PLFS_WPR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 2 | `2025-26 Q2`: `52.20%` | 0 | `AVAILABLE` (`mixed`) |
| 3 | `IN_STATE_PLFS_UR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 2 | `2025-26 Q2`: `5.20%` | 0 | `AVAILABLE` (`mixed`) |
| 4 | `WB_BROAD_MONEY_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 62 | `2021`: `82.10%` | 0 | `AVAILABLE` |
| 5 | `WB_CENTRAL_GOVT_DEBT_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 29 | `2018`: `46.52%` | 0 | `AVAILABLE` |
| 6 | `WB_CPI_INDEX_2010` | `WB_WDI_GLOBAL_BENCHMARKS` | 61 | `2020`: `183.0` (`2010=100`) | 5 | `AVAILABLE` |
| 7 | `WB_CURRENT_ACCOUNT_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 50 | `2025`: `-0.51%` | 1 | `AVAILABLE` |
| 8 | `WB_EXPORTS_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `22.26%` | 0 | `AVAILABLE` |
| 9 | `WB_FDI_NET_INFLOWS_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 36 | `2005`: `$7.3B` | 20 | `AVAILABLE` |
| 10 | `WB_FX_INR_PER_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `₹87.16/$` | 0 | `AVAILABLE` |
| 11 | `WB_FX_RESERVES_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 43 | `2002`: `$71.6B` | 23 | `AVAILABLE` |
| 12 | `WB_GDP_CONSTANT_2015_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `$3.69T` | 0 | `AVAILABLE` |
| 13 | `WB_GDP_CURRENT_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `$3.96T` | 9 | `AVAILABLE` |
| 14 | `WB_GDP_DEFLATOR_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 65 | `2025`: `0.97%` | 0 | `AVAILABLE` |
| 15 | `WB_GDP_GROWTH_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 62 | `2025`: `7.57%` | 4 | `AVAILABLE` |
| 16 | `WB_GDP_PER_CAPITA_CONST_2015` | `WB_WDI_GLOBAL_BENCHMARKS` | 59 | `2020`: `$1,807` | 7 | `AVAILABLE` |
| 17 | `WB_GDP_PER_CAPITA_CURRENT_USD` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `$2,702` | 5 | `AVAILABLE` |
| 18 | `WB_GFCF_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `31.68%` | 0 | `AVAILABLE` |
| 19 | `WB_GROSS_SAVINGS_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 51 | `2025`: `34.70%` | 0 | `AVAILABLE` |
| 20 | `WB_GVA_AGRI_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `16.23%` | 0 | `AVAILABLE` |
| 21 | `WB_GVA_INDUSTRY_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `25.20%` | 0 | `AVAILABLE` |
| 22 | `WB_GVA_MFG_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `13.47%` | 0 | `AVAILABLE` |
| 23 | `WB_GVA_SERVICES_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `49.34%` | 0 | `AVAILABLE` |
| 24 | `WB_IMPORTS_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `24.01%` | 0 | `AVAILABLE` |
| 25 | `WB_INFLATION_CPI_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 65 | `2025`: `2.40%` | 4 | `AVAILABLE` |
| 26 | `WB_LABOR_FORCE_TOTAL` | `WB_WDI_GLOBAL_BENCHMARKS` | 36 | `2025`: `617.6M` | 0 | `AVAILABLE` |
| 27 | `WB_LENDING_INTEREST_RATE_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 45 | `2022`: `8.57%` | 0 | `AVAILABLE` |
| 28 | `WB_MFG_GROWTH_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 65 | `2025`: `11.53%` | 0 | `AVAILABLE` |
| 29 | `WB_POPULATION_TOTAL` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `1.464B` | 0 | `AVAILABLE` |
| 30 | `WB_PRIVATE_CREDIT_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 66 | `2025`: `44.03%` | 0 | `AVAILABLE` |
| 31 | `WB_REAL_INTEREST_RATE_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 45 | `2022`: `5.56%` | 0 | `AVAILABLE` |
| 32 | `WB_TAX_REVENUE_PCT_GDP` | `WB_WDI_GLOBAL_BENCHMARKS` | 46 | `2022`: `6.93%` | 0 | `AVAILABLE` |
| 33 | `WB_UNEMPLOYMENT_ILO_PCT` | `WB_WDI_GLOBAL_BENCHMARKS` | 28 | `2018`: `7.65%` | 7 | `AVAILABLE` |

*Note on Quarantined Tails (`WB_*`):* Indicators such as `WB_FX_RESERVES_USD` (`23` quarantined), `WB_FDI_NET_INFLOWS_USD` (`20` quarantined), `WB_GDP_CURRENT_USD` (`9`), `WB_UNEMPLOYMENT_ILO_PCT` (`7`), and `WB_CPI_INDEX_2010` (`5`) retain quarantined outlier rows in `staging.staging_observations`. Per strict governance rules, quarantined rows are excluded from `core.economic_observations` and transparently surfaced on each indicator card without automatic approval.

### 2B. Sub-National State Indicators (`scope=subnational`, Evaluated on Default Telangana `IN-TG` — `7 / 8 AVAILABLE`)

| # | Indicator Code | Source Dataset | Total Subnational Core Obs | Latest Period & Value (`IN-TG`) | Quarantined Rows (`IN-TG`) | Availability Status (`IN-TG`) |
|---:|---|---|---:|---|---:|---|
| 1 | `IN_STATE_NSDP_CURRENT_INR` | `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) | 267 (34 States/UTs) | `2024-25`: `₹14,87,039 Cr` | 1 | `AVAILABLE` |
| 2 | `IN_STATE_NSDP_GROWTH_PCT` | `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) | 275 (34 States/UTs) | `2024-25`: `12.01%` | 1 | `AVAILABLE` |
| 3 | `IN_STATE_PC_NSDP_CURRENT_INR` | `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) | 272 (34 States/UTs) | `2024-25`: `₹3,87,623` | 0 | `AVAILABLE` |
| 4 | `IN_STATE_PC_NSDP_GROWTH_PCT` | `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) | 274 (34 States/UTs) | `2024-25`: `11.48%` | 1 | `AVAILABLE` |
| 5 | `IN_STATE_GSDP_CONST_GROWTH_PCT` | `GOI_ES_STATE_INCOME_APPENDIX` (`MOSPI`) | 39 (20 Major States) | `None` (excluded from 20-state Table `8.9A`) | 0 | `AWAITING_OFFICIAL_DATA` |
| 6 | `IN_STATE_PLFS_LFPR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 44 (22 States/UTs) | `2025-26 Q2`: `51.40%` | 0 | `AVAILABLE` |
| 7 | `IN_STATE_PLFS_WPR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 44 (22 States/UTs) | `2025-26 Q2`: `46.80%` | 0 | `AVAILABLE` |
| 8 | `IN_STATE_PLFS_UR_CWS_PCT` | `GOI_ES_STATE_PLFS_APPENDIX` (`PLFS_MOSPI`) | 44 (22 States/UTs) | `2025-26 Q2`: `8.90%` | 0 | `AVAILABLE` |

*(For the 20 states included in Economic Survey Table `8.9A`, such as Maharashtra `IN-MH`, Karnataka `IN-KA`, Tamil Nadu `IN-TN`, and Andhra Pradesh `IN-AP`, **`8 / 8`** sub-national indicators report `AVAILABLE`.)*

---

## 3. Corrections Implemented

### Backend API & Schemas
- [economy.py schema](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/economy.py): Added `availability_status` (`AVAILABLE`, `AWAITING_OFFICIAL_DATA`, `QUARANTINED`, `SOURCE_NOT_ONBOARDED`), `geographic_scope`, `latest_methodology_code`, `quarantined_count`, `missing_period_count`, `is_missing_latest`, and `sparkline` to `PublicIndicatorSummary`.
- [economy.py endpoint](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/economy.py):
  - Added optional `scope` filter (`all`, `national`, `subnational`) on `GET /api/v1/economy/indicators` while maintaining full backwards compatibility for unfiltered requests.
  - Updated `_build_indicator_summary` to isolate region-specific observations and staging quarantines, classify exact availability status across the 4 states without promoting quarantined rows or substituting missing NULLs with `0`, and return real sparkline values from valid Core series.

### Frontend Homepage & Exploration Flow
- [HomePage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Home/HomePage.jsx):
  - Split Homepage metrics into two cleanly isolated sections: **Verified National Macroeconomic Indicators** (`scope=national`, `page_size=50`, default `IND`) and **Official State & UT Economic Indicators** (`scope=subnational`, `page_size=50`, default `IN-TG` with selector for all 38 registered States/UTs).
  - Normalized geographic state codes so sub-national map selections never break national queries.
  - Added currency/index formatters for `INR_CRORE`, `INR_PCAP`, `INR_PER_USD`, `INDEX_2010_100`, `USD_PCAP_CONST_2015`, and `USD_BN_FLOW_CURR`.
  - Preserved visually distinct loading, empty (`NoDataNotice`), and error alert states for both sections, and wired `Explore` to pass `{ code, regionCode }`.
- [IndicatorCard.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/cards/IndicatorCard.jsx):
  - Replaced misleading `"Not Available"` / `"vs prev 2025"` labels with clear status badges (`AVAILABLE`, `QUARANTINED`, `SOURCE_NOT_ONBOARDED`, `AWAITING_OFFICIAL_DATA`), scope badges (`National • IND`, `State • IN-TG`), reporting period + unit metadata, optional quarantine review chip, sparkline preview, and `"Official data awaiting onboarding"` placeholder text when no valid Core value exists.
- [App.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/App.jsx) & [IndicatorsPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/Indicators/IndicatorsPage.jsx):
  - Connected `selectedIndicator` deep-linking so clicking `Explore` on any Homepage card opens that exact indicator and geography (including Indian states `IN-*`) in `IndicatorsPage`.

---

## 4. Before vs. After Homepage Coverage

| Metric | Before | After |
|---|---|---|
| National Cards (`IND`) Shown on Homepage | 25 total (`5` `"Not Available"` state cards at top + `20` active `IND`; `13` valid `P1` indicators truncated) | **33 / 33 `AVAILABLE`** (`0` `"Not Available"` cards; all `30` WDI + `3` All-India PLFS visible) |
| Sub-National State Cards on Homepage | `0` state-focused section | **`8` dedicated state indicators** (`7 / 8 AVAILABLE` for `IN-TG`; `8 / 8 AVAILABLE` for `20` Table `8.9A` states) |
| Geographic Isolation | `IN_STATE_*` mixed into `IND` listing; lowercase SVG IDs (`tg`) could leak | Strict `scope=national` vs `scope=subnational` separation |
| Card Sparklines & Formats | No sparklines on Homepage; missing INR Crore / Per-Capita formatters | Real PostgreSQL sparklines + `₹... Cr` / `₹...` formatters |
| Availability Semantics | Flat `"Not Available"` for all gaps | Distinct `AVAILABLE`, `QUARANTINED`, `SOURCE_NOT_ONBOARDED`, and `AWAITING_OFFICIAL_DATA` statuses |

---

## 5. Verification Results

- **PostgreSQL-vs-Live-API Exact Parity Check:** Executed direct Python verification comparing every `AVAILABLE` item returned by `GET /api/v1/economy/indicators?region_code=IND&scope=national&page_size=50` (`33 / 33`) and `GET /api/v1/economy/indicators?region_code=IN-TG&scope=subnational&page_size=50` (`7 / 8`) against `core.economic_observations`: **`EXACT_MATCH_COUNT: 40`** (100% value and reference period match).
- **Backend Pytest Suite (`economic_pulse_test`):** **`78 passed, 0 failed`** (`pytest -q`, including new [test_homepage_indicators.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_homepage_indicators.py)).
- **Frontend Production Build (`npm run build`):** Passed cleanly (`vite build` built in `15.07s`).
- **Live Browser Verification (`http://127.0.0.1:3000`):** Verified `33/33 VERIFIED LIVE` National `IND` grid with `105` SVG sparkline polylines and `0` `"Not Available"` cards; verified `7/8 VERIFIED LIVE` Telangana (`IN-TG`) state grid plus honest `AWAITING_OFFICIAL_DATA` Real GSDP Growth card; verified `Explore` navigation into `#indicators`; and confirmed `#regional` India map, `#forecasts`, `#explainable-ai`, `#scenarios`, and `#admin` RBAC guard render with **0 console errors** and **0 HTTP 4xx/5xx failures**.

---

## 6. Remaining Genuine Data Gaps (Not Masked)

1. **Real GSDP Constant Growth (`IN_STATE_GSDP_CONST_GROWTH_PCT`) for 14 non-Table-`8.9A` States/UTs (including Telangana `IN-TG`) and Nominal GSDP / Sectoral GVA:** Published in RBI Handbook of Statistics on Indian States (Akamai bot-gated / `NON_COMMERCIAL_ONLY` legal review) and MoSPI e-Sankhyiki `/api/nas/` (awaiting verified API credentials/query parameters). Honestly reported as `AWAITING_OFFICIAL_DATA` on the state grid and `OFFICIAL_EXISTS_AWAITING_INGESTION` on Regional Analysis.
2. **Quarantined Outlier Tails (`10` `WB_*` series & `FY 2020-21` COVID state contractions):** Preserved in `staging.staging_observations` with `dq_state = 'QUARANTINED'` awaiting human review (`review_outlier_validation`), never silently approved into `core.economic_observations`.
3. **Standalone Pre-Merger / Island UTs (`IN-DN`, `IN-DD`, `IN-LD`) and Official `NA` Cells (`37` `Core` rows):** Preserved cleanly as `is_missing=True` (`NULL`), never replaced with zero.
