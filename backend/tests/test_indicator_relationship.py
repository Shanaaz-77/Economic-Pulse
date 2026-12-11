"""Tests for two-indicator comparison & statistical relationship analysis endpoint."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import text

from app.services.dimension_seed_service import DimensionSeedService
from app.services.indicator_relationship_service import compute_spearman_and_pvalue
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_relationship_test_db(db_session):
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
    yield
    _wipe()


def test_spearman_rank_handles_ties_accurately():
    rho, p = compute_spearman_and_pvalue([1.0, 2.0, 2.0, 4.0, 5.0], [10.0, 20.0, 30.0, 40.0, 50.0])
    assert rho is not None and 0.95 <= rho <= 1.0
    assert p is not None and p < 0.02


def test_relationship_cpi_vs_gdp_and_different_units_indexed_and_missing_gaps(client, db_session):
    # CPI Inflation (rate_pct, base_year=None) vs GDP Current US$ (current USD_BN, base_year=None)
    # and GDP Growth (rate_pct, base_year="2015")
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_REL_V1",
        points=[
            (date(2019, 1, 1), date(2019, 12, 31), "2019", Decimal("3.73"), Decimal("3.73")),
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("6.62"), Decimal("6.62")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", None, None),  # Official NULL gap
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
            (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("2.40"), Decimal("2.40")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_REL_V1",
        points=[
            (date(2019, 1, 1), date(2019, 12, 31), "2019", Decimal("3.87"), Decimal("3.87")),
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("-5.78"), Decimal("-5.78")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("9.69"), Decimal("9.69")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("7.61"), Decimal("7.61")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("9.19"), Decimal("9.19")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("6.49"), Decimal("6.49")),
            (date(2025, 1, 1), date(2025, 12, 31), "2025", Decimal("7.57"), Decimal("7.57")),
        ],
    )

    resp = client.get(
        "/api/v1/economy/indicators/relationship"
        "?indicator_a=WB_INFLATION_CPI_PCT&indicator_b=WB_GDP_GROWTH_PCT&region_code=IND"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "AVAILABLE"
    assert data["can_compute_correlation"] is True
    assert data["sample_size"] == 6  # 2021 missing CPI excluded cleanly from aligned pairs
    assert data["common_start_period"] == "2019"
    assert data["common_end_period"] == "2025"
    assert data["pearson_r"] is not None
    assert data["spearman_rho"] is not None
    assert "Correlation describes statistical association" in data["causality_disclaimer"]

    # Missing 2021 point must stay NULL gap (never 0)
    pt_2021 = next(p for p in data["aligned_points"] if p["period_label"] == "2021")
    assert pt_2021["is_missing_a"] is True
    assert pt_2021["value_a"] is None
    assert pt_2021["value_b"] == pytest.approx(9.69)

    # First aligned point 2019 anchored at 100.0
    pt_2019 = next(p for p in data["aligned_points"] if p["period_label"] == "2019")
    assert pt_2019["index_a"] == pytest.approx(100.0)
    assert pt_2019["index_b"] == pytest.approx(100.0)


def test_relationship_blocks_incompatible_frequencies_and_reports_insufficient_data(client, db_session):
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_NSDP_CURRENT_INR",
        region_code="IN-TG",
        freq_code="A",
        methodology_code="MOSPI_ES_NSDP_CURR_2011_12",
        unit_code="INR_CRORE",
        norm_unit_code="INR_CRORE",
        vintage_tag="ES_REL_V1",
        points=[
            (date(2022, 4, 1), date(2023, 3, 31), "2022-23", Decimal("1185792"), Decimal("1185792")),
            (date(2023, 4, 1), date(2024, 3, 31), "2023-24", Decimal("1327608"), Decimal("1327608")),
            (date(2024, 4, 1), date(2025, 3, 31), "2024-25", Decimal("1487039"), Decimal("1487039")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_PLFS_UR_CWS_PCT",
        region_code="IN-TG",
        freq_code="Q",
        methodology_code="MOSPI_PLFS_CWS_UR",
        unit_code="PCT",
        norm_unit_code="PCT",
        vintage_tag="ES_PLFS_V1",
        points=[
            (date(2025, 4, 1), date(2025, 6, 30), "2025-26 Q1", Decimal("3.6"), Decimal("3.6")),
            (date(2025, 7, 1), date(2025, 9, 30), "2025-26 Q2", Decimal("8.9"), Decimal("8.9")),
        ],
    )

    # Annual vs Quarterly must block correlation cleanly
    mismatch = client.get(
        "/api/v1/economy/indicators/relationship"
        "?indicator_a=IN_STATE_NSDP_CURRENT_INR&indicator_b=IN_STATE_PLFS_UR_CWS_PCT&region_code=IN-TG"
    )
    assert mismatch.status_code == 200
    mdata = mismatch.json()
    assert mdata["status"] == "INCOMPATIBLE_FREQUENCIES"
    assert mdata["frequencies_compatible"] is False
    assert mdata["can_compute_correlation"] is False
    assert mdata["pearson_r"] is None

    # Same-frequency Annual with N=3 < 5 -> INSUFFICIENT_DATA
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_PC_NSDP_CURRENT_INR",
        region_code="IN-TG",
        freq_code="A",
        methodology_code="MOSPI_ES_PC_NSDP_CURR_2011_12",
        unit_code="INR_PCAP",
        norm_unit_code="INR_PCAP",
        vintage_tag="ES_REL_V1",
        points=[
            (date(2022, 4, 1), date(2023, 3, 31), "2022-23", Decimal("311000"), Decimal("311000")),
            (date(2023, 4, 1), date(2024, 3, 31), "2023-24", Decimal("347714"), Decimal("347714")),
            (date(2024, 4, 1), date(2025, 3, 31), "2024-25", Decimal("387623"), Decimal("387623")),
        ],
    )
    insuff = client.get(
        "/api/v1/economy/indicators/relationship"
        "?indicator_a=IN_STATE_NSDP_CURRENT_INR&indicator_b=IN_STATE_PC_NSDP_CURRENT_INR&region_code=IN-TG"
    )
    assert insuff.status_code == 200
    idata = insuff.json()
    assert idata["status"] == "INSUFFICIENT_DATA"
    assert idata["can_compute_correlation"] is False
    assert idata["sample_size"] == 3
    assert "at least 5" in idata["insufficiency_reason"]


def test_relationship_lags_rolling_correlation_and_six_part_interpretation(client, db_session):
    pts_a = []
    pts_b = []
    for i, yr in enumerate(range(2005, 2023)):
        va = Decimal(str(round(4.0 + (i % 5) * 0.9 + (3.8 if yr == 2020 else 0.0), 2)))
        vb = Decimal(str(round(7.5 - (i % 5) * 0.7 - (11.5 if yr == 2020 else 0.0), 2)))
        pts_a.append((date(yr, 1, 1), date(yr, 12, 31), str(yr), va, va))
        pts_b.append((date(yr, 1, 1), date(yr, 12, 31), str(yr), vb, vb))

    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_REL_V2",
        points=pts_a,
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="WB_REL_V2",
        points=pts_b,
    )

    resp = client.get(
        "/api/v1/economy/indicators/relationship"
        "?indicator_a=WB_INFLATION_CPI_PCT&indicator_b=WB_GDP_GROWTH_PCT&region_code=IND"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["sample_size"] == 18
    assert data["significance_reliable"] is True
    assert len(data["lagged_correlations"]) == 5
    lag0 = next(item for item in data["lagged_correlations"] if item["lag_periods"] == 0)
    assert lag0["available"] is True
    assert data["rolling_window_size"] == 10
    assert len(data["rolling_correlations"]) == 9  # 18 - 10 + 1
    interp = data["interpretation"]
    assert "CPI Inflation" in interp["summary_a"]
    assert "GDP Growth" in interp["summary_b"]
    assert "transitions" in interp["co_movement_summary"]
    assert interp["divergence_summary"]
    assert any("2020" in item for item in interp["unusual_periods"])


def test_geographic_level_comparison_and_no_substitution(client, db_session):
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_PC_NSDP_CURRENT_INR",
        region_code="IN-TG",
        freq_code="A",
        methodology_code="MOSPI_ES_PC_NSDP_CURR_2011_12",
        unit_code="INR_PCAP",
        norm_unit_code="INR_PCAP",
        vintage_tag="ES_LVL_V1",
        points=[
            (date(2021, 4, 1), date(2022, 3, 31), "2021-22", Decimal("269000"), Decimal("269000")),
            (date(2022, 4, 1), date(2023, 3, 31), "2022-23", None, None),
            (date(2023, 4, 1), date(2024, 3, 31), "2023-24", Decimal("347714"), Decimal("347714")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_PC_NSDP_CURRENT_INR",
        region_code="IN-AP",
        freq_code="A",
        methodology_code="MOSPI_ES_PC_NSDP_CURR_2011_12",
        unit_code="INR_PCAP",
        norm_unit_code="INR_PCAP",
        vintage_tag="ES_LVL_V1",
        points=[
            (date(2021, 4, 1), date(2022, 3, 31), "2021-22", Decimal("207771"), Decimal("207771")),
            (date(2022, 4, 1), date(2023, 3, 31), "2022-23", Decimal("219518"), Decimal("219518")),
            (date(2023, 4, 1), date(2024, 3, 31), "2023-24", Decimal("242479"), Decimal("242479")),
        ],
    )

    # Andhra Pradesh vs Telangana vs India (India has no state PC NSDP -> must stay explicit PARTIAL, zero substitution)
    resp = client.get(
        "/api/v1/economy/indicators/levels"
        "?indicator_code=IN_STATE_PC_NSDP_CURRENT_INR&region_codes=IND&region_codes=IN-TG&region_codes=IN-AP"
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "PARTIAL"
    by_code = {r["region_code"]: r for r in data["regions"]}
    assert by_code["IND"]["status"] == "AWAITING_OFFICIAL_DATA"
    assert by_code["IN-TG"]["status"] == "AVAILABLE"
    assert by_code["IN-AP"]["status"] == "AVAILABLE"

    row_22 = next(t for t in data["timeline"] if t["period_label"] == "2022-23")
    assert row_22["values"]["IN-TG"] is None
    assert row_22["values"]["IN-AP"] == pytest.approx(219518.0)
    assert row_22["values"]["IND"] is None
    assert any("national data is never substituted" in lim.lower() for lim in data["limitations"])
