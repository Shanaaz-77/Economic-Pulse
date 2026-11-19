"""
Unit and Integration Tests for Financial Markets Endpoints.
"""

import pytest
from fastapi.testclient import TestClient
import sys
import os

# Add backend directory to sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from main import app

client = TestClient(app)

def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["service"] == "Economic Pulse API"
    assert data["status"] == "operational"

def test_markets_overview():
    response = client.get("/api/v1/markets/overview")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "DEMO DATA" in data["data_disclaimer"]
    assert len(data["instruments"]) >= 7

    # Check that required instruments exist
    inst_ids = [inst["id"] for inst in data["instruments"]]
    for required_id in ["nifty50", "sensex", "banknifty", "usdinr", "gsec10y", "gold", "crude"]:
        assert required_id in inst_ids

    # Check structure of instrument
    nifty = next(inst for inst in data["instruments"] if inst["id"] == "nifty50")
    assert nifty["name"] == "NIFTY 50"
    assert nifty["current_price"] > 20000
    assert nifty["data_status"] == "DEMO DATA"
    assert "DEMO DATA — Replace with validated official data in production." in nifty["data_status_label"]
    assert "layer2" in nifty
    assert "layer3" in nifty
    assert len(nifty["layer2"]["contributing_factors"]) > 0
    assert len(nifty["layer3"]["data_sources"]) > 0

def test_category_endpoints():
    # Equities
    eq_resp = client.get("/api/v1/markets/equities")
    assert eq_resp.status_code == 200
    equities = eq_resp.json()
    assert len(equities) >= 3
    assert all(e["category"] == "Equities" for e in equities)

    # Currencies
    curr_resp = client.get("/api/v1/markets/currency")
    assert curr_resp.status_code == 200
    currencies = curr_resp.json()
    assert any(c["id"] == "usdinr" for c in currencies)

    # Bonds
    bond_resp = client.get("/api/v1/markets/bonds")
    assert bond_resp.status_code == 200
    bonds = bond_resp.json()
    assert any(b["id"] == "gsec10y" for b in bonds)

    # Commodities
    comm_resp = client.get("/api/v1/markets/commodities")
    assert comm_resp.status_code == 200
    commodities = comm_resp.json()
    assert any(c["id"] == "crude" for c in commodities)
    assert any(c["id"] == "gold" for c in commodities)

def test_instrument_history_all_timeframes():
    timeframes = ["intraday", "1d", "1w", "1m", "3m", "6m", "1y", "5y"]
    for tf in timeframes:
        resp = client.get(f"/api/v1/markets/history/nifty50?timeframe={tf}")
        assert resp.status_code == 200, f"Failed for timeframe {tf}"
        data = resp.json()
        assert data["instrument_id"] == "nifty50"
        assert data["timeframe"] == tf
        assert len(data["history"]) > 0
        assert data["data_status"] == "DEMO DATA"
        assert "DEMO DATA — Replace with validated official data in production." in data["data_status_label"]

def test_history_invalid_instrument():
    resp = client.get("/api/v1/markets/history/nonexistent_inst?timeframe=1m")
    assert resp.status_code == 404

def test_history_invalid_timeframe():
    resp = client.get("/api/v1/markets/history/nifty50?timeframe=10y")
    assert resp.status_code == 400

def test_compare_instruments_normalized():
    resp = client.get("/api/v1/markets/compare?instruments=nifty50,crude&timeframe=1m")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["series"]) == 2
    assert len(data["combined_timeline"]) > 0
    assert "correlation" in data
    assert data["correlation"] is not None
    assert "correlation_coefficient" in data["correlation"]
    assert "causation_warning" in data["correlation"]
    assert "Correlation does not imply causation" in data["correlation"]["causation_warning"]

    # Check normalized values start at 100.0 (or very close)
    first_pt = data["combined_timeline"][0]
    assert abs(first_pt["nifty50_normalized"] - 100.0) < 0.1
    assert abs(first_pt["crude_normalized"] - 100.0) < 0.1

def test_compare_validation_errors():
    # Only 1 instrument
    resp1 = client.get("/api/v1/markets/compare?instruments=nifty50&timeframe=1m")
    assert resp1.status_code == 400

    # Nonexistent instrument
    resp2 = client.get("/api/v1/markets/compare?instruments=nifty50,fake_asset&timeframe=1m")
    assert resp2.status_code == 404

def test_transmission_channels():
    resp = client.get("/api/v1/markets/transmissions")
    assert resp.status_code == 200
    channels = resp.json()
    assert len(channels) == 5
    ids = [c["id"] for c in channels]
    assert "rate_transmission" in ids
    assert "oil_transmission" in ids
    assert "currency_transmission" in ids
    assert "bond_transmission" in ids
    assert "global_transmission" in ids

    for ch in channels:
        assert len(ch["stages"]) == 4
        assert "mechanism_type" in ch
        assert "theoretical_foundation" in ch
        assert "empirical_caveats" in ch

def test_market_intelligence():
    resp = client.get("/api/v1/markets/intelligence")
    assert resp.status_code == 200
    intel = resp.json()
    assert len(intel) == 5
    categories = [i["category"] for i in intel]
    assert "Equity Markets" in categories
    assert "Currency Markets" in categories
    assert "Government Bonds" in categories
    assert "Commodities" in categories
    assert "Interest Rates" in categories

def test_single_instrument_details():
    resp = client.get("/api/v1/markets/instrument/gsec10y")
    assert resp.status_code == 200
    inst = resp.json()
    assert inst["id"] == "gsec10y"
    assert inst["category"] == "Sovereign Debt"
    assert inst["unit"] == "% p.a."
    assert inst["valuation"]["yield_to_maturity"] == 6.86
