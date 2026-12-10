# Economic Pulse — Production Deployment & Operations Guide

**Branch:** `feature/official-economic-datasets`  
**Stack:** React 18 / Vite 5.4 frontend · Python 3.14 / FastAPI backend · PostgreSQL 19 (6 schemas, 26+ tables via Alembic `0002_canonical_economic_schema`)

---

## 1. Prerequisites & Security Controls

1. **PostgreSQL 16–19** running with dedicated least-privilege application role (`economic_pulse_app`) and separate production database (`economic_pulse`). Never use default `postgres` superuser credentials in application `.env`.
2. **Backend Environment (`backend/.env` — never committed to Git):**
   - `APP_ENV=production` (automatically disables `/docs` and `/redoc`, enables `Strict-Transport-Security` header)
   - `COOKIE_SECURE=true` (requires HTTPS termination)
   - `COOKIE_SAMESITE=lax` (or `strict` for single-origin deployments)
   - `AUTH_SECRET_KEY` (minimum 32-byte cryptographically random secret)
   - `DATABASE_URL=postgresql+psycopg://...` (URL-encoded password; SQLite strictly rejected)
   - `CORS_ORIGINS=https://your-production-domain.example` (never `*`)
   - `EMAIL_MODE=smtp` + valid `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`
   - `RAW_ARCHIVE_DIR` & `MODEL_ARTIFACTS_DIR` stored outside Git on persistent storage with scheduled backups.
3. **Operating System Security (Windows WDAC / Pure-Python Compliance):**
   - All backend statistics, OLS, walk-forward backtests, and exact TreeSHAP run in pure Python inside `backend/.venv`, requiring no un-signed binary `.pyd` extensions.

---

## 2. Database Migration & Seeding Sequence

```powershell
Set-Location backend
.\.venv\Scripts\python.exe -B -m alembic upgrade head
.\.venv\Scripts\python.exe -B -m scripts.seed_reference_registry
.\.venv\Scripts\python.exe -B -m scripts.bootstrap_admin --email <admin-email> --full-name "<Name>"
```

*(Never run destructive tests against the production database; keep `TEST_DATABASE_URL` isolated to `economic_pulse_test`.)*

---

## 3. Production Build & Service Startup

### Frontend (`frontend/`)
```powershell
Set-Location frontend
npm ci --omit=dev
npm run build
# Serve frontend/dist via Nginx / reverse proxy over TLS 1.2+ with SPA fallback -> /index.html
```

### Backend (`backend/`)
```powershell
Set-Location backend
.\.venv\Scripts\uvicorn.exe main:app --host 127.0.0.1 --port 8000 --workers 4 --no-access-log
```
*Reverse proxy terminates HTTPS on port `443`, sets `X-Forwarded-For` / `X-Forwarded-Proto: https`, and routes `/api/*`, `/health`, and `/docs` rules to Uvicorn.*

---

## 4. Health Monitoring, Telemetry & Backup/Recovery

- **Liveness:** `GET /api/v1/health/live`
- **Readiness (PostgreSQL Connectivity):** `GET /api/v1/health/ready` and `GET /health`
- **Admin Infrastructure & Drift Telemetry:** `GET /api/v1/admin/system/monitoring` (`admin` RBAC + CSRF-protected admin UI tab `"System & Security Monitoring"`)
- **Automated Backup & Recovery:** Run [backup_postgres.ps1](file:///C:/Users/Sasi-Arc/Downloads/Economic-Pulse-Git/backend/scripts/backup_postgres.ps1) on a scheduled Task/cron alongside file-level snapshots of `backend/data_raw/` and `backend/model_artifacts/`.
