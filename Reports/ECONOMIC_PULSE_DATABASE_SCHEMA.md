# Economic Pulse — Phase 3: Canonical PostgreSQL Database Schema

**Document Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Active Branch:** `feature/official-economic-datasets`  
**Schema Conventions:** Matches existing `backend/app/db/models/` (`UUID` primary keys, UTC `TIMESTAMPTZ` columns with `server_default=now()`, explicit `uq_`/`ck_`/`ix_` constraints, `JSONB` metadata). Existing `public` auth, RBAC, session, and `audit_events` tables (`0001_initial_auth_and_audit`) remain unmodified.

---

## 1. Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    data_source_institutions ||--o{ dataset_registry : "publishes"
    dataset_registry ||--|| dataset_access_configs : "configured_by"
    dataset_registry ||--o{ dataset_publications : "issues"
    dataset_registry ||--o{ ingestion_jobs : "executes"
    dataset_registry ||--o{ economic_indicators : "primary_source"

    ingestion_jobs ||--o{ ingestion_logs : "writes"
    ingestion_jobs ||--o{ raw_dataset_records : "fetches"
    raw_dataset_records ||--o{ staging_observations : "parsed_into"
    ingestion_jobs ||--o{ staging_observations : "processes"
    staging_observations ||--o{ data_validation_results : "evaluated_by"
    dataset_publications ||--o{ data_vintages : "establishes"

    units_and_currencies ||--o{ economic_indicators : "canonical_unit"
    frequency_definitions ||--o{ economic_indicators : "canonical_freq"
    economic_indicators ||--o{ methodology_versions : "governed_by"
    geographic_regions ||--o{ geographic_regions : "parent_child"

    economic_indicators ||--o{ economic_observations : "measured_in"
    geographic_regions ||--o{ economic_observations : "located_in"
    frequency_definitions ||--o{ economic_observations : "reported_at"
    methodology_versions ||--o{ economic_observations : "uses_methodology"
    data_vintages ||--o{ economic_observations : "released_in"
    units_and_currencies ||--o{ economic_observations : "original_and_normalized_unit"
    staging_observations ||--o| economic_observations : "promoted_from"

    economic_indicators ||--o{ analytics_indicator_snapshots : "summarized_in"
    economic_indicators ||--o{ analytics_transmission_metrics : "pair_analysis"
    economic_indicators ||--o{ evidence_claims : "evidenced_by"

    model_registry ||--o{ training_dataset_snapshots : "trained_on_ref"
    training_dataset_snapshots ||--o{ model_registry : "snapshot_used"
    model_registry ||--o{ model_evaluations : "evaluated_by"
    model_registry ||--o{ forecast_records : "generates"
    forecast_records ||--o{ forecast_uncertainty_intervals : "bounded_by"
    forecast_records ||--o{ xai_explanations : "explained_by"
    users ||--o{ policy_simulations : "runs_saved_scenario"
```

---

## 2. Preserved Existing Tables (`public` Schema — Revision `0001`)

The following tables are live in `backend/app/db/models/` and are **preserved unchanged**:
- `public.users` (`id UUID PK`, `email`, `full_name`, `password_hash`, `status`, `email_verified`, lockout fields)
- `public.roles` (`id UUID PK`, `name`: `registered_user`, `admin`)
- `public.user_roles` (`(user_id, role_id) PK`, `assigned_by -> public.users.id`)
- `public.user_sessions` (`id UUID PK`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `last_seen_at`)
- `public.email_verification_tokens` & `public.password_reset_tokens`
- `public.audit_events` (`id UUID PK`, `actor_id -> public.users.id`, `action`, `target_type`, `target_id`, `outcome`, `correlation_id`, `metadata_json JSONB`)

---

## 3. Core Metadata, Governance & Reference Entities (`core` Schema)

### 3.1 `core.data_source_institutions`
- **Purpose:** Authoritative registry of the 18+ Indian and international statistical institutions.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `code`: `VARCHAR(48)` (NOT NULL) — e.g. `MOSPI`, `RBI`, `MOF`, `CGA`, `COM_TRADESTAT`, `DPIIT`, `AGMARKNET`, `SEBI`, `NSE`, `BSE`, `AP_DES`, `IMD`, `MOP_CEA`, `CPCB`, `WORLDBANK`, `IMF`, `OECD`, `WTO`
  - `name`: `VARCHAR(200)` (NOT NULL)
  - `short_name`: `VARCHAR(64)` (NOT NULL)
  - `jurisdiction`: `VARCHAR(32)` (NOT NULL) — `india_central`, `india_state`, `international`
  - `official_url`: `VARCHAR(512)` (NOT NULL)
  - `default_license_type`: `VARCHAR(64)` (NOT NULL) — `GODL_INDIA`, `CC_BY_4_0`, `NIC_ATTRIBUTION`, `RESTRICTED_COMMERCIAL`, `REQUIRES_LEGAL_REVIEW`
  - `requires_legal_clearance`: `BOOLEAN` (NOT NULL, default `true`)
  - `created_at`, `updated_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_institutions_code (code)`, `CK ck_institutions_jurisdiction`, `IX ix_institutions_jurisdiction (jurisdiction)`.
- **Relationships:** 1:N to `core.dataset_registry`.

### 3.2 `core.dataset_registry`
- **Purpose:** Catalog of official institutional datasets mapped to priority tiers, access constraints, and redistribution statuses.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `institution_id`: `UUID` (FK `core.data_source_institutions.id`, ON DELETE RESTRICT, NOT NULL)
  - `dataset_code`: `VARCHAR(80)` (NOT NULL) — e.g. `MOSPI_NAS_GDP`, `MOSPI_CPI_2024`, `WB_WDI`
  - `official_name`: `VARCHAR(255)` (NOT NULL)
  - `priority_tier`: `VARCHAR(8)` (NOT NULL) — `P0`, `P1`, `P2`
  - `source_portal_url`: `VARCHAR(512)` (NOT NULL)
  - `redistribution_status`: `VARCHAR(48)` (NOT NULL) — `OPEN_ATTRIBUTION`, `NON_COMMERCIAL_ONLY`, `PERMISSION_REQUIRED`, `COMMERCIAL_LICENSE_REQUIRED`
  - `legal_notes`: `TEXT` (NULL)
  - `expected_update_cadence`: `VARCHAR(32)` (NOT NULL) — e.g. `monthly`, `quarterly`, `annual`, `daily`
  - `is_active`: `BOOLEAN` (NOT NULL, default `false` until cleared for ingestion)
  - `created_at`, `updated_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_dataset_registry_code (dataset_code)`, `CK ck_dataset_priority (priority_tier IN ('P0','P1','P2'))`, `IX ix_dataset_registry_inst_tier (institution_id, priority_tier)`.
- **Relationships:** N:1 `data_source_institutions`; 1:1 `dataset_access_configs`; 1:N `dataset_publications`, `ingestion_jobs`, `economic_indicators`.

### 3.3 `core.dataset_access_configs`
- **Purpose:** Technical connector specification per dataset without storing plaintext secrets.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `dataset_id`: `UUID` (FK `core.dataset_registry.id`, ON DELETE CASCADE, NOT NULL)
  - `connector_type`: `VARCHAR(32)` (NOT NULL) — `REST_JSON`, `SDMX_REST`, `OGD_API`, `HTTP_XLSX`, `HTTP_CSV`, `HTTP_NETCDF`, `PDF_MANUAL_ASSISTED`
  - `base_url`: `VARCHAR(512)` (NOT NULL)
  - `endpoint_template`: `VARCHAR(512)` (NULL)
  - `response_format`: `VARCHAR(24)` (NOT NULL) — `json`, `sdmx_json`, `csv`, `xlsx`, `netcdf`, `pdf`
  - `auth_mechanism`: `VARCHAR(32)` (NOT NULL) — `none`, `api_key_query`, `api_key_header`, `jwt_login`, `portal_session`
  - `credential_env_key`: `VARCHAR(128)` (NULL) — environment variable name only (never raw secret)
  - `rate_limit_rpm`: `INTEGER` (NULL)
  - `cron_schedule`: `VARCHAR(64)` (NULL)
  - `connector_params_json`: `JSONB` (NOT NULL, default `{}`) — headers, query template, resource UUIDs
  - `updated_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_dataset_access_dataset_id (dataset_id)`, `IX ix_dataset_access_connector_type (connector_type)`.
- **Relationships:** 1:1 with `core.dataset_registry`.

### 3.4 `core.dataset_publications`
- **Purpose:** Records official institutional releases/bulletins (e.g., Q2 FY27 GDP Press Release, April WEO Vintage) for audit traceability.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `dataset_id`: `UUID` (FK `core.dataset_registry.id`, ON DELETE RESTRICT, NOT NULL)
  - `publication_title`: `VARCHAR(255)` (NOT NULL)
  - `official_release_url`: `VARCHAR(512)` (NULL)
  - `publication_date`: `DATE` (NOT NULL)
  - `published_timestamp`: `TIMESTAMPTZ` (NULL)
  - `release_notes`: `TEXT` (NULL)
  - `created_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_dataset_pub_release (dataset_id, publication_date, publication_title)`, `IX ix_dataset_pub_date (dataset_id, publication_date DESC)`.
- **Relationships:** N:1 `dataset_registry`; 1:N `data_vintages`.

### 3.5 `core.units_and_currencies`
- **Purpose:** Controlled vocabulary of official measurement units and safe scale conversions.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `unit_code`: `VARCHAR(48)` (NOT NULL) — e.g. `PCT_YOY`, `PCT_RATE`, `INR_CRORE`, `INR_LAKH`, `USD_MILLION`, `USD_BILLION`, `INR_PER_USD`, `INDEX_PT`, `MW`, `MU`, `MM_RAINFALL`, `UG_M3`
  - `display_symbol`: `VARCHAR(32)` (NOT NULL) — e.g. `%`, `₹ Cr`, `USD Mn`
  - `dimension_family`: `VARCHAR(32)` (NOT NULL) — `currency_inr`, `currency_usd`, `rate_pct`, `index`, `power`, `climate`, `count`
  - `canonical_unit_code`: `VARCHAR(48)` (NOT NULL)
  - `scale_to_canonical`: `NUMERIC(20, 10)` (NOT NULL, default `1.0`) — applied strictly within same `dimension_family`
- **Constraints & Indexes:** `PK(id)`, `UQ uq_units_code (unit_code)`, `IX ix_units_family (dimension_family)`.
- **Relationships:** Referenced by `economic_indicators` and `economic_observations` (`original_unit_id`, `normalized_unit_id`).

### 3.6 `core.frequency_definitions`
- **Purpose:** Canonical reporting frequency rules preventing silent invalid temporal comparisons.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `freq_code`: `VARCHAR(8)` (NOT NULL) — `D`, `W`, `F`, `M`, `Q`, `S`, `A`
  - `name`: `VARCHAR(32)` (NOT NULL) — Daily, Weekly, Fortnightly, Monthly, Quarterly, Semi-Annual, Annual
  - `approx_days`: `INTEGER` (NOT NULL)
  - `allowed_rollup_method`: `VARCHAR(32)` (NOT NULL) — `mean`, `end_of_period`, `sum_flow`, `none_cumulative`
- **Constraints & Indexes:** `PK(id)`, `UQ uq_freq_code (freq_code)`.
- **Relationships:** Referenced by `economic_indicators`, `staging_observations`, `economic_observations`.

### 3.7 `core.methodology_versions`
- **Purpose:** Tracks base years, price bases, survey designs, and calculation methodologies per indicator family.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `methodology_code`: `VARCHAR(80)` (NOT NULL) — e.g. `NAS_BASE_2022_23_CONST`, `CPI_BASE_2024_COMBINED`, `PLFS_CWS_CY2025`
  - `base_year`: `VARCHAR(24)` (NULL) — `2011-12`, `2022-23`, `2024=100`, `2012=100`, `NULL` (rates/FX)
  - `price_basis`: `VARCHAR(24)` (NOT NULL) — `constant`, `current`, `index`, `rate_pct`, `ratio`, `physical`
  - `calendar_system`: `VARCHAR(24)` (NOT NULL) — `FY_APR_MAR`, `CALENDAR`, `AGRI_JUL_JUN`
  - `effective_from`: `DATE` (NULL)
  - `effective_to`: `DATE` (NULL)
  - `methodology_reference_url`: `VARCHAR(512)` (NULL)
  - `methodology_summary`: `TEXT` (NOT NULL)
  - `is_active`: `BOOLEAN` (NOT NULL, default `true`)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_methodology_code (methodology_code)`, `CK ck_methodology_price_basis`, `IX ix_methodology_base_year (base_year)`.
- **Relationships:** N:1 optional indicator association via `economic_indicators`; 1:N `economic_observations`.

### 3.8 `core.geographic_regions`
- **Purpose:** Unified hierarchical taxonomy for Countries -> Indian States/UTs -> Districts -> Cities/Mandis/Stations, supporting historical boundary versioning.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `region_code`: `VARCHAR(48)` (NOT NULL) — e.g. `IND`, `IN-AP`, `IN-MH`, `LGD-DIST-512`
  - `name`: `VARCHAR(160)` (NOT NULL)
  - `region_level`: `VARCHAR(24)` (NOT NULL) — `global`, `country`, `state`, `ut`, `district`, `city`, `station_or_mandi`
  - `parent_region_id`: `UUID` (FK `core.geographic_regions.id`, ON DELETE RESTRICT, NULL)
  - `iso_code`: `VARCHAR(16)` (NULL)
  - `lgd_code`: `VARCHAR(32)` (NULL) — India Local Government Directory code
  - `latitude`: `NUMERIC(9, 6)` (NULL)
  - `longitude`: `NUMERIC(9, 6)` (NULL)
  - `valid_from`: `DATE` (NOT NULL, default `'1950-01-01'`)
  - `valid_to`: `DATE` (NULL)
  - `successor_region_id`: `UUID` (FK `core.geographic_regions.id`, NULL)
  - `geometry_key`: `VARCHAR(64)` (NULL) — links to `indiaMapSvgData.js` / GeoJSON feature ID
- **Constraints & Indexes:** `PK(id)`, `UQ uq_regions_code (region_code)`, `CK ck_regions_level`, `IX ix_regions_parent_level (parent_region_id, region_level)`, `IX ix_regions_lgd (lgd_code)`.
- **Relationships:** Self-referencing tree (`parent_region_id`, `successor_region_id`); 1:N `economic_observations`.

### 3.9 `core.economic_indicators`
- **Purpose:** Canonical master catalog of macroeconomic, regional, fiscal, market, and environmental indicators consumed by UI and ML.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `indicator_code`: `VARCHAR(80)` (NOT NULL) — e.g. `IN_GDP_REAL_GROWTH`, `IN_CPI_HEADLINE_YOY`, `AP_GSDP_GROWTH`
  - `title`: `VARCHAR(160)` (NOT NULL)
  - `short_label`: `VARCHAR(64)` (NOT NULL)
  - `domain_category`: `VARCHAR(48)` (NOT NULL) — `growth`, `inflation`, `employment`, `fiscal`, `trade`, `monetary`, `markets`, `regional`, `agriculture`, `energy`, `environment`
  - `primary_dataset_id`: `UUID` (FK `core.dataset_registry.id`, ON DELETE RESTRICT, NOT NULL)
  - `canonical_unit_id`: `UUID` (FK `core.units_and_currencies.id`, ON DELETE RESTRICT, NOT NULL)
  - `canonical_frequency_id`: `UUID` (FK `core.frequency_definitions.id`, ON DELETE RESTRICT, NOT NULL)
  - `higher_is_better`: `BOOLEAN` (NULL) — `NULL` for neutral structural indicators (e.g., USD/INR)
  - `priority_tier`: `VARCHAR(8)` (NOT NULL) — `P0`, `P1`, `P2`
  - `description`: `TEXT` (NOT NULL)
  - `editorial_dossier_json`: `JSONB` (NOT NULL, default `{}`) — curated methodology / transmission copy for Layer 2/3
  - `is_public`: `BOOLEAN` (NOT NULL, default `true`)
  - `created_at`, `updated_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_indicators_code (indicator_code)`, `IX ix_indicators_domain_tier (domain_category, priority_tier)`.
- **Relationships:** Links to `dataset_registry`, `units_and_currencies`, `frequency_definitions`, `economic_observations`.

### 3.10 `core.data_vintages`
- **Purpose:** Immutable release-version tracker enabling point-in-time historical queries and revision auditing.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `dataset_id`: `UUID` (FK `core.dataset_registry.id`, ON DELETE RESTRICT, NOT NULL)
  - `publication_id`: `UUID` (FK `core.dataset_publications.id`, ON DELETE RESTRICT, NULL)
  - `vintage_date`: `DATE` (NOT NULL)
  - `revision_status`: `VARCHAR(24)` (NOT NULL) — `Advance`, `Quick`, `Provisional`, `BE`, `RE`, `Revised`, `Final`, `Actual`
  - `vintage_tag`: `VARCHAR(64)` (NOT NULL) — e.g. `FY27_Q2_RELEASE_2026_11_30`, `WEO_OCT_2026`
  - `supersedes_vintage_id`: `UUID` (FK `core.data_vintages.id`, NULL)
  - `created_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:** `PK(id)`, `UQ uq_data_vintages_tag (dataset_id, vintage_tag)`, `CK ck_vintages_rev_status`, `IX ix_data_vintages_dataset_date (dataset_id, vintage_date DESC)`.
- **Relationships:** N:1 `dataset_registry`, `dataset_publications`; 1:N `economic_observations`.

### 3.11 `core.economic_observations` (**VALIDATED Truth Layer**)
- **Purpose:** Single source of truth for validated official observations preserving both original source data and normalized analytical values.
- **Fields & Types:**
  - `id`: `UUID` (PK)
  - `indicator_id`: `UUID` (FK `core.economic_indicators.id`, ON DELETE RESTRICT, NOT NULL)
  - `region_id`: `UUID` (FK `core.geographic_regions.id`, ON DELETE RESTRICT, NOT NULL)
  - `frequency_id`: `UUID` (FK `core.frequency_definitions.id`, ON DELETE RESTRICT, NOT NULL)
  - `methodology_id`: `UUID` (FK `core.methodology_versions.id`, ON DELETE RESTRICT, NOT NULL)
  - `vintage_id`: `UUID` (FK `core.data_vintages.id`, ON DELETE RESTRICT, NOT NULL)
  - `staging_record_id`: `UUID` (FK `staging.staging_observations.id`, ON DELETE RESTRICT, NOT NULL)
  - `period_start_date`: `DATE` (NOT NULL)
  - `period_end_date`: `DATE` (NOT NULL)
  - `reference_period_label`: `VARCHAR(64)` (NOT NULL)
  - `is_ytd_cumulative`: `BOOLEAN` (NOT NULL, default `false`)
  - `source_record_id`: `VARCHAR(255)` (NOT NULL) — source key / sheet cell / JSON path
  - `original_value`: `NUMERIC(24, 8)` (NULL) — `NULL` strictly allowed only when `is_missing = TRUE`
  - `original_unit_id`: `UUID` (FK `core.units_and_currencies.id`, ON DELETE RESTRICT, NOT NULL)
  - `normalized_value`: `NUMERIC(24, 8)` (NULL)
  - `normalized_unit_id`: `UUID` (FK `core.units_and_currencies.id`, ON DELETE RESTRICT, NOT NULL)
  - `is_missing`: `BOOLEAN` (NOT NULL, default `false`)
  - `is_outlier_flagged`: `BOOLEAN` (NOT NULL, default `false`) — preserved if verified genuine shock (e.g. COVID Q1 FY21 `-23.9%`)
  - `is_latest_for_period`: `BOOLEAN` (NOT NULL, default `true`)
  - `data_status`: `VARCHAR(32)` (NOT NULL) — `Official_Verified`, `Licensed_Market`, `Delayed_EOD`
  - `validation_status`: `VARCHAR(24)` (NOT NULL) — `PASSED`, `PASSED_OUTLIER_VERIFIED`
  - `retrieved_at`: `TIMESTAMPTZ` (NOT NULL)
  - `validated_at`: `TIMESTAMPTZ` (NOT NULL)
- **Constraints & Indexes:**
  - `PK(id)`
  - `UQ uq_obs_vintage_key (indicator_id, region_id, frequency_id, period_start_date, period_end_date, methodology_id, vintage_id)`
  - `CK ck_obs_period_order (period_end_date >= period_start_date)`
  - `CK ck_obs_validation_gate (validation_status IN ('PASSED', 'PASSED_OUTLIER_VERIFIED'))` — prevents failed/quarantined rows from entering `core`
  - `CK ck_obs_missing_consistency ((is_missing = true AND original_value IS NULL AND normalized_value IS NULL) OR (is_missing = false AND original_value IS NOT NULL))`
  - `IX ix_obs_series_latest (indicator_id, region_id, period_start_date DESC) WHERE is_latest_for_period = true`
  - `IX ix_obs_vintage_lookup (indicator_id, vintage_id, period_start_date DESC)`
  - `IX ix_obs_region_date (region_id, period_start_date DESC)`
- **Relationships:** Links all dimensions cleanly to `staging_observations` (lineage), `data_vintages`, `methodology_versions`, `units_and_currencies`, `geographic_regions`, `frequency_definitions`, and `economic_indicators`.

---

## 4. Ingestion, Raw, Staging & Data Quality Entities (`raw` & `staging` Schemas)

### 4.1 `raw.ingestion_jobs`
- **Purpose:** Orchestrates scheduled and manual ingestion executions with idempotency and retry tracking.
- **Fields & Types:** `id UUID PK`, `dataset_id UUID FK(core.dataset_registry.id)`, `trigger_type VARCHAR(24)` (`scheduled`, `manual_admin`, `backfill`), `triggered_by_user_id UUID FK(public.users.id) NULL`, `idempotency_key VARCHAR(128)`, `target_period_hint VARCHAR(64) NULL`, `status VARCHAR(24)` (`pending`, `running`, `completed`, `partial_quarantined`, `failed`), `attempt_count INTEGER`, `records_fetched INTEGER`, `records_passed INTEGER`, `records_quarantined INTEGER`, `payload_sha256 VARCHAR(64) NULL`, `correlation_id VARCHAR(128)`, `started_at TIMESTAMPTZ`, `finished_at TIMESTAMPTZ NULL`, `error_summary TEXT NULL`.
- **Constraints & Indexes:** `UQ uq_ingestion_jobs_idemp (idempotency_key)`, `IX ix_ingestion_jobs_dataset_started (dataset_id, started_at DESC)`, `IX ix_ingestion_jobs_status (status)`.

### 4.2 `raw.ingestion_logs`
- **Purpose:** Granular diagnostic event log for each connector fetch, pagination chunk, parse step, and retry.
- **Fields & Types:** `id UUID PK`, `job_id UUID FK(raw.ingestion_jobs.id) ON DELETE CASCADE`, `level VARCHAR(16)` (`INFO`, `WARNING`, `ERROR`), `stage VARCHAR(32)` (`fetch`, `parse`, `stage`, `validate`, `promote`), `message TEXT`, `context_json JSONB` (redacted headers/HTTP status/page), `logged_at TIMESTAMPTZ`.
- **Constraints & Indexes:** `IX ix_ingestion_logs_job_time (job_id, logged_at)`.

### 4.3 `raw.raw_dataset_records` (**RAW Layer**)
- **Purpose:** Immutable storage of exact source API responses, CSV row extracts, or metadata pointers to archived XLSX/PDF/NetCDF binaries.
- **Fields & Types:** `id UUID PK`, `job_id UUID FK(raw.ingestion_jobs.id) ON DELETE RESTRICT`, `dataset_id UUID FK(core.dataset_registry.id)`, `source_url VARCHAR(512)`, `source_record_id VARCHAR(255)`, `http_status INTEGER NULL`, `content_type VARCHAR(64)`, `payload_sha256 VARCHAR(64)`, `raw_payload_json JSONB NULL`, `raw_blob_uri VARCHAR(512) NULL`, `retrieved_at TIMESTAMPTZ`.
- **Constraints & Indexes:** `UQ uq_raw_records_dedup (dataset_id, source_record_id, payload_sha256)`, `IX ix_raw_records_job (job_id)`, `IX ix_raw_records_retrieved_brin BRIN (retrieved_at)`. *(Candidate for annual range partitioning if P2 daily logs grow >10M rows.)*

### 4.4 `staging.staging_observations` (**STAGING Layer**)
- **Purpose:** Typed, parsed candidate observations extracted from `raw_dataset_records` prior to Data Quality Engine promotion.
- **Fields & Types:** `id UUID PK`, `job_id UUID FK(raw.ingestion_jobs.id)`, `raw_record_id UUID FK(raw.raw_dataset_records.id)`, `indicator_code VARCHAR(80)`, `region_code VARCHAR(48)`, `freq_code VARCHAR(8)`, `methodology_code VARCHAR(80)`, `vintage_tag VARCHAR(64)`, `source_record_id VARCHAR(255)`, `period_start_date DATE NULL`, `period_end_date DATE NULL`, `reference_period_label VARCHAR(64)`, `raw_value_text VARCHAR(64) NULL`, `parsed_original_value NUMERIC(24,8) NULL`, `original_unit_code VARCHAR(48)`, `candidate_normalized_value NUMERIC(24,8) NULL`, `normalized_unit_code VARCHAR(48)`, `revision_status VARCHAR(24)`, `publication_date DATE NULL`, `is_ytd_cumulative BOOLEAN`, `dq_state VARCHAR(24)` (`PENDING`, `PASSED`, `QUARANTINED`, `REJECTED`), `processed_at TIMESTAMPTZ`.
- **Constraints & Indexes:** `IX ix_staging_job_state (job_id, dq_state)`, `IX ix_staging_lookup (indicator_code, region_code, period_start_date)`.

### 4.5 `staging.data_validation_results`
- **Purpose:** Rule-by-rule audit trail produced by the Data Quality Engine explaining why any record passed, triggered an outlier review flag, or was quarantined.
- **Fields & Types:** `id UUID PK`, `staging_record_id UUID FK(staging.staging_observations.id) ON DELETE CASCADE`, `job_id UUID FK(raw.ingestion_jobs.id)`, `rule_code VARCHAR(48)` (e.g. `DQ_DUPLICATE_KEY`, `DQ_UNIT_MISMATCH`, `DQ_BASE_YEAR_CONFLICT`, `DQ_OUTLIER_ZSCORE`), `severity VARCHAR(16)` (`ERROR`, `WARNING`, `INFO`), `outcome VARCHAR(24)` (`PASSED`, `FAILED`, `OUTLIER_FLAGGED`), `diagnostic_detail TEXT`, `diagnostic_json JSONB`, `reviewed_by_user_id UUID FK(public.users.id) NULL`, `review_decision VARCHAR(24) NULL` (`CONFIRMED_VALID_SHOCK`, `CONFIRMED_BAD_DATA`), `reviewed_at TIMESTAMPTZ NULL`, `created_at TIMESTAMPTZ`.
- **Constraints & Indexes:** `IX ix_dq_results_staging (staging_record_id)`, `IX ix_dq_results_job_outcome (job_id, outcome, severity)`.

---

## 5. Analytics & Future ML Compatibility Entities (`analytics` & `ml` Schemas)

| Schema & Table | Purpose | Primary Key & Foreign Keys | Key Constraints & Indexes |
|---|---|---|---|
| `analytics.analytics_indicator_snapshots` | **ANALYTICS Layer:** Precomputed latest official values, same-methodology YoY/QoQ deltas, and sparklines powering fast UI cards without scanning historical tables | `id UUID PK`; `indicator_id FK`, `region_id FK`, `methodology_id FK`, `latest_observation_id FK -> core.economic_observations.id` | `UQ (indicator_id, region_id, methodology_id)`, `IX (indicator_id, region_id)` |
| `analytics.analytics_transmission_metrics` | Replaces static `relationshipsData.js` with computed lagged Pearson/Granger stats over aligned periods & matching methodologies | `id UUID PK`; `source_indicator_id FK`, `target_indicator_id FK`, `region_id FK` | `UQ (source_indicator_id, target_indicator_id, region_id, lag_periods, window_end_date)` |
| `analytics.evidence_claims` | Replaces static `claimsData.js` by binding curated public economic claims directly to official `indicator_id` query specs & verdicts | `id UUID PK`; `claim_code`, `verdict_status`, `evidence_indicator_ids UUID[]`, `methodology_notes` | `UQ uq_evidence_claim_code (claim_code)` |
| `ml.training_dataset_snapshots` | Point-in-time frozen training datasets (`as_of_vintage_date` cutoff prevents look-ahead leakage; stores imputation policy & checksum) | `id UUID PK`; `target_indicator_id FK`, `region_id FK`, `as_of_vintage_date`, `feature_manifest_json JSONB`, `snapshot_sha256` | `UQ uq_ml_snapshot_hash (snapshot_sha256)`, `IX (target_indicator_id, as_of_vintage_date DESC)` |
| `ml.model_registry` | Versions statistical/ML/DL models (`ARIMA`, `VAR`, `XGBoost`, `TFT`, `Ensemble`), artifact URI, hyperparameters, and production stage | `id UUID PK`; `model_code`, `model_family`, `target_indicator_id FK`, `training_snapshot_id FK -> ml.training_dataset_snapshots.id`, `status` | `UQ uq_ml_model_version (model_code, version_tag)`, `IX (target_indicator_id, status)` |
| `ml.model_evaluations` | Out-of-sample walk-forward metrics (`RMSE`, `MAE`, `MAPE`, directional accuracy) per fold and horizon | `id UUID PK`; `model_id FK -> ml.model_registry.id`, `evaluation_window_start`, `evaluation_window_end`, `horizon_steps` | `IX (model_id, horizon_steps)` |
| `ml.forecast_records` | Strictly isolated model predictions (`Derived_Model`); never mixed with `core.economic_observations` | `id UUID PK`; `model_id FK -> ml.model_registry.id`, `target_indicator_id FK`, `region_id FK`, `forecast_reference_start DATE`, `forecast_reference_end DATE`, `horizon_step INT`, `point_forecast NUMERIC(24,8)`, `generated_at TIMESTAMPTZ` | `UQ (model_id, region_id, forecast_reference_start, horizon_step)`, `IX (target_indicator_id, region_id, generated_at DESC)` |
| `ml.forecast_uncertainty_intervals` | Prediction intervals (`80%`, `90%`, `95%`) linked to each forecast step | `id UUID PK`; `forecast_id FK -> ml.forecast_records.id ON DELETE CASCADE`, `confidence_level_pct`, `lower_bound NUMERIC`, `upper_bound NUMERIC` | `UQ (forecast_id, confidence_level_pct)` |
| `ml.xai_explanations` | Server-computed SHAP global/waterfall weights & LIME perturbation metadata linked to `model_registry` / `forecast_records` | `id UUID PK`; `model_id FK`, `forecast_id FK NULL`, `explanation_type` (`shap_global`, `shap_local`, `lime_local`), `base_value NUMERIC`, `attributions_json JSONB`, `computed_at TIMESTAMPTZ` | `IX (model_id, explanation_type)`, `IX (forecast_id)` |
| `ml.policy_simulations` | Persisted authenticated scenario shocks (`ScenariosPage` / `SCENARIO_SAVE` RBAC) with inputs, baseline snapshot ref, and outputs | `id UUID PK`; `user_id FK -> public.users.id ON DELETE CASCADE`, `region_id FK`, `scenario_name`, `shock_inputs_json JSONB`, `projected_impacts_json JSONB`, `created_at TIMESTAMPTZ` | `IX (user_id, created_at DESC)` |

---

## 6. Illustrative Example Records (`[ILLUSTRATIVE EXAMPLE ONLY]`)

> **Disclaimer:** Every numeric figure below is a synthetic **[ILLUSTRATIVE EXAMPLE ONLY]** formatted to demonstrate multi-base-year, multi-vintage, and provenance behavior without fabricating official releases.

### Example A — `core.economic_observations` (Two Vintages & Two Base Years Preserved Safely)
| Column | Row 1 (`2011-12` Historical Advance) `[ILLUSTRATIVE]` | Row 2 (`2022-23` Revised Base Vintage) `[ILLUSTRATIVE]` |
|---|---|---|
| `id` | `7b4e...1001` | `7b4e...2002` |
| `indicator_id` (`indicator_code`) | `IN_GDP_REAL_GROWTH` | `IN_GDP_REAL_GROWTH` |
| `region_id` (`region_code`) | `IND` | `IND` |
| `period_start_date` .. `end` | `2025-04-01` .. `2025-06-30` (`FY2025-26 Q1`) | `2026-07-01` .. `2026-09-30` (`FY2026-27 Q2`) |
| `methodology_id` (`base_year`) | `NAS_BASE_2011_12_CONST` (`2011-12`) | `NAS_BASE_2022_23_CONST` (`2022-23`) |
| `vintage_id` (`revision_status`) | `v1` (`Advance`, `2025-08-30`) | `v2` (`Provisional`, `2026-11-30`) |
| `original_value` / `original_unit` | `6.50000000` / `PCT_YOY` | `7.10000000` / `PCT_YOY` *(Illustrative)* |
| `normalized_value` / `unit` | `6.50000000` / `PCT_YOY` | `7.10000000` / `PCT_YOY` *(Illustrative)* |
| `source_record_id` | `nas_q1_fy26_row_01` | `nas_q2_fy27_row_01` |
| `is_latest_for_period` | `TRUE` | `TRUE` |
| `validation_status` / `data_status` | `PASSED` / `Official_Verified` | `PASSED` / `Official_Verified` |

### Example B — `staging.staging_observations` & `staging.data_validation_results` (Quarantined Duplicate / Unit Mismatch)
| Table | Key Fields (`[ILLUSTRATIVE]`) | Outcome |
|---|---|---|
| `staging.staging_observations` | `indicator_code: "IN_MERCH_EXPORTS"`, `period_start_date: "2026-10-01"`, `raw_value_text: "38500"`, `original_unit_code: "INR_CRORE"`, `dq_state: "QUARANTINED"` | Held in `staging`; blocked from `core.economic_observations` |
| `staging.data_validation_results` | `rule_code: "DQ_UNIT_DIMENSION_MISMATCH"`, `severity: "ERROR"`, `outcome: "FAILED"`, `diagnostic_detail: "Expected USD_MILLION dimension family; source payload reported INR_CRORE"` | Visible to admin in DQ dashboard; zero silent corruption of `core` |
