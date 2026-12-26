# Economic Pulse — Phase 3: Canonical Economic Data Architecture

**Document Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Active Branch:** `feature/official-economic-datasets`  
**Prerequisites:** [ECONOMIC_PULSE_TECHNICAL_AUDIT.md](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/ECONOMIC_PULSE_TECHNICAL_AUDIT.md) (Phase 1) & [ECONOMIC_PULSE_OFFICIAL_DATA_SOURCE_CATALOG.md](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/ECONOMIC_PULSE_OFFICIAL_DATA_SOURCE_CATALOG.md) (Phase 2)  
**Scope:** Design-only architectural specification. Preserves all existing FastAPI authentication, RBAC, session, CSRF, and audit infrastructure (`0001_initial_auth_and_audit`).

---

## 1. Architectural Objectives & Existing Baseline

### 1.1 Existing System Baseline Preserved
Inspection of the current repository confirms a production-grade identity/security core paired with a prototype mock data layer:
- **PostgreSQL & SQLAlchemy 2.0 Core (`backend/app/db/`):** Sync SQLAlchemy engine (`psycopg[binary]`, `pool_size=5`, `max_overflow=10`, `pool_pre_ping=True`) managed by Alembic (`backend/migrations/`). Existing tables in `public` (`users`, `roles`, `user_roles`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens`, `audit_events`) follow `UUID(as_uuid=True)` primary keys, timezone-aware UTC `TIMESTAMPTZ` columns, and explicit `uq_`/`ck_`/`ix_` naming conventions.
- **Security & RBAC (`backend/app/core/permissions.py`, `errors.py`, `security.py`):** Cookie sessions (`ep_session`), double-submit `X-CSRF-Token` validation, Argon2id hashing, standardized `AppError` envelopes (`{"error": {"code", "message", "correlation_id"}, "detail"}`), and 3 roles (`guest`, `registered_user`, `admin`).
- **Domain Gap to Replace:** Zero domain tables exist today; 10 of 11 active frontend pages read static JS (`frontend/src/data/*.js`), while `/api/v1/markets/*` reads Python dicts (`backend/app/data/market_store.py`) and deterministic compounding templates (`ai_investment_service.py`).

### 1.2 Target Architectural Goals
1. **Strict Evidence Integrity:** Every served economic number originates from a traceable official release (`MoSPI`, `RBI`, `MoF`, `CGA`, `TradeStat`, `DPIIT`, `Agmarknet`, `SEBI`, `AP DES`, `IMD`, `CEA`, `CPCB`, `World Bank`, `IMF`, `OECD`, `WTO`) and preserves its original source value, original unit, source URL, publication date, base year, and revision vintage.
2. **Hard Compatibility Guards:** Prevent silent mixing of incompatible series (e.g., `2011-12` vs `2022-23` GDP base years, `2012=100` vs `2024=100` CPI, Indian FY `Apr–Mar` vs Calendar Year `Jan–Dec`, or pre/post-Jan 2025 PLFS coverage).
3. **Strict Layer Isolation:** Physically separate `raw`, `staging`, `validated (core)`, `analytics`, and `ml` schemas inside PostgreSQL so failed validation or synthetic forecasts can never leak into official observed datasets.
4. **Future ML Readiness Without Premature Ops Bloat:** Support point-in-time (`vintage_date`) feature snapshots, walk-forward backtests, uncertainty intervals, and SHAP/LIME attribution records natively in PostgreSQL without requiring premature external distributed clusters.

---

## 2. Layered System Architecture

Economic Pulse adopts a **5-layer PostgreSQL Medallion + Analytical/ML Architecture** layered atop the existing FastAPI modular monolith:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. EXTERNAL OFFICIAL SOURCES (18 Institutions / REST, SDMX, XLSX, CSV, PDF) │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       ▼  (Isolated ETL Connectors + Retries)
┌─────────────────────────────────────────────────────────────────────────────┐
│ 2. RAW LAYER (PostgreSQL schema: raw)                                       │
│    • Immutable raw payloads / file checksums / HTTP metadata / job logs     │
├─────────────────────────────────────────────────────────────────────────────┤
│ 3. STAGING LAYER (PostgreSQL schema: staging)                               │
│    • Structurally parsed records + Data Quality Engine gate + quarantine    │
├─────────────────────────────────────────────────────────────────────────────┤
│ 4. VALIDATED CORE LAYER (PostgreSQL schema: core)                           │
│    • Canonical reference registries (Indicators, Sources, Geo, Units, Base) │
│    • Immutable vintage-keyed official observations (original + normalized)  │
├─────────────────────────────────────────────────────────────────────────────┤
│ 5. ANALYTICS & ML LAYERS (PostgreSQL schemas: analytics, ml)                │
│    • analytics: safe intra-base YoY/QoQ views, transmissions, claims        │
│    • ml: frozen training snapshots, models, forecasts, quantiles, SHAP/LIME │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       ▼  (FastAPI /api/v1/* + RBAC + ETag)
┌─────────────────────────────────────────────────────────────────────────────┐
│ 6. REACT FRONTEND (Active Pages, Progressive Disclosure L1/L2/L3, Citations)│
└─────────────────────────────────────────────────────────────────────────────┘
```

### Design Decision: PostgreSQL Multi-Schema Topology vs Multi-Database Split
- **Decision:** Keep a single managed PostgreSQL database (`DATABASE_URL`) partitioned logically into six schemas: `public` (existing Auth/RBAC/Audit untouched), `raw`, `staging`, `core`, `analytics`, and `ml`.
- **Rationale:** Enables ACID transactional guarantees across validation promotion (`staging` -> `core`), eliminates cross-database distributed joins when associating `policy_simulations` or `audit_events` with `public.users`, enforces least-privilege database role permissions per schema (e.g., API web role gets read-only access to `core`, `analytics`, `ml` and cannot query `staging` quarantined rows), and uses the existing Alembic (`backend/migrations/`) toolchain.
- **Trade-off:** All layers share one PostgreSQL compute/storage instance. High-volume `raw` payloads must therefore enforce retention pruning or external S3/blob archival pointers once verified, preventing raw JSON bloat from degrading `core` buffer-cache hit rates.

---

## 3. Canonical Economic Observation Model Decisions

Phase 2 surfaced severe structural complexities in Indian and international official data. The canonical observation architecture resolves each explicitly:

### 3.1 Period Representation (FY vs Calendar Year vs Survey Shifts)
Indian national accounts (`Q1–Q4 FY`, `Apr–Mar`), Union Budget/CGA (`Apr–Mar` cumulative YTD), PLFS pre-2025 (`Jul–Jun` agricultural year) vs post-Jan 2025 (`Jan–Dec` calendar cycle), and World Bank/IMF (`Jan–Dec`) cannot be represented reliably by free-text labels like `"Q1 2026-27"`.
- **Solution:** Every observation carries:
  - `period_start_date` (`DATE`, inclusive) and `period_end_date` (`DATE`, inclusive) as the canonical temporal key.
  - `reference_period_label` (`VARCHAR(64)`) for human/UI display (e.g., `"FY2026-27 Q2"` or `"Oct 2026"`).
  - `calendar_system` (`VARCHAR(16)`): `'FY_APR_MAR'`, `'CALENDAR'`, `'AGRI_JUL_JUN'`.
  - `frequency_id` (`FK -> core.frequency_definitions`): `'D'`, `'W'`, `'F'`, `'M'`, `'Q'`, `'A'`.
  - `is_ytd_cumulative` (`BOOLEAN`): Explicitly `TRUE` for CGA progressive monthly fiscal accounts (`Apr–Aug FY27`) so analytics never treat cumulative YTD flows as standalone monthly flows!

### 3.2 Base Years, Methodologies & Non-Concatenation Invariant
- **Solution:** Every observation references a mandatory `methodology_id` (`FK -> core.methodology_versions`), which binds `base_year` (`"2011-12"`, `"2022-23"`, `"2024=100"`, or `NULL` for nominal rates/currencies), `price_basis` (`constant`, `current`, `index`, `rate_pct`, `ratio`), and methodology notes (`COICOP-2018`, `double_deflation`, `CWS_7d`, `US_365d`).
- **Compatibility Invariant:** Uniqueness includes `(indicator_id, region_id, frequency_id, period_start_date, period_end_date, methodology_id, vintage_id)`. The `analytics` layer **refuses** to compute YoY `%` growth across observations with mismatched `methodology_id` unless an explicit official linking factor (`core.methodology_links`) is applied and flagged `is_linked_series = TRUE`.

### 3.3 Dual Preservation of Original & Normalized Data
To guarantee auditability against source press releases while enabling cross-indicator analytics:
- Every observation stores:
  - `original_value` (`NUMERIC(24, 8)`), `original_unit_id` (`FK`), `source_record_id` (`VARCHAR(255)`)
  - `normalized_value` (`NUMERIC(24, 8)`), `normalized_unit_id` (`FK`)
- Example: A TradeStat export record in `USD Million` preserves `original_value` in `USD_MN` and optionally normalizes to `USD_BN` inside `normalized_value` without invoking hidden FX assumptions; cross-currency conversion (`USD` <-> `INR`) happens strictly in explicit query/analytics views citing the exact RBI reference exchange rate observation ID.

### 3.4 Temporal Separation of Dates & Vintages
Every observation distinguishes five distinct timestamps/dates:
1. **Reference Period (`period_start_date`..`period_end_date`):** Economic time window the data measures (e.g., `2026-07-01`..`2026-09-30` for Q2 FY 2026–27).
2. **Publication Date (`publication_date` via `dataset_publications`):** Date the institution officially published the release (e.g., `2026-11-30`).
3. **Revision / Vintage Date (`vintage_date` via `data_vintages`):** Snapshot date + `revision_status` (`Advance`, `Quick`, `Provisional`, `BE`, `RE`, `Revised`, `Final`, `Actual`). Historical revisions never overwrite prior rows; a `superseded_by_vintage_id` pointer and `is_latest_for_period` boolean flag allow both point-in-time ML backtesting and default "latest" dashboard queries.
4. **Retrieval Timestamp (`retrieved_at`):** Exact UTC timestamp Economic Pulse fetched the raw payload.
5. **Validation Timestamp (`validated_at`):** UTC timestamp the record passed the Data Quality Engine and entered `core`.

---

## 4. Geographic Hierarchy & Boundary Versioning Design

To replace `frontend/src/data/regionalData.js` (37 entries + mixed labels) accurately:
- `core.geographic_regions` models a self-referencing adjacency tree (`parent_region_id`):
  - `country` (`IND` — India, plus `USA`, `CHN`, etc. for WB/IMF/OECD/WTO peers)
  - `state` / `ut` (`28 States + 8 UTs` keyed to India **LGD** codes and ISO-3166-2, e.g., `IN-AP`)
  - `district` (e.g., AP 26 districts mapped to official LGD codes)
  - `city_or_hub` / `monitoring_station` / `mandi` (for CPCB CAAQM lat/lon & Agmarknet APMCs)
- **Boundary Versioning:** Includes `valid_from`, `valid_to`, and `successor_region_id` so pre-2014 undivided Andhra Pradesh series or historical 13-district AP statistics remain queryable alongside post-bifurcation and newly reorganized districts without silent breaks.

---

## 5. Future ML, Econometric & XAI Compatibility Architecture

To transform Economic Pulse's mocked `ForecastsPage`, `ExplainableAIPage`, `RelationshipsPage`, and `ScenariosPage` into authentic quantitative modules in Phase 5:
1. **Strict Separation from Observed Truth:** `ml.forecast_records` and `ml.policy_simulations` live in the `ml` schema (`data_status = 'Derived_Model'`) and **never** enter `core.economic_observations`.
2. **Point-in-Time Snapshot Anti-Leakage:** `ml.training_dataset_snapshots` records a reproducible `as_of_vintage_date` cutoff, indicator/region feature manifest, missing-value imputation policy (remember: `core` preserves `NULL`s; imputation happens only inside isolated ML training pipelines), and deterministic dataset hash.
3. **Model Registry & Evaluation:** `ml.model_registry` tracks algorithm family (`ARIMA`, `VAR`, `XGBoost`, `RandomForest`, `TFT`, `Ensemble`), serialized artifact URI, and hyperparameter JSONB, linked 1:N to `ml.model_evaluations` (walk-forward out-of-sample `RMSE`, `MAE`, `MAPE`, directional accuracy).
4. **Uncertainty & Explainability:** Forecasts store median/point estimates (`ml.forecast_records`) plus explicit lower/upper quantiles (`ml.forecast_uncertainty_intervals`: `80%`, `90%`, `95%`), while `ml.xai_explanations` stores real server-computed TreeSHAP / KernelSHAP feature values and local baseline expectations.
5. **Authenticated Scenario Persistence:** `ml.policy_simulations` links directly to `public.users.id`, unlocking Economic Pulse's already-defined `Permission.ANALYTICS_USE` and planned `scenarios:save` capabilities.

---

## 6. Performance, Scalability & Operational Infrastructure Evaluation

### 6.1 PostgreSQL Optimization (Sufficient Without Extra Infrastructure Initially)
- **Dataset Scale Estimate:**
  - National/State P0+P1 macro/fiscal/labour/trade indicators (~150 indicators × ~50 regions × ~20 years × monthly/quarterly) = **~200k–1M rows** in `core.economic_observations`.
  - P2 daily/hourly series (CPCB stations, Agmarknet mandis, IMD grid/district) could grow by **~5M–20M rows/year** if ingested broadly.
- **Indexing & Partitioning Strategy:**
  - Covering B-Tree composite indexes on `(indicator_id, region_id, period_start_date DESC)` filtered by `WHERE is_latest_for_period = TRUE` make dashboard time-series queries sub-10ms.
  - **Declarative Range Partitioning (by year on `period_start_date`)** recommended **only** for `raw.raw_dataset_records` (by `retrieved_at`) and high-frequency daily/hourly observation partitions if P2 mandi/CPCB ingestion exceeds 5M rows.
  - Precomputed `analytics` tables/materialized views refresh deterministically after `ingestion_jobs` complete, serving `HomePage` / `IndicatorsPage` / `RegionalAnalysisPage` overviews in a single index lookup.

### 6.2 Explicit Infrastructure Decision Matrix (No Unjustified Middleware)

| Candidate Technology | Decision for Initial Implementation | Justification & Explicit Trigger to Adopt Later |
|---|---|---|
| **TimescaleDB** | **Defer (Do not install yet)** | Standard PostgreSQL 16+ B-Tree/BRIN + native declarative partitioning easily serves <20M macro/regional rows while keeping Alembic migrations standard and avoiding extension lock-in on managed Postgres. **Adopt later only if** high-frequency 15-min CPCB telemetry or intraday exchange ticks exceed ~50M rows requiring hypertable chunk compression. |
| **Redis** | **Defer in Phase 3/4; Adopt in Phase 5/6 if scaling multi-worker** | Currently, caching can rely on `analytics` materialized views + HTTP `ETag`/`Cache-Control` headers, and async jobs can coordinate via a lightweight PostgreSQL `SELECT ... FOR UPDATE SKIP LOCKED` job queue in `staging`/`raw`. **Adopt Redis only when** deploying >1 Uvicorn/worker process requiring shared distributed `SlidingWindowRateLimiter` (`rate_limit.py`), brokered Celery queues, or hot sub-millisecond market tick caching. |
| **Object Storage (S3 / MinIO / Local Immutable Archive)** | **Recommended for large binary downloads (XLSX/PDF/NetCDF)** | Storing multi-megabyte `.xlsx`, `.pdf`, and `.nc` files inside PostgreSQL `BYTEA` bloats WAL logs and backups. Keep structured JSON API extracts in `raw.raw_dataset_records` (<256KB) and store large binary files on filesystem/S3 referenced by URI + SHA-256 checksum. |
| **Background Worker Process** | **Lightweight Dedicated Worker (APScheduler / CLI runner)** | Never run official HTTP scraping/downloads inside FastAPI request threads (`market_store.py` import-time pattern must not repeat). Run a standalone Python scheduler/worker reusing `backend/app/db/session.py` (`PYTHONPATH` / shared image). |

### 6.3 Security, Credential Isolation & Reliability Design
- **Credential Isolation (`dataset_access_configs`):** Store only `credential_env_key` references (e.g., `"MOSPI_API_EMAIL"`, `"OGD_DATA_GOV_API_KEY"`, `"WTO_SUBSCRIPTION_KEY"`) in PostgreSQL—**never store API keys, JWTs, or passwords in DB columns**. Secrets remain strictly in `backend/.env` / secret manager and are redacted by `app/core/logging.py`.
- **Database Role Separation:** Configure distinct DB users in production: `ep_api_user` (read/write `public`, read-only `core`/`analytics`/`ml`, write `ml.policy_simulations`, **no access** to `raw`/`staging` or `dataset_access_configs`) and `ep_etl_worker` (read/write `raw`/`staging`/`core`/`analytics`/`ml`, read-only `public.users` FK checks).
- **Idempotency & Transaction Safety:** Every `ingestion_jobs` run computes a deterministic `idempotency_key` `(dataset_id, target_period, payload_sha256)`. Re-running a failed job upserts `raw`/`staging` cleanly inside explicit savepoints (`Session.begin_nested()`) without duplicating `core.economic_observations` rows.
- **Retention & Backup Policy:**
  - `core.economic_observations`, `data_vintages`, `audit_events`, and `ml.model_registry`: **Indefinite retention** backed by daily `pg_dump` / WAL continuous archiving + point-in-time recovery (PITR).
  - `raw.raw_dataset_records` & `staging.staging_observations`: **90–365 day hot retention** in DB after verification (preserving SHA-256 + external object-store archive reference indefinitely).

---

## 7. Major Trade-Offs Summary

| Design Choice | Alternative Rejected | Why Chosen | Trade-Off Accepted |
|---|---|---|---|
| **PostgreSQL 6-schema separation (`public`, `raw`, `staging`, `core`, `analytics`, `ml`)** | Single flat `public` schema with `status` flags | Structural guarantee that quarantined/unvalidated staging rows or ML forecasts cannot accidentally appear in official indicator queries. | Slightly more verbose Alembic migration scripts (`schema="core"`). |
| **Explicit `methodology_versions` + `period_start/end` composite keys** | Auto-interpolating or splicing old `2011-12` GDP onto `2022-23` GDP | Upholds scientific/econometric rigor ("never silently combine incompatible datasets"). | Frontend charts must visually render series/base-year transitions cleanly. |
| **Dual `original_value` + `normalized_value` columns** | Overwriting source value during unit conversion | Instant audit reconciliation against official MoSPI/RBI PDFs and APIs. | ~16 extra bytes per observation row (negligible at target scale). |
| **PostgreSQL-native partitioning & job queue before Redis/TimescaleDB** | Immediate Kafka + TimescaleDB + Redis stack | Aligns with project's current team/infra footprint (`fastapi` + `postgresql` only) and eliminates unnecessary ops overhead. | Migration to Redis/TimescaleDB will be required later if scaling to multi-node high-frequency tick ingestion. |
