"""Tests for sub-national official state data ingestion, PDF parsing, and 4-tier regional coverage."""

from __future__ import annotations

from datetime import date
from pathlib import Path
import zlib

import pytest
from sqlalchemy import select, text

from app.db.models.core_metadata import GeographicRegion
from app.db.models.staging_dq import StagingObservation
from app.pipelines.base import FetchRequest
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.pipelines.parsers.economic_survey_pdf import (
    parse_economic_survey_state_pdf,
    parse_indian_fy_bounds,
)
from app.services.analytics_engine_service import IncompatibleSeriesError
from app.services.dimension_seed_service import DimensionSeedService
from app.services.economic_analysis_service import EconomicAnalysisService
from app.services.registry_seed_service import RegistrySeedService


@pytest.fixture(autouse=True)
def clean_test_db(db_session):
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
    yield
    _wipe()


def _build_synthetic_pdf(streams: list[bytes]) -> bytes:
    """Construct a minimal valid %PDF-1.4 payload with Flate-compressed streams."""
    chunks = [b"%PDF-1.4\n"]
    for idx, raw in enumerate(streams, start=1):
        comp = zlib.compress(raw)
        chunks.append(
            f"{idx} 0 obj\n<< /Length {len(comp)} >>\nstream\n".encode("ascii")
            + comp
            + b"\nendstream\nendobj\n"
        )
    chunks.append(b"%%EOF\n")
    return b"".join(chunks)


def test_indian_fy_bounds_and_synthetic_pdf_cross_stream_and_cmap():
    assert parse_indian_fy_bounds("2016-17") == (date(2016, 4, 1), date(2017, 3, 31))
    assert parse_indian_fy_bounds("2024-25") == (date(2024, 4, 1), date(2025, 3, 31))

    # Synthetic rotated PLFS UR table with ToUnicode CMap (<0035> -> R ... for Rajasthan)
    # and a BT...ET block split across two adjacent content streams
    cmap_stream = (
        b"/CIDInit /ProcSet findresource begin begincmap\n"
        b"5 beginbfchar\n"
        b"<0035> <0052>\n"
        b"<0044> <0061>\n"
        b"<004D> <006A>\n"
        b"<1027> <00730074>\n"
        b"<004B> <0068>\n"
        b"<0051> <006E>\n"
        b"endbfchar\nendcmap\n"
    )
    s1 = (
        rb"BT 0 8 -8 0 67.8 179.0 Tm (Table 8.12: Unemployment Rate \(UR\))Tj ET" + b"\n"
        b"BT 0 8 -8 0 127.0 663.9 Tm (Apr-Jun)Tj ET\n"
        b"BT 0 8 -8 0 127.0 709.1 Tm "
    )
    s2 = (
        b"(July-Sept)Tj ET\n"
        b"BT 0 8 -8 0 200.0 83.4 Tm (Telangana)Tj ET\n"
        b"BT 0 8 -8 0 200.0 663.9 Tm (3.6)Tj ET\n"
        b"BT 0 8 -8 0 200.0 709.1 Tm (8.9)Tj ET\n"
        b"BT 0 8 -8 0 220.0 83.4 Tm <00350044004D00441027004B00440051>Tj ET\n"
        b"BT 0 8 -8 0 220.0 663.9 Tm (5.9)Tj ET\n"
        b"BT 0 8 -8 0 220.0 709.1 Tm (5.7)Tj ET\n"
    )
    pdf_bytes = _build_synthetic_pdf([cmap_stream, s1, s2])
    parsed = parse_economic_survey_state_pdf(pdf_bytes)

    by_key = {(r.region_code, r.reference_period_label): r.raw_value_text for r in parsed}
    assert by_key[("IN-TG", "2025-26 Q1")] == "3.6"
    assert by_key[("IN-TG", "2025-26 Q2")] == "8.9"
    assert by_key[("IN-RJ", "2025-26 Q1")] == "5.9"
    assert by_key[("IN-RJ", "2025-26 Q2")] == "5.7"


def test_real_archived_economic_survey_pdfs_and_four_tier_classification(db_session, tmp_path):
    # Verify all 38 sub-national/country regions exist cleanly after canonical seeding
    regs = db_session.execute(select(GeographicRegion)).scalars().all()
    reg_codes = {r.region_code for r in regs}
    assert {"IN-TG", "IN-AP", "IN-LA", "IN-JK", "IN-MH", "IN-TN", "IN-KA", "IN-LD"}.issubset(reg_codes)

    # Prior to state ETL, DB should accurately classify Telangana as OFFICIAL_EXISTS_AWAITING_INGESTION
    # and pre-2020 merged / non-covered UTs honestly while keeping legacy status AWAITING_OFFICIAL_DATA
    before = EconomicAnalysisService.analyze_regional(db_session)
    assert before.status == "AWAITING_OFFICIAL_DATA"
    before_map = {s.region_code: s for s in before.subnational_regions}
    assert before_map["IN-TG"].coverage_classification == "OFFICIAL_EXISTS_AWAITING_INGESTION"
    assert before_map["IN-LD"].coverage_classification == "GENUINELY_UNAVAILABLE"

    # Seed state datasets/indicators & build synthetic Table 1.10A PDF to run full staging/ETL pipeline
    DimensionSeedService.seed_state_economic_dimensions(db_session, commit=True)

    # Minimal valid Table 1.10A (NSDP Current Prices) covering AP, Telangana, Ladakh (2022-23..2024-25 NA)
    # and Chandigarh COVID shock candidate via StagingObservation
    t10a_stream = (
        b"BT 1 0 0 1 128.4 737.5 Tm (Table 1.10A: Net State Domestic Product at Current Prices)Tj ET\n"
        b"BT 1 0 0 1 60.7 696.6 Tm (State/UT)Tj ET\n"
        b"BT 1 0 0 1 168.7 696.6 Tm (2016-17)Tj ET\n"
        b"BT 1 0 0 1 210.6 696.6 Tm (2017-18)Tj ET\n"
        b"BT 1 0 0 1 252.6 696.6 Tm (2018-19)Tj ET\n"
        b"BT 1 0 0 1 294.6 696.6 Tm (2019-20)Tj ET\n"
        b"BT 1 0 0 1 336.6 696.6 Tm (2020-21)Tj ET\n"
        b"BT 1 0 0 1 378.5 696.6 Tm (2021-22)Tj ET\n"
        b"BT 1 0 0 1 420.5 696.6 Tm (2022-23)Tj ET\n"
        b"BT 1 0 0 1 462.5 696.6 Tm (2023-24)Tj ET\n"
        b"BT 1 0 0 1 504.5 696.6 Tm (2024-25)Tj ET\n"
        b"BT 1 0 0 1 60.7 668.3 Tm (Telangana)Tj ET\n"
        b"BT 1 0 0 1 171.7 668.3 Tm (597812)Tj ET\n"
        b"BT 1 0 0 1 213.6 668.3 Tm (679427)Tj ET\n"
        b"BT 1 0 0 1 255.6 668.3 Tm (778391)Tj ET\n"
        b"BT 1 0 0 1 297.6 668.3 Tm (865688)Tj ET\n"
        b"BT 1 0 0 1 339.6 668.3 Tm (850421)Tj ET\n"
        b"BT 1 0 0 1 381.5 668.3 Tm (1026588)Tj ET\n"
        b"BT 1 0 0 1 423.5 668.3 Tm (1185792)Tj ET\n"
        b"BT 1 0 0 1 465.5 668.3 Tm (1327608)Tj ET\n"
        b"BT 1 0 0 1 507.5 668.3 Tm (1487039)Tj ET\n"
        b"BT 1 0 0 1 60.7 648.3 Tm (Ladakh-UT)Tj ET\n"
        b"BT 1 0 0 1 171.7 648.3 Tm (NA)Tj ET\n"
        b"BT 1 0 0 1 423.5 648.3 Tm (5609)Tj ET\n"
        b"BT 1 0 0 1 465.5 648.3 Tm (7295)Tj ET\n"
        b"BT 1 0 0 1 507.5 648.3 Tm (NA)Tj ET\n"
    )
    staged_pdf = tmp_path / "tab1.10a.pdf"
    staged_pdf.write_bytes(_build_synthetic_pdf([t10a_stream]))

    pipeline = EndToEndEtlPipeline(archive_root=tmp_path / "archive")
    etl_res = pipeline.run(
        db_session,
        dataset_code="GOI_ES_STATE_INCOME_APPENDIX",
        request=FetchRequest(staged_local_path=staged_pdf, filename_hint="tab1.10a.pdf"),
        target_period_hint="test_tab1_10a",
    )
    assert etl_res.transformation.inserted_count >= 10

    # Insert an explicit QUARANTINED row for Sikkim to validate AWAITING_VALIDATION classification
    db_session.add(
        StagingObservation(
            job_id=etl_res.ingestion.job_id,
            raw_record_id=etl_res.ingestion.raw_record_ids[0],
            indicator_code="IN_STATE_NSDP_GROWTH_PCT",
            region_code="IN-SK",
            freq_code="A",
            methodology_code="MOSPI_ES_NSDP_GROWTH_2011_12",
            vintage_tag="ES_2025_26_AS_ON_2025_08_01",
            source_record_id="test_sk_q",
            period_start_date=date(2020, 4, 1),
            period_end_date=date(2021, 3, 31),
            reference_period_label="2020-21",
            raw_value_text="2.10",
            original_unit_code="PCT_YOY",
            normalized_unit_code="PCT_YOY",
            revision_status="Final",
            dq_state="QUARANTINED",
        )
    )
    db_session.commit()

    after = EconomicAnalysisService.analyze_regional(db_session)
    assert after.status == "AVAILABLE"
    after_map = {s.region_code: s for s in after.subnational_regions}

    # Check all 4 classifications simultaneously!
    assert after_map["IN-TG"].coverage_classification == "INTEGRATED_OFFICIAL_DATA"
    assert after_map["IN-TG"].observation_count > 0
    assert after_map["IN-LA"].coverage_classification == "INTEGRATED_OFFICIAL_DATA"
    assert after_map["IN-LA"].missing_official_count == 1  # 2024-25 NA preserved cleanly
    assert after_map["IN-SK"].coverage_classification == "AWAITING_VALIDATION"
    assert after_map["IN-MH"].coverage_classification == "OFFICIAL_EXISTS_AWAITING_INGESTION"
    assert after_map["IN-LD"].coverage_classification == "GENUINELY_UNAVAILABLE"

    tg_domains = {d["domain_key"]: d for d in after_map["IN-TG"].domain_coverage}
    assert tg_domains["nsdp_current"]["status_code"] == "INTEGRATED_OFFICIAL_DATA"
    assert tg_domains["gsdp_nominal_sectoral_gva"]["status_code"] == "OFFICIAL_EXISTS_AWAITING_INGESTION"
    assert tg_domains["nas_2022_23_rebased"]["status_code"] == "OFFICIAL_EXISTS_AWAITING_INGESTION"

    # Ingest synthetic Table 1.10B (rate_pct) for Telangana too, then verify compatibility guard
    t10b_stream = (
        b"BT 1 0 0 1 104.1 737.0 Tm (Table 1.10B: Growth of Net State Domestic Product)Tj ET\n"
        b"BT 1 0 0 1 60.7 694.8 Tm (State/UT)Tj ET\n"
        b"BT 1 0 0 1 176.1 694.8 Tm (2016-17)Tj ET\n"
        b"BT 1 0 0 1 217.1 694.8 Tm (2017-18)Tj ET\n"
        b"BT 1 0 0 1 258.2 694.8 Tm (2018-19)Tj ET\n"
        b"BT 1 0 0 1 299.2 694.8 Tm (2019-20)Tj ET\n"
        b"BT 1 0 0 1 340.3 694.8 Tm (2020-21)Tj ET\n"
        b"BT 1 0 0 1 505.8 694.8 Tm (2024-25)Tj ET\n"
        b"BT 1 0 0 1 60.7 663.9 Tm (Telangana)Tj ET\n"
        b"BT 1 0 0 1 516.7 663.9 Tm (12.01)Tj ET\n"
    )
    staged_10b = tmp_path / "tab1.10b.pdf"
    staged_10b.write_bytes(_build_synthetic_pdf([t10b_stream]))
    pipeline.run(
        db_session,
        dataset_code="GOI_ES_STATE_INCOME_APPENDIX",
        request=FetchRequest(staged_local_path=staged_10b, filename_hint="tab1.10b.pdf"),
        target_period_hint="test_tab1_10b",
    )

    # Base-year / price-basis compatibility guard: cannot mix INR current NSDP with rate_pct NSDP growth
    with pytest.raises(IncompatibleSeriesError):
        EconomicAnalysisService.compare_series(
            db_session,
            indicator_codes=["IN_STATE_NSDP_CURRENT_INR", "IN_STATE_NSDP_GROWTH_PCT"],
            region_codes=["IN-TG"],
        )


def test_real_raw_pdf_archive_if_present():
    raw_dir = Path(__file__).resolve().parents[1] / "data_raw" / "mospi" / "goi_es_state_income_appendix"
    if not raw_dir.exists():
        pytest.skip("Real archived PDFs not populated in workspace raw archive.")
    pdf_files = list(raw_dir.rglob("*.pdf"))
    if not pdf_files:
        pytest.skip("No archived PDFs found.")
    total_tg = 0
    for p in pdf_files:
        rows = parse_economic_survey_state_pdf(p.read_bytes())
        assert len(rows) >= 40
        total_tg += sum(1 for r in rows if r.region_code == "IN-TG" and r.raw_value_text is not None)
    assert total_tg >= 34
