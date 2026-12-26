# Economic Pulse — Transmission & Relationships Intelligence Master Rebuild Report

**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Branch:** `feature/official-economic-datasets`  
**Module:** Economic Transmission & Relationships Intelligence (`RelationshipsPage.jsx`, `/api/v1/economy/transmission*`)

---

## 1. Root-Cause Audit Summary

1. **Legacy Registry Ordering & Unregistered Placeholders:**  
   `/api/v1/economy/transmission` previously listed placeholder policy-rate/credit/trade channels first whose indicator codes (`RBI_POLICY_REPO_RATE`, `RBI_BANK_CREDIT_GROWTH`, `RBI_USD_INR_REF_RATE`, `TRADESTAT_MERCHANDISE_IMPORTS`, `GLOBAL_BRENT_CRUDE_USD`, `MOSPI_PLFS_UR_PCT`, `MOSPI_CFPI_FOOD_PCT`, `CGA_GOVT_CAPEX_PCT_GDP`) were unregistered in PostgreSQL (`n = 0`, `INSUFFICIENT_DATA`), while burying 7 empirical PostgreSQL channels (`n = 28` to `66`).
2. **Legacy UI Limitations:**  
   The previous `RelationshipsPage.jsx` rendered static channel cards with 0 paired observations on top and lacked dual-series selection, transformations, scatter/OLS diagnostics, lag cross-correlation, rolling stability, structural break tests, historical shock windows, or provenance metadata.
3. **Institutional Source Boundary Verification:**  
   `https://data.rbi.org.in/DBIE/` serves an interactive SAP BusinessObjects UI (`text/html`, non-commercial terms) rather than an open REST endpoint. Rather than fabricating missing series, five verified monthly public series on St. Louis FRED (`INDCPIALLMINMEI`, `IRSTCI01INM156N`, `INDIRLTLT01STM`, `DCOILBRENTEU`, `DEXINUS`) were integrated via a dedicated disk-cached provider alongside existing PostgreSQL National (WDI) and Indian State/UT series (`n = 2` to `66` per series).

---

## 2. Backend & Frontend Architecture Implemented

### Backend Modules (`backend/`)
- **`app/services/transmission_monthly_provider.py`**  
  `TransmissionMonthlyProvider` and `MONTHLY_SERIES_CATALOG` serving 5 verified monthly series (`FRED_IN_CPI_YOY_M`, `FRED_IN_CALL_RATE_M`, `FRED_IN_GSEC10Y_M`, `FRED_BRENT_CRUDE_M`, `FRED_USDINR_M`) using serialized `urllib.request` (`_FRED_FETCH_LOCK`), monthly mean aggregation with a minimum 15 trading-days/month guard on daily series (`DCOILBRENTEU`, `DEXINUS`), and file caching in `data_raw/market_cache/`.
- **`app/services/transmission_explorer_service.py`**  
  `TransmissionExplorerService` exposing `get_catalog` (`38` indicators for `IND`, `9` `RELATIONSHIP_TEMPLATES`) and `analyze` with:
  - Series transformations (`level`, `pct_change`, `yoy_growth`, `diff`, `index_100`) applied prior to window filtering.
  - Strict inner alignment on shared frequency (`M`, `A`, `Q`) with explicit `INCOMPATIBLE_FREQUENCIES` / `INSUFFICIENT_DATA` blocking.
  - Lag shifting `k` in `[-4, +4]`.
  - Descriptive statistics: Pearson `r`, 95% Fisher CI, Spearman `rho`, `p`-values, non-causality disclaimer, conditional OLS regression (`slope_beta`, `intercept_alpha`, `r_squared`, `slope_std_err`, `t_stat`, `residual_std_err`), AR(1) persistence (`ar1_a`, `ar1_b`, `residual_ar1`) with spurious-regression guard (`ols_appropriate`), structural break early/late split, rolling correlations, cross-correlations (`-4..+4`), `6` `VERIFIED_HISTORICAL_EVENTS` shock window matches, and `theory_vs_observed`.
- **`app/services/transmission_service.py`**  
  Updated `TRANSMISSION_CHANNELS` ordering so the `7` empirical PostgreSQL channels (`SUFFICIENT_COMPATIBLE_DATA`) precede the `7` unregistered feed channels (`INSUFFICIENT_DATA`) on `/api/v1/economy/transmission`.
- **`app/schemas/economy.py` & `app/api/v1/endpoints/economy.py`**  
  Added `GET /api/v1/economy/transmission/catalog` and `GET /api/v1/economy/transmission/analyze` alongside typed Pydantic response models (`PublicTransmissionCatalogResponse`, `PublicTransmissionAnalyzeResponse`, etc.).
- **`tests/test_transmission_explorer.py`**  
  Unit and integration test suite covering monthly provider guards, explorer endpoints, frequency blocks, and econometric diagnostics.

### Frontend Modules (`frontend/src/`)
- **`services/economyService.js`**: Added `getTransmissionCatalog` and `analyzeTransmission`.
- **`components/relationships/RelationshipExplorerBar.jsx`**: Predefined 9 template selector, searchable Indicator A & B pickers, transform selectors (`level`, `pct_change`, `yoy_growth`, `diff`, `index_100`), geography selector (`IND`, global benchmarks, Indian States/UTs), frequency filter, lag selector (`-4..+4`), 4-digit year range filter, Swap, and Draft->Invalidate->Execute state guard.
- **`components/relationships/StatisticalDiagnosticsPanel.jsx`**: Non-causality banner, plain-English summary, Pearson `r`, Spearman `rho`, 95% CI, OLS diagnostics, AR(1) spurious-trend notice, and structural break split.
- **`components/relationships/TransmissionChartsPanel.jsx`**: 4-tab Recharts workspace (`1. Time Series`, `2. Indexed (100)`, `3. Scatter & OLS`, `4. Lags & Rolling`).
- **`components/relationships/TransmissionTheoryPanel.jsx`**: Economic theory vs observed empirical comparison, confounding factors, and institutional data boundaries.
- **`components/relationships/HistoricalEventsAndProvenancePanel.jsx`**: Matched historical shock windows (`VERIFIED_HISTORICAL_EVENTS`) and expandable alignment/dataset provenance metadata.
- **`pages/Relationships/RelationshipsPage.jsx`**: Orchestrates the complete workspace, defaulting to `cpi_vs_policy_rate` (`FRED_IN_CPI_YOY_M` vs `FRED_IN_CALL_RATE_M`, `lag = +1`), plus a collapsible Core Transmission Registry status audit accordion (`14` pathways from `/api/v1/economy/transmission`).

---

## 3. Live API Verification Across Catalog & All 9 Predefined Templates

Verified against running FastAPI daemon (`http://127.0.0.1:8000/api/v1/economy/transmission/*`):

- **Catalog (`region_code=IND`):** `38` public indicators (`5` `OFFICIAL_MONTHLY_PROVIDER` + `33` `CORE_POSTGRES` series) and `9` templates.
- **Legacy `/transmission?region_code=IND`:** `14` channels total — `7` `SUFFICIENT_COMPATIBLE_DATA` (`n = 28` to `66`) and `7` `INSUFFICIENT_DATA` (`n = 0`, explicitly identifying missing unregistered official indicator codes).

| Template Code | Title | Pair (A -> B) | Freq | N | Window | Lag | Pearson `r` | Spearman `rho` | OLS Slope (`R^2`) | Spurious Risk (AR1) | Verdict Label |
|---|---|---|---|---:|---|---:|---:|---:|---:|---|---|
| `cpi_vs_policy_rate` | CPI Inflation vs Short-Term Policy / Call Rate | `FRED_IN_CPI_YOY_M` -> `FRED_IN_CALL_RATE_M` | M | 687 | `1968-01..2025-04` | +1 | `0.2916` | `0.4367` | `0.1208` (`0.0850`) *(suppressed)* | `true` (`0.9758` / `0.9947`) | Caution: Persistent Level Trend Risk |
| `rate_vs_credit` | Lending Interest Rate vs Private Credit Growth | `WB_LENDING_INTEREST_RATE_PCT` -> `WB_PRIVATE_CREDIT_PCT_GDP` | A | 45 | `1978..2023` | +1 | `-0.0139` | `-0.0994` | `-0.0304` (`0.0002`) | `false` (`0.9396` / `0.0703`) | Weak / Policy-Buffered in Full Sample |
| `crude_vs_cpi` | Crude Oil Prices vs Headline CPI Inflation | `FRED_BRENT_CRUDE_M` -> `FRED_IN_CPI_YOY_M` | M | 299 | `1988-06..2025-03` | +1 | `-0.0491` | `-0.0996` | `-0.0041` (`0.0024`) | `false` (`0.8749` / `0.9545`) | Weak / Policy-Buffered in Full Sample |
| `usdinr_vs_imports` | USD/INR Exchange Rate vs Imports (% of GDP) | `WB_FX_INR_PER_USD` -> `WB_IMPORTS_PCT_GDP` | A | 65 | `1961..2025` | 0 | `-0.1309` | `-0.2065` | `-0.0296` (`0.0171`) | `false` (`0.3208` / `0.1403`) | Observed Evidence Aligned with Multi-Channel Theory |
| `gdp_vs_unemployment` | Real GDP Growth vs Unemployment Rate | `WB_GDP_GROWTH_PCT` -> `WB_UNEMPLOYMENT_ILO_PCT` | A | 28 | `1991..2018` | 0 | `-0.3360` | `-0.3507` | `-0.0068` (`0.1129`) | `false` (`0.1236` / `0.6292`) | Observed Data Supports Expected Direction |
| `fiscal_vs_gdp_growth` | Central Tax Revenue Mobilization vs GDP Growth | `WB_TAX_REVENUE_PCT_GDP` -> `WB_GDP_GROWTH_PCT` | A | 43 | `1975..2018` | 0 | `0.2365` | `0.3244` | `0.7816` (`0.0559`) | `false` (`-0.0184` / `-0.0683`) | Observed Data Supports Expected Direction |
| `cpi_vs_10y_gsec_monthly` | CPI Inflation vs 10-Year Sovereign Bond Yield | `FRED_IN_CPI_YOY_M` -> `FRED_IN_GSEC10Y_M` | M | 160 | `2011-12..2025-03` | 0 | `0.5135` | `0.5369` | `0.1646` (`0.2637`) *(suppressed)* | `true` (`0.9386` / `0.9734`) | Caution: Persistent Level Trend Risk |
| `fixed_investment_gdp` | Fixed Capital Investment (GFCF) vs Real GDP Growth | `WB_GFCF_PCT_GDP` -> `WB_GDP_GROWTH_PCT` | A | 62 | `1961..2025` | 0 | `0.1105` | `0.0957` | `0.2147` (`0.0122`) | `false` (`-0.0889` / `0.0452`) | Weak / Policy-Buffered in Full Sample |
| `crude_vs_usdinr_monthly` | Brent Crude Oil vs USD/INR Exchange Rate (Monthly) | `FRED_BRENT_CRUDE_M` -> `FRED_USDINR_M` | M | 320 | `1988-06..2026-11` | 0 | `-0.3248` | `-0.3330` | `-0.0882` (`0.1055`) | `false` (`0.8722` / `0.9519`) | Differs from Simple Theoretical Sign |

---

## 4. Test, Build & Browser Verification Results

- **Frontend Production Build (`frontend/`):** `npm run build` (`vite v5.4.21`) exited with code `0` (`2427` modules transformed, built in `28.09s`).
- **Backend Automated Test Suite (`backend/`):** `pytest -q` finished with **`83 passed, 10 warnings in 175.19s`** (`0` failed, `0` skipped).
- **Live Browser Verification (`http://127.0.0.1:3000#relationships`):**
  - Default template (`CPI Inflation vs Short-Term Policy / Call Rate`, `n = 687`, `Lag k = +1`), all `4` chart tabs (`1. Time Series`, `2. Indexed (100)`, `3. Scatter & OLS`, `4. Lags & Rolling`), theory comparison, historical episodes, and metadata provenance rendered cleanly.
  - Verified template switching (`crude_vs_cpi`, `rate_vs_credit`, `cpi_vs_10y_gsec_monthly`), First Difference (`Δ`) transforms clearing AR(1) spurious trend risk (`n = 159`, `r = 0.159`, `beta = 0.033`), custom Lag (`+2`) and Date Range (`2012–2024`, `n = 154`), `Swap` (`k = -2`), `INCOMPATIBLE_FREQUENCIES` boundary notice on mixed Monthly + Annual pairs, and expanding the `View Registry` accordion (`14` channels).
  - Cross-route navigation check (`#home`, `#indicators`, `#markets`, `#regional`, `#relationships`) confirmed **0 console errors/page crashes** and **0 HTTP 4xx/5xx API failures** across all inspected requests.

---

## 5. Remaining Data Blockers (Honest Gaps)

- Domestic institutional APIs for **RBI Policy Repo Rate** (`RBI_POLICY_REPO_RATE`), **Scheduled Bank Credit Growth** (`RBI_BANK_CREDIT_GROWTH`), **TradeStat Merchandise Imports** (`TRADESTAT_MERCHANDISE_IMPORTS`), **MoSPI PLFS National Monthly/Quarterly Unemployment** (`MOSPI_PLFS_UR_PCT` — quarterly state-level PLFS exists in Core with `n = 2` quarters `2025-26 Q1..Q2`), **MoSPI Consumer Food Price Index** (`MOSPI_CFPI_FOOD_PCT`), and **CGA Government Capex** (`CGA_GOVT_CAPEX_PCT_GDP`) remain marked `INSUFFICIENT_DATA` in the legacy channel registry where open, redistributable programmatic feeds are unavailable without manual institutional portal ingestion.
