"""Phase 7.7 integration tests for Public ML & Admin ML Governance APIs."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import pytest
from sqlalchemy import text

from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.user import User
from app.repositories.user_repo import UserRepository
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series
from tests.test_ml_core_pipeline import _insert_synthetic_quarterly_gdp

STRONG_PASS = "MacroPulse#2026!"


@pytest.fixture(autouse=True)
def reset_ml_api_db(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
                "ml.policy_simulations, "
                "ml.xai_explanations, "
                "ml.forecast_uncertainty_intervals, "
                "ml.forecast_records, "
                "ml.model_evaluations, "
                "ml.model_registry, "
                "ml.training_dataset_snapshots, "
                "analytics.evidence_claims, "
                "analytics.analytics_transmission_metrics, "
                "analytics.analytics_indicator_snapshots, "
                "core.economic_observations, "
                "staging.data_validation_results, "
                "staging.staging_observations, "
                "raw.ingestion_logs, "
                "raw.raw_dataset_records, "
                "raw.ingestion_jobs, "
                "core.data_vintages, "
                "core.dataset_publications, "
                "core.methodology_versions, "
                "core.economic_indicators, "
                "core.geographic_regions, "
                "core.units_and_currencies, "
                "core.frequency_definitions, "
                "core.dataset_access_configs, "
                "core.dataset_registry, "
                "core.data_source_institutions "
                "RESTART IDENTITY CASCADE"
            )
        )
        db_session.commit()

    _clean()
    RegistrySeedService.seed_all(db_session)
    DimensionSeedService.seed_all(db_session)
    yield
    _clean()


def _create_user(db_session, *, email: str, is_admin: bool = False) -> User:
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    u = UserRepository.create_user(
        db_session,
        email=email,
        full_name=email.split("@")[0],
        password_hash=hash_password(STRONG_PASS),
        email_verified=True,
        status="active",
    )
    UserRepository.assign_role(db_session, u, reg_role)
    if is_admin:
        UserRepository.assign_role(db_session, u, admin_role)
    db_session.commit()
    return u


def _login(client, email: str) -> str:
    r = client.post("/api/v1/auth/login", json={"email": email, "password": STRONG_PASS})
    assert r.status_code == 200
    return r.json()["csrf_token"]


def test_ml_admin_rbac_training_approval_deploy_and_public_apis(client, db_session):
    _create_user(db_session, email="viewer_ml@example.org", is_admin=False)
    _create_user(db_session, email="admin_ml@example.org", is_admin=True)
    _insert_synthetic_quarterly_gdp(db_session, n_quarters=28)

    # 1. Guest blocked from Admin ML & scenario save
    assert client.get("/api/v1/admin/ml/models").status_code == 401
    assert (
        client.post(
            "/api/v1/ml/scenarios",
            json={"scenario_code": "crude_oil_increase", "shock_delta": 10.0},
        ).status_code
        == 401
    )

    # 2. Non-admin registered user blocked 403 from Admin ML
    user_csrf = _login(client, "viewer_ml@example.org")
    assert client.get("/api/v1/admin/ml/models").status_code == 403
    assert (
        client.post(
            "/api/v1/admin/ml/training-jobs",
            json={"indicator_code": "WB_GDP_CONSTANT_2015_USD", "model_code": "ML_GRADIENT_BOOSTING"},
            headers={"X-CSRF-Token": user_csrf},
        ).status_code
        == 403
    )

    # 3. Admin trains Gradient Boosting model (starts as EVALUATED, NOT deployed!)
    admin_csrf = _login(client, "admin_ml@example.org")
    train_resp = client.post(
        "/api/v1/admin/ml/training-jobs",
        json={
            "indicator_code": "WB_GDP_CONSTANT_2015_USD",
            "region_code": "IND",
            "model_code": "ML_GRADIENT_BOOSTING",
            "version_tag": "v1_api_test",
            "horizon_steps": 3,
        },
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert train_resp.status_code == 200, train_resp.text
    model_data = train_resp.json()
    model_id = model_data["model_id"]
    assert model_data["lifecycle_state"] == "EVALUATED"
    assert model_data["db_status"] == "candidate"

    # Public operational_only=true does NOT surface unapproved model yet
    op_empty = client.get("/api/v1/ml/forecasts?indicator_code=WB_GDP_CONSTANT_2015_USD&operational_only=true")
    assert op_empty.status_code == 200
    assert op_empty.json()["forecasts"] == []

    # Public can inspect evaluated models, metrics, forecasts (non-operational), compare, XAI, backtests
    assert client.get("/api/v1/ml/models").status_code == 200
    assert client.get(f"/api/v1/ml/models/{model_id}").status_code == 200
    assert len(client.get(f"/api/v1/ml/models/{model_id}/metrics").json()["folds"]) >= 15
    assert client.get("/api/v1/ml/backtests").json()["total_models"] == 1

    f_all = client.get("/api/v1/ml/forecasts?indicator_code=WB_GDP_CONSTANT_2015_USD&operational_only=false").json()
    assert len(f_all["forecasts"]) == 3
    f0_id = f_all["forecasts"][0]["forecast_id"]
    assert client.get(f"/api/v1/ml/forecasts/{f0_id}").status_code == 200
    assert len(client.get("/api/v1/ml/forecasts/compare?indicator_code=WB_GDP_CONSTANT_2015_USD").json()["compared_models"]) == 1

    xai = client.get(f"/api/v1/ml/explanations/{f0_id}").json()
    assert xai["supported"] is True
    assert xai["attributions"]["additivity_error"] < 1e-4

    # Cannot deploy before approve
    assert (
        client.post(f"/api/v1/admin/ml/models/{model_id}/deploy", headers={"X-CSRF-Token": admin_csrf}).status_code
        == 409
    )

    # Approve -> Deploy
    app_resp = client.post(
        f"/api/v1/admin/ml/models/{model_id}/approve",
        json={"notes": "Approved after walk-forward evaluation outperformed Naive persistence."},
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert app_resp.status_code == 200
    assert app_resp.json()["lifecycle_state"] == "APPROVED"

    dep_resp = client.post(
        f"/api/v1/admin/ml/models/{model_id}/deploy",
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert dep_resp.status_code == 200
    assert dep_resp.json()["lifecycle_state"] == "DEPLOYED"
    assert dep_resp.json()["db_status"] == "production"

    # Now operational_only=true serves the deployed forecasts cleanly!
    op_ok = client.get("/api/v1/ml/forecasts?indicator_code=WB_GDP_CONSTANT_2015_USD&operational_only=true")
    assert len(op_ok.json()["forecasts"]) == 3
    assert op_ok.json()["forecasts"][0]["is_operational_forecast"] is True


def test_ml_scenarios_api_authorization_and_isolation(client, db_session):
    _create_user(db_session, email="user_a@example.org", is_admin=False)
    _create_user(db_session, email="user_b@example.org", is_admin=False)

    # Templates + preview accessible publicly
    from app.ml.scenarios import SCENARIO_TEMPLATES

    assert len(client.get("/api/v1/ml/scenarios").json()["templates"]) == len(SCENARIO_TEMPLATES)
    prev = client.get("/api/v1/ml/scenarios/evaluate?scenario_code=interest_rate_increase&shock_delta=0.5")
    assert prev.status_code == 200
    assert prev.json()["status"] == "UNAVAILABLE_DOMESTIC_DATA"

    # Seed compatible pair for custom scenario persistence test
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="SC_API_1",
        points=[
            (date(2018 + i, 1, 1), date(2018 + i, 12, 31), str(2018 + i), Decimal(str(2000 + i * 100)), Decimal(str(2000 + i * 100)))
            for i in range(6)
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="SC_API_2",
        points=[
            (date(2018 + i, 1, 1), date(2018 + i, 12, 31), str(2018 + i), Decimal(str(4.0 + i * 0.5)), Decimal(str(4.0 + i * 0.5)))
            for i in range(6)
        ],
    )

    csrf_a = _login(client, "user_a@example.org")
    save_a = client.post(
        "/api/v1/ml/scenarios",
        json={
            "scenario_code": "custom_test",
            "shock_delta": 100.0,
            "region_code": "IND",
            "scenario_name": "User A Scenario",
            "driver_indicator_override": "WB_GDP_CONSTANT_2015_USD",
            "target_indicator_override": "WB_INFLATION_CPI_PCT",
        },
        headers={"X-CSRF-Token": csrf_a},
    )
    assert save_a.status_code == 200
    sim_id = save_a.json()["simulation_id"]
    assert sim_id is not None

    # User B cannot read User A's saved simulation
    _login(client, "user_b@example.org")
    assert client.get(f"/api/v1/ml/scenarios/{sim_id}").status_code == 403
