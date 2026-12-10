"""Final System Validation: Master API smoke checks, AI Investment live macro hydration & cross-module consistency."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import pytest
from sqlalchemy import text

from app.services.dimension_seed_service import DimensionSeedService
from app.services.market_providers import MarketDataProvider, ProviderSeriesResult
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def clean_final_validation_db(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _wipe() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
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

    _wipe()
    RegistrySeedService.seed_all(db_session)
    DimensionSeedService.seed_all(db_session)
    DimensionSeedService.seed_state_economic_dimensions(db_session, commit=True)
    yield
    _wipe()


@pytest.fixture()
def mock_market_providers_offline(monkeypatch):
    monkeypatch.setattr(
        MarketDataProvider,
        "fetch_usdinr",
        classmethod(
            lambda cls: ProviderSeriesResult(
                source_id="ECB_FRANKFURTER",
                provider_name="European Central Bank (ECB via Frankfurter)",
                rate_type="Official Daily Reference Cross-Rate (ECB EUR-base Fix)",
                frequency="Daily (ECB Business Days ~16:00 CET)",
                unit="₹ per USD",
                refresh_interval_seconds=1800,
                license_status="OPEN_ATTRIBUTION (ECB Public Reference Data)",
                access_requirement="RBI/FBIL onshore fix requires RBI DBIE clearance.",
                points=[("2026-12-08", 90.10), ("2026-12-09", 90.30)],
                retrieved_at="2026-12-10T10:00:00Z",
            )
        ),
    )
    monkeypatch.setattr(
        MarketDataProvider,
        "fetch_brent_crude",
        classmethod(
            lambda cls: ProviderSeriesResult(
                source_id="FRED_EIA_DCOILBRENTEU",
                provider_name="U.S. EIA via St. Louis FRED",
                rate_type="Official Europe Brent Spot Price FOB",
                frequency="Daily Settlement",
                unit="USD per barrel",
                refresh_interval_seconds=3600,
                license_status="PUBLIC_DOMAIN",
                access_requirement=None,
                points=[("2026-12-08", 63.10), ("2026-12-09", 62.78)],
                retrieved_at="2026-12-10T10:00:00Z",
            )
        ),
    )
    monkeypatch.setattr(
        MarketDataProvider,
        "fetch_india_gsec_10y",
        classmethod(
            lambda cls: ProviderSeriesResult(
                source_id="FRED_OECD_INDIRLTLT01STM",
                provider_name="OECD via St. Louis FRED",
                rate_type="Monthly Benchmark 10Y Bond Yield",
                frequency="Monthly",
                unit="% p.a.",
                refresh_interval_seconds=21600,
                license_status="OPEN_ATTRIBUTION",
                access_requirement="Daily yield requires CCIL / RBI NDS-OM access.",
                points=[("2026-09-01", 6.95), ("2026-10-01", 7.02)],
                retrieved_at="2026-12-10T10:00:00Z",
            )
        ),
    )
    monkeypatch.setattr(MarketDataProvider, "fetch_global_benchmarks", classmethod(lambda cls: []))


def test_ai_investment_investigation_hydrates_live_db_and_enforces_rbac(
    client, db_session, outbox, mock_market_providers_offline
):
    # 1. Seed verified IND CPI Inflation (2.40% in 2025) and Real GDP growth (7.57% in 2025)
    cpi_pts = [
        (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
        (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
        (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
        (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("2.40"), Decimal("2.40")),
    ]
    gdp_pts = [
        (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("7.61"), Decimal("7.61")),
        (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("9.19"), Decimal("9.19")),
        (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("6.49"), Decimal("6.49")),
        (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("7.57"), Decimal("7.57")),
    ]
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_TEST_V1",
        points=cpi_pts,
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_TEST_V1",
        points=gdp_pts,
    )
    db_session.commit()

    # 2. Unauthenticated investigation must return 401
    unauth = client.get("/api/v1/markets/investigate/nifty50")
    assert unauth.status_code == 401

    # 3. Register + verify + login as standard researcher
    reg = client.post(
        "/api/v1/auth/register",
        json={"full_name": "Meera Nair", "email": "meera@example.org", "password": "MacroPulse#2026!"},
    )
    assert reg.status_code == 201
    otp = [m for m in outbox if m["to"] == "meera@example.org"][-1]["token"]
    ver = client.post("/api/v1/auth/verify-email", json={"email": "meera@example.org", "token": otp})
    assert ver.status_code == 200
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "meera@example.org", "password": "MacroPulse#2026!"},
    )
    assert login.status_code == 200

    # 4. Fetch NIFTY 50 & USD/INR AI investigations -> verify DB-hydrated values & zero stale 2024 rates
    inv_nifty = client.get("/api/v1/markets/investigate/nifty50")
    assert inv_nifty.status_code == 200
    body_n = inv_nifty.json()
    ctx_map = {c["factor_name"]: c["current_state"] for c in body_n["investment_context"]}
    assert "2.40% YoY (2025" in ctx_map["Headline Inflation (CPI)"]
    assert "7.57% YoY (2025" in ctx_map["National Output (Real GDP Growth)"]
    assert "3.8% YoY" not in body_n["report"]["macro_environment"]
    assert "2.40% (2025" in body_n["report"]["macro_environment"]
    assert "₹90.30" in body_n["report"]["macro_environment"]
    assert "$62.78/bbl" in body_n["report"]["macro_environment"]

    # Ensure un-ingested static drivers are not mislabelled 'Observed'
    assert all(d["evidence_status"] != "Observed" for d in body_n["positive_drivers"])

    # USD/INR & all 7 market instruments succeed cleanly with zero stale 2024 anchors
    for m_id in ("nifty50", "sensex", "banknifty", "usdinr", "gsec10y", "gold", "crude"):
        inv = client.get(f"/api/v1/markets/investigate/{m_id}")
        assert inv.status_code == 200, f"{m_id} failed: {inv.text}"
        txt = str(inv.json())
        assert "83.80" not in txt
        assert "84.20" not in txt
        assert "$685B" not in txt

    # Simulate without CSRF header must fail 403, with X-CSRF-Token succeeds 200
    csrf_token = login.json()["csrf_token"]
    sim_no_csrf = client.post(
        "/api/v1/markets/investigate/usdinr/simulate",
        json={"amount": 50000.0, "horizon_years": 3},
    )
    assert sim_no_csrf.status_code == 403

    sim = client.post(
        "/api/v1/markets/investigate/usdinr/simulate",
        json={"amount": 50000.0, "horizon_years": 3},
        headers={"X-CSRF-Token": csrf_token},
    )
    assert sim.status_code == 200
    assert len(sim.json()["outcomes"]) == 3

    # 5. RBAC check: standard registered_user cannot access admin routes -> 403
    assert client.get("/api/v1/admin/stats").status_code == 403
    assert client.get("/api/v1/admin/etl/jobs").status_code == 403
    assert client.get("/api/v1/admin/ml/models").status_code == 403


def test_cross_module_consistency_and_master_api_smoke(client, db_session, mock_market_providers_offline):
    cpi_pts = [
        (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.13"), Decimal("5.13")),
        (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
        (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
        (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
        (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("2.40"), Decimal("2.40")),
    ]
    gdp_pts = [
        (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("9.69"), Decimal("9.69")),
        (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("7.61"), Decimal("7.61")),
        (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("9.19"), Decimal("9.19")),
        (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("6.49"), Decimal("6.49")),
        (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("7.57"), Decimal("7.57")),
    ]
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_TEST_V1",
        points=cpi_pts,
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_TEST_V1",
        points=gdp_pts,
    )
    db_session.commit()

    # Cross-module consistency between Home (/indicators), Indicators (/relationship), and Evidence (/claims/evaluate)
    home_inds = {
        item["indicator_code"]: item
        for item in client.get("/api/v1/economy/indicators", params={"region_code": "IND", "page_size": 50}).json()["items"]
    }
    assert float(home_inds["WB_GDP_GROWTH_PCT"]["latest_normalized_value"]) == pytest.approx(7.57)
    assert home_inds["WB_GDP_GROWTH_PCT"]["latest_period_label"] == "2025"
    assert float(home_inds["WB_INFLATION_CPI_PCT"]["latest_normalized_value"]) == pytest.approx(2.40)

    rel = client.get(
        "/api/v1/economy/indicators/relationship",
        params={"indicator_a": "WB_INFLATION_CPI_PCT", "indicator_b": "WB_GDP_GROWTH_PCT", "region_code": "IND"},
    )
    assert rel.status_code == 200
    rel_body = rel.json()
    assert rel_body["status"] == "AVAILABLE"
    assert rel_body["sample_size"] == 5
    last_pt = rel_body["aligned_points"][-1]
    assert last_pt["period_label"] == "2025"
    assert last_pt["value_a"] == pytest.approx(2.40)
    assert last_pt["value_b"] == pytest.approx(7.57)

    ev = client.get(
        "/api/v1/economy/claims/evaluate",
        params={"q": "India CPI inflation decreased", "region_code": "IND", "start_year": 2022, "end_year": 2025},
    )
    assert ev.status_code == 200
    assert ev.json()["verification_outcome"] in {"SUPPORTED", "PARTIALLY_SUPPORTED", "MIXED_EVIDENCE"}

    # Master smoke across core metadata & analytical modules
    for path in (
        "/api/v1/health/live",
        "/api/v1/health/ready",
        "/api/v1/economy/sources",
        "/api/v1/economy/coverage",
        "/api/v1/economy/vintages",
        "/api/v1/economy/intelligence-domains",
        "/api/v1/economy/regional",
        "/api/v1/economy/regional/hotspots",
        "/api/v1/economy/transmission/catalog",
        "/api/v1/economy/claims",
        "/api/v1/ml/models",
        "/api/v1/ml/backtests",
        "/api/v1/ml/governance/monitoring",
        "/api/v1/scenarios/catalog",
        "/api/v1/markets/overview",
    ):
        resp = client.get(path)
        assert resp.status_code == 200, f"{path} returned {resp.status_code}: {resp.text}"
