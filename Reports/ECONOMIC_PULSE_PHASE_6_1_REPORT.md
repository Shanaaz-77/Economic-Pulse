# Economic Pulse — Phase 6.1 Report
## Analyst Data Quality Review & Admin ETL APIs

**Date:** December 6, 2026  
**Repository:** `C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git`  
**Branch:** `feature/official-economic-datasets`

---

### 1. Pre-Implementation Database Verification (`economic_pulse`)

Verified live PostgreSQL counts before Phase 6 edits:
- `core.data_source_institutions`: `18`
- `core.dataset_registry`: `30`
- `raw.ingestion_jobs`: `8`
- `raw.raw_dataset_records`: `8`
- `staging.staging_observations`: `88`
- `staging.data_validation_results`: `88`
- `core.economic_observations`: `87`
- Quarantined staging record: `5d790c49-183b-46cd-ab24-2c17c96a6c6e` (`WB_GDP_GROWTH_PCT`, `IND`, `2020`, `parsed_original_value = -5.77772471`, `dq_state = 'QUARANTINED'`, rule `DQ_STATISTICAL_OUTLIER`, severity `WARNING`, outcome `OUTLIER_FLAGGED`, `review_decision = NULL`). Per Phase 6.1 safety rules, this row was preserved unapproved in `economic_pulse` until an authorized analyst explicitly reviews it via `/api/v1/admin/etl/quarantined/{id}/review`.

---

### 2. Implemented Features & RBAC Controls

- **Fine-grained RBAC Permissions** ([permissions.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/core/permissions.py)):
  - Added `DATA_PIPELINES_READ` (`data:pipelines:read`), `DATA_PIPELINES_RUN` (`data:pipelines:run`), and `DATA_VALIDATION_RESOLVE` (`data:validation:resolve`) restricted exclusively to `admin`.
  - Protected all `/api/v1/admin/etl/*` routes with `require_permission(...)` (rejects unauthenticated callers with `401`, non-admin authenticated callers with `403`, and mutating `POST` requests without valid CSRF tokens with `403`).
- **Admin ETL & DQ Endpoints** ([admin_etl.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/endpoints/admin_etl.py), [admin_etl_service.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/services/admin_etl_service.py), [admin_etl.py schemas](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/schemas/admin_etl.py), wired in [api.py](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/app/api/v1/api.py)):
  - `GET /api/v1/admin/etl/jobs` — Paginated job list with dataset/status/trigger filters.
  - `GET /api/v1/admin/etl/jobs/{job_id}` — Detailed logs (`raw.ingestion_logs`), redacted raw records (`raw.raw_dataset_records`), and staging rows.
  - `POST /api/v1/admin/etl/jobs/{job_id}/retry` — Safe retry restricted to `failed` jobs only (`409 INVALID_JOB_RETRY_STATE` otherwise), enforcing license checks and writing `AuditEvent(action="etl.job.retry")`.
  - `GET /api/v1/admin/etl/datasets` — Dataset registry overview with latest job and latest vintage summary.
  - `GET /api/v1/admin/etl/quality-results` — Filterable validation results across `staging.data_validation_results`.
  - `GET /api/v1/admin/etl/quarantined` & `GET /api/v1/admin/etl/quarantined/{staging_id}` — Inspect quarantined observations, raw archive pointers, and shock eligibility (`can_approve_shock`).
  - `POST /api/v1/admin/etl/quarantined/{staging_id}/review` — Row-locked transactional review:
    - Rejects duplicate/conflicting reviews (`409 DUPLICATE_REVIEW_CONFLICT`).
    - Rejects approving rows with blocking `ERROR` rules (`409 BLOCKING_VALIDATION_ERRORS`).
    - Records `reviewed_by_user_id`, `reviewed_at`, `review_decision`, and explanation while preserving original `rule_code`, `severity`, `outcome`, and `diagnostic_detail`.
    - `CONFIRMED_VALID_SHOCK` transitions `dq_state` to `PASSED` and promotes to `core.economic_observations` (`PASSED_OUTLIER_VERIFIED`, `is_outlier_flagged=True`); `CONFIRMED_BAD_DATA` marks `REJECTED`.
    - Logs both `raw.ingestion_logs` and `public.audit_events` (`action="etl.quarantine.review"`).

---

### 3. Database Changes

- **Zero schema/migration changes** (reused `raw.ingestion_jobs`, `raw.ingestion_logs`, `raw.raw_dataset_records`, `staging.staging_observations`, `staging.data_validation_results`, `core.economic_observations`, and `public.audit_events`).

---

### 4. Automated Test Results (`economic_pulse_test`)

Executed `.\.venv\Scripts\python.exe -B -m pytest -v 'C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git\backend\tests\test_admin_etl_api.py'`:
- **4 passed, 0 failed in 10.11s**:
  1. `test_admin_etl_rbac_boundaries_and_inspection_endpoints` (`401`/`403` guards + all `GET` routes)
  2. `test_quarantine_review_shock_approval_duplicate_prevention_and_audit` (CSRF check, shock approval `-5.77772471%`, audit persistence, `409 DUPLICATE_REVIEW_CONFLICT`)
  3. `test_quarantine_reject_bad_data_and_block_error_approval` (`CONFIRMED_BAD_DATA -> REJECTED`, `409 BLOCKING_VALIDATION_ERRORS`)
  4. `test_etl_job_retry_safety` (failed job retry succeeds; completed job retry returns `409`)

---

### 5. Remaining Limitations & Dependencies

- Admin UI frontend tabs for `/api/v1/admin/etl/*` were deferred until Phase 6.7 (`AdminDashboardPage.jsx`).
- Quarantined `2020` India GDP growth observation remains intentionally unapproved in `economic_pulse` until explicit operator review.
