# Economic Pulse — Phase 3: End-to-End Data Flow & Data Quality Engine

**Document Date:** December 5, 2026  
**Repository:** `https://github.com/Shanaaz-77/Economic-Pulse.git`  
**Active Branch:** `feature/official-economic-datasets`  
**Design Target:** Deterministic, idempotent ingestion across 18 official statistical institutions with hard validation isolation and zero silent mixing or data loss.

---

## 1. Four-Stage Logical Separation (`RAW` -> `STAGING` -> `VALIDATED` -> `ANALYTICS`)

```
[Official Source (API / XLSX / CSV / PDF)]
        │
        ▼ (Stage 1: Fetch + SHA-256 + Rate Limit Guard)
[RAW LAYER: raw.raw_dataset_records + raw.ingestion_jobs/logs]
        │   • Immutable verbatim payload / binary archive URI
        ▼ (Stage 2: Structural Parse + Unit/Date/Geo Mapping)
[STAGING LAYER: staging.staging_observations]
        │   • Typed candidate rows (dq_state = 'PENDING')
        ▼ (Stage 3: 11-Rule Data Quality Engine)
[staging.data_validation_results]
        ├──► FAILED (ERROR) ──► dq_state = 'QUARANTINED' (Blocks promotion!)
        ├──► OUTLIER_FLAGGED ─► WARNING + Quarantine OR Admin Shock Verification
        └──► PASSED ──────────► Promotion Transaction
                                       ▼
[VALIDATED CORE LAYER: core.economic_observations]
        │   • Dual original + normalized values, immutable vintages
        ▼ (Stage 4: Post-Commit Deterministic Refresh)
[ANALYTICS & ML LAYERS: analytics.* snapshots/claims & ml.* snapshots/models]
```

### Layer Contracts
1. **`RAW` (`raw.raw_dataset_records`):** Stores exact unmodified responses (`raw_payload_json` JSONB for REST/SDMX APIs, or `raw_blob_uri` + `payload_sha256` for large Excel/PDF/NetCDF files). Never mutated after insert.
2. **`STAGING` (`staging.staging_observations`):** Parses source-specific structures into uniform relational candidate fields (`indicator_code`, `region_code`, `period_start_date`, `period_end_date`, `parsed_original_value`, `original_unit_code`, `candidate_normalized_value`). Staging rows have **zero visibility** to public API endpoints (`ep_api_user` lacks `SELECT` on `staging.*`).
3. **`VALIDATED` (`core.economic_observations`):** Receives **only** rows whose `staging.dq_state = 'PASSED'`, enforced by both application service logic and PostgreSQL `CHECK (validation_status IN ('PASSED', 'PASSED_OUTLIER_VERIFIED'))`.
4. **`ANALYTICS` (`analytics.*`):** Recomputes latest indicator cards (`analytics_indicator_snapshots`), lagged statistical relationships (`analytics_transmission_metrics`), and claim checks (`evidence_claims`) strictly from `core.economic_observations` rows sharing compatible `methodology_id` and `frequency_id`.

---

## 2. Connector Ingestion Execution Sequence & Reliability Patterns

### 2.1 Step-by-Step Job Execution
1. **License Gate Check:** Before executing any job, worker verifies `dataset_registry.is_active = TRUE` and checks `redistribution_status` (for example, NSE/BSE connectors remain disabled until commercial agreements exist).
2. **Credential Resolution:** Worker reads `dataset_access_configs.credential_env_key` from environment variables (e.g., MoSPI JWT signup/login credentials, `data.gov.in` key, WTO key). Short-lived MoSPI JWTs (`~15 min`) are refreshed dynamically in memory per job, never persisted to DB.
3. **Rate-Limit & Retry Wrapper:**
   - Enforces per-connector token bucket (`dataset_access_configs.rate_limit_rpm`, e.g., WTO `1 req/sec` timeseries pacing, OECD query budget).
   - Transient failures (`HTTP 429`, `502`, `503`, `504`, `httpx.TimeoutException`) trigger exponential backoff with jitter (`2s`, `4s`, `8s`, `16s`, max `3`–`5` attempts). Permanent failures (`400`, `401`, `403`, `404`) fail fast, log redacted context in `raw.ingestion_logs`, and preserve prior `core` data intact.
4. **Idempotent Deduplication:**
   - Computes `payload_sha256` on response bytes. If the latest completed job for `(dataset_id, target_period_hint)` has an identical `payload_sha256`, the job exits gracefully as `completed (no_changes)` without redundant writes.
   - `raw.raw_dataset_records` uses `ON CONFLICT ON CONSTRAINT uq_raw_records_dedup DO NOTHING`.
5. **Atomic Promotion & Failure Recovery:**
   - Each job executes `parse -> stage -> validate` inside a staging transaction, committing quarantined diagnostics even if some rows fail (`partial_quarantined`).
   - Only validated rows promote to `core.economic_observations` inside an isolated transaction block: updating prior `is_latest_for_period = FALSE` only when a newer `vintage_date` for the same `(indicator_id, region_id, frequency_id, period_start_date, period_end_date, methodology_id)` succeeds, and recording `public.audit_events` on admin overrides or job completion.

---

## 3. Data Quality Engine (11 Mandatory Validation Rules)

Every `staging.staging_observations` batch runs sequentially through **structural gates (`ERROR` — blocks promotion)** and **statistical diagnostics (`WARNING` — quarantine/review without deleting genuine shocks)**:

| Rule Code | Validation Category | Concrete Check Logic | Severity & Action |
|---|---|---|---|
| `DQ_MISSING_OBSERVATION` | Missing observations | Checks unexpected missing cells (`raw_value_text` null/N.A./`-`) against expected schedule completeness; distinguishes official `"unavailable"` gaps (`is_missing=true` with source flag) from truncated API pages. | `WARNING` (official gap allowed with `is_missing=true`) / `ERROR` (truncated batch) |
| `DQ_DUPLICATE_RECORD` | Duplicate records | Detects duplicate `(indicator_code, region_code, period_start_date, period_end_date, methodology_code, vintage_tag)` inside a single payload or identical existing vintage. | `ERROR` — Quarantines duplicates |
| `DQ_INVALID_UNIT` | Invalid units | Verifies `original_unit_code` exists in `core.units_and_currencies` and matches `economic_indicators.canonical_unit_id`'s `dimension_family`. Blocks silent unit drift (e.g., `USD Mn` suddenly reported as `INR Cr`). | `ERROR` — Blocks promotion |
| `DQ_UNEXPECTED_FREQUENCY` | Unexpected frequency | Confirms `period_end_date - period_start_date` matches `frequency_definitions.approx_days` tolerance (e.g., Monthly `28–31d`, Quarterly `89–92d`, Annual `365–366d`) and canonical indicator frequency. | `ERROR` — Blocks promotion |
| `DQ_INVALID_DATE` | Invalid dates | Rejects unparseable periods, `period_end_date < period_start_date`, future observation dates beyond official release horizon (catching synthetic 2026 dates found in Phase 1 mock files), or mismatched `publication_date`. | `ERROR` — Blocks promotion |
| `DQ_IMPOSSIBLE_VALUE` | Impossible values | Enforces hard mathematical/physical bounds per domain: e.g., LFPR/Unemployment/Literacy outside `[0, 100]%`, negative CPI index/FX Reserves/Population/Electricity generation/Exports, negative nominal GDP level. | `ERROR` — Blocks promotion |
| `DQ_BASE_YEAR_INCOMPATIBILITY` | Base-year incompatibility | Verifies incoming payload's stated base year (`2022-23`, `2024=100`, `2011-12`) matches `methodology_code`; prohibits appending `2022-23` values under a `2011-12` methodology key. | `ERROR` — Requires new `methodology_versions` mapping |
| `DQ_GEOGRAPHIC_INCONSISTENCY` | Geographic inconsistencies | Validates `region_code` against `core.geographic_regions`, verifies `period_end_date` falls within `[valid_from, valid_to]`, and checks aggregate sanity (e.g., `India` != subnational missing code). | `ERROR` — Quarantines unmapped regions |
| `DQ_REVISION_CONFLICT` | Revision conflicts | Detects if a retrospective vintage alters historical data **without** incrementing `vintage_date` / `revision_status`, OR attempts to demote a `Final`/`Actual` release back to `Provisional`. | `ERROR` — Escalates conflict to Admin review |
| `DQ_STATISTICAL_OUTLIER` | Statistical outliers | Computes rolling robust z-score (`MAD`: `|x - median| / (1.4826 * MAD) > 4.0`) and period-over-period jump threshold against same-methodology history. | `WARNING` (`OUTLIER_FLAGGED`) — **Never auto-deleted!** Held for human/source confirmation unless corroborated by official publication match. |
| `DQ_SOURCE_INCONSISTENCY` | Source cross-consistency | Checks accounting identities & cross-source bounds when multiple sources exist: e.g., `Fiscal Deficit ≈ Total Exp - (Rev Receipts + Non-Debt Cap)`, `Primary Deficit = Fiscal - Interest`, or World Bank vs MoSPI divergence > tolerance. | `WARNING` — Logged to `data_validation_results` for analyst inspection |

### Critical Principle: Statistical Outlier vs Invalid Record
- **Invalid Record (`ERROR`):** Physically or mathematically impossible or schema-corrupted (e.g., CPI Index = `-15.2`, Unemployment = `145%`, `INR Crore` labeled as `USD Million`, truncated JSON). **Quarantined and blocked from `core`.**
- **Statistical Outlier (`WARNING`):** Mathematically valid value far outside historical dispersion (e.g., India Q1 FY 2020–21 real GDP contraction of `-23.9%`, or Oct 2026 IIP surge `+13.2%`, or seasonal onion price spikes on Agmarknet). **Never deleted automatically.** If verified against the official `dataset_publications` URL/release or confirmed by an Admin reviewer (`CONFIRMED_VALID_SHOCK`), it promotes into `core.economic_observations` with `is_outlier_flagged = TRUE` and `validation_status = 'PASSED_OUTLIER_VERIFIED'` so authentic crises remain intact for econometrics and ML.
