"""
Unit and Integration Tests for Provider-Based Financial Markets Endpoints & Centralized Freshness.
Uses mocked upstream provider fixtures to test deterministic freshness, licensing gates,
date-aligned history slicing, and real cross-asset correlations without network flakiness.
"""

from datetime import date, timedelta
import os
import sys
import pytest
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app
from app.services.market_providers import MarketDataProvider, ProviderSeriesResult

client = TestClient(app)


@pytest.fixture(autouse=True)
def mock_market_providers(monkeypatch):
    today = date.today()
    fx_points = [
        ((today - timedelta(days=offset)).isoformat(), round(92.0 + (40 - offset) * 0.02, 4))
        for offset in range(40, -1, -1)
    ]
    # Make latest two trading days crisp: prev=92.98, latest=92.73
    fx_points[-2] = ((today - timedelta(days=3)).isoformat(), 92.98)
    fx_points[-1] = (today.isoformat(), 92.73)

    crude_points = [
        ((today - timedelta(days=offset)).isoformat(), round(94.0 + (40 - offset) * 0.1, 2))
        for offset in range(40, 5, -1)
    ]
    crude_points[-2] = ((today - timedelta(days=7)).isoformat(), 99.13)
    crude_points[-1] = ((today - timedelta(days=6)).isoformat(), 98.28)

    gsec_points = [
        ("2025-11-01", 6.95),
        ("2025-12-01", 7.01),
        ("2026-01-01", 6.92),
        ("2026-08-01", 6.84),
        ("2026-09-01", 7.06),
        ("2026-10-01", 7.38),
    ]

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
                access_requirement="RBI/FBIL onshore fix requires RBI DBIE / FBIL clearance.",
                points=fx_points,
                retrieved_at="2026-12-07T16:30:00Z",
                secondary_reference={
                    "provider": "ExchangeRate-API (Mid-Market Indicative)",
                    "rate": 92.69,
                    "rate_type": "Commercial Mid-Market Indicative Snapshot",
                    "observation_timestamp": "Mon, 07 Dec 2026 00:02:31 +0000",
                    "retrieved_at": "2026-12-07T16:30:00Z",
                },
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
                frequency="Daily Settlement (Weekly EIA Release)",
                unit="USD per barrel",
                refresh_interval_seconds=3600,
                license_status="PUBLIC_DOMAIN",
                access_requirement=None,
                points=crude_points,
                retrieved_at="2026-12-07T16:30:00Z",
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
                points=gsec_points,
                retrieved_at="2026-12-07T16:30:00Z",
            )
        ),
    )

    monkeypatch.setattr(
        MarketDataProvider,
        "fetch_global_benchmarks",
        classmethod(
            lambda cls: [
                {
                    "name": "S&P 500 (US)",
                    "value": "7,405.98",
                    "change": "+0.06%",
                    "region": "United States",
                    "source": "FRED (SP500)",
                    "observation_date": (today - timedelta(days=4)).isoformat(),
                    "retrieved_at": "2026-12-07T16:30:00Z",
                    "freshness_status": "DELAYED",
                    "license_note": None,
                    "pe": None,
                },
                {
                    "name": "FTSE 100 (UK)",
                    "value": None,
                    "change": None,
                    "region": "Europe / UK",
                    "source": "FTSE Russell",
                    "observation_date": None,
                    "retrieved_at": None,
                    "freshness_status": "UNAVAILABLE",
                    "license_note": "FTSE Russell commercial license required.",
                    "pe": None,
                },
            ]
        ),
    )


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_root():
    response = client.get("/")
    assert response.status_code == 200
    assert response.json()["service"] == "Economic Pulse API"


def test_markets_overview_enforces_licensing_and_live_fx():
    response = client.get("/api/v1/markets/overview")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert len(data["instruments"]) == 7

    by_id = {inst["id"]: inst for inst in data["instruments"]}

    # USD/INR uses real ECB cross-rate (never hardcoded 83.82)
    usdinr = by_id["usdinr"]
    assert usdinr["current_price"] == pytest.approx(92.73)
    assert usdinr["previous_close"] == pytest.approx(92.98)
    assert usdinr["change_points"] == pytest.approx(-0.25)
    assert usdinr["freshness"]["freshness_status"] == "DELAYED"
    assert usdinr["freshness"]["source_id"] == "ECB_FRANKFURTER"
    assert usdinr["secondary_reference"]["rate"] == pytest.approx(92.69)

    # Brent crude reflects latest EIA/FRED spot
    crude = by_id["crude"]
    assert crude["current_price"] == pytest.approx(98.28)
    assert crude["freshness"]["freshness_status"] == "DELAYED"

    # 10Y G-Sec explicitly reflects Monthly Historical benchmark
    gsec = by_id["gsec10y"]
    assert gsec["current_price"] == pytest.approx(7.38)
    assert gsec["data_status"] == "HISTORICAL DATA"
    assert gsec["freshness"]["freshness_status"] == "HISTORICAL"

    # Exchange-licensed benchmarks must return SOURCE UNAVAILABLE with None price (never fake numbers)
    for gated_id in ["nifty50", "sensex", "banknifty", "gold"]:
        inst = by_id[gated_id]
        assert inst["data_status"] == "SOURCE UNAVAILABLE"
        assert inst["freshness"]["freshness_status"] == "UNAVAILABLE"
        assert inst["current_price"] is None
        assert inst["previous_close"] is None
        assert inst["change_points"] is None
        assert inst["freshness"]["license_status"] == "COMMERCIAL_LICENSE_REQUIRED"


def test_category_endpoints():
    assert client.get("/api/v1/markets/equities").status_code == 200
    currencies = client.get("/api/v1/markets/currency").json()
    assert any(c["id"] == "usdinr" and c["current_price"] == pytest.approx(92.73) for c in currencies)
    bonds = client.get("/api/v1/markets/bonds").json()
    assert any(b["id"] == "gsec10y" and b["data_status"] == "HISTORICAL DATA" for b in bonds)
    comm = client.get("/api/v1/markets/commodities").json()
    assert any(c["id"] == "crude" for c in comm)


def test_history_respects_real_frequency_and_licensing():
    # Real 1M daily FX trajectory
    fx_hist = client.get("/api/v1/markets/history/usdinr?timeframe=1m")
    assert fx_hist.status_code == 200
    assert fx_hist.json()["points_count"] >= 20

    # Intraday withheld cleanly rather than faking ticks
    fx_intraday = client.get("/api/v1/markets/history/usdinr?timeframe=intraday")
    assert fx_intraday.status_code == 200
    assert fx_intraday.json()["points_count"] == 0
    assert "Intraday" in fx_intraday.json()["unavailable_reason"]

    # Monthly 10Y yield withholds 1D cleanly rather than interpolating
    gsec_1d = client.get("/api/v1/markets/history/gsec10y?timeframe=1d")
    assert gsec_1d.status_code == 200
    assert gsec_1d.json()["points_count"] == 0

    # Licensed index history stays empty cleanly
    nifty_hist = client.get("/api/v1/markets/history/nifty50?timeframe=1m")
    assert nifty_hist.status_code == 200
    assert nifty_hist.json()["points_count"] == 0
    assert nifty_hist.json()["data_status"] == "SOURCE UNAVAILABLE"


def test_history_invalid_params():
    assert client.get("/api/v1/markets/history/nonexistent_inst?timeframe=1m").status_code == 404
    assert client.get("/api/v1/markets/history/usdinr?timeframe=10y").status_code == 400


def test_compare_real_aligned_dates_and_unavailable_handling():
    # Real alignment across usdinr + crude
    resp = client.get("/api/v1/markets/compare?instruments=usdinr,crude&timeframe=3m")
    assert resp.status_code == 200
    data = resp.json()
    assert data["compatible"] is True
    assert len(data["series"]) == 2
    assert len(data["combined_timeline"]) >= 5
    assert data["correlation"] is not None
    assert "not causation" in data["correlation"]["causation_warning"]

    # Unlicensed index cannot produce fake correlation
    blocked = client.get("/api/v1/markets/compare?instruments=nifty50,crude&timeframe=1m")
    assert blocked.status_code == 200
    b_data = blocked.json()
    assert b_data["compatible"] is False
    assert b_data["correlation"] is None
    assert len(b_data["unavailable_instruments"]) == 1


def test_compare_validation_errors():
    assert client.get("/api/v1/markets/compare?instruments=usdinr&timeframe=1m").status_code == 400
    assert client.get("/api/v1/markets/compare?instruments=usdinr,fake_asset&timeframe=1m").status_code == 404


def test_transmission_intelligence_and_single_instrument():
    assert len(client.get("/api/v1/markets/transmissions").json()) == 5
    assert len(client.get("/api/v1/markets/intelligence").json()) == 5
    inst = client.get("/api/v1/markets/instrument/gsec10y").json()
    assert inst["id"] == "gsec10y"
    assert inst["freshness"]["source_id"] == "FRED_OECD_INDIRLTLT01STM"
