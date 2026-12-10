# Economic Pulse — Phase 3: Canonical REST API Architecture Design

**Document Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Active Branch:** `feature/official-economic-datasets`  
**API Prefix:** `/api/v1` (preserving existing `/health`, `/auth`, `/admin`, and transitioning `/markets` off `market_store.py`)  
**Scope:** Design-only specification. No routes or schemas have been implemented yet.  
**Notice:** Numeric values inside JSON payloads below are strictly `[ILLUSTRATIVE EXAMPLE ONLY]` to demonstrate contract shapes, units, and provenance envelopes.

---

## 1. Cross-Cutting API Conventions (Aligned with Existing Backend)

1. **Error Envelope (`backend/app/core/errors.py`):** All proposed endpoints use `AppError` returning `{"error": {"code", "message", "correlation_id", "details"?}, "detail"}` paired with `X-Correlation-ID`.
2. **RBAC & CSRF (`backend/app/core/permissions.py`):**
   - Public read endpoints require `Permission.PUBLIC_READ` (accessible to `guest`, `registered_user`, `admin`).
   - Interactive analytical tools (forecast breakdown, scenario persistence, AI analytics) require `Permission.ANALYTICS_USE` + `X-CSRF-Token` on `POST`/`PATCH`/`DELETE`.
   - Ingestion triggers, Data Quality quarantine resolution, and raw log views extend `Permission` with `data:pipelines:read`, `data:pipelines:run`, `data:validation:resolve` restricted exclusively to `admin`.
3. **Pagination & Caching:**
   - Standard offset/cursor pagination (`page`, `page_size` capped at `200`, `total_items`, `total_pages`).
   - Read-only `GET /indicators`, `GET /observations`, and `GET /regional` emit weak `ETag` headers derived from latest `vintage_id` + `Cache-Control: public, max-age=300` so browsers avoid redundant chart reloads.
4. **Hard Anti-Mixing Contract:** Queries spanning two `methodology_versions` (e.g. `2011-12` vs `2022-23`) **never** merge silently; either callers pass `methodology_code` or the API segments returned series by `methodology_id` with explicit `regime_break` metadata.

---

## 2. Proposed Endpoint Catalog & Contracts

### 2.1 Indicators (`/api/v1/indicators`)
Replaces static `frontend/src/data/indicatorsData.js` on `HomePage` and `IndicatorsPage`.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/indicators` | `public:read` | Paginated indicator catalog with latest snapshot, unit, frequency, priority tier, and source badge |
| `GET /api/v1/indicators/{indicator_code}` | `public:read` | Full indicator profile including Layer-2 editorial dossier, methodology reference, and available geographies |

**Sample Request:** `GET /api/v1/indicators/IN_GDP_REAL_GROWTH?region_code=IND`  
**Sample Response (`200 OK` — `[ILLUSTRATIVE]`):**
```json
{
  "indicator_code": "IN_GDP_REAL_GROWTH",
  "title": "Real GDP Growth Rate (Constant Prices)",
  "domain_category": "growth",
  "priority_tier": "P0",
  "canonical_unit": { "unit_code": "PCT_YOY", "display_symbol": "%" },
  "canonical_frequency": { "freq_code": "Q", "name": "Quarterly" },
  "latest_snapshot": {
    "region_code": "IND",
    "reference_period_label": "FY2026-27 Q2 (Jul-Sep)",
    "period_start_date": "2026-07-01",
    "period_end_date": "2026-09-30",
    "value": 7.1,
    "yoy_delta": -0.3,
    "base_year": "2022-23",
    "revision_status": "Provisional",
    "data_status": "Official_Verified",
    "publication_date": "2026-11-30",
    "source_institution": "MoSPI (NSO)"
  }
}
```

### 2.2 Observations (`/api/v1/observations`)
Time-series endpoint supporting multi-frequency, multi-unit provenance and point-in-time vintage queries.

| Method & Path | Permission | Query Params | Purpose |
|---|---|---|---|
| `GET /api/v1/observations` | `public:read` | `indicator_code`, `region_code=IND`, `start_date`, `end_date`, `methodology_code`, `as_of_vintage_date`, `include_missing=false`, `page`, `page_size` | Returns validated official series segmented cleanly by methodology/base year |
| `GET /api/v1/observations/{observation_id}/provenance` | `public:read` | — | Full lineage from `core` back to `dataset_publications`, `source_record_id`, `original_value`, and DQ checks |

**Sample Response (`GET /api/v1/observations?indicator_code=IN_CPI_HEADLINE&region_code=IND` — `[ILLUSTRATIVE]`):**
```json
{
  "indicator_code": "IN_CPI_HEADLINE",
  "region_code": "IND",
  "series_segments": [
    {
      "methodology_code": "CPI_BASE_2024_COMBINED",
      "base_year": "2024=100",
      "calendar_system": "CALENDAR",
      "frequency": "M",
      "unit": "INDEX_PT",
      "observations": [
        {
          "observation_id": "9a1f...3c01",
          "reference_period_label": "Oct 2026",
          "period_start_date": "2026-10-01",
          "period_end_date": "2026-10-31",
          "original_value": 108.4,
          "original_unit_code": "INDEX_PT",
          "normalized_value": 108.4,
          "normalized_unit_code": "INDEX_PT",
          "revision_status": "Provisional",
          "vintage_date": "2026-11-12",
          "publication_date": "2026-11-12",
          "retrieved_at": "2026-11-12T12:15:00Z",
          "is_ytd_cumulative": false,
          "is_outlier_flagged": false,
          "data_status": "Official_Verified",
          "validation_status": "PASSED",
          "source_record_id": "mospi_cpi_202610_combined"
        }
      ]
    }
  ]
}
```

### 2.3 Data Sources (`/api/v1/sources`) & 2.4 Dataset Catalogue (`/api/v1/datasets`)
Replaces placeholder metadata in `EvidenceRoomPage.jsx` & `AboutPage.jsx` with live governance state.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/sources` | `public:read` | Lists institutions (`MOSPI`, `RBI`, `WORLDBANK`, etc.), jurisdiction, and license classifications |
| `GET /api/v1/datasets` | `public:read` | Lists datasets with `priority_tier` (`P0`/`P1`/`P2`), `redistribution_status`, `is_active`, and last successful vintage |
| `GET /api/v1/datasets/{dataset_code}` | `public:read` | Detailed dataset spec, methodology links, publications log, and known limitations |

**Sample Response (`GET /api/v1/datasets/MOSPI_NAS_GDP` — `[ILLUSTRATIVE]`):**
```json
{
  "dataset_code": "MOSPI_NAS_GDP",
  "official_name": "National Accounts Statistics (NAS) via e-Sankhyiki",
  "institution": { "code": "MOSPI", "name": "Ministry of Statistics and Programme Implementation" },
  "priority_tier": "P0",
  "redistribution_status": "OPEN_ATTRIBUTION",
  "license_type": "GODL_INDIA",
  "expected_update_cadence": "quarterly",
  "latest_publication": { "title": "Q2 FY 2026-27 GDP Release", "publication_date": "2026-11-30" },
  "is_active": true
}
```

### 2.5 Regional Statistics (`/api/v1/regional`)
Replaces `frontend/src/data/regionalData.js` and inline hardcoded national benchmarks in `RegionalAnalysisPage.jsx`.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/regional/hierarchy` | `public:read` | Returns tree (`IND` -> `28 States + 8 UTs` -> `Districts`) with LGD/ISO codes & boundary validity dates |
| `GET /api/v1/regional/overview` | `public:read` | State/UT comparison matrix (`GSDP`, `per_capita_income`, `unemployment`, `cpi`, national benchmark row) |
| `GET /api/v1/regional/{region_code}` | `public:read` | Single state/UT or district profile (e.g. `IN-AP` from AP DES + MoSPI) + multi-year historical series |

**Sample Response (`GET /api/v1/regional/IN-AP` — `[ILLUSTRATIVE]`):**
```json
{
  "region_code": "IN-AP",
  "name": "Andhra Pradesh",
  "region_level": "state",
  "lgd_code": "28",
  "valid_from": "2014-06-02",
  "metrics": [
    {
      "indicator_code": "STATE_GSDP_GROWTH",
      "reference_period_label": "FY2025-26",
      "value": 7.8,
      "unit": "% YoY",
      "base_year": "2011-12",
      "revision_status": "Provisional",
      "source_institution": "Andhra Pradesh DES"
    }
  ]
}
```

### 2.6 Data Quality (`/api/v1/data-quality`)
Surfaces Data Quality Engine metrics publicly (aggregated health) and enables Admin quarantine review.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/data-quality/summary` | `public:read` | Pass/quarantine rates, outlier flags, and latest verified release timestamps per dataset |
| `GET /api/v1/data-quality/quarantined` | `admin:dashboard:view` (`data:validation:resolve`) | Lists failed/outlier-flagged rows in `staging.staging_observations` with exact `data_validation_results` rule diagnostics |
| `POST /api/v1/data-quality/quarantined/{staging_record_id}/review` | `data:validation:resolve` + CSRF | Admin confirms an authentic economic shock (`CONFIRMED_VALID_SHOCK`) promoting to `core`, or rejects bad data (`CONFIRMED_BAD_DATA`) + records `audit_events` |

**Sample Request (`POST /api/v1/data-quality/quarantined/{id}/review`):**
```json
{
  "review_decision": "CONFIRMED_VALID_SHOCK",
  "reason": "Verified against MoSPI official press release PDF dated 2026-11-30"
}
```

### 2.7 Ingestion Status (`/api/v1/ingestion`)
Powers `EvidenceRoomPage`'s pipeline monitor (replacing static `PIPELINE_STAGES`) and Admin ETL triggers.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/ingestion/jobs` | `public:read` (summary) / `data:pipelines:read` (full logs) | Paginated job runs (`dataset_code`, `status`, `records_fetched`, `records_passed`, `records_quarantined`, timestamps) |
| `GET /api/v1/ingestion/jobs/{job_id}/logs` | `data:pipelines:read` | Structured `raw.ingestion_logs` stream |
| `POST /api/v1/ingestion/datasets/{dataset_code}/trigger` | `data:pipelines:run` + CSRF | Enqueues idempotent backfill/refresh job (`Idempotency-Key` header) |

### 2.8 Data Revisions (`/api/v1/revisions`)
Exposes official release revision history (Advance -> Provisional -> Revised -> Final) and Budget `BE`/`RE`/`Actuals`.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/revisions` | `public:read` | Given `indicator_code`, `region_code`, and `period_start_date` (or range), returns all `data_vintages` snapshots chronologically showing how estimates evolved |

**Sample Response (`GET /api/v1/revisions?indicator_code=IN_GDP_REAL_GROWTH&period_start_date=2025-04-01` — `[ILLUSTRATIVE]`):**
```json
{
  "indicator_code": "IN_GDP_REAL_GROWTH",
  "reference_period_label": "FY2025-26 Q1",
  "vintages": [
    { "vintage_tag": "FY26_Q1_PROVISIONAL", "vintage_date": "2025-08-29", "revision_status": "Provisional", "value": 6.5, "base_year": "2011-12" },
    { "vintage_tag": "FY26_Q1_REVISED_01", "vintage_date": "2026-02-27", "revision_status": "Revised", "value": 6.7, "base_year": "2022-23" }
  ]
}
```

### 2.9 Forecasts, XAI & Policy Scenarios (`/api/v1/forecasts`, `/api/v1/xai`, `/api/v1/scenarios`)
Replaces client-side mocks in `ForecastsPage.jsx`, `ExplainableAIPage.jsx`, `ScenariosPage.jsx`, and evolves `/api/v1/markets/investigate/*`.

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/forecasts` | `public:read` | Latest production model forecasts + `80%`/`90%` intervals (`ml.forecast_records`) clearly tagged `data_status: "Derived_Model"` + walk-forward `model_evaluations` (`RMSE`, `MAE`, `MAPE`) |
| `GET /api/v1/xai/models/{model_id}` | `public:read` | Precomputed SHAP global importance & waterfall attributions (`ml.xai_explanations`) |
| `POST /api/v1/xai/perturb` | `analytics:use` + CSRF | Evaluates real local surrogate / model inference perturbation on server (replaces client formula in `ExplainableAIPage.jsx`) |
| `POST /api/v1/scenarios/simulate` | `analytics:use` + CSRF | Runs server-side econometric shock model against live DB baseline & optionally persists to `ml.policy_simulations` |

### 2.10 Evidence & Methodology (`/api/v1/evidence`)
Replaces static `claimsData.js` and hardcoded methodology/causality tables (`RelationshipsPage.jsx`, `EvidenceRoomPage.jsx`).

| Method & Path | Permission | Purpose |
|---|---|---|
| `GET /api/v1/evidence/claims` | `public:read` | Returns curated fact-check claims joined dynamically to verified `core.economic_observations` series |
| `GET /api/v1/evidence/methodologies` | `public:read` | Lists `core.methodology_versions` (`2011-12`, `2022-23`, `2024=100`, `PLFS_CWS_CY2025`), base-year transition notes, and linking policies |
| `GET /api/v1/relationships` | `public:read` | Queries `analytics.analytics_transmission_metrics` (lag correlations, Granger/VAR diagnostics computed over methodology-compatible periods) |
| `GET /api/v1/markets/overview` *(Upgrade)* | `public:read` | Transitions existing mock `markets.py` contract off `market_store.py` onto DB-backed RBI/authorized feeds with honest `data_status` |
