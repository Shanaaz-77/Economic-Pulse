# Economic Pulse

**Understand the Economy. Question the Claims. Explore the Trade-offs.**

An evidence-driven, non-partisan macroeconomic intelligence platform built with **React + Vite + Tailwind CSS**, **FastAPI**, and **PostgreSQL**.

## Architecture & Security Highlights

- **Database**: PostgreSQL with SQLAlchemy 2.x ORM models and Alembic versioned migrations (`backend/migrations/`).
- **Authentication & Sessions**:
  - Argon2id password hashing (`argon2-cffi`) with password policy enforcement.
  - Server-side PostgreSQL sessions (`user_sessions`) delivered via `HttpOnly`, `SameSite` cookies paired with double-submit `X-CSRF-Token` validation on authenticated state-changing requests.
  - Single-use HMAC-SHA256 hashed email verification and password reset tokens with strict expiration.
  - Sliding-window rate limiting and failed-login temporary account lockouts.
- **Role-Based Access Control (RBAC)**:
  - `guest`: Public read-only access to landing, indicators, market overviews, learning, and methodology pages.
  - `registered_user`: Authenticated verified users; unlocks protected analytical endpoints (e.g., AI Investment Investigations & Simulations) and personal session/password management.
  - `admin`: Server-enforced Admin Console access for real PostgreSQL statistics, user/status/role governance, last-admin safeguards, and security audit log inspection.
- **Admin Bootstrap (No Hardcoded Credentials)**:
  - One-time CLI script (`backend/scripts/bootstrap_admin.py`) creates the initial verified administrator interactively or via environment variables.

## Setup & Configuration

1. **PostgreSQL Databases**:
   Create the application role and databases (`economic_pulse` and `economic_pulse_test`).

2. **Backend Environment**:
   ```bash
   cd backend
   copy .env.example .env
   ```
   Edit `backend/.env` with your PostgreSQL `DATABASE_URL` / `TEST_DATABASE_URL` and a strong random `AUTH_SECRET_KEY` (at least 32 characters).

3. **Install Dependencies**:
   ```bash
   # Backend
   cd backend
   .\venv\Scripts\python.exe -m pip install -r requirements.txt

   # Frontend
   cd ..\frontend
   npm install
   ```

4. **Apply Database Migrations**:
   ```bash
   cd backend
   .\venv\Scripts\python.exe -m alembic upgrade head
   ```

5. **Create Initial Admin Account** (one-time CLI bootstrap):
   ```bash
   cd backend
   .\venv\Scripts\python.exe -m scripts.bootstrap_admin
   ```
   Follow the interactive prompts (email, full name, and password) to create the first verified `admin` user. No default or hardcoded admin credentials exist in the codebase.

## Admin Console Access & Features

- **Required Role**: `admin` (active and email-verified). Standard `registered_user` accounts and `guest` visitors do not see Admin navigation links and receive `401`/`403` from `/api/v1/admin/*`.
- **How to Access (after signing in as an `admin`)**:
  - **Account Menu** (top-right header) → **Admin Console**
  - **Left Sidebar Rail** (bottom navigation item) → **Admin Console** (shortcut `A`)
  - **Command Palette** (`Ctrl+K`) → search `Admin Console`
  - **URL Hash** (while signed in as `admin`): `/#admin`
- **Implemented Features**:
  - Live PostgreSQL platform statistics (total/active/suspended users, verified/unverified accounts, active sessions, admin count, 7-day registrations, 24h audit events & failed logins, DB connectivity status).
  - User & Role Management: search/filter by name, email, status, role, and verification state; inspect user details & recent audit events; update account status (`active`, `suspended`, `deactivated` with automatic session revocation); assign/remove `registered_user` and `admin` roles with self-demotion and last-admin safeguards.
  - Security Audit Trail: paginated, filterable log of authentication, authorization, and administrative events.

## Optional AI Assistant Configuration

The built-in AI Assistant works out of the box for signed-in `registered_user` and `admin` accounts using local grounded retrieval (`RAG_LLM_PROVIDER=extractive`). Optionally configure `RAG_LLM_PROVIDER=gemini` or `openai` with `RAG_LLM_API_KEY` in `backend/.env` (see `backend/.env.example`).

## Running the Application

Start both servers in separate terminals:

```bash
# Terminal 1: Backend API (http://127.0.0.1:8000)
cd backend
.\venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000 --reload

# Terminal 2: Frontend Vite Dev Server (http://127.0.0.1:3000)
cd frontend
npm run dev
```

## Running Tests & Build Checks

```bash
# Backend integration & security tests (uses PostgreSQL TEST_DATABASE_URL)
cd backend
.\venv\Scripts\python.exe -m pytest -v

# Frontend production build
cd frontend
npm run build
```
