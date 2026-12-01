"""Pytest fixtures backed by PostgreSQL (economic_pulse_test)."""

import os
from pathlib import Path
import sys
from typing import Dict, List

from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
import pytest
from sqlalchemy import text

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import get_settings  # noqa: E402

# Ensure all tests run against PostgreSQL test database, never development or SQLite
_base_settings = get_settings()
_test_db_url = _base_settings.TEST_DATABASE_URL or _base_settings.DATABASE_URL
if not _test_db_url.endswith("_test"):
    raise RuntimeError(
        "TEST_DATABASE_URL must point to a dedicated PostgreSQL test database (e.g. economic_pulse_test)."
    )

os.environ["DATABASE_URL"] = _test_db_url
os.environ["EMAIL_MODE"] = "local_outbox"
get_settings.cache_clear()

from app.core.rate_limit import auth_rate_limiter  # noqa: E402
from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.services.email_service import set_test_email_hook  # noqa: E402
from main import app  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def migrate_test_database():
    dispose_engine()
    alembic_cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(BACKEND_DIR / "migrations"))
    command.upgrade(alembic_cfg, "head")
    yield
    dispose_engine()


@pytest.fixture(autouse=True)
def reset_db_and_state():
    auth_rate_limiter.reset()
    session_factory = get_session_factory()
    with session_factory() as db:
        db.execute(
            text(
                "TRUNCATE TABLE audit_events, password_reset_tokens, "
                "email_verification_tokens, user_sessions, user_roles, users "
                "RESTART IDENTITY CASCADE"
            )
        )
        db.commit()
    yield
    set_test_email_hook(None)
    auth_rate_limiter.reset()


@pytest.fixture()
def db_session():
    session_factory = get_session_factory()
    with session_factory() as db:
        yield db


@pytest.fixture()
def outbox() -> List[Dict]:
    sent: List[Dict] = []
    set_test_email_hook(lambda record: sent.append(record))
    return sent


@pytest.fixture()
def client():
    with TestClient(app) as tc:
        yield tc
