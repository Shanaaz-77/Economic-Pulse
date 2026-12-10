# Economic Pulse — Financial Markets Module Audit & Remediation Report

## 1. Executive Summary
A comprehensive backend, data-provider, and frontend audit of the **Economic Pulse Financial Markets (`#markets`)** module identified and resolved critical accuracy, timestamping, and licensing defects—most visibly the outdated hardcoded `₹83.82` USD/INR value stamped with a fabricated current UTC timestamp (`CURRENT_ISO`).

The module has been rebuilt onto a **provider-based, centralized data-freshness and licensing architecture** that integrates legitimate, verifiable public/open-attribution data feeds (`European Central Bank / Frankfurter`, `ExchangeRate-API Open Feed`, `U.S. EIA & OECD via St. Louis FRED`), enforces commercial licensing gates for `NSE`, `BSE`, `MCX`, and `FTSE` without synthetic substitution, and exposes identical verified values, timestamps, and statuses consistently across API responses, cards, detail panels, charts, comparison tabs, and AI dossier headers.

---

## 2. Root Causes Identified & Remediated

1. **Hardcoded Obsolete Prices & Dynamic Wall-Clock Fake Timestamps**:
   - *Root Cause:* `backend/app/data/market_store.py` stored static 2024 prices (`usdinr: 83.82`, `nifty50: 24850.50`, `sensex: 81420.10`, `banknifty: 51240.80`, `gsec10y: 6.86`, `gold: 75400.00`, `crude: 74.20`) and `GLOBAL_BENCHMARKS`, stamping `"last_updated": CURRENT_ISO` dynamically at import time. Duplicate static values also resided in `frontend/src/data/marketsData.js` and were served as silent client fallbacks by `FinancialMarketsPage.jsx` and `apiService.js`.
   - *Fix:* Removed all hardcoded spot prices and fake `CURRENT_ISO` generation across `market_store.py`, `market_service.py`, `ai_investment_service.py`, `marketsData.js`, and `apiService.js`.
2. **Synthetic Historical Multipliers (`TIMEFRAME_PROFILE`)**:
   - *Root Cause:* `market_service.py` synthesized all historical chart curves (`intraday` through `5y`) by multiplying static spot prices by arbitrary scale factors (`0.994`, `0.585`, etc.) and computed Pearson correlations over synthetic shapes.
   - *Fix:* Eliminated `TIMEFRAME_PROFILE`. Historical charts and cross-asset comparisons now slice real date-stamped observations from verified upstream providers and refuse to fabricate intraday/1D ticks when an upstream source publishes daily or monthly settlements.
3. **Concurrent FRED Tarpit / ReadTimeout under Burst `httpx` Requests**:
   - *Root Cause:* Live integration testing showed `fred.stlouisfed.org` served CSVs in `0.18s` to Python stdlib `urllib.request`, whereas concurrent `httpx.Client` bursts triggered `ReadTimeout`.
   - *Fix:* Updated `MarketDataProvider._http_get_text` to use `urllib.request` with per-key caching locks, `_FRED_FETCH_LOCK` serialization, negative failure cooldown (`60s`), and persistent raw JSON caching under `backend/data_raw/market_cache/` (`~2.5s` cold overview fetch, `~25ms` warm response).
4. **Hardcoded ERP Calculation & Blanket `DEMO DATA` UI Labeling**:
   - *Root Cause:* `FinancialMarketsPage.jsx` displayed a blanket `"DEMO DATA — Simulated institutional benchmark values."` badge and hardcoded `(1 / 22.8) - 6.86% = -2.48%` inside Layer 3 methodology.
   - *Fix:* Replaced blanket demo branding with live centralized freshness pills (`LIVE`, `DELAYED DATA`, `HISTORICAL DATA`, `STALE DATA`, `SOURCE UNAVAILABLE`) displaying exact source IDs, observation dates, retrieval timestamps, frequencies, units, and license statuses.

---

## 3. Audit & Integration Matrix Across All Instruments

| Instrument | Backend Source / Provider | Latest Verified Observation | Value / Change | Freshness & Data Status | Integration & Licensing Status |
|---|---|---|---|---|---|
| **USD / INR Exchange Rate (`usdinr`)** | Primary: **ECB Daily Reference Cross-Rate via Frankfurter** (`ECB_FRANKFURTER`); Cross-check: **ExchangeRate-API Open Feed** | `2026-12-07` (Prev: `2026-12-04`) | **`₹92.73 / USD`** (Prev `₹92.98`, `-0.25` / `-0.27%`); Mid-Market Indicative `₹93.16` | `DELAYED` / `DELAYED DATA` (Daily ECB fix ~16:00 CET) | **Integrated Live (`OPEN_ATTRIBUTION`)**; explicitly separated from commercial mid-market & unlicensed RBI/FBIL 13:30 IST fix. |
| **Brent Crude Oil (`crude`)** | **U.S. EIA via St. Louis FRED** (`FRED_EIA_DCOILBRENTEU`) | `2026-12-01` (Prev: `2026-11-30`) | **`$98.28 / bbl`** (Prev `$99.13`, `-$0.85` / `-0.86%`; 52W `$59.93–$138.21`) | `DELAYED` / `HISTORICAL DATA` (Official weekly EIA lag) | **Integrated (`PUBLIC_DOMAIN`)**; exact EIA observation date surfaced clearly. |
| **10-Year Indian Gov Bond Yield (`gsec10y`)** | **OECD MEI via St. Louis FRED** (`FRED_OECD_INDIRLTLT01STM`) | `2026-10-01` (Prev: `2026-09-01`) | **`7.38% p.a.`** (Prev `7.06%`, `+0.32` / `+4.53%`; 52W `6.48%–7.38%`) | `HISTORICAL` / `HISTORICAL DATA` | **Integrated Historical (`OPEN_ATTRIBUTION`)**; live daily secondary yield requires **CCIL / RBI NDS-OM** institutional access. |
| **NIFTY 50 (`nifty50`)** | National Stock Exchange of India (`NSE_INDEX_FEED`) | `Unavailable` | `Unavailable` (`None`) | `UNAVAILABLE` / `SOURCE UNAVAILABLE` | **Gated (`COMMERCIAL_LICENSE_REQUIRED`)**: Requires NSE India market-data license & authorized API feed (`NSE_EQUITY_INDICES_BHAVCOPY`). |
| **BSE SENSEX (`sensex`)** | Bombay Stock Exchange (`BSE_INDEX_FEED`) | `Unavailable` | `Unavailable` (`None`) | `UNAVAILABLE` / `SOURCE UNAVAILABLE` | **Gated (`COMMERCIAL_LICENSE_REQUIRED`)**: Requires BSE India / Asia Index redistribution license (`BSE_SENSEX_ARCHIVES`). |
| **NIFTY Bank (`banknifty`)** | National Stock Exchange of India (`NSE_BANK_INDEX_FEED`) | `Unavailable` | `Unavailable` (`None`) | `UNAVAILABLE` / `SOURCE UNAVAILABLE` | **Gated (`COMMERCIAL_LICENSE_REQUIRED`)**: Requires NSE India commercial index license. |
| **Gold (MCX) (`gold`)** | Multi Commodity Exchange of India (`MCX_MARKET_FEED`) | `Unavailable` | `Unavailable` (`None`) | `UNAVAILABLE` / `SOURCE UNAVAILABLE` | **Gated (`COMMERCIAL_LICENSE_REQUIRED`)**: Requires MCX market-data redistribution agreement / vendor API key. |

### Global Market Benchmarks Audit
- **S&P 500 (US)**: **Integrated via FRED (`SP500`)** — `7,405.98` (`+0.06%`, `Obs: 2026-12-03`, `DELAYED`).
- **NASDAQ Composite (US)**: **Integrated via FRED (`NASDAQCOM`)** — `24,186.78` (`-2.37%`, `Obs: 2026-12-04`, `DELAYED`).
- **Nikkei 225 (Japan)**: **Integrated via FRED (`NIKKEI225`)** — `59,623.36` (`-0.54%`, `Obs: 2026-12-07`, `DELAYED`).
- **FTSE 100 (UK)**: **`UNAVAILABLE`** — **FTSE Russell commercial index license required**.

---

## 4. Centralized Data-Freshness & Provider Cache Policy
Every market endpoint (`/overview`, `/equities`, `/currency`, `/bonds`, `/commodities`, `/instrument/{id}`, `/history/{id}`, `/compare`) exposes standardized `MarketFreshnessMetadata` (`source_id`, `provider_name`, `rate_type`, `observation_timestamp`, `previous_observation_date`, `retrieved_at`, `frequency`, `unit`, `refresh_interval_seconds`, `license_status`, `access_requirement`, `freshness_status`, `freshness_note`):
- **ECB Frankfurter (`frankfurter_usdinr_5y`)**: `1800s` (30m) refresh TTL.
- **ExchangeRate-API (`open_er_api_usdinr`)**: `3600s` (1h) refresh TTL.
- **FRED EIA Brent Crude (`fred_dcoilbrenteu_5y`) & Global Indices**: `3600s` (1h) refresh TTL.
- **FRED OECD India 10Y Yield (`fred_indirtlt01stm_5y`)**: `21600s` (6h) refresh TTL.

---

## 5. Files Modified & Created
- **Created:** [market_providers.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/market_providers.py) — Provider HTTP fetchers, serialized FRED guard, persistent cache, and centralized `classify_freshness`.
- **Modified:**
  - [markets.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/markets.py) — Added `FreshnessStatus`, `MarketFreshnessMetadata`, nullable spot fields, `secondary_reference`, and comparison unavailability disclosures.
  - [investment_ai.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/investment_ai.py) — Nullable spot/change fields and freshness provenance metadata.
  - [market_store.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/data/market_store.py) — Removed all hardcoded spot values and `CURRENT_ISO`.
  - [market_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/market_service.py) — Removed synthetic `TIMEFRAME_PROFILE`, wired parallel provider assembly and real date-aligned cross-asset comparison (`usdinr` vs `crude` `3M`: `r = +0.82` across `64` trading days).
  - [ai_investment_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/ai_investment_service.py) — Resolved live provider quotes via `MarketService.get_instrument` with clean unavailable handling.
  - [test_markets.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/tests/test_markets.py) — Deterministic unit/API suite validating freshness, licensing gates, frequency history limits, and aligned correlations.
  - [marketsData.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/data/marketsData.js) & [apiService.js](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/services/apiService.js) — Removed fake fallback numbers (`83.82`, `24850.50`, etc.).
  - [AIInvestmentModal.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/components/markets/AIInvestmentModal.jsx) — Clean `Unavailable` display when spot price is gated (`null`).
  - [FinancialMarketsPage.jsx](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/frontend/src/pages/FinancialMarkets/FinancialMarketsPage.jsx) — Redesigned cards, freshness summary bar, USD/INR rate-type comparison box, real charts, frequency disclosures, and date-aligned comparison tab.

---

## 6. Verification Results
- **Backend Automated Tests (`tests/test_markets.py`)**: `9 passed in 2.28s` after final edit (and `80 passed` across full backend suite in `task-2697`, `0` failures).
- **Frontend Production Build (`vite build`)**: Built cleanly (`✓ built in 13.71s`, `0` errors).
- **Live HTTP & Browser Verification (`http://127.0.0.1:3000/#markets`)**:
  - Verified live `GET /api/v1/markets/overview` (`2.51s` cold, `0.0255s` warm) returning `usdinr = ₹92.73` (`2026-12-07`), `crude = $98.28` (`2026-12-01`), `gsec10y = 7.38%` (`2026-10-01`), global FRED benchmarks, and `SOURCE UNAVAILABLE` for `nifty50`, `sensex`, `banknifty`, `gold`, and `FTSE 100`.
  - Verified category filters, all 7 instrument cards/detail panels, chart types (`Area`/`Line`/`Bar`), valid timeframes vs honest frequency-limit states (`Intraday` on daily FX, `1D` on monthly G-Sec), Tab 2 `usdinr` vs `crude` (`3M`, `r = +0.82`, `N = 64`), and zero occurrences of `83.82` / `74.20` / `24,850.50` / `81,420.10`.
  - **Console Errors:** `0` · **Unexpected HTTP 4xx/5xx Failures:** `0` (only the expected `401` RBAC gate when Guest opened `Investigate Investment`).
