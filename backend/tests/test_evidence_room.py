"""Comprehensive Phase tests for Evidence Room Intelligence Engine (Parts 1-9)."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
import uuid
import pytest
from sqlalchemy import select, text

from app.db.models.core_metadata import (
    DatasetRegistry,
    DataVintage,
    EconomicIndicator,
    FrequencyDefinition,
    GeographicRegion,
    MethodologyVersion,
    UnitAndCurrency,
)
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import IngestionJob, RawDatasetRecord
from app.db.models.staging_dq import StagingObservation
from app.services.claim_verification_service import ClaimVerificationService
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_evidence_room_test_db(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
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

    _clean()
    RegistrySeedService.seed_all(db_session)
    DimensionSeedService.seed_all(db_session)
    yield
    _clean()


def test_evidence_overall_continuous_intervening_decline_and_missing(db_session):
    # 1. Overall & continuous increase: Population strictly rises 2020..2024 -> SUPPORTED
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="V_POP",
        points=[
            (date(y, 1, 1), date(y, 12, 31), str(y), Decimal(str(1390 + i * 12)), Decimal(str(1390 + i * 12)))
            for i, y in enumerate([2020, 2021, 2022, 2023, 2024])
        ],
    )
    res_cont = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's total population continuously increased over the last five years.", persist=False
    )
    assert res_cont.verification_outcome == "SUPPORTED"
    assert res_cont.decreases_count == 0
    assert res_cont.increases_count == 4

    # 2. Increase with an intervening decline: [100, 120, 110, 130, 145]
    # Overall net increase +45, but continuous_increase MUST NOT be marked SUPPORTED!
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_CURR",
        norm_unit_code="USD_BN_CURR",
        vintage_tag="V_GDP_DIP",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("100"), Decimal("100")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("120"), Decimal("120")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("110"), Decimal("110")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("130"), Decimal("130")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("145"), Decimal("145")),
        ],
    )
    res_dip_cont = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's nominal GDP continuously increased over the last five years.", persist=False
    )
    assert res_dip_cont.verification_outcome == "PARTIALLY_SUPPORTED"
    assert len(res_dip_cont.contradicting_evidence) == 1
    assert "2022" in res_dip_cont.contradicting_evidence[0]

    # Overall net increase check still reports PARTIALLY_SUPPORTED with contradicting transition visible
    res_dip_net = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's nominal GDP increased overall over the last five years.", persist=False
    )
    assert res_dip_net.verification_outcome == "PARTIALLY_SUPPORTED"
    assert res_dip_net.decreases_count == 1
    assert res_dip_net.increases_count == 3

    # 3. Overall decrease + Missing gap in middle (2022 omitted) -> missing periods flagged, never zeroed
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_INF_GAP",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("6.80"), Decimal("6.80")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.90"), Decimal("5.90")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.10"), Decimal("5.10")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.40"), Decimal("4.40")),
        ],
    )
    res_dec = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's inflation declined from 2020 to 2024.", persist=False
    )
    assert res_dec.verification_outcome in {"SUPPORTED", "PARTIALLY_SUPPORTED"}
    assert res_dec.missing_periods_count == 1
    assert res_dec.change_unit_label == "percentage points (pp)"
    assert any(r["period_label"] == "2022" and r["is_missing"] is True for r in res_dec.period_rows)


def test_evidence_thresholds_comparatives_and_safeguard_blocks(db_session):
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_INF_CMP",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("6.62"), Decimal("6.62")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.13"), Decimal("5.13")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="USA",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_INF_CMP_US",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("1.23"), Decimal("1.23")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("4.70"), Decimal("4.70")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("8.00"), Decimal("8.00")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("4.12"), Decimal("4.12")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("2.95"), Decimal("2.95")),
        ],
    )

    # 7. Threshold claim: RBI 2%-6% band (3 inside, 2 breached in 2020 & 2022)
    res_band = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's inflation remained within the RBI target band (2% to 6%) from 2020 to 2024.", persist=False
    )
    assert res_band.claim_category == "threshold"
    assert res_band.verification_outcome == "PARTIALLY_SUPPORTED"
    assert res_band.increases_count == 3  # 3 inside band
    assert res_band.decreases_count == 2  # 2 outside band (2020, 2022)

    # 8. Comparative claim: IND > USA inflation (IND exceeded USA in 4/5 years; 2022 US was higher 8.0 vs 6.7)
    res_cmp = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's CPI inflation exceeded United States CPI inflation from 2020 to 2024.", persist=False
    )
    assert res_cmp.claim_category == "comparative"
    assert res_cmp.verification_outcome == "PARTIALLY_SUPPORTED"
    assert len(res_cmp.supporting_evidence) == 4
    assert len(res_cmp.contradicting_evidence) == 1
    assert len(res_cmp.comparison_series) == 5

    # 9. Incompatible base years between IND (2015) and USA (2010) on constant GDP growth
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_G_IND",
        points=[(date(y, 1, 1), date(y, 12, 31), str(y), Decimal("7.0"), Decimal("7.0")) for y in (2021, 2022, 2023)],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="USA",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INDEX_2010",  # different base_year='2010' vs '2015'
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="V_G_US",
        points=[(date(y, 1, 1), date(y, 12, 31), str(y), Decimal("3.0"), Decimal("3.0")) for y in (2021, 2022, 2023)],
    )
    res_base_mismatch = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's real GDP growth exceeded United States GDP growth over the last three years.", persist=False
    )
    assert res_base_mismatch.verification_outcome == "NOT_VERIFIABLE"
    assert any("cannot be mixed" in c for c in res_base_mismatch.compatibility_checks)

    # 10. Incompatible frequencies safeguard
    res_freq_mix = ClaimVerificationService.verify_claim(
        db_session, claim_text="Compare monthly CPI inflation directly with annual GDP growth.", persist=False
    )
    assert res_freq_mix.verification_outcome == "NOT_VERIFIABLE"

    # 11. Nominal vs real GDP comparison safeguard
    res_nom_real = ClaimVerificationService.verify_claim(
        db_session, claim_text="India's nominal GDP grew faster than India's real GDP directly.", persist=False
    )
    assert res_nom_real.verification_outcome == "NOT_VERIFIABLE"

    # 12. Unsupported causal claim safeguard
    res_causal = ClaimVerificationService.verify_claim(
        db_session, claim_text="Monetary tightening caused India's CPI inflation to fall.", persist=False
    )
    assert res_causal.verification_outcome == "CAUSAL_CLAIM_REQUIRES_IDENTIFICATION"
    assert res_causal.verdict_status == "CONTEXT_DEPENDENT"

    # 13. Unsupported ranking claim safeguard
    res_rank = ClaimVerificationService.verify_claim(
        db_session, claim_text="India became the world's third-largest economy by GDP.", persist=False
    )
    assert res_rank.verification_outcome == "NOT_VERIFIABLE"

    # 14. Ambiguous claim returns clarification prompt
    res_amb = ClaimVerificationService.verify_claim(
        db_session, claim_text="Everything improved dramatically recently.", persist=False
    )
    assert res_amb.verification_outcome == "INSUFFICIENT_EVIDENCE"
    assert res_amb.clarification_prompt is not None


def test_evidence_provenance_historical_revisions_and_endpoints(client, db_session):
    # 15 & 16. Insert historical superseded revision + latest vintage for 2022 & check full provenance + API
    ds = db_session.execute(select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")).scalar_one()
    ind = db_session.execute(select(EconomicIndicator).where(EconomicIndicator.indicator_code == "WB_GDP_CURRENT_USD")).scalar_one()
    reg = db_session.execute(select(GeographicRegion).where(GeographicRegion.region_code == "IND")).scalar_one()
    freq = db_session.execute(select(FrequencyDefinition).where(FrequencyDefinition.freq_code == "A")).scalar_one()
    meth = db_session.execute(select(MethodologyVersion).where(MethodologyVersion.methodology_code == "WB_WDI_GDP_CURRENT_USD")).scalar_one()
    u_orig = db_session.execute(select(UnitAndCurrency).where(UnitAndCurrency.unit_code == "USD_CURR")).scalar_one()

    v_old = DataVintage(dataset_id=ds.id, vintage_date=date(2024, 1, 1), revision_status="Provisional", vintage_tag="WB_2024_PROVISIONAL")
    v_new = DataVintage(dataset_id=ds.id, vintage_date=date(2026, 1, 1), revision_status="Revised", vintage_tag="WB_2026_REVISED")
    db_session.add_all([v_old, v_new])
    db_session.flush()

    job = IngestionJob(
        dataset_id=ds.id,
        trigger_type="manual_admin",
        idempotency_key=f"test-ev-job-{uuid.uuid4()}",
        status="completed",
    )
    db_session.add(job)
    db_session.flush()

    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=ds.id,
        source_url="https://api.worldbank.org/v2/country/IND/indicator/NY.GDP.MKTP.CD",
        source_record_id="SRC_EV_RAW_2022_2023",
        content_type="application/json",
        payload_sha256="a" * 64,
        retrieved_at=datetime.now(timezone.utc),
    )
    db_session.add(raw_rec)
    db_session.flush()

    # Old superseded 2022 observation (is_latest_for_period=False)
    st_old = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        vintage_tag="WB_2024_PROVISIONAL",
        reference_period_label="2022",
        period_start_date=date(2022, 1, 1),
        period_end_date=date(2022, 12, 31),
        source_record_id="SRC_2022_OLD",
        raw_value_text="3100",
        parsed_original_value=Decimal("3100"),
        original_unit_code="USD_CURR",
        normalized_unit_code="USD_CURR",
        revision_status="Provisional",
        dq_state="PASSED",
    )
    # Latest revised 2022 + 2023 + 2024
    st_22 = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        vintage_tag="WB_2026_REVISED",
        reference_period_label="2022",
        period_start_date=date(2022, 1, 1),
        period_end_date=date(2022, 12, 31),
        source_record_id="SRC_2022_NEW",
        raw_value_text="3250",
        parsed_original_value=Decimal("3250"),
        original_unit_code="USD_CURR",
        normalized_unit_code="USD_CURR",
        revision_status="Revised",
        dq_state="PASSED",
    )
    st_23 = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        vintage_tag="WB_2026_REVISED",
        reference_period_label="2023",
        period_start_date=date(2023, 1, 1),
        period_end_date=date(2023, 12, 31),
        source_record_id="SRC_2023",
        raw_value_text="3500",
        parsed_original_value=Decimal("3500"),
        original_unit_code="USD_CURR",
        normalized_unit_code="USD_CURR",
        revision_status="Revised",
        dq_state="PASSED",
    )
    db_session.add_all([st_old, st_22, st_23])
    db_session.flush()

    now_utc = datetime.now(timezone.utc)
    obs_old = EconomicObservation(
        indicator_id=ind.id, region_id=reg.id, frequency_id=freq.id, methodology_id=meth.id,
        vintage_id=v_old.id, staging_record_id=st_old.id,
        period_start_date=date(2022, 1, 1), period_end_date=date(2022, 12, 31), reference_period_label="2022",
        source_record_id="SRC_2022_OLD", original_value=Decimal("3100"), original_unit_id=u_orig.id,
        normalized_value=Decimal("3100"), normalized_unit_id=u_orig.id, is_missing=False,
        is_latest_for_period=False, data_status="Official_Verified", validation_status="PASSED", retrieved_at=now_utc,
    )
    obs_22 = EconomicObservation(
        indicator_id=ind.id, region_id=reg.id, frequency_id=freq.id, methodology_id=meth.id,
        vintage_id=v_new.id, staging_record_id=st_22.id,
        period_start_date=date(2022, 1, 1), period_end_date=date(2022, 12, 31), reference_period_label="2022",
        source_record_id="SRC_2022_NEW", original_value=Decimal("3250"), original_unit_id=u_orig.id,
        normalized_value=Decimal("3250"), normalized_unit_id=u_orig.id, is_missing=False,
        is_latest_for_period=True, data_status="Official_Verified", validation_status="PASSED", retrieved_at=now_utc,
    )
    obs_23 = EconomicObservation(
        indicator_id=ind.id, region_id=reg.id, frequency_id=freq.id, methodology_id=meth.id,
        vintage_id=v_new.id, staging_record_id=st_23.id,
        period_start_date=date(2023, 1, 1), period_end_date=date(2023, 12, 31), reference_period_label="2023",
        source_record_id="SRC_2023", original_value=Decimal("3500"), original_unit_id=u_orig.id,
        normalized_value=Decimal("3500"), normalized_unit_id=u_orig.id, is_missing=False,
        is_latest_for_period=True, data_status="Official_Verified", validation_status="PASSED", retrieved_at=now_utc,
    )
    db_session.add_all([obs_old, obs_22, obs_23])
    db_session.commit()

    # API evaluate endpoint verifies latest vintage value (3250, not old 3100), tracks revision count = 1 & raw SHA256
    r = client.get("/api/v1/economy/claims/evaluate?q=India's%20nominal%20GDP%20increased&start_year=2022&end_year=2023")
    assert r.status_code == 200
    data = r.json()
    assert data["verification_outcome"] == "SUPPORTED"
    assert float(data["observations_examined"][0]["value"]) == 3250.0
    assert data["observations_examined"][0]["historical_revision_count"] == 1
    assert data["provenance_summary"]["historical_revisions_in_window"] == 1
    assert data["provenance_summary"]["raw_payload_sha256_hashes"] == ["a" * 64]

    # Validation check: start_year > end_year -> 400 CLAIM_RANGE_INVALID; too short q -> 422
    assert client.get("/api/v1/economy/claims/evaluate?q=India%20GDP%20increased&start_year=2025&end_year=2020").status_code == 400
    assert client.get("/api/v1/economy/claims/evaluate?q=abc").status_code == 422
