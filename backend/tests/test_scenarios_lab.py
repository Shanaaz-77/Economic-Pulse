"""Comprehensive regression suite for the Macroeconomic Scenario Laboratory (/api/v1/scenarios/*)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import uuid

import pytest
from sqlalchemy import text

from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.user import User
from app.repositories.user_repo import UserRepository
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series

STRONG_PASS = "ScenarioLab#2026!"


@pytest.fixture(autouse=True)
def reset_scenario_lab_db(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
                "ml.policy_simulations, "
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


def _seed_annual_series(db_session, *, code: str, unit_code: str, values: list[float], start_year: int = 2005):
    from sqlalchemy import select
    from app.db.models.core_metadata import EconomicIndicator, MethodologyVersion, UnitAndCurrency

    ind = db_session.execute(
        select(EconomicIndicator).where(EconomicIndicator.indicator_code == code)
    ).scalar_one()
    meth = db_session.execute(
        select(MethodologyVersion).where(MethodologyVersion.indicator_id == ind.id)
    ).scalars().first()
    if meth is None:
        meth = db_session.execute(select(MethodologyVersion)).scalars().first()
    orig_u = db_session.execute(
        select(UnitAndCurrency).where(UnitAndCurrency.id == ind.canonical_unit_id)
    ).scalar_one()
    resolved_unit = orig_u.unit_code
    resolved_norm = orig_u.canonical_unit_code or resolved_unit
    points = [
        (
            date(start_year + i, 1, 1),
            date(start_year + i, 12, 31),
            str(start_year + i),
            Decimal(str(v)),
            Decimal(str(v)),
        )
        for i, v in enumerate(values)
    ]
    _insert_obs_series(
        db_session,
        indicator_code=code,
        region_code="IND",
        freq_code="A",
        methodology_code=meth.methodology_code,
        unit_code=resolved_unit,
        norm_unit_code=resolved_norm,
        vintage_tag=f"TEST_{code}_{start_year}",
        points=points,
    )


def test_catalog_categories_and_unonboarded_gating(client, db_session, monkeypatch):
    # Prevent live network calls if market_cache doesn't exist in test env
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    _seed_annual_series(
        db_session,
        code="WB_GFCF_PCT_GDP",
        unit_code="PCT_OF_GDP",
        values=[28.0 + 0.3 * i for i in range(18)],
    )
    _seed_annual_series(
        db_session,
        code="WB_GDP_GROWTH_PCT",
        unit_code="PCT_YOY",
        values=[5.5 + 0.15 * i + (0.4 if i % 2 == 0 else -0.3) for i in range(18)],
    )

    res = client.get("/api/v1/scenarios/catalog?region_code=IND")
    assert res.status_code == 200
    body = res.json()

    cat_codes = [c["category_code"] for c in body["categories"]]
    assert len(cat_codes) == 8
    assert "external_sector" in cat_codes
    assert "monetary_policy" in cat_codes
    assert "fiscal_policy" in cat_codes
    assert "custom_experiment" in cat_codes

    by_code = {t["scenario_code"]: t for t in body["templates"]}
    assert by_code["gfcf_gdp_growth_shock"]["availability_status"] == "AVAILABLE"
    assert by_code["rbi_repo_bank_credit_shock"]["availability_status"] == "SOURCE_NOT_ONBOARDED"
    assert "RBI_POLICY_REPO_RATE" in by_code["rbi_repo_bank_credit_shock"]["missing_sources"]

    # Blocked template evaluates honestly without synthetic figures
    blocked = client.post(
        "/api/v1/scenarios/evaluate",
        json={"scenario_code": "rbi_repo_bank_credit_shock", "shock_value": 50.0, "shock_unit": "bps"},
    )
    assert blocked.status_code == 200
    b_data = blocked.json()
    assert b_data["computed"] is False
    assert b_data["status"] == "SOURCE_NOT_ONBOARDED"
    assert b_data["primary_impact"]["baseline_value"] is None
    assert b_data["primary_impact"]["hypothetical_value"] is None


def test_unit_equivalence_validation_and_empirical_trajectory(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    # Seed strongly related series: GFCF (% GDP), Lending Rate (%), GDP Growth (%), Imports (% GDP)
    n = 18
    lending = [11.5 - 0.12 * i for i in range(n)]
    gfcf = [26.0 + 0.35 * i for i in range(n)]
    gdp_g = [5.2 + 0.14 * i + (0.25 if i % 3 == 0 else -0.1) for i in range(n)]
    _seed_annual_series(db_session, code="WB_LENDING_INTEREST_RATE_PCT", unit_code="PCT", values=lending)
    _seed_annual_series(db_session, code="WB_GFCF_PCT_GDP", unit_code="PCT_OF_GDP", values=gfcf)
    _seed_annual_series(db_session, code="WB_GDP_GROWTH_PCT", unit_code="PCT_YOY", values=gdp_g)
    _seed_annual_series(db_session, code="WB_FX_INR_PER_USD", unit_code="INR_PER_USD", values=[45.0 + 1.8 * i for i in range(n)])

    # 1. pp vs bps exact equivalence: 1.5 pp == 150 bps
    res_pp = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "lending_rate_investment_shock",
            "shock_value": 1.5,
            "shock_unit": "pp",
            "shock_profile": "tapered",
            "duration_periods": 3,
            "lag_periods": 1,
            "horizon_periods": 5,
        },
    )
    assert res_pp.status_code == 200
    d_pp = res_pp.json()
    assert d_pp["computed"] is True
    assert d_pp["status"] == "COMPUTED"
    assert d_pp["driver_effective_delta"] == pytest.approx(1.5, rel=1e-4)
    assert d_pp["primary_impact"]["baseline_observation_id"] is not None
    assert len(d_pp["trajectory"]) == 6  # t0 + 5 horizon steps
    assert d_pp["trajectory"][0]["is_shock_active"] is False
    assert d_pp["trajectory"][1]["is_shock_active"] is False  # lag_periods=1 delays onset to step 2
    assert d_pp["trajectory"][2]["is_shock_active"] is True
    assert len(d_pp["sensitivity_curve"]) >= 6
    assert "hypothetical" in d_pp["explanation"]["historical_vs_hypothetical_boundary"].lower()

    res_bps = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "lending_rate_investment_shock",
            "shock_value": 150.0,
            "shock_unit": "bps",
            "shock_profile": "tapered",
            "duration_periods": 3,
            "lag_periods": 1,
            "horizon_periods": 5,
        },
    )
    assert res_bps.status_code == 200
    d_bps = res_bps.json()
    assert d_bps["driver_effective_delta"] == pytest.approx(d_pp["driver_effective_delta"], rel=1e-4)
    assert d_bps["primary_impact"]["hypothetical_value"] == pytest.approx(
        d_pp["primary_impact"]["hypothetical_value"], rel=1e-4
    )

    # 2. Invalid unit: bps on INR/USD exchange rate rejected cleanly with 400
    bad_unit = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "usdinr_import_share_shock",
            "shock_value": 50.0,
            "shock_unit": "bps",
        },
    )
    assert bad_unit.status_code == 400
    assert bad_unit.json()["error"]["code"] == "INVALID_SHOCK_UNIT"

    # 3. Same driver == target rejected cleanly with 400
    same_pair = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "custom_experiment",
            "custom_driver_code": "WB_GDP_GROWTH_PCT",
            "custom_target_code": "WB_GDP_GROWTH_PCT",
            "shock_value": 1.0,
            "shock_unit": "pp",
        },
    )
    assert same_pair.status_code == 400


def test_insufficient_overlap_and_frequency_mismatch(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    # Seed only 6 years -> < 10 required for empirical OLS sensitivity
    _seed_annual_series(db_session, code="WB_TAX_REVENUE_PCT_GDP", unit_code="PCT_OF_GDP", values=[10.1, 10.4, 10.8, 11.0, 11.2, 11.5])
    _seed_annual_series(db_session, code="WB_CENTRAL_GOVT_DEBT_PCT_GDP", unit_code="PCT_OF_GDP", values=[51.0, 52.0, 51.5, 53.0, 52.8, 52.1])

    res = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "tax_revenue_debt_shock",
            "shock_value": 1.0,
            "shock_unit": "pp",
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["computed"] is False
    assert data["status"] == "INSUFFICIENT_DATA"


def test_compare_scenarios_and_authenticated_workspace_crud_rbac(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    _seed_annual_series(db_session, code="WB_GFCF_PCT_GDP", unit_code="PCT_OF_GDP", values=[27.0 + 0.4 * i for i in range(18)])
    _seed_annual_series(db_session, code="WB_GDP_GROWTH_PCT", unit_code="PCT_YOY", values=[5.5 + 0.16 * i + (0.3 if i % 2 == 0 else -0.2) for i in range(18)])

    # 1. Compare two shock intensities cleanly without authentication
    cmp_res = client.post(
        "/api/v1/scenarios/compare",
        json={
            "scenario_a": {"scenario_code": "gfcf_gdp_growth_shock", "shock_value": 1.0, "shock_unit": "pp"},
            "scenario_b": {"scenario_code": "gfcf_gdp_growth_shock", "shock_value": 3.0, "shock_unit": "pp"},
        },
    )
    assert cmp_res.status_code == 200
    cmp_body = cmp_res.json()
    assert len(cmp_body["comparable_targets"]) >= 1
    assert cmp_body["scenario_a"]["primary_impact"]["delta_in_target_units"] != cmp_body["scenario_b"]["primary_impact"]["delta_in_target_units"]

    # 2. Guest cannot access or save personal workspace scenarios
    assert client.get("/api/v1/scenarios/saved").status_code == 401
    assert (
        client.post(
            "/api/v1/scenarios/saved",
            json={"scenario_code": "gfcf_gdp_growth_shock", "shock_value": 2.0, "shock_unit": "pp"},
        ).status_code
        == 401
    )

    _create_user(db_session, email="scen_a@example.org", is_admin=False)
    _create_user(db_session, email="scen_b@example.org", is_admin=False)

    # 3. User A logs in, saves scenario (CSRF verified), renames, duplicates, retrieves
    csrf_a = _login(client, "scen_a@example.org")

    # Missing CSRF blocked 403
    no_csrf = client.post(
        "/api/v1/scenarios/saved",
        json={"scenario_code": "gfcf_gdp_growth_shock", "shock_value": 2.0, "shock_unit": "pp"},
    )
    assert no_csrf.status_code == 403

    created = client.post(
        "/api/v1/scenarios/saved",
        headers={"X-CSRF-Token": csrf_a},
        json={
            "scenario_code": "gfcf_gdp_growth_shock",
            "shock_value": 2.5,
            "shock_unit": "pp",
            "scenario_name": "Capex Push +2.5pp Base",
        },
    )
    assert created.status_code == 201
    sim_id = created.json()["simulation_id"]
    assert sim_id is not None

    # Blocked scenario cannot be saved
    blocked_save = client.post(
        "/api/v1/scenarios/saved",
        headers={"X-CSRF-Token": csrf_a},
        json={"scenario_code": "rbi_repo_bank_credit_shock", "shock_value": 50.0, "shock_unit": "bps"},
    )
    assert blocked_save.status_code == 400

    # List & Get own scenario
    listed = client.get("/api/v1/scenarios/saved").json()
    assert len(listed) == 1
    assert listed[0]["scenario_name"] == "Capex Push +2.5pp Base"

    # Rename
    renamed = client.patch(
        f"/api/v1/scenarios/saved/{sim_id}",
        headers={"X-CSRF-Token": csrf_a},
        json={"scenario_name": "Capex Push Revised"},
    )
    assert renamed.status_code == 200
    assert renamed.json()["scenario_name"] == "Capex Push Revised"

    # Duplicate
    dup = client.post(
        f"/api/v1/scenarios/saved/{sim_id}/duplicate",
        headers={"X-CSRF-Token": csrf_a},
    )
    assert dup.status_code == 201
    dup_id = dup.json()["id"]
    assert dup_id != sim_id
    assert "(Copy)" in dup.json()["scenario_name"]

    # 4. User B cannot view, rename, duplicate, or delete User A's scenarios
    csrf_b = _login(client, "scen_b@example.org")
    assert len(client.get("/api/v1/scenarios/saved").json()) == 0
    assert client.get(f"/api/v1/scenarios/saved/{sim_id}").status_code == 403
    assert (
        client.patch(
            f"/api/v1/scenarios/saved/{sim_id}",
            headers={"X-CSRF-Token": csrf_b},
            json={"scenario_name": "Hijack"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/scenarios/saved/{sim_id}/duplicate",
            headers={"X-CSRF-Token": csrf_b},
        ).status_code
        == 403
    )
    assert (
        client.delete(
            f"/api/v1/scenarios/saved/{sim_id}",
            headers={"X-CSRF-Token": csrf_b},
        ).status_code
        == 403
    )

    # 5. Log back in as User A and delete duplicate cleanly
    csrf_a2 = _login(client, "scen_a@example.org")
    del_res = client.delete(
        f"/api/v1/scenarios/saved/{dup_id}",
        headers={"X-CSRF-Token": csrf_a2},
    )
    assert del_res.status_code == 200
    assert del_res.json()["deleted"] is True
    assert client.get(f"/api/v1/scenarios/saved/{dup_id}").status_code == 404
    assert len(client.get("/api/v1/scenarios/saved").json()) == 1


def test_multi_shock_superposition_and_frequency_isolation(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    n = 18
    _seed_annual_series(db_session, code="WB_GFCF_PCT_GDP", unit_code="PCT_OF_GDP", values=[26.0 + 0.35 * i for i in range(n)])
    _seed_annual_series(db_session, code="WB_EXPORTS_PCT_GDP", unit_code="PCT_OF_GDP", values=[19.0 + 0.25 * i for i in range(n)])
    _seed_annual_series(
        db_session,
        code="WB_GDP_GROWTH_PCT",
        unit_code="PCT_YOY",
        values=[5.2 + 0.14 * i + (0.3 if i % 2 == 0 else -0.15) for i in range(n)],
    )

    # 1. Valid simultaneous multi-shock evaluation
    multi = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "gfcf_gdp_growth_shock",
            "shocks": [
                {"driver_indicator_code": "WB_GFCF_PCT_GDP", "shock_value": 2.0, "shock_unit": "pp", "lag_periods": 0},
                {"driver_indicator_code": "WB_EXPORTS_PCT_GDP", "shock_value": -1.5, "shock_unit": "pp", "lag_periods": 1},
            ],
            "selected_policy_codes": ["fiscal_capex_reallocation", "targeted_household_support"],
            "horizon_periods": 5,
        },
    )
    assert multi.status_code == 200
    body = multi.json()
    assert body["is_multi_shock"] is True
    assert len(body["shock_breakdown"]) == 2
    assert body["primary_impact"]["method_tier"] == "METHOD_B_MULTI_SHOCK_SUPERPOSITION"
    assert any(ic["classification"] == "OFFICIAL_OBSERVED_BASELINE" for ic in body["input_classifications"])
    assert any(ic["classification"] == "USER_DEFINED_ASSUMPTION" for ic in body["input_classifications"])

    # 2. Duplicate simultaneous shock drivers rejected cleanly with 400
    dup_drv = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "gfcf_gdp_growth_shock",
            "shocks": [
                {"driver_indicator_code": "WB_GFCF_PCT_GDP", "shock_value": 2.0, "shock_unit": "pp"},
                {"driver_indicator_code": "WB_GFCF_PCT_GDP", "shock_value": 1.0, "shock_unit": "pp"},
            ],
        },
    )
    assert dup_drv.status_code == 400


def test_impact_explorer_policy_arena_and_historical_reality_check(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    n = 18
    _seed_annual_series(db_session, code="WB_GFCF_PCT_GDP", unit_code="PCT_OF_GDP", values=[26.0 + 0.4 * i for i in range(n)])
    _seed_annual_series(db_session, code="WB_GDP_GROWTH_PCT", unit_code="PCT_YOY", values=[5.5 + 0.12 * i + (0.2 if i % 2 == 0 else -0.1) for i in range(n)])
    _seed_annual_series(db_session, code="WB_INFLATION_CPI_PCT", unit_code="PCT_YOY", values=[6.0 - 0.1 * i for i in range(n)])

    res = client.post(
        "/api/v1/scenarios/evaluate",
        json={
            "scenario_code": "gfcf_gdp_growth_shock",
            "shock_value": 2.0,
            "shock_unit": "pp",
            "selected_policy_codes": ["fiscal_capex_reallocation"],
        },
    )
    assert res.status_code == 200
    d = res.json()

    # 10 dimensions in Sectoral Impact Explorer
    assert len(d["sectoral_impacts"]) == 10
    sec_map = {s["sector_code"]: s for s in d["sectoral_impacts"]}
    assert sec_map["households"]["data_coverage_level"] == "OFFICIAL_AGGREGATE_EMPIRICAL"
    assert sec_map["transport"]["data_coverage_level"] == "QUALITATIVE_MECHANISM_ONLY"

    # 7 non-ranked options in Policy Decision Arena
    assert len(d["policy_arena"]) == 7
    pol_map = {p["policy_code"]: p for p in d["policy_arena"]}
    assert pol_map["fiscal_capex_reallocation"]["is_selected"] is True
    assert "no automatic ranking" in pol_map["fuel_excise_adjustment"]["non_ranking_notice"].lower()

    # 6 Historical Reality Check episodes preserving actual seeded 2005-2022 metrics and flagging 1991 data gap
    assert len(d["historical_reality_check"]) == 6
    ep_map = {e["event_code"]: e for e in d["historical_reality_check"]}
    assert len(ep_map["2008_gfc"]["observed_metrics"]) >= 2
    assert len(ep_map["1991_bop_reforms"]["data_gaps"]) >= 1

    # Compare includes comprehensive 9-dimension comparison matrix
    cmp_res = client.post(
        "/api/v1/scenarios/compare",
        json={
            "scenario_a": {"scenario_code": "gfcf_gdp_growth_shock", "shock_value": 2.0, "shock_unit": "pp", "selected_policy_codes": ["fiscal_capex_reallocation"]},
            "scenario_b": {"scenario_code": "gfcf_gdp_growth_shock", "shock_value": -1.0, "shock_unit": "pp"},
        },
    )
    assert cmp_res.status_code == 200
    assert len(cmp_res.json()["dimension_matrix"]) == 9


def test_research_brief_12_sections_and_pdf_export(client, db_session, monkeypatch):
    monkeypatch.setattr(
        "app.services.scenario_lab_service.TransmissionMonthlyProvider.get_series",
        lambda code: (None, [], None),
    )

    n = 18
    _seed_annual_series(db_session, code="WB_GFCF_PCT_GDP", unit_code="PCT_OF_GDP", values=[26.0 + 0.4 * i for i in range(n)])
    _seed_annual_series(db_session, code="WB_GDP_GROWTH_PCT", unit_code="PCT_YOY", values=[5.5 + 0.15 * i + (0.2 if i % 2 == 0 else -0.1) for i in range(n)])

    payload = {
        "scenario_code": "gfcf_gdp_growth_shock",
        "shock_value": 2.0,
        "shock_unit": "pp",
        "selected_policy_codes": ["fiscal_capex_reallocation"],
    }

    brief_res = client.post("/api/v1/scenarios/brief", json=payload)
    assert brief_res.status_code == 200
    b_data = brief_res.json()
    assert len(b_data["sections"]) == 12
    assert len(b_data["traceable_numbers"]) >= 4

    pdf_res = client.post("/api/v1/scenarios/brief/pdf", json=payload)
    assert pdf_res.status_code == 200
    assert pdf_res.headers.get("content-type", "").startswith("application/pdf")
    assert pdf_res.content.startswith(b"%PDF-1.4")
    assert b"%%EOF" in pdf_res.content[-32:]
    assert len(pdf_res.content) > 2000
