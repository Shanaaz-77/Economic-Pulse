# Economic Pulse — Phase 9.6 Report
## Backup and Recovery Verification

**Date:** December 6, 2026  
**Target Backup Source:** `economic_pulse` (read-only `pg_dump`)  
**Disposable Restoration Target:** `economic_pulse_test` (never `economic_pulse`)

---

### 1. Audit & Remediation of [backup_postgres.ps1](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/scripts/backup_postgres.ps1)

Initial audit identified three defects, all fixed in Phase 9.8:
1. Passed full connection URL with password on `pg_dump` CLI argv -> switched to transient `$env:PGPASSWORD` cleaned in `finally`.
2. Assumed `pg_dump` on system `PATH` -> added resolver locating PostgreSQL 19 binaries (`C:\Program Files\PostgreSQL\19\bin\pg_dump.exe` and `pg_restore.exe`).
3. Failed with `ModuleNotFoundError: app` when invoked outside `backend/` and passed PowerShell object stringification on `--port=$Conn.port` -> bound explicit `Push-Location $BackendDir` and scalar variables (`$DbHost`, `$DbPort`, `$DbUser`, `$DbName`), plus `pg_restore --list` integrity validation and `KeepLast = 7` retention pruning.

---

### 2. Executed Live Backup & Restoration Results

1. **Live Backup Execution:**
   - Script: `powershell -ExecutionPolicy Bypass -File 'C:\Users\Sasi-Arc\Downloads\Economic-Pulse-Git\backend\scripts\backup_postgres.ps1'`
   - Artifact generated (outside Git in `backend/backups/`): **`economic_pulse_20261206_121738.dump`** (`912,500` bytes).
   - Integrity check (`pg_restore --list`): **`250` archive TOC entries verified cleanly (`exit 0`)**.
2. **Live Restoration Execution (`economic_pulse_test`):**
   - Executed `pg_restore --clean --if-exists --no-owner -d economic_pulse_test` against `economic_pulse_test`:
     - **Return code:** `0` (`STDERR_LINES: 0`)
     - **Restored schemas verified:** `['analytics', 'core', 'ml', 'public', 'raw', 'staging']` (all `6` schemas)
     - **Restored base tables verified:** **`34`** tables
     - **Restored `core.economic_observations`:** **`2,119`** rows (100% parity with `economic_pulse`)
     - **Restored `ml.model_registry`:** **`51`** models (100% parity)
     - **Restored `alembic_version`:** **`0002_canonical_economic_schema`**
3. **Post-Restore Test Compatibility:** After restoration test, the complete 74-test automated backend suite ran cleanly against `economic_pulse_test`.

---

### 3. Documented Production Recovery Procedure

1. Ensure target database exists and least-privilege role owns schemas (`public`, `core`, `raw`, `staging`, `analytics`, `ml`).
2. Set `$env:PGPASSWORD` cleanly (do not pass credentials in CLI flags).
3. Verify archive readability: `& 'C:\Program Files\PostgreSQL\19\bin\pg_restore.exe' --list <backup.dump>`.
4. Restore: `& 'C:\Program Files\PostgreSQL\19\bin\pg_restore.exe' --host <host> --port 5432 --username economic_pulse_app --dbname <target_db> --clean --if-exists --no-owner <backup.dump>`.
5. Clear `PGPASSWORD`, verify `alembic current`, row counts, and `/api/v1/health/ready`.
