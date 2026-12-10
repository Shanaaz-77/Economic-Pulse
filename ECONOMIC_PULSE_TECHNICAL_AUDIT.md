# Economic Pulse — Phase 1: Complete Technical Audit

**Audit Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Local Repository Path:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Audited Branch:** `feature/official-economic-datasets` (verified clean before audit; `main` untouched)  
**Scope Inspected:** All **86** frontend `.js`/`.jsx` modules (`frontend/src/`), all **51** non-venv backend `.py` modules (`backend/app/`, `main.py`, `migrations/`, `scripts/`, `tests/`), configuration manifests (`frontend/package.json`, `frontend/vite.config.js`, `frontend/tailwind.config.js`, `backend/requirements.txt`, `backend/alembic.ini`, `backend/.env.example`), and static map assets.  
**Audit Ground Rules:** Zero source files modified; zero dependencies installed; zero database changes; runtime execution of external third-party feeds or local DB/SMTP servers was not performed where credentials/services were out of scope (marked `Unable to verify` where live runtime state was not tested).

---

## Status Classification Legend

Throughout this document, every module, endpoint, and capability uses the following strict labels:

| Label | Meaning |
|---|---|
| `Fully implemented` | Real, end-to-end production logic backed by persistent storage, cryptography, or validated business logic without synthetic data substitution. |
| `Partially implemented` | Real infrastructure or partial logic exists, but depends on hardcoded inputs, client-side fallbacks, missing persistence, or incomplete edge cases. |
| `Placeholder` | Structural shell, stub text, or aspirational metadata/UI labels claiming capabilities not backed by code. |
| `Mock/demo implementation` | Functional UI or API contract powered by hardcoded dictionaries, synthetic multipliers, static JSON arrays, or deterministic toy formulas. |
| `Not implemented` | Absent from the codebase and `requirements.txt` / `package.json`. |
| `Unable to verify` | Runtime behavior, external connectivity, or untracked local secret configuration not executed or directly observable in static inspection. |

---

## 1. Executive Summary

Economic Pulse is currently a **split-maturity prototype**:

1. **Identity, Authentication, RBAC, and Audit Infrastructure (`Fully implemented`)**:  
   The PostgreSQL-backed FastAPI authentication and admin subsystem (`backend/app/api/v1/endpoints/auth.py`, `admin.py`, `health.py`, `auth_service.py`, `admin_service.py`, `email_service.py`, `audit_service.py`, Alembic migration `0001_initial_auth_and_audit.py`) is genuinely built and well-structured. It implements Argon2id password hashing, HttpOnly session cookies, double-submit CSRF protection (`X-CSRF-Token`), salted 5-digit email verification OTPs, password reset tokens, account lockout policies, Admin RBAC console, and structured `audit_events` logging in PostgreSQL.

2. **Macroeconomic Intelligence, Regional Analytics, Forecasting, XAI, Scenario Lab, Evidence Room, and Financial Markets (`Mock/demo implementation` / `Not implemented`)**:  
   - **Zero real economic or market data exists anywhere in the repository.** The PostgreSQL schema (`migrations/versions/0001_initial_auth_and_audit.py`) contains **only 7 auth/audit tables** and **zero** macroeconomic, time-series, regional, indicator, forecast, or market tables.
   - **10 of 11 primary domain pages** in the active frontend (`HomePage`, `IndicatorsPage`, `ForecastsPage`, `RelationshipsPage`, `EvidenceRoomPage`, `ScenariosPage`, `RegionalAnalysisPage`, `ExplainableAIPage`, `LearnPage`, `AboutPage`) make **zero calls to any backend API** and render entirely from static ES modules under `frontend/src/data/*.js` or inline component constants.
   - The **11th domain page**, `FinancialMarketsPage` (plus `AIInvestmentModal`), is the only economic view integrated with FastAPI (`/api/v1/markets/*`), yet the backend router (`backend/app/api/v1/endpoints/markets.py`) reads from a static Python dictionary (`backend/app/data/market_store.py`) tagged `"DEMO DATA"`, synthesizes historical price curves using hardcoded multipliers (`TIMEFRAME_PROFILE` in `backend/app/services/market_service.py`), and runs deterministic `P * (1 + r)^t` compounding templates disguised as "AI Investment Investigation" (`backend/app/services/ai_investment_service.py`).
   - **Zero ML/DL, econometric, or data-ingestion libraries exist** in `backend/requirements.txt` (no `pandas`, `numpy`, `scipy`, `statsmodels`, `scikit-learn`, `xgboost`, `torch`, `shap`, `lime`, `celery`, `apscheduler`, or LLM SDKs). Claims in the UI and code comments referencing Temporal Fusion Transformers (TFT), XGBoost, TreeSHAP, SVAR causality tests, automated RBI/MoSPI API ingestion, or Gemini 2.0 / OpenAI synthesis are **`Placeholder` / `Mock/demo implementation`**.
   - **Significant architectural and prototype debt**: `frontend/src/` carries two overlapping UI generations—the active v2 shell (`frontend/src/pages/*`) and 12 unreferenced legacy v1 views (`frontend/src/views/*`) with stale conflicting datasets (e.g., RBI Repo Rate shown as `6.50%` in active data vs `5.75%` in legacy data)—and `backend/venv/` plus `__pycache__/*.pyc` artifacts are committed directly to Git.

---

## 2. Existing Technology Stack

| Layer | Technology / Package | Version / Constraint (Verified in Manifests) | Evidence | Implementation Status |
|---|---|---|---|---|
| **Frontend Runtime & Bundler** | React, ReactDOM, Vite, `@vitejs/plugin-react` | React `^18.3.1`, Vite `^5.4.9`, Vite React `^4.3.2` | `frontend/package.json` | `Fully implemented` |
| **Styling & Design System** | Tailwind CSS, PostCSS, Autoprefixer, `clsx`, `tailwind-merge` | Tailwind `^3.4.14`, PostCSS `^8.4.47`, Autoprefixer `^10.4.20` | `frontend/package.json`, `frontend/tailwind.config.js`, `frontend/src/index.css` | `Fully implemented` |
| **Charts & Motion / Icons** | `recharts`, `framer-motion`, `lucide-react` | `recharts` `^2.12.7`, `framer-motion` `^13.4.4`, `lucide-react` `^0.453.0` | `frontend/package.json` | `Fully implemented` |
| **Frontend Routing** | React `useState` + `window.location.hash` (`App.jsx`) | Built-in browser APIs (no `react-router-dom`) | `frontend/src/App.jsx` | `Partially implemented` (hash-only tab state) |
| **Backend Web Framework** | FastAPI, Uvicorn | `fastapi>=0.110.0`, `uvicorn[standard]>=0.28.0` | `backend/requirements.txt`, `backend/main.py` | `Fully implemented` |
| **Validation & Settings** | Pydantic, `pydantic-settings`, `email-validator` | `pydantic>=2.6.0`, `pydantic-settings>=2.2.0`, `email-validator>=2.1.0` | `backend/requirements.txt`, `backend/app/core/config.py` | `Fully implemented` |
| **Database & Migrations** | PostgreSQL, SQLAlchemy 2.0, `psycopg[binary]`, Alembic | `sqlalchemy>=2.0.30`, `psycopg[binary]>=3.2.0`, `alembic>=1.13.0` | `backend/requirements.txt`, `backend/app/db/session.py`, `backend/alembic.ini` | `Fully implemented` (Auth/Audit only); `Not implemented` (Economic TS/Geo) |
| **Security & Cryptography** | `argon2-cffi`, Python `hmac`/`hashlib`/`secrets` | `argon2-cffi>=23.1.0`, Argon2id `time_cost=3`, `memory_cost=65536`, `parallelism=4` | `backend/requirements.txt`, `backend/app/core/security.py` | `Fully implemented` |
| **HTTP Client / Testing** | `httpx`, `pytest` | `httpx>=0.27.0`, `pytest>=8.0.0` | `backend/requirements.txt`, `backend/tests/*.py` | `Fully implemented` (`httpx` used only by FastAPI `TestClient`) |
| **Data Science / ML / DL** | *None installed* | UI claims TFT, XGBoost, Random Forest, LSTM, ARIMA, VAR, SHAP, LIME | `backend/requirements.txt`, `backend/app/` | `Not implemented` |
| **Task Scheduling / ETL** | *None installed* | UI claims automated ingestion & adaptive retraining | `backend/requirements.txt`, `backend/app/` | `Not implemented` |
| **LLM / AI SDKs** | *None installed* | Backend schema mentions Gemini 2.0 / OpenAI (`ai_investment_service.py`) | `backend/requirements.txt`, `backend/app/services/ai_investment_service.py` | `Not implemented` (`Placeholder` metadata only) |

---

## 3. Frontend Architecture

### 3.1 Entry Points, State, and Routing Architecture
- **Entry Point**: `frontend/index.html` loads Google Fonts (`Inter`, `Manrope`, `Newsreader`, `JetBrains Mono`) and runs a synchronous inline script reading `localStorage.getItem('economic_pulse_theme')` to set `.dark` before React mounts. `frontend/src/main.jsx` mounts `<AuthProvider><App /></AuthProvider>`.
- **Routing (`frontend/src/App.jsx`)**: Does **not** use `react-router-dom`. Navigation is controlled via `currentTab` React state synchronized to `window.location.hash` (`#home`, `#indicators`, `#markets`, `#forecasts`, `#relationships`, `#evidence`, `#scenarios`, `#regional`, `#xai`, `#learn`, `#about`, `#admin`), plus a `LEGACY_TAB_ALIASES` map translating legacy v1 tab names (`pulse` -> `home`, `explorer` -> `indicators`, `insights` -> `xai`, `claim` -> `evidence`, `policy` -> `scenarios`, `forecast` -> `forecasts`, `inequality` -> `indicators`, `transparency` -> `evidence`, `adaptive` -> `about`).
- **Context & Shared Services**:
  - `frontend/src/context/AuthContext.jsx` (`Fully implemented`): Bootstraps auth via `AuthService.getSession()`, strips `?auth=verify-email|reset-password&token=...` URL query parameters into state, exposes modal triggers and RBAC helpers (`isAdmin`, `hasPermission`).
  - `frontend/src/services/httpClient.js` (`Fully implemented`): Wrapper around `fetch('/api/v1/...')` with `credentials: 'include'`, non-GET `X-CSRF-Token` header attachment from cookie, `401` expiry hook, and `ApiError` normalization. Note: Vite proxies `/api` to `http://127.0.0.1:8000` (`frontend/vite.config.js`).
  - `frontend/src/services/authService.js`, `adminService.js` (`Fully implemented`), `marketsService.js` (`Mock/demo implementation` consumer with direct `fetch()` for public endpoints and `apiRequest()` for `/investigate/*`), `apiService.js` (`Mock/demo implementation` — unreferenced dead service returning static JS data).
- **Theme & Formatting**: `frontend/src/hooks/useThemeColors.js`, `frontend/src/utils/formatters.js` (`Fully implemented` UI utilities).

### 3.2 Complete Inventory of Active Frontend Modules (`frontend/src/`)

**Total frontend `.js`/`.jsx` files: 86** (comprising 52 active/shared modules, 12 unused legacy `views/`, 8 unused legacy `data/`/`services/`/`hooks/`/`layouts/`/`components/`, and 14 `index.jsx` re-export wrappers / components).

#### Active Pages (`frontend/src/pages/*` — 12 domain views + 11 `index.jsx` barrels)

| Page Module | Primary File Path | Data Source Consumed | Charts / Viz | Implementation Status |
|---|---|---|---|---|
| **Home / Macro Pulse** | `frontend/src/pages/Home/HomePage.jsx` | `INDICATORS_DATA`, `FINANCIAL_MARKETS_DATA`, `REGIONAL_DATA`, inline `curatedBriefs` | `Sparkline` (Recharts `AreaChart`) | `Mock/demo implementation` |
| **Economic Indicators** | `frontend/src/pages/Indicators/IndicatorsPage.jsx` | `INDICATORS_DATA` (16 indicators) | `InteractiveChart` (Recharts `Area`/`Line`/`Bar`); inline browser Pearson `r` across hardcoded arrays | `Mock/demo implementation` |
| **Financial Markets** | `frontend/src/pages/FinancialMarkets/FinancialMarketsPage.jsx` + `components/markets/AIInvestmentModal.jsx` | `MarketsService` (`/api/v1/markets/*`) with silent fallback to `FINANCIAL_MARKETS_DATA` & inline fallback constants | Recharts `ComposedChart`, `AreaChart`, `LineChart` (comparison, base-100 index) | `Mock/demo implementation` (backend-connected demo) |
| **Macro Forecasts** | `frontend/src/pages/Forecasts/ForecastsPage.jsx` | Inline component arrays (`TARGET_VARIABLES`, `MODELS`, `FORECAST_TRAJECTORIES`) — ignores `forecastingData.js` and `modelMetrics.js` | Recharts `ComposedChart` (`Area` 90%/80% CI bands + `Line` trajectories) | `Mock/demo implementation` (with bugs: see Section 11) |
| **Causal Relationships** | `frontend/src/pages/Relationships/RelationshipsPage.jsx` | `RELATIONSHIPS_DATA` (8 channels) + inline JSX Layer-3 SVAR statistics | Recharts `ScatterChart` (lagged scatter points) | `Mock/demo implementation` |
| **Evidence & Fact-Check Room** | `frontend/src/pages/EvidenceRoom/EvidenceRoomPage.jsx` | `CLAIMS_DATABASE` (4 claims) + inline `PIPELINE_STAGES` (imports `DATA_METADATA_TABLE` unused) | Recharts `BarChart` | `Mock/demo implementation` |
| **Policy Scenario Simulator** | `frontend/src/pages/Scenarios/ScenariosPage.jsx` | `BASELINE_SCENARIO`, `PRESET_SCENARIOS`, `calculateScenarioImpact` (`scenariosData.js`) | Recharts `BarChart` (baseline vs shocked) | `Mock/demo implementation` (client linear elasticities; UI bugs) |
| **Regional Analysis** | `frontend/src/pages/RegionalAnalysis/RegionalAnalysisPage.jsx` | `REGIONAL_DATA` (national + 37 states/UTs) + inline JSX national benchmarks | `IndiaStateMap` (SVG choropleth from `indiaMapSvgData.js`), Recharts `AreaChart` & `BarChart` | `Mock/demo implementation` |
| **Explainable AI (XAI)** | `frontend/src/pages/ExplainableAI/ExplainableAIPage.jsx` | `XAI_DATA` (`explainableAIData.js`) + inline LIME perturbation formula | Recharts `BarChart` (feature importance, waterfall) | `Mock/demo implementation` |
| **Learn & Economics Literacy** | `frontend/src/pages/Learn/LearnPage.jsx` | `LEARN_DATA` (`learnData.js` — 6 concepts, 4 case studies, 5-question quiz) | Static UI cards & interactive quiz | `Fully implemented` (educational static content) |
| **Methodology & About** | `frontend/src/pages/About/AboutPage.jsx` | `ABOUT_DATA` (`aboutData.js` — architecture docs & planned stack) | Static architecture cards | `Placeholder` (describes planned stack) |
| **Admin Console** | `frontend/src/pages/Admin/AdminDashboardPage.jsx` | `AdminService` (`/api/v1/admin/*` PostgreSQL live data) | Summary metric cards, user table, audit log viewer | `Fully implemented` |

#### Active Shared Components (`frontend/src/components/`)
- **Auth & Security (`auth/`, `common/`)**: `AccountMenu.jsx` (`Fully implemented`), `AuthModal.jsx` (`Fully implemented`), `ConfirmDialog.jsx` (`Fully implemented`), `DemoDataBadge.jsx` (`Fully implemented` UI badge explicitly labeling simulated data), `ProgressiveDisclosure.jsx` (`Fully implemented` Layer 1/2/3 container).
- **Navigation, Intro & Modals**: `layout/Sidebar.jsx` (`Fully implemented`, also exports `PRIMARY_SECTIONS` and `CommandPalette`; `components/Sidebar.jsx` is a 1-line barrel), `CinematicIntro.jsx` (`Mock/demo implementation` — animated landing story using static macro highlights), `DemoStoryTour.jsx` (`Partially implemented` — guided tour referencing legacy tab IDs resolved via `LEGACY_TAB_ALIASES`), `ArchitectureModal.jsx` (`Placeholder` — describes aspirational FastAPI+TimescaleDB+SHAP pipeline), `CitizenLiteracyModal.jsx` (`Fully implemented` static glossary), `NarrativeChainNav.jsx` (`Fully implemented` 6-step navigation bar).
- **Charts, Cards & Maps**: `charts/InteractiveChart.jsx` (`Fully implemented` Recharts wrapper supporting area/line/bar/YoY/rolling avg), `Sparkline.jsx` (`Fully implemented` mini Recharts sparkline), `cards/IndicatorCard.jsx` (`Fully implemented` card UI), `cards/MarketCard.jsx` (`Fully implemented` card UI), `maps/IndiaStateMap.jsx` (`Mock/demo implementation` SVG state choropleth using `INDIA_SVG_STATES` from `indiaMapSvgData.js`; also note two unused GeoJSON files exist in `frontend/public/maps/india_state.geojson` and `india_states_2019.geojson`).

### 3.3 Unused / Legacy v1 Frontend Modules (Dead Code Debt)
None of the following **24 files** are imported by `main.jsx`, `App.jsx`, or any active page (except `EvidenceRoomPage.jsx` importing `DATA_METADATA_TABLE` from `modelMetrics.js` without rendering it):
- **12 Legacy Views (`frontend/src/views/*.jsx`)**: `AdaptiveEngine.jsx`, `AIInsights.jsx`, `ClaimCheck.jsx`, `DataTransparency.jsx`, `EconomicExplorer.jsx`, `ForecastView.jsx`, `HomePulse.jsx`, `InequalityView.jsx`, `MacroeconomicPulse.jsx`, `MarketPulse.jsx`, `PolicyLab.jsx`, `RegionalView.jsx`.
- **Legacy Layout/Components/Services/Hooks**: `layouts/MainLayout.jsx`, `components/Navbar.jsx`, `components/ThreeLevelCard.jsx`, `components/TransmissionFlow.jsx`, `components/IndiaMap.jsx` (unused re-export), `services/apiService.js`, `hooks/useMacroData.js`.
- **Legacy Data Files (`frontend/src/data/`)**: `macroData.js`, `macroPulseData.js`, `marketData.js`, `policyScenarios.js`, `shapData.js`, `forecastingData.js`, `modelMetrics.js`.

---

## 4. Backend Architecture

**Total backend non-venv Python files: 51** (`40` under `backend/app/`, plus `backend/main.py`, `migrations/env.py`, `migrations/versions/0001_initial_auth_and_audit.py`, `2` CLI scripts, and `6` pytest files).

### 4.1 Entry Point, Configuration & Core Cross-Cutting Modules
- **App Entry (`backend/main.py`)**: FastAPI v1.1.0 app; async lifespan disposes SQLAlchemy engine on shutdown; registers global error handlers; mounts `CORSMiddleware` (`allow_credentials=True`, explicit methods/headers); adds `correlation_id_middleware` (`X-Correlation-ID` response header + logging ContextVar); disables `/docs`/`/redoc`/`/openapi.json` when `is_production` is true; mounts `api_router` at `/api/v1`.
- **Config (`backend/app/core/config.py`)**: `Settings(BaseSettings)` reads `backend/.env` with file `mtime` auto-invalidation via `get_settings()`. Validates `postgresql://` or `postgresql+psycopg://` DSN (rejecting `"CHANGE_ME"`), minimum 32-char `AUTH_SECRET_KEY`, and forbids wildcard `*` in `CORS_ORIGINS`.
- **Errors & Logging (`backend/app/core/errors.py`, `logging.py`)**: Structured JSON formatter attaching `correlation_id` and regex-redacting `password|secret|token|authorization|cookie|set-cookie|api_key`; normalized error envelope `{"error": {"code", "message", "correlation_id", "details"?}, "detail"}`.
- **AuthZ & CSRF (`backend/app/core/permissions.py`)**: `RoleName` (`guest`, `registered_user`, `admin`), `Permission` enum (9 granular permissions: `PUBLIC_READ`, `ANALYTICS_USE`, `SCENARIO_SAVE`, `PROFILE_READ`, `PROFILE_UPDATE`, `ADMIN_PANEL_ACCESS`, `ADMIN_USER_MANAGE`, `ADMIN_ROLE_MANAGE`, `ADMIN_AUDIT_READ`). `require_permission` enforces double-submit `X-CSRF-Token` on `POST`/`PUT`/`PATCH`/`DELETE` when authenticated by cookie and logs `access.denied` audit events.
- **Security (`backend/app/core/security.py`)**: Argon2id hashing (`argon2-cffi`), strict password policy (10–128 chars, mixed classes, rejects common weak passwords and email local-part substring), `secrets.randbelow(100000)` 5-digit OTPs, salted SHA-256 OTP hashes, HMAC-SHA256 session/reset token hashing.
- **Rate Limiting (`backend/app/core/rate_limit.py`)**: `SlidingWindowRateLimiter` using in-process `threading.Lock` and `collections.deque` (single-process only).

### 4.2 Functional vs Mock/Placeholder Backend Services & Repositories
- **Functional (`Fully implemented`)**:
  - `backend/app/repositories/user_repo.py`, `audit_repo.py`: Clean SQLAlchemy 2.0 `select()` queries for users, roles, sessions, OTP/reset tokens, and paginated/filtered audit logs.
  - `backend/app/services/auth_service.py`: Registration, email OTP verification & resend, login with lockout + IP audit, logout / logout-all, session refresh/revocation, password change, forgot/reset password.
  - `backend/app/services/admin_service.py`: Dashboard stats, paginated user listing, user status toggling, role assignment, audit trail queries — enforcing self-lockout prevention and last-admin protection.
  - `backend/app/services/email_service.py`: Dual-mode SMTP (STARTTLS/SSL) + `.dev_outbox` file writer (`dev` mode) with password redaction and `scripts/verify_email_config.py`.
  - `backend/app/services/audit_service.py`: Inserts `AuditEvent` records with key-based PII/secret redaction in `metadata_json`.
  - `backend/app/api/v1/endpoints/health.py`: Live/ready probes checking PostgreSQL (`SELECT 1`).
- **Mock / Synthetic (`Mock/demo implementation`)**:
  - `backend/app/data/market_store.py`: Hardcoded Python dictionaries (`MARKET_INSTRUMENTS_DATA` with 7 instruments, `GLOBAL_BENCHMARKS` with 4 indices, `TRANSMISSION_CHANNELS` with 5 pathways, `MARKET_INTELLIGENCE` with 5 dossiers). Evaluates `CURRENT_ISO` once at Python import time.
  - `backend/app/services/market_service.py`: Reads `market_store.py`; synthesizes time series for `1M`/`3M`/`1Y`/`5Y` timeframes by multiplying current spot prices by hardcoded `TIMEFRAME_PROFILE` floats; normalizes base-100 series; calculates real Pearson `r` on those synthetic points in `compare_instruments()`.
  - `backend/app/services/ai_investment_service.py`: Hardcoded `ASSET_INVESTIGATION_PROFILES` for 5 instruments (`sensex` and `banknifty` alias `nifty50`); deterministic `amount * (1 + r)^horizon_years` compound return simulator; narrative template builder injecting hardcoded macro constants (GDP `7.4%`, CPI `3.8%`, Repo `6.50%`); `llm_integration_status` string claims external LLM readiness despite no LLM client existing.
- **Absent (`Not implemented`)**:
  - Zero endpoints, services, repositories, or tables exist for macroeconomic indicators, state/UT regional GDP/PLFS data, forecasting models, XAI/SHAP, policy simulations, claim verification, CSV/XLSX/PDF ingestion, or external official API clients.
  - Zero background workers or schedulers (`Celery`, `APScheduler`, `Dramatiq`, `FastAPI BackgroundTasks` for ETL) exist.

---

## 5. Database Architecture

- **Engine & Session (`backend/app/db/session.py`)**: Synchronous SQLAlchemy 2.0 `create_engine` against PostgreSQL (`psycopg` v3), `pool_pre_ping=True`, `pool_size=5`, `max_overflow=10`, `expire_on_commit=False`.
- **Alembic Setup (`backend/alembic.ini`, `backend/migrations/env.py`)**: Single migration `0001_initial_auth_and_audit` (`Fully implemented`).

### Existing Tables (`backend/app/db/models/user.py`, `audit.py`)

| Table | Purpose | Primary Key | Key Columns & Constraints | Status |
|---|---|---|---|---|
| `users` | Registered platform users | `id` (UUID) | `email` (citext/unique), `full_name`, `password_hash`, `is_active`, `is_email_verified`, `failed_login_attempts`, `locked_until`, timestamps | `Fully implemented` |
| `roles` | RBAC roles | `id` (UUID) | `name` (`registered_user`, `admin` seeded), `description` | `Fully implemented` |
| `user_roles` | M:N user-role mapping | `id` (UUID) | `user_id` FK, `role_id` FK, `assigned_by_user_id` FK | `Fully implemented` |
| `user_sessions` | Cookie session persistence | `id` (UUID) | `user_id` FK, `token_hash`, `csrf_token`, `ip_address`, `user_agent`, `expires_at`, `revoked_at`, `last_seen_at` | `Fully implemented` |
| `email_verification_tokens` | 5-digit salted OTP storage | `id` (UUID) | `user_id` FK, `token_hash`, `expires_at`, `consumed_at`, `attempt_count` | `Fully implemented` |
| `password_reset_tokens` | Reset token storage | `id` (UUID) | `user_id` FK, `token_hash`, `expires_at`, `consumed_at` | `Fully implemented` |
| `audit_events` | Immutable-intent security log | `id` (UUID) | `actor_id` FK, `actor_email`, `action`, `outcome`, `resource_type`, `resource_id`, `ip_address`, `user_agent`, `correlation_id`, `metadata_json` (`JSONB`), `created_at` | `Fully implemented` |

### Missing Domain Tables (`Not implemented`)
There are **no tables** for:
- Official data sources & ingestion jobs (`data_sources`, `dataset_versions`, `ingestion_runs`, `source_provenance`)
- Indicator metadata & canonical series (`economic_indicators`, `indicator_observations` with `reference_period`, `vintage_date`, `revision_number`, `base_year`, `unit`, `frequency`)
- Geographic hierarchies (`regions` for India -> State/UT -> District, ISO/LGD codes, `regional_observations`)
- Financial instruments & OHLCV market ticks (`market_instruments`, `market_prices`, `macro_transmission_links`)
- ML artifacts, forecasts, XAI attributions, & policy elasticities (`model_registry`, `model_backtests`, `forecast_series`, `xai_attributions`, `simulation_runs`)
- Fact-check claims & user saved scenarios (`evidence_claims`, `saved_scenarios` — note `Permission.SCENARIO_SAVE` already exists in `permissions.py`!)

---

## 6. Complete Mock-Data Inventory

The codebase contains **32 distinct mock/synthetic data sources and inline hardcoded occurrences** across active frontend modules, backend market stores, and legacy unused v1 modules (note: `Math.random` is **never** used anywhere in `frontend/src` or `backend/app`; all synthetic data is deterministic static JSON/JS/Python dictionaries or deterministic formulas).

> **Note on verification of hardcoded numbers:** No external data fetchers or local datasets exist in the repo to verify the cited statistics, and several active datasets exhibit future 2026 release dates (`May 31, 2026`, `September 12, 2026`, `Q1 2026-27`) and internal contradictions (see Section 11).

### 6.1 Active Frontend Data Modules & Inline Mock Data (14 Occurrences)

| # | File Path | Component / Function / Export | Type of Mock Data | What It Currently Represents | Frontend Consumer(s) | Replaceability |
|---|---|---|---|---|---|---|
| 1 | `frontend/src/data/indicatorsData.js` | `INDICATORS_DATA` (16 objects + narrative `researchPublication`) | Static JS array of headline figures, `sparkline`, `historical` (`period`/`value`/`yoy`), and narrative dossiers | 16 Indian macro indicators (GDP `7.4%`, CPI `4.3%`, WPI, Unemployment, LFPR, Fiscal Deficit `4.4%`, Govt Debt `80.2%`/`81.2%`, IIP, Repo `6.50%`, USD/INR, Exports, Imports, CAD, Forex, FDI, GFCF) with 2026 benchmarks | `HomePage.jsx`, `IndicatorsPage.jsx` | **Requires architectural changes**: backend `/indicators` API, DB time-series tables, MoSPI/RBI/MoF/Commerce/PLFS ingestion, unit & frequency metadata |
| 2 | `frontend/src/data/marketsData.js` | `FINANCIAL_MARKETS_DATA` (`indices`, `fixedIncome`, `commoditiesCurrencies`, `internationalIndices`, `correlations`) | Static JS financial prices, yields, sparklines, and correlation matrices | NIFTY 50, SENSEX, Bank NIFTY, 10Y G-Sec, AAA Corporate Yield, Call Money, Crude/Gold/USD-INR, S&P 500/Nasdaq/FTSE/Nikkei, 4 cross-asset correlation cards | `HomePage.jsx` (directly), `FinancialMarketsPage.jsx` (silent fallback if API fails) | **Directly replaceable** once `backend/app/services/market_service.py` is wired to real NSE/BSE/RBI CCIL/commodity feeds; remove client fallback or show explicit outage state |
| 3 | `frontend/src/data/regionalData.js` | `REGIONAL_DATA` (`national`, 37 `states` entries, `inequalityMetrics`) | Static JS geo-economic metrics and fabricated `historicalGrowth` arrays | National + 37 states/UTs (GSDP growth `FY26 (Est.)`, per capita income, inflation, unemployment, literacy, digital index, sectoral split) attributed to DES/MoSPI | `HomePage.jsx`, `RegionalAnalysisPage.jsx` | **Requires architectural changes**: LGD/state taxonomy DB schema, MoSPI State GSDP + PLFS + RBI Handbook of Statistics on Indian States ingestion + `/api/v1/regional` API |
| 4 | `frontend/src/data/relationshipsData.js` | `RELATIONSHIPS_DATA` (8 channel objects) | Static JS scatter arrays, fixed `correlationCoeff`, fixed lead-lag text | 8 macro transmission pairs (Repo->CPI, Oil->CAD, Repo->NIFTY, USD/INR->CPI, Capex->GDP, Monsoon->Food CPI, US Fed->FII, Bank Credit->IIP) | `RelationshipsPage.jsx` | **Requires architectural changes**: live econometric lag/correlation & VAR/Granger computation service backed by aligned historical DB series |
| 5 | `frontend/src/data/claimsData.js` | `CLAIMS_DATABASE` (4 fact-check objects) | Static JS verdict statuses, prose, and 4 `chartData` series | 4 pre-written economic claim audits (Manufacturing share of GDP, Food CPI share vs headline, Tax-to-GDP vs middle-income peers, Youth unemployment vs aggregate) | `EvidenceRoomPage.jsx` | **Requires architectural changes**: curated claim registry + dynamic series query endpoints verifying claims against stored official datasets |
| 6 | `frontend/src/data/scenariosData.js` | `BASELINE_SCENARIO`, `PRESET_SCENARIOS` (4 presets), `calculateScenarioImpact()` | Static baseline scalars + hardcoded linear OLS/elasticity coefficients in JS | Simulated GDP, CPI, Fiscal Deficit, USD/INR, and 10Y G-Sec responses to Repo Rate, Crude Oil, Capex, GST, and US Fed Rate shocks (plus sectoral winners/losers) | `ScenariosPage.jsx` | **Requires architectural changes**: move simulation engine to backend econometric/SVAR service with documented confidence bands, non-linearities, and user persistence (`SCENARIO_SAVE`) |
| 7 | `frontend/src/data/explainableAIData.js` | `XAI_DATA` (`globalImportance`, `localPrediction`, `waterfallDrivers`, `modelReliability`) | Static JS SHAP magnitudes and directional signs | Mock global feature importance (`GVA Capital Goods`, `Brent Crude`, `Monsoon`...) and a single `6.70%` GDP waterfall decomposition | `ExplainableAIPage.jsx` | **Requires architectural changes**: real trained ML model + server-side `shap` / `lime` computation stored per model run and served via `/api/v1/xai` |
| 8 | `frontend/src/pages/Home/HomePage.jsx` | Inline `curatedBriefs` & headline string `"7.4% YoY"` (lines 38–60, 128) | Hardcoded JSX summary text & Sept 2026 dates | Weekly macro policy briefs ("RBI Holds Repo Steady...", "Monsoon Reservoir Levels...") | `HomePage.jsx` | **Directly replaceable** via `/api/v1/indicators/overview` & official bulletin/release feed |
| 9 | `frontend/src/pages/Forecasts/ForecastsPage.jsx` | Inline `TARGET_VARIABLES`, `MODELS` (`ensemble`, `arima`, `var`, `tft`), `FORECAST_TRAJECTORIES` (`gdp`, `cpi` only) | Hardcoded quarterly historical + forecast arrays, static 80%/90% CI bounds, static RMSE/MAE/MAPE/dirAcc tables | Multi-model Indian macro forecasts (`GDP`, `CPI`, `Unemployment`, `USD/INR`, `IIP`; latter 3 silently show GDP data) | `ForecastsPage.jsx` | **Requires architectural changes**: real out-of-sample backtesting & ML/econometric forecasting pipeline + `/api/v1/forecasts` API |
| 10 | `frontend/src/pages/Relationships/RelationshipsPage.jsx` | Inline Layer-3 econometric statistics (lines 286–305) | Hardcoded SVAR/Wald statistics (`F = 24.8, p < 0.001`) | Statistical validation claims in UI Layer 3 | `RelationshipsPage.jsx` | **Requires architectural changes**: bind to real statistical test results returned by backend econometric service |
| 11 | `frontend/src/pages/EvidenceRoom/EvidenceRoomPage.jsx` | Inline `PIPELINE_STAGES` (lines 24–46) | Fictional ingestion/ML pipeline telemetry claims | Claims "Automated API fetch (MoSPI, RBI, NSO...)", z-score outlier quarantine, vintage archival, data-leakage purging | `EvidenceRoomPage.jsx` | **Directly replaceable** once real ETL monitoring (`/api/v1/pipelines/status` & `ingestion_runs`) exists |
| 12 | `frontend/src/pages/RegionalAnalysis/RegionalAnalysisPage.jsx` | Inline national benchmark literals (lines 108, 113, 159, 164, 174) | Hardcoded strings (`0.35` Gini, `5.4x` ratio, `Nat: ₹2.14L`, `Nat: 5.3%`, `Nat: 72.4`) | National equality & regional comparison benchmarks | `RegionalAnalysisPage.jsx` | **Directly replaceable** once `REGIONAL_DATA` / `/api/v1/regional` computes benchmarks dynamically from DB |
| 13 | `frontend/src/pages/ExplainableAI/ExplainableAIPage.jsx` | Inline LIME perturbation formula (lines 22–28) | Hardcoded linear arithmetic `(6.20 + (testCapex - 10.0)*0.44 - (testOil - 70.0)*0.02)` | Interactive "What-If LIME Local Surrogate" slider calculation | `ExplainableAIPage.jsx` | **Requires architectural changes**: backend `/api/v1/xai/perturb` evaluating real surrogate/model inference |
| 14 | `frontend/src/pages/FinancialMarkets/FinancialMarketsPage.jsx` & `components/markets/AIInvestmentModal.jsx` | Inline `fallbackOverview` / `fallbackTransmission` / `fallbackIntel` + client-side compound return formula (`AIInvestmentModal.jsx:104-129`, `FinancialMarketsPage.jsx:880` ERP) | Hardcoded fallback market dossiers + `Math.pow(1 + rate, years)` fallback simulation | Offline fallback for Markets view and Investment Decision Simulator | `FinancialMarketsPage.jsx`, `AIInvestmentModal.jsx` | **Directly replaceable** once backend markets/analytics are live (remove client mock fallback, display explicit error banner) |

### 6.2 Backend Mock-Data & Synthetic Stores (3 Occurrences)

| # | File Path | Component / Function | Type of Mock Data | What It Currently Represents | Consumer(s) | Replaceability |
|---|---|---|---|---|---|---|
| 15 | `backend/app/data/market_store.py` | `MARKET_INSTRUMENTS_DATA`, `GLOBAL_BENCHMARKS`, `TRANSMISSION_CHANNELS`, `MARKET_INTELLIGENCE`, `CURRENT_ISO` | Static Python dicts with `"DEMO DATA"` badges & import-time frozen timestamp | Spot quotes (`nifty50` `24852.40`, `sensex` `81620.15`, `banknifty` `52340.80`, `usdinr` `84.12`, `gsec10y` `6.86%`, `gold` `75840`, `crude` `78.40`), global indices, macro transmission notes | `backend/app/services/market_service.py`, `FinancialMarketsPage.jsx` | **Requires architectural changes**: PostgreSQL market tables + licensed NSE/BSE/RBI/commodity ingestion workers |
| 16 | `backend/app/services/market_service.py` | `TIMEFRAME_PROFILE`, `get_instrument_history()`, `compare_instruments()` | Synthetic historical curves computed as `current_price * multiplier` across fixed anchor weights | `1M`, `3M`, `1Y`, `5Y` equity/FX/yield/commodity historical series + base-100 comparisons + Pearson `r` on synthetic points | `backend/app/api/v1/endpoints/markets.py` -> `FinancialMarketsPage.jsx` | **Requires architectural changes**: query real historical daily/intraday OHLCV observations from TimescaleDB/PostgreSQL |
| 17 | `backend/app/services/ai_investment_service.py` | `ASSET_INVESTIGATION_PROFILES`, `_calculate_outcomes()`, `_generate_investigation_report()` | Hardcoded asset risk/regime dicts + `amount * (1 + r)^horizon_years` compounding + f-string templates citing fixed macro constants (`7.4%` GDP, `3.8%` CPI, `6.50%` Repo) | Bear/base/bull wealth scenarios, risk matrices, and "AI Investment Investigation" dossiers (`sensex`/`banknifty` alias `nifty50`) | `backend/app/api/v1/endpoints/markets.py` -> `AIInvestmentModal.jsx` | **Requires architectural changes**: real quantitative factor/Monte Carlo engine pulling live macro & asset volatility from DB, plus optional guarded LLM synthesis |

### 6.3 Additional Active UI Static Mock / Aspirational References & Unused Legacy Data Files (15 Occurrences)

| # | File Path | Symbol / Scope | Type of Mock Data | Represents / Consumed By | Replaceability |
|---|---|---|---|---|---|
| 18 | `frontend/src/components/CinematicIntro.jsx` | Inline storyboard metrics (`7.4%`, `₹24,852`, etc.) | Hardcoded editorial intro copy | Pre-app animated welcome experience (`App.jsx`) | **Directly replaceable** via `/overview` or keep curated editorial copy clearly labeled |
| 19 | `frontend/src/data/aboutData.js` | `ABOUT_DATA` | Placeholder architecture docs | Claims PostgreSQL+TimescaleDB & Scikit-learn/PyTorch/SHAP (`AboutPage.jsx`) | **Directly replaceable** as real architecture ships |
| 20 | `frontend/src/components/ArchitectureModal.jsx` | Inline architecture copy | Placeholder pipeline modal | Claims automated data pipelines & SHAP (`App.jsx` modal) | **Directly replaceable** after implementation |
| 21 | `frontend/src/services/apiService.js` | `ApiService` | Dead mock service wrapper | Imports static data + calls `/api/v1/markets/overview`; consumed only by unused `useMacroData.js` | **Remove or refactor** during frontend cleanup |
| 22 | `frontend/src/data/indiaMapSvgData.js` | `INDIA_SVG_STATES` | Static SVG path geometry & centroids | Visual map polygons for 37 states/UTs (`IndiaStateMap.jsx`) — *valid cartographic geometry, not fake statistics* | **Retain geometry** (or replace with versioned `frontend/public/maps/india_states_2019.geojson`) |
| 23–32 | **10 Legacy v1 Data & View Files**: `data/macroData.js`, `data/macroPulseData.js`, `data/marketData.js`, `data/forecastingData.js`, `data/modelMetrics.js`, `data/policyScenarios.js`, `data/shapData.js`, plus inline mock constants in `views/{HomePulse,InequalityView,AdaptiveEngine}.jsx` | `TIME_SERIES_DATA`, `MACRO_PULSE_INDICATORS`, `FINANCIAL_MARKETS_DATA` (v1), `GDP_FORECAST_DATA`, `MODEL_BENCHMARK_MATRIX`, `POLICY_SCENARIOS`, `SHAP_EXPLANATIONS`, etc. | Static historical JS mocks (conflicting Repo Rate `5.75%` vs v2 `6.50%`, different 2026 narratives) | Consumed **only** by unused `frontend/src/views/*.jsx` (except `DATA_METADATA_TABLE` unused import in `EvidenceRoomPage.jsx`) | **Deprecate & remove** after verifying no unique metrics are needed; prevents stale conflicting numbers |

*(Note: `frontend/src/data/learnData.js` and `components/CitizenLiteracyModal.jsx` contain educational textbooks/quizzes/historical case studies rather than operational telemetry mock data and are excluded from fake-data remediation except for refreshing outdated illustrative examples.)*

---

## 7. Existing API Inventory

All FastAPI endpoints observed in `backend/main.py` and `backend/app/api/v1/api.py`:

### 7.1 Health & System Endpoints (4 routes)
| Method & Path | Auth / Permission | Handler | Backing Source | Status |
|---|---|---|---|---|
| `GET /` | Public | `backend/main.py` | Static service metadata JSON | `Fully implemented` |
| `GET /health` | Public | `backend/main.py` | PostgreSQL `SELECT 1` via `check_database_connectivity()` | `Fully implemented` |
| `GET /api/v1/health/live` | Public | `health.py` | Process liveness JSON | `Fully implemented` |
| `GET /api/v1/health/ready` | Public | `health.py` | PostgreSQL readiness probe (`503` on failure) | `Fully implemented` |

### 7.2 Authentication Endpoints (`/api/v1/auth` — 12 routes, `backend/app/api/v1/endpoints/auth.py`)
All routes are **`Fully implemented`** (PostgreSQL + Argon2id + HttpOnly Cookie + CSRF + Rate Limiting + Audit Logs) and consumed by `frontend/src/services/authService.js` and `AuthContext.jsx`:
- `POST /api/v1/auth/register` (Public, rate-limited)
- `POST /api/v1/auth/verify-email` (Public, rate-limited, 5-digit OTP)
- `POST /api/v1/auth/resend-verification` (Public, rate-limited)
- `POST /api/v1/auth/login` (Public, rate-limited; sets `ep_session` HttpOnly + `ep_csrf` cookie)
- `POST /api/v1/auth/logout` (Auth + CSRF)
- `POST /api/v1/auth/logout-all` (Auth + CSRF)
- `GET /api/v1/auth/me` (Authenticated)
- `GET /api/v1/auth/session` (Public optional session check)
- `GET /api/v1/auth/sessions` (Authenticated active session list)
- `POST /api/v1/auth/change-password` (Auth + CSRF)
- `POST /api/v1/auth/forgot-password` (Public, rate-limited)
- `POST /api/v1/auth/reset-password` (Public, rate-limited)

### 7.3 Admin & RBAC Endpoints (`/api/v1/admin` — 6 routes, `backend/app/api/v1/endpoints/admin.py`)
All routes are **`Fully implemented`** and consumed by `frontend/src/services/adminService.js` (`AdminDashboardPage.jsx`):
- `GET /api/v1/admin/stats` (`ADMIN_PANEL_ACCESS`)
- `GET /api/v1/admin/users` (`ADMIN_PANEL_ACCESS`)
- `GET /api/v1/admin/users/{user_id}` (`ADMIN_PANEL_ACCESS`)
- `PATCH /api/v1/admin/users/{user_id}/status` (`ADMIN_USER_MANAGE` + CSRF)
- `PATCH /api/v1/admin/users/{user_id}/roles` (`ADMIN_ROLE_MANAGE` + CSRF)
- `GET /api/v1/admin/audit-events` (`ADMIN_AUDIT_READ`)

### 7.4 Financial Markets & AI Investigation Endpoints (`/api/v1/markets` — 12 routes, `backend/app/api/v1/endpoints/markets.py`)
Consumed by `frontend/src/services/marketsService.js` (`FinancialMarketsPage.jsx` and `AIInvestmentModal.jsx`). **All 12 endpoints return mock/synthetic data:**
- `GET /api/v1/markets/overview` (`Mock/demo implementation` — `market_store.py`)
- `GET /api/v1/markets/equities` (`Mock/demo implementation`)
- `GET /api/v1/markets/currency` (`Mock/demo implementation`)
- `GET /api/v1/markets/bonds` (`Mock/demo implementation`)
- `GET /api/v1/markets/commodities` (`Mock/demo implementation`)
- `GET /api/v1/markets/history/{instrument_id}` (`Mock/demo implementation` — synthetic `TIMEFRAME_PROFILE` curves)
- `GET /api/v1/markets/compare` (`Mock/demo implementation` — Pearson `r` on synthetic curves)
- `GET /api/v1/markets/transmissions` (`Mock/demo implementation`)
- `GET /api/v1/markets/intelligence` (`Mock/demo implementation`)
- `GET /api/v1/markets/instrument/{instrument_id}` (`Mock/demo implementation`)
- `GET /api/v1/markets/investigate/{instrument_id}` (Requires `ANALYTICS_USE`, `Mock/demo implementation` — hardcoded profile + deterministic report)
- `POST /api/v1/markets/investigate/{instrument_id}/simulate` (Requires `ANALYTICS_USE` + CSRF, `Mock/demo implementation` — `P * (1 + r)^t` formula)

### 7.5 Missing Domain API Groups (`Not implemented`)
- `/api/v1/indicators/*` (macro indicator catalog, historical time series, metadata, revisions)
- `/api/v1/regional/*` (National -> State/UT -> District indicators, inequality metrics, GeoJSON bindings)
- `/api/v1/forecasts/*` (model registry, out-of-sample backtests, horizon forecasts with quantile bands)
- `/api/v1/relationships/*` (dynamic lag correlations, Granger/VAR causality diagnostics)
- `/api/v1/scenarios/*` (macro stress tests, sensitivity sweeps, user scenario persistence)
- `/api/v1/xai/*` (SHAP global/local attributions, LIME surrogate explanations)
- `/api/v1/evidence/*` (fact-check claims, dataset provenance, pipeline ingestion status)

---

## 8. ML/DL Implementation Status

| Claimed AI / Quantitative Feature | Claimed Location in UI / Code | Actual Implementation Observed | ML Libraries Present | Status |
|---|---|---|---|---|
| **Temporal Fusion Transformer (TFT), LSTM, XGBoost, Random Forest, ARIMA/VAR** | `ForecastsPage.jsx`, `views/ForecastView.jsx`, `data/forecastingData.js`, `data/modelMetrics.js`, `data/aboutData.js` | Static hardcoded prediction arrays and benchmark metrics (`RMSE`, `MAE`, `MAPE`, `dirAcc`). `ForecastsPage.jsx` also falls back to `gdp` trajectories when `unemployment`, `usdinr`, or `iip` is chosen. | None | `Mock/demo implementation` |
| **TreeSHAP Global & Waterfall Explanations** | `ExplainableAIPage.jsx`, `data/explainableAIData.js`, `views/AIInsights.jsx`, `data/shapData.js` | Static JSON arrays representing illustrative feature weights and a single fixed `6.70%` GDP waterfall. | None (`shap` absent) | `Mock/demo implementation` |
| **Interactive LIME Surrogate Perturbation** | `ExplainableAIPage.jsx` (lines 22–28) | Hardcoded browser formula `6.20 + (capex - 10.0)*0.44 - (oil - 70.0)*0.02`. | None (`lime` absent) | `Mock/demo implementation` |
| **AI Investment Intelligence & Simulation** | `backend/app/services/ai_investment_service.py`, `AIInvestmentModal.jsx` | Hardcoded `ASSET_INVESTIGATION_PROFILES` (`sensex`/`banknifty` share `nifty50` profile), f-string narrative report, deterministic compound interest formula `amount * (1 + rate)^years`, plus `Placeholder` claim `"Configured for LLM API augmentation (Gemini 2.0 / OpenAI)"`. | None (no LLM SDK) | `Mock/demo implementation` + `Placeholder` |
| **SVAR / Granger / Correlation Engines** | `RelationshipsPage.jsx`, `IndicatorsPage.jsx`, `backend/app/services/market_service.py` | Only real math is simple Pearson `r` in browser (`IndicatorsPage.jsx` across hardcoded data) and in backend (`market_service.py` across synthetic curves). `RelationshipsPage.jsx` SVAR `F = 24.8` statistics are plain JSX text. | None (`statsmodels`/`scipy` absent) | `Partially implemented` (Pearson helper on synthetic inputs) / `Mock/demo implementation` |
| **Macro Policy Simulator** | `ScenariosPage.jsx`, `data/scenariosData.js` | Deterministic client-side weighted linear elasticity equations in JS (`calculateScenarioImpact`). Layer-3 UI formula text disagrees with actual JS calculation. | None | `Mock/demo implementation` |

---

## 9. Data Integration Readiness

### 9.1 Architectural Capability Assessment

| Capability | Current State in Codebase | Status |
|---|---|---|
| **External API Integrations** | No API connectors exist (`httpx` in `requirements.txt` is unused outside pytest `TestClient`). | `Not implemented` |
| **CSV / XLSX Ingestion** | No parser/upload/batch loader (`pandas`, `openpyxl`, `csv` pipelines absent). | `Not implemented` |
| **PDF / Bulletin Extraction** | No PDF parser or OCR/table extractor (`pypdf`, `pdfplumber`, `camelot` absent). | `Not implemented` |
| **Historical Time-Series Storage** | No PostgreSQL/TimescaleDB tables or schema for observations. | `Not implemented` |
| **Geographic & Regional Data** | Static `REGIONAL_DATA` JS file (37 states/UTs) + `indiaMapSvgData.js` SVG paths + unreferenced `public/maps/*.geojson`; zero backend geo tables or district series. | `Mock/demo implementation` |
| **Dataset Versioning & Provenance** | Only UI copy in `EvidenceRoomPage.jsx` (`PIPELINE_STAGES`) and unused `modelMetrics.js`; zero DB tracking of `source_id`, `dataset_version`, `checksum`, or `fetched_at`. | `Not implemented` (`Placeholder` UI) |
| **Data Validation & Missing-Value Handling** | Pydantic validates Auth/Admin/Market API payloads, but zero statistical validation, schema contracts for ingested CSV/API series, outlier checks, or missing-value imputation exist. | `Not implemented` |
| **Unit Normalisation, Frequency Conversion & Base-Year Tracking** | No canonical unit registry (`%`, `₹ Cr`, `USD Bn`, `Index`), no resampling/disaggregation (monthly <-> quarterly <-> FY), and no base-year rebasing logic (`2011-12` vs newer series). | `Not implemented` |
| **Data Revision Tracking (Vintage Control)** | Critical for India GDP (Advance -> Provisional -> 1st/2nd/3rd Revised Estimates) and CPI revisions; completely absent in backend/DB. | `Not implemented` |

### 9.2 Target Official Dataset Readiness Matrix

Every target Indian and International statistical system below currently has **`Not implemented`** integration in Economic Pulse. Prior to building ETL connectors in Phase 2, each source's exact live API endpoints, authentication requirements, download formats (SDMX/JSON/CSV/XLSX/PDF), rate limits, and redistribution terms must be verified against official documentation (`Unable to verify` statically without live source inspection).

| Jurisdiction | Official Target Source | Target Indicators Relevant to Economic Pulse | Integration Status | Key Engineering Considerations for Phase 2 |
|---|---|---|---|---|
| **India** | **MoSPI / e-Sankhyiki** | GDP / GVA (2011-12 & updated base), CPI (Rural/Urban/Combined), IIP, PLFS | `Not implemented` | Requires API/bulk connector, FY quarter (`Q1 Apr-Jun`) vs calendar normalization, and vintage tracking for Advance/Revised estimates. |
| **India** | **RBI / DBIE (Database on Indian Economy)** | Repo/Reverse Repo/SDF/MSF, 10Y G-Sec yield, FX Reserves, USD/INR reference, CAD, BoP, Money Supply, Credit Growth, Handbook of Indian States | `Not implemented` | Mixed Excel/CSV/SDMX exports and weekly/fortnightly/monthly/FY series requiring multi-frequency calendar alignment. |
| **India** | **Ministry of Finance (MoF) & CGA** | Union Budget Fiscal Deficit, Revenue/Primary Deficit, Capital Expenditure, Central & General Govt Debt, Monthly CGA Fiscal Accounts | `Not implemented` | Budget Estimates (BE), Revised Estimates (RE), Actuals (`% of GDP` vs `₹ Crore`) require explicit fiscal-year & estimate-stage metadata. |
| **India** | **Ministry of Commerce & Industry (TradeStat)** | Merchandise & Services Exports/Imports, WPI (DPIIT), Sectoral Trade Balances | `Not implemented` | Trade in USD vs INR conversion alignment, HS commodity hierarchy, provisional vs final monthly revisions. |
| **India** | **Ministry of Agriculture / Agmarknet** | Kharif/Rabi crop production estimates, Mandi commodity arrivals & wholesale prices, MSP, reservoir/rainfall proxies | `Not implemented` | Granular daily/mandi data requires aggregation to state/national monthly indices mapped cleanly to food CPI weights. |
| **India** | **PLFS (MoSPI Periodic Labour Force Survey)** | Unemployment Rate, LFPR, WPR, Urban quarterly vs Annual Rural+Urban, State-wise youth/gender splits | `Not implemented` | CWS vs UPSS methodology tracking, quarterly urban-only vs annual national survey frequency separation. |
| **India** | **SEBI & NSE / BSE** | NIFTY 50, SENSEX, Bank NIFTY, India VIX, FPI/FII & DII net flows, Corporate bond spreads | `Not implemented` | Market licensing/redistribution constraints on real-time ticks vs end-of-day official index closes must be verified cleanly before live display. |
| **India (Subnational)** | **Andhra Pradesh DES (Directorate of Economics & Statistics) & State DES portals** | State GSDP, Sectoral GVA (Agri/Ind/Services), District domestic product, state CPI/agriculture | `Not implemented` | Heterogeneous state publication formats (PDF/XLSX) require reproducible ingestion manifests and LGD region mapping. |
| **International** | **World Bank (WDI / Open Data API)** | Cross-country GDP per capita, Tax-to-GDP, Gross Capital Formation, FDI inflows, Gini index | `Not implemented` | Standard REST JSON v2 / SDMX; needs ISO3 mapping and annual frequency alignment. |
| **International** | **IMF (Data / SDMX / WEO)** | World Economic Outlook benchmarks, CPI/GDP projections, FX/BOP peers | `Not implemented` | SDMX/JSON API + semi-annual WEO bulk vintage releases (`April`/`October` WEO). |
| **International** | **OECD** | Composite Leading Indicators (CLI), peer inflation/unemployment/productivity benchmarks | `Not implemented` | SDMX REST API with strict dimension keys (`LOCATION`, `SUBJECT`, `MEASURE`, `FREQUENCY`). |
| **International** | **WTO** | Global & Indian merchandise/commercial services trade volume & share | `Not implemented` | Timeseries API / CSV downloads; aligns with Commerce TradeStat annual/quarterly benchmarks. |

---

## 10. Security and Reliability Findings

No plaintext credentials or `.env` secrets were exposed or printed during this audit. Based on static inspection of `backend/` and `frontend/`:

1. **Strong Cryptographic & Session Controls (`Fully implemented`)**:
   - Argon2id (`time_cost=3`, `memory_cost=65536`, `parallelism=4`) in `backend/app/core/security.py`.
   - Constant-time HMAC-SHA256 verification and `secrets.randbelow` OTPs.
   - HttpOnly session cookies paired with `X-CSRF-Token` double-submit validation on mutating requests (`permissions.py`).
   - Config validation (`config.py`) fails fast on placeholder secrets (`CHANGE_ME`), short `AUTH_SECRET_KEY`, non-PostgreSQL DB URLs, and wildcard CORS `*`.
   - Log & audit metadata redaction (`logging.py`, `audit_service.py`) strips sensitive keys (`password`, `secret`, `token`, `authorization`, `cookie`, `api_key`).
2. **In-Memory Rate Limiter Not Distributed (`Partially implemented`, Reliability Risk)**:
   - `SlidingWindowRateLimiter` (`backend/app/core/rate_limit.py`) stores timestamps in an in-process Python `dict`. Scaling beyond 1 Uvicorn worker or restarting the server resets brute-force limits. Must move to Redis or PostgreSQL before multi-worker deployment.
3. **Header Spoofing Exposure via `X-Forwarded-For` (`permissions.py:42-50`)**:
   - `extract_client_ip()` unconditionally trusts the first IP in `X-Forwarded-For` when present. Without a trusted reverse-proxy allowlist (`ProxyHeadersMiddleware` / trusted CIDR check), clients can spoof `X-Forwarded-For` to bypass per-IP auth rate limits and pollute audit logs.
4. **Database Commit Side-Effect Inside Auth Dependency (`permissions.py:130-137`)**:
   - `get_current_principal_optional()` updates `user_session.last_seen_at` and executes `db.commit()` during `GET` requests. Committing inside a FastAPI read dependency can prematurely commit/close shared transaction state if a route later raises or expects atomic rollback.
5. **Silent Client-Side Fallback Hiding Backend Outages (`FinancialMarketsPage.jsx`, `AIInvestmentModal.jsx`)**:
   - Market views silently substitute `FINANCIAL_MARKETS_DATA` and local compounding math when `/api/v1/markets/*` fails or times out, potentially presenting stale mock numbers as live API output without a blocking error banner.
6. **Repository Hygiene & Committed Virtual Environment (`backend/venv`, `__pycache__`)**:
   - Although `.gitignore` excludes `__pycache__/`, `backend/venv/` and compiled `.pyc` files are already tracked in Git (`git ls-files` reports thousands of environment binaries), bloating repository size, creating platform-specific path conflicts, and risking accidental exposure of local interpreter artifacts.
7. **Module-Level `TestClient` & Hardcoded `"DEMO DATA"` Test Assertions (`backend/tests/test_markets.py`)**:
   - `test_markets.py` instantiates `client = TestClient(app)` at module import time (bypassing pytest fixture scoping) and explicitly asserts `"DEMO DATA"` strings, which will fail once authentic market pipelines replace the mock store.
8. **Import-Time Frozen Timestamp (`backend/app/data/market_store.py:11`)**:
   - `CURRENT_ISO = datetime.now(timezone.utc).isoformat()` is evaluated once when the worker starts, causing market responses to return stale process-boot timestamps forever.

---

## 11. Critical Technical Gaps (Including Directly Observed Bugs & Inconsistencies)

Beyond the overarching absence of real datasets, ingestion, PostgreSQL domain tables, and trained ML models, inspection uncovered concrete implementation defects that must be resolved during Phase 2–4:

| Severity | File & Location | Observed Defect / Inconsistency | Impact |
|---|---|---|---|
| **High** | `frontend/src/pages/Forecasts/ForecastsPage.jsx:68` | `FORECAST_TRAJECTORIES` defines keys only for `gdp` and `cpi`, yet `TARGET_VARIABLES` offers `unemployment`, `usdinr`, and `iip`. Selecting those three silently falls back to `FORECAST_TRAJECTORIES.gdp`, displaying GDP curves labeled as Unemployment/USD-INR/IIP. Additionally, `horizon` state (`2Q`/`4Q`/`8Q`) does not slice the rendered chart. | Misleading/corrupted economic visualizations. |
| **High** | `frontend/src/pages/Scenarios/ScenariosPage.jsx:112` vs `data/scenariosData.js:29` | `ScenariosPage.jsx` renders `{preset.name}`, whereas `PRESET_SCENARIOS` in `scenariosData.js` defines `title` (not `name`), leaving preset scenario titles blank/missing. Furthermore, `ScenariosPage.jsx:450-453` displays Layer-3 model equation coefficients that contradict the multipliers actually executed in `calculateScenarioImpact()` (`scenariosData.js:138-165`). | Broken UI text & mathematically inconsistent documentation vs output. |
| **Medium** | `frontend/src/pages/Indicators/IndicatorsPage.jsx:380` vs `components/charts/InteractiveChart.jsx:14` | `IndicatorsPage` passes prop `type={chartType}` to `<InteractiveChart>`, whereas `InteractiveChart.jsx` destructures `chartType = 'area'`. Changing chart type between area/line/bar in `IndicatorsPage` has no effect unless the prop name matches. | Chart-type toggle control is silently broken. |
| **Medium** | `frontend/src/data/indicatorsData.js` | Multiple internal contradictions between headline `currentValue` and `researchPublication.whatIsHappening` text: e.g., `govt_debt` card says `80.2%` while prose states `81.2%`; `fdi` card says `$42.6 Bn` while prose states `$28.4 billion`; `gfcf` card says `33.8%` while prose states `32.8%`. Dates also cite future synthetic 2026 periods (`May 31, 2026`, `September 12, 2026`, `Q1 2026-27`). | Self-contradictory data claims visible to users. |
| **Medium** | `frontend/src/pages/RegionalAnalysis/RegionalAnalysisPage.jsx` | Header claims `"28 Indian states"` while `REGIONAL_DATA.states` contains **37 states & UTs**. National comparison metrics (`0.35` Gini, `5.4x`, `Nat: ₹2.14L`, `Nat: 5.3%`, `Nat: 72.4`) are hardcoded inline in JSX instead of reading `REGIONAL_DATA.national`, and `const { national } = REGIONAL_DATA` (line 40) is unused. | Drift between national cards and underlying state dataset. |
| **Medium** | Active `data/indicatorsData.js` vs Legacy `views/*` & `data/macroData.js` | Cross-version policy mismatch: RBI Repo Rate is `6.50%` in active data vs `5.75%` in legacy v1 `macroData.js` / `marketData.js` / `policyScenarios.js`. | Maintenance confusion and dead code bloat (24 unused files). |
| **Low** | `backend/app/services/ai_investment_service.py` | `sensex` and `banknifty` share `nifty50`'s investigation profile rather than independent sector/banking valuation and risk parameters; `llm_integration_status` asserts non-existent Gemini 2.0/OpenAI integration. | Duplicate/inaccurate asset analysis & overstated AI status. |

---

## 12. Recommended Architecture Improvements

1. **Canonical Macroeconomic & Provenance Database Schema (PostgreSQL + TimescaleDB / Partitioned Tables)**:
   - Add versioned domain models alongside existing Auth/Audit tables:
     - `data_sources` (agency, portal URL, license, auth mode, refresh cadence)
     - `ingestion_runs` (job status, start/end, HTTP/file checksum, row counts, validation summary, error log)
     - `economic_indicators` (canonical `code`, `name`, `category`, `unit`, `frequency`, `base_year`, `methodology_notes`)
     - `regions` (`region_code` mapped to LGD/ISO, `level`: `national` | `state` | `ut` | `district`, GeoJSON key)
     - `indicator_observations` (FK `indicator_id`, `region_id`, `reference_date`, `period_label`, `value`, `yoy_pct`, `vintage_date`, `revision_tag` e.g. `AE`/`PE`/`RE1`, `ingestion_run_id`) — composite uniqueness on `(indicator_id, region_id, reference_date, vintage_date)`.
     - `market_instruments` & `market_prices` (daily/intraday OHLCV + yield curves + data-delay metadata).
     - `model_runs`, `forecast_points`, `xai_attributions`, `evidence_claims`, `saved_scenarios`.

2. **Deterministic Ingestion, Harmonisation & Validation Pipeline (`backend/app/pipelines/`)**:
   - Build a clean connector interface (`BaseDatasetConnector`) returning standardized dataframes/records + raw immutable archival checksums (e.g., object storage or `data_raw/` outside Git).
   - Enforce Pydantic + statistical validation gates before publishing to `indicator_observations`: null/missing checks, unit normalization, FY-to-calendar-quarter alignment, base-year rebasing tags, and vintage preservation (never silently overwrite historical releases when MoSPI/RBI revises an estimate).
   - Run scheduled refreshes via a real worker/scheduler (`APScheduler` or `Celery` + Redis) rather than in-process timers or module imports.

3. **Real Econometric, ML/DL & XAI Execution Layer (`backend/app/ml/`)**:
   - Add `pandas`, `numpy`, `scipy`, `statsmodels`, `scikit-learn`, `xgboost`, and `shap` cleanly to backend dependencies.
   - Train walk-forward cross-validated models against stored `indicator_observations` (ARIMA/SARIMAX/VAR baselines + XGBoost/LightGBM + optional PyTorch/TFT once dataset depth warrants deep learning), persisting out-of-sample metrics (`RMSE`, `MAE`, `MAPE`, directional accuracy) and model artifacts to disk/object store.
   - Compute real TreeSHAP / KernelSHAP global & waterfall attributions and genuine LIME/model perturbations on the backend rather than hardcoded client formulas.
   - Separate deterministic econometric simulation (SVAR/multiplier models with explicit confidence bounds) from optional LLM narrative synthesis (if added later, strictly grounded via RAG over verified DB numbers with source citations).

4. **API-First Frontend Consolidation & Dead-Code Removal**:
   - Remove the 24 unreferenced legacy v1 files (`views/*`, old `data/*`, `Navbar.jsx`, `ThreeLevelCard.jsx`, `TransmissionFlow.jsx`, `MainLayout.jsx`, `apiService.js`, `useMacroData.js`) once confirmed redundant.
   - Replace static imports in all active pages (`HomePage`, `IndicatorsPage`, `ForecastsPage`, `RelationshipsPage`, `EvidenceRoomPage`, `ScenariosPage`, `RegionalAnalysisPage`, `ExplainableAIPage`) with typed `/api/v1/*` hooks featuring explicit loading, empty, and error states (no silent mock fallbacks masquerading as live data).
   - Fix observed UI bugs (`ForecastsPage` missing targets/horizon slicing, `ScenariosPage` `preset.name` -> `title`, `IndicatorsPage` `InteractiveChart` `chartType` prop) and introduce `react-router-dom` if shareable deep-linked URLs beyond `#hash` are needed.

5. **Security, Operational & Repository Hygiene Hardening**:
   - Untrack `backend/venv/` and `__pycache__/*.pyc` from Git (after verifying `.gitignore` rules) without deleting local environments.
   - Replace in-memory `SlidingWindowRateLimiter` with Redis/DB-backed rate limiting; trust `X-Forwarded-For` only from configured proxy CIDRs; remove `db.commit()` from `get_current_principal_optional()`; compute dynamic UTC timestamps inside request handlers.

---

## 13. Prioritised Implementation Roadmap

| Phase | Priority | Objective | Key Deliverables & Dependencies |
|---|---|---|---|
| **Phase 2: Source Verification & Data Architecture** | **P0** | Verify official APIs/formats/licensing & design PostgreSQL domain schema | 1. Inspect & document live API/download specs & redistribution terms for MoSPI/e-Sankhyiki, RBI DBIE, MoF/CGA, Commerce TradeStat, Agmarknet, PLFS, SEBI/NSE/BSE, AP DES, World Bank, IMF, OECD, WTO.<br>2. Author Alembic migration `0002_macro_data_and_provenance.py` (`data_sources`, `ingestion_runs`, `economic_indicators`, `regions`, `indicator_observations`, `market_instruments`, `market_prices`, `evidence_claims`, `saved_scenarios`). |
| **Phase 3: Ingestion Pipelines & Provenance Engine** | **P0** | Populate real historical & current official datasets into PostgreSQL | 1. Implement `BaseDatasetConnector`, validation rules, unit/FY/base-year normalization, and vintage revision handling.<br>2. Build Tier-1 connectors (World Bank, IMF, MoSPI/e-Sankhyiki, RBI DBIE, MoF/CGA, PLFS) and Tier-2 connectors (Commerce/TradeStat, Agmarknet, AP DES, OECD, WTO, authorized EOD markets).<br>3. Schedule periodic ingestion & expose `/api/v1/pipelines/status` + provenance metadata. |
| **Phase 4: Backend Domain APIs & Frontend Live Integration** | **P1** | Replace static JS/Python mock stores with verified DB-backed APIs | 1. Build `/api/v1/indicators`, `/api/v1/regional`, `/api/v1/relationships` (real lagged correlation/Granger/VAR), `/api/v1/evidence`, and live-DB-backed `/api/v1/markets`.<br>2. Rewire all active frontend pages to fetch live APIs + provenance badges (`source`, `vintage_date`, `last_updated`), remove silent mock fallbacks, and fix `IndicatorsPage` / `RegionalAnalysisPage` bugs.<br>3. Prune dead v1 `views/*` & stale `data/*` files. |
| **Phase 5: Real Forecasting, XAI & Policy Simulation Engine** | **P1** | Replace hardcoded forecasts, SHAP, LIME, and client scenarios with real models | 1. Add statistical/ML stack (`pandas`, `statsmodels`, `scikit-learn`, `xgboost`, `shap`).<br>2. Train walk-forward models on real Indian time series; store `model_runs`, forecasts, prediction intervals, and backtest metrics in DB.<br>3. Implement `/api/v1/forecasts`, `/api/v1/xai` (real TreeSHAP + perturbation), `/api/v1/scenarios` (authenticated persistence via `SCENARIO_SAVE`), and real quantitative factor analysis in `ai_investment_service.py`; fix `ForecastsPage` and `ScenariosPage` bugs. |
| **Phase 6: Hardening, Repo Cleanup & Verification** | **P2** | Production readiness & test suite modernization | 1. Untrack `backend/venv/` & `.pyc` artifacts from Git.<br>2. Move rate limiter to Redis/DB, harden `X-Forwarded-For` proxy trust, fix `db.commit()` in `permissions.py`.<br>3. Update `test_markets.py` (remove `"DEMO DATA"` assertions & module-level `TestClient`), add ETL/API/ML integration & regression tests. |
