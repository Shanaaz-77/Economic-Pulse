"""Phase 4 tests for homepage indicator API integration, scope isolation, and 4 availability statuses."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

import pytest
from sqlalchemy import select, text

from app.db.models.core_metadata import DatasetRegistry, EconomicIndicator
from app.db.models.raw_ingestion import IngestionJob, RawDatasetRecord
from app.db.models.staging_dq import StagingObservation
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_homepage_test_db(db_session):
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


def test_homepage_scope_filtering_and_all_four_availability_statuses(client, db_session):
    # 1. Seed verified national observation for IND (exact DB conversion USD -> USD_BN)
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_CURR",
        norm_unit_code="USD_BN_CURR",
        vintage_tag="WB_TEST_V1",
        points=[
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("3500000000000"), Decimal("3500.0")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("3956067115770"), Decimal("3956.06711577")),
        ],
    )

    # 2. Seed sub-national Telangana observations for IN-TG (FY 2023-24..2024-25)
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_PC_NSDP_CURRENT_INR",
        region_code="IN-TG",
        freq_code="A",
        methodology_code="MOSPI_ES_PC_NSDP_CURR_2011_12",
        unit_code="INR_PCAP",
        norm_unit_code="INR_PCAP",
        vintage_tag="ES_2025_26_AS_ON_2025_08_01",
        points=[
            (date(2023, 4, 1), date(2024, 3, 31), "2023-24", Decimal("347714"), Decimal("347714")),
            (date(2024, 4, 1), date(2025, 3, 31), "2024-25", Decimal("387623"), Decimal("387623")),
        ],
    )

    # 3. Seed NULL-only official missing period for Ladakh Real GSDP (never coerce to zero)
    _insert_obs_series(
        db_session,
        indicator_code="IN_STATE_GSDP_CONST_GROWTH_PCT",
        region_code="IN-LA",
        freq_code="A",
        methodology_code="MOSPI_ES_GSDP_CONST_GROWTH_2011_12",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="ES_2025_26_AS_ON_2025_08_01",
        points=[(date(2024, 4, 1), date(2025, 3, 31), "2024-25", None, None)],
    )

    # 4. Seed quarantined-only staging observation for IND WB_FX_RESERVES_USD (never auto-promoted)
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()
    job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="manual_admin",
        idempotency_key="test_hp_q_job",
        status="partial_quarantined",
    )
    db_session.add(job)
    db_session.flush()
    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=wb_ds.id,
        source_url="https://api.worldbank.org/v2",
        source_record_id="test_raw_q",
        http_status=200,
        content_type="application/json",
        payload_sha256="a" * 64,
        raw_blob_uri="test/raw.json",
    )
    db_session.add(raw_rec)
    db_session.flush()
    db_session.add(
        StagingObservation(
            job_id=job.id,
            raw_record_id=raw_rec.id,
            indicator_code="WB_FX_RESERVES_USD",
            region_code="IND",
            freq_code="A",
            methodology_code="WB_WDI_FX_RESERVES",
            vintage_tag="WB_TEST_V1",
            source_record_id="test_fx_q",
            period_start_date=date(2024, 1, 1),
            period_end_date=date(2024, 12, 31),
            reference_period_label="2024",
            raw_value_text="650000000000",
            original_unit_code="USD_CURR",
            normalized_unit_code="USD_BN_CURR",
            revision_status="Actual",
            dq_state="QUARANTINED",
        )
    )

    # 5. Temporarily deactivate primary dataset of one indicator (WB_TAX_REVENUE_PCT_GDP -> synthetic inactive check)
    rbi_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "RBI_DBIE_GSEC_DEBT")
    ).scalar_one()
    debt_ind = db_session.execute(
        select(EconomicIndicator).where(EconomicIndicator.indicator_code == "WB_CENTRAL_GOVT_DEBT_PCT_GDP")
    ).scalar_one()
    debt_ind.primary_dataset_id = rbi_ds.id  # is_active=False, NON_COMMERCIAL_ONLY? Let's use COMMERCIAL/PERMISSION dataset
    nse_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "AP_DES_GSDP_ABSTRACT")
    ).scalar_one()
    debt_ind.primary_dataset_id = nse_ds.id
    db_session.commit()

    # Verify National scope: excludes state-only NSDP/GSDP series & isolates IND truth
    nat_resp = client.get("/api/v1/economy/indicators?region_code=IND&scope=national&page_size=50")
    assert nat_resp.status_code == 200
    nat_items = {x["indicator_code"]: x for x in nat_resp.json()["items"]}
    assert "IN_STATE_NSDP_CURRENT_INR" not in nat_items
    assert "IN_STATE_PLFS_LFPR_CWS_PCT" in nat_items  # mixed scope allowed

    gdp_card = nat_items["WB_GDP_CURRENT_USD"]
    assert gdp_card["availability_status"] == "AVAILABLE"
    assert gdp_card["data_available"] is True
    assert Decimal(gdp_card["latest_normalized_value"]) == Decimal("3956.06711577")
    assert gdp_card["latest_period_label"] == "2024"
    assert gdp_card["sparkline"] == [3500.0, 3956.06711577]

    fx_card = nat_items["WB_FX_RESERVES_USD"]
    assert fx_card["availability_status"] == "QUARANTINED"
    assert fx_card["data_available"] is False
    assert fx_card["quarantined_count"] == 1
    assert fx_card["latest_normalized_value"] is None

    debt_card = nat_items["WB_CENTRAL_GOVT_DEBT_PCT_GDP"]
    assert debt_card["availability_status"] == "SOURCE_NOT_ONBOARDED"
    assert debt_card["data_available"] is False

    cpi_card = nat_items["WB_INFLATION_CPI_PCT"]
    assert cpi_card["availability_status"] == "AWAITING_OFFICIAL_DATA"
    assert cpi_card["data_available"] is False

    # Verify Sub-National scope for Telangana IN-TG
    st_resp = client.get("/api/v1/economy/indicators?region_code=IN-TG&scope=subnational&page_size=50")
    assert st_resp.status_code == 200
    st_items = {x["indicator_code"]: x for x in st_resp.json()["items"]}
    assert set(st_items.keys()) == {
        "IN_STATE_NSDP_CURRENT_INR",
        "IN_STATE_NSDP_GROWTH_PCT",
        "IN_STATE_PC_NSDP_CURRENT_INR",
        "IN_STATE_PC_NSDP_GROWTH_PCT",
        "IN_STATE_GSDP_CONST_GROWTH_PCT",
        "IN_STATE_PLFS_LFPR_CWS_PCT",
        "IN_STATE_PLFS_WPR_CWS_PCT",
        "IN_STATE_PLFS_UR_CWS_PCT",
    }
    tg_pc = st_items["IN_STATE_PC_NSDP_CURRENT_INR"]
    assert tg_pc["availability_status"] == "AVAILABLE"
    assert tg_pc["latest_region_code"] == "IN-TG"
    assert tg_pc["latest_period_label"] == "2024-25"
    assert Decimal(tg_pc["latest_normalized_value"]) == Decimal("387623.00000000")
    assert tg_pc["sparkline"] == [347714.0, 387623.0]

    # Verify missing NULL for Ladakh never coerces to 0
    la_resp = client.get("/api/v1/economy/indicators?region_code=IN-LA&scope=subnational&page_size=50")
    assert la_resp.status_code == 200
    la_items = {x["indicator_code"]: x for x in la_resp.json()["items"]}
    la_gsdp = la_items["IN_STATE_GSDP_CONST_GROWTH_PCT"]
    assert la_gsdp["availability_status"] == "AWAITING_OFFICIAL_DATA"
    assert la_gsdp["data_available"] is False
    assert la_gsdp["latest_normalized_value"] is None
    assert la_gsdp["is_missing_latest"] is True
    assert la_gsdp["missing_period_count"] == 1
