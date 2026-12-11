"""Tests for Master Economic Transmission & Relationships Explorer API."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import pytest
from sqlalchemy import text

from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from app.services.transmission_monthly_provider import (
    MONTHLY_SERIES_CATALOG,
    MonthlyPoint,
    TransmissionMonthlyProvider,
)
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_explorer_test_db(db_session, monkeypatch):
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
    DimensionSeedService.seed_state_economic_dimensions(db_session, commit=True)

    # Deterministic mock for official monthly provider so tests don't rely on live FRED network
    def _mock_monthly(cls, code: str):
        meta = MONTHLY_SERIES_CATALOG.get(code)
        if meta is None:
            return None, [], None
        pts = []
        for idx in range(48):
            yr = 2019 + (idx // 12)
            mo = (idx % 12) + 1
            sd = date(yr, mo, 1)
            ed = date(yr, mo, 28)
            lbl = f"{yr:04d}-{mo:02d}"
            if code == "FRED_IN_CPI_YOY_M":
                val = 4.2 + (idx % 7) * 0.4 + (2.5 if yr == 2020 else 0.0)
            elif code == "FRED_IN_CALL_RATE_M":
                val = 5.0 + (idx % 7) * 0.3 - (1.4 if yr == 2020 else 0.0) + (0.6 if yr == 2022 else 0.0)
            else:
                val = 60.0 + idx * 0.8
            pts.append(MonthlyPoint(sd, ed, lbl, round(val, 4), f"mock:{code}:{lbl}"))
        return meta, pts, "2026-12-07T18:00:00Z"

    monkeypatch.setattr(TransmissionMonthlyProvider, "get_series", classmethod(_mock_monthly))
    yield
    _wipe()


def test_transmission_catalog_lists_templates_and_verified_monthly_feeds(client):
    resp = client.get("/api/v1/economy/transmission/catalog?region_code=IND")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["templates"]) >= 8
    codes = [i["indicator_code"] for i in data["indicators"]]
    assert "FRED_IN_CPI_YOY_M" in codes
    assert "FRED_IN_CALL_RATE_M" in codes
    assert "FRED_BRENT_CRUDE_M" in codes


def test_transmission_explorer_monthly_lags_ols_and_events(client):
    resp = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=FRED_IN_CALL_RATE_M"
        "&region_code=IND&transform_a=level&transform_b=level&lag_periods=1&template_code=cpi_vs_policy_rate"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "AVAILABLE"
    assert data["shared_frequency"] == "M"
    assert data["sample_size"] == 47  # lag +1 drops 1 boundary month
    assert data["pearson_r"] is not None
    assert data["pearson_ci_95_low"] is not None
    assert data["spearman_rho"] is not None
    assert data["regression"]["computed"] is True
    assert data["rolling_window_size"] == 24
    assert len(data["rolling_correlations"]) >= 20
    assert len(data["cross_correlations"]) == 9  # -4..+4
    assert data["structural_break"]["tested"] is True
    ev_codes = [e["event_code"] for e in data["historical_events"]]
    assert "2020_covid_shock" in ev_codes
    assert "2022_commodity_tightening" in ev_codes
    assert data["theory_vs_observed"]["has_template"] is True
    assert "not establish causation" in data["causality_disclaimer"]


def test_transmission_explorer_spurious_levels_vs_transforms_and_freq_block(client, db_session):
    pts_a = []
    pts_b = []
    for i, yr in enumerate(range(2000, 2023)):
        # Strong monotone drifting trends -> AR1 >= 0.85 triggers spurious warning on raw levels
        va = Decimal(str(round(50.0 + i * 3.1, 2)))
        vb = Decimal(str(round(20.0 + i * 1.9, 2)))
        pts_a.append((date(yr, 1, 1), date(yr, 12, 31), str(yr), va, va))
        pts_b.append((date(yr, 1, 1), date(yr, 12, 31), str(yr), vb, vb))

    _insert_obs_series(
        db_session,
        indicator_code="WB_LENDING_INTEREST_RATE_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_LENDING_RATE",
        unit_code="PCT",
        norm_unit_code="PCT",
        vintage_tag="WB_TX_T1",
        points=pts_a,
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_PRIVATE_CREDIT_PCT_GDP",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_PRIVATE_CREDIT_PCT",
        unit_code="PCT",
        norm_unit_code="PCT",
        vintage_tag="WB_TX_T1",
        points=pts_b,
    )

    # Raw persistent levels -> spurious_regression_risk True and OLS line suppressed
    lvl_resp = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=WB_LENDING_INTEREST_RATE_PCT&indicator_b=WB_PRIVATE_CREDIT_PCT_GDP"
        "&region_code=IND&transform_a=level&transform_b=level"
    )
    assert lvl_resp.status_code == 200
    ldata = lvl_resp.json()
    assert ldata["regression"]["spurious_regression_risk"] is True
    assert ldata["regression"]["ols_appropriate"] is False

    # Monthly vs Annual frequency mismatch -> blocked cleanly
    mis_resp = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=WB_PRIVATE_CREDIT_PCT_GDP&region_code=IND"
    )
    assert mis_resp.status_code == 200
    assert mis_resp.json()["status"] == "INCOMPATIBLE_FREQUENCIES"
    assert mis_resp.json()["frequencies_compatible"] is False


def test_transmission_cors_3001_and_3000_valid_invalid_and_insufficient_pairs(client, db_session):
    # 1. Exact Run Analysis flow (no template_code, Origin: http://127.0.0.1:3001 & :3000)
    for origin in ("http://127.0.0.1:3001", "http://127.0.0.1:3000", "http://localhost:3001"):
        preflight = client.options(
            "/api/v1/economy/transmission/analyze",
            headers={"Origin": origin, "Access-Control-Request-Method": "GET"},
        )
        assert preflight.status_code == 200
        assert preflight.headers.get("access-control-allow-origin") == origin

        run_resp = client.get(
            "/api/v1/economy/transmission/analyze"
            "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=FRED_IN_CALL_RATE_M"
            "&region_code=IND&transform_a=level&transform_b=level&lag_periods=1",
            headers={"Origin": origin},
        )
        assert run_resp.status_code == 200
        assert run_resp.headers.get("access-control-allow-origin") == origin
        payload = run_resp.json()
        assert payload["status"] == "AVAILABLE"
        assert payload["sample_size"] == 47
        assert payload["pearson_r"] is not None

    # 2. Invalid requests return structured 400 / 422 errors
    same_ind = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=FRED_IN_CPI_YOY_M&region_code=IND"
    )
    assert same_ind.status_code == 400
    assert same_ind.json()["error"]["code"] == "TRANSMISSION_ANALYSIS_INVALID"

    bad_region_scope = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=WB_GDP_GROWTH_PCT&region_code=USA"
    )
    assert bad_region_scope.status_code == 400

    bad_lag = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=FRED_IN_CALL_RATE_M&lag_periods=9"
    )
    assert bad_lag.status_code == 422

    # 3. Insufficient paired observations return 200 INSUFFICIENT_DATA cleanly
    empty_win = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=FRED_IN_CPI_YOY_M&indicator_b=FRED_IN_CALL_RATE_M"
        "&region_code=IND&start_date=2099-01-01&end_date=2099-12-31"
    )
    assert empty_win.status_code == 200
    edata = empty_win.json()
    assert edata["status"] == "INSUFFICIENT_DATA"
    assert edata["sample_size"] == 0
    assert "paired observations" in edata["insufficiency_reason"]

    # Insert 3 paired PostgreSQL annual observations (< 5 minimum) to verify real DB insufficient gate
    pts_short_a = [
        (date(yr, 1, 1), date(yr, 12, 31), str(yr), Decimal(str(5.0 + yr - 2020)), Decimal(str(5.0 + yr - 2020)))
        for yr in (2020, 2021, 2022)
    ]
    pts_short_b = [
        (date(yr, 1, 1), date(yr, 12, 31), str(yr), Decimal(str(7.0 - (yr - 2020))), Decimal(str(7.0 - (yr - 2020))))
        for yr in (2020, 2021, 2022)
    ]
    _insert_obs_series(
        db_session,
        indicator_code="WB_LENDING_INTEREST_RATE_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_LENDING_RATE",
        unit_code="PCT",
        norm_unit_code="PCT",
        vintage_tag="WB_TX_SHORT",
        points=pts_short_a,
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_PRIVATE_CREDIT_PCT_GDP",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_PRIVATE_CREDIT_PCT",
        unit_code="PCT",
        norm_unit_code="PCT",
        vintage_tag="WB_TX_SHORT",
        points=pts_short_b,
    )
    short_db = client.get(
        "/api/v1/economy/transmission/analyze"
        "?indicator_a=WB_LENDING_INTEREST_RATE_PCT&indicator_b=WB_PRIVATE_CREDIT_PCT_GDP&region_code=IND"
    )
    assert short_db.status_code == 200
    sdata = short_db.json()
    assert sdata["status"] == "INSUFFICIENT_DATA"
    assert sdata["sample_size"] == 3
    assert sdata["pearson_r"] is None

    # 4. Public read vs RBAC boundaries
    assert client.post("/api/v1/economy/transmission/analyze").status_code == 405
    assert client.get("/api/v1/admin/etl/jobs").status_code == 401

