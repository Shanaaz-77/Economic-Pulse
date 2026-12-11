"""Comprehensive mocked deterministic tests for Phases 5.3-5.7 ETL pipeline on economic_pulse_test."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
import json
import uuid

import httpx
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
from app.db.models.raw_ingestion import IngestionJob, IngestionLog, RawDatasetRecord
from app.db.models.staging_dq import DataValidationResult, StagingObservation
from app.pipelines.base import (
    ConnectorDisabledError,
    ConnectorHTTPError,
    ConnectorIntegrityError,
    FetchRequest,
    RawArchiveWriter,
)
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.pipelines.orchestrator import ConcurrentIngestionJobError, RawIngestionOrchestrator
from app.pipelines.provenance import ProvenanceLineageService
from app.pipelines.staging import RawArchiveReader, StagingCandidate, StagingDataQualityService
from app.pipelines.transformer import CanonicalObservationTransformer
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService


@pytest.fixture(autouse=True)
def reset_etl_tables(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test"), f"Refusing ETL test cleanup outside *_test DB (got {db_name})"

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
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


def _wb_payload(
    *,
    page: int = 1,
    pages: int = 1,
    lastupdated: str = "2026-11-11",
    rows: list[dict],
) -> bytes:
    header = {
        "page": page,
        "pages": pages,
        "per_page": len(rows) or 10,
        "total": len(rows) * pages,
        "sourceid": "2",
        "lastupdated": lastupdated,
    }
    return json.dumps([header, rows]).encode("utf-8")


def test_e2e_worldbank_paginated_etl_archive_conversion_and_8hop_lineage(db_session, tmp_path):
    """Verify full flow: World Bank pagination -> immutable archive -> SHA-256 -> staging -> core -> 8-hop lineage."""
    seen_urls: list[str] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen_urls.append(str(request.url))
        page = int(request.url.params.get("page", "1"))
        if page == 1:
            body = _wb_payload(
                page=1,
                pages=2,
                lastupdated="2026-11-11",
                rows=[
                    {
                        "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                        "country": {"id": "IN", "value": "India"},
                        "countryiso3code": "IND",
                        "date": "2024",
                        "value": 3760813470500.86,
                    },
                    {
                        "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                        "country": {"id": "IN", "value": "India"},
                        "countryiso3code": "IND",
                        "date": "2025",
                        "value": 3956067115771.63,
                    },
                ],
            )
        else:
            # Includes one missing year (2015=None) to prove NULL is never turned into 0
            body = _wb_payload(
                page=2,
                pages=2,
                lastupdated="2026-11-11",
                rows=[
                    {
                        "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                        "country": {"id": "IN", "value": "India"},
                        "countryiso3code": "IND",
                        "date": "2023",
                        "value": 3500906030644.76,
                    },
                    {
                        "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                        "country": {"id": "IN", "value": "India"},
                        "countryiso3code": "IND",
                        "date": "2015",
                        "value": None,
                    },
                ],
            )
        return httpx.Response(200, content=body, headers={"content-type": "application/json"})

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        pipeline = EndToEndEtlPipeline(
            archive_root=tmp_path,
            http_client=client,
            sleeper=lambda _s: None,
        )
        res = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(
                endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.CD"},
                query_params={"per_page": 2},
                max_pages=5,
            ),
            target_period_hint="IND:NY.GDP.MKTP.CD:test",
        )

    assert len(seen_urls) == 2
    assert res.ingestion.status == "completed"
    assert res.ingestion.pages_fetched == 2
    assert res.ingestion.raw_records_inserted == 2
    assert len(res.ingestion.archive_uris) == 2

    # Archive layout: WORLDBANK/WB_WDI_GLOBAL_BENCHMARKS/YYYY-MM-DD/<prefix>_<filename> + .meta.json
    for rel_uri in res.ingestion.archive_uris:
        art = tmp_path / rel_uri
        sidecar = art.with_name(f"{art.name}.meta.json")
        assert art.exists()
        assert sidecar.exists()

    assert res.staging is not None
    assert res.staging.staged_count == 4
    assert res.staging.passed_count == 4
    assert res.staging.missing_preserved_count == 1

    assert res.transformation is not None
    assert res.transformation.inserted_count == 4
    assert res.transformation.missing_values_promoted_count == 1

    # Verify normalized unit conversion USD_CURR -> USD_BN_CURR AND NULL preservation for missing
    obs_rows = db_session.execute(select(EconomicObservation)).scalars().all()
    obs_by_label = {o.reference_period_label: o for o in obs_rows}
    assert obs_by_label["2025"].original_value == Decimal("3956067115771.63000000")
    assert obs_by_label["2025"].normalized_value == Decimal("3956.06711577")
    assert obs_by_label["2015"].is_missing is True
    assert obs_by_label["2015"].original_value is None
    assert obs_by_label["2015"].normalized_value is None

    # Verify complete 8-hop lineage trace + live SHA-256 disk & sidecar verification
    assert res.sample_lineage is not None
    lin = res.sample_lineage
    assert lin.institution_code == "WORLDBANK"
    assert lin.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS"
    assert lin.archive_checksum_verified is True
    assert lin.sidecar_metadata_verified is True
    assert lin.vintage_tag == "WB_2026-11-11"
    assert lin.publication_date == "2026-11-11"
    assert lin.staging_dq_state == "PASSED"
    assert len(lin.validation_results) >= 1


def test_retry_timeout_failure_recovery_and_secret_redaction(db_session, tmp_path, monkeypatch):
    """Verify retries/timeouts on transient 503, safe failed-job rollback, and API key redaction."""
    monkeypatch.setenv("OGD_DATA_GOV_API_KEY", "SUPER_SECRET_OGD_KEY_999")
    sleep_delays: list[float] = []
    attempts = {"count": 0}

    def retry_handler(_request: httpx.Request) -> httpx.Response:
        attempts["count"] += 1
        if attempts["count"] == 1:
            raise httpx.ReadTimeout("Timed out waiting on upstream")
        if attempts["count"] == 2:
            return httpx.Response(503, content=b"Service Unavailable")
        return httpx.Response(
            200,
            content=json.dumps({"records": [{"state": "Andhra Pradesh", "aqi": "42"}], "total": 1}).encode(),
            headers={"content-type": "application/json"},
        )

    with httpx.Client(transport=httpx.MockTransport(retry_handler)) as client:
        orch = RawIngestionOrchestrator(
            archive_writer=RawArchiveWriter(tmp_path),
            http_client=client,
            sleeper=sleep_delays.append,
        )
        res = orch.ingest_dataset(
            db_session,
            dataset_code="CPCB_CAAQM_AIR_QUALITY",
            request=FetchRequest(query_params={"limit": 10}, max_pages=1),
            target_period_hint="cpcb_retry_ok",
        )

    assert attempts["count"] == 3
    assert any(abs(d - 1.0) < 0.01 for d in sleep_delays)
    assert any(abs(d - 2.0) < 0.01 for d in sleep_delays)
    assert len(sleep_delays) >= 2
    assert res.raw_records_inserted == 1

    # Check redacted URL in DB and archive sidecar
    raw_rec = db_session.execute(
        select(RawDatasetRecord).where(RawDatasetRecord.id == res.raw_record_ids[0])
    ).scalar_one()
    assert "SUPER_SECRET_OGD_KEY_999" not in raw_rec.source_url
    assert "api-key=%5BREDACTED%5D" in raw_rec.source_url or "[REDACTED]" in raw_rec.source_url

    # Now test permanent failure recovery: HTTP 404 records failed IngestionJob + redacted ERROR log
    def fail_handler(_request: httpx.Request) -> httpx.Response:
        return httpx.Response(404, content=b"Not Found SUPER_SECRET_OGD_KEY_999")

    with httpx.Client(transport=httpx.MockTransport(fail_handler)) as client:
        orch_fail = RawIngestionOrchestrator(
            archive_writer=RawArchiveWriter(tmp_path),
            http_client=client,
            sleeper=lambda _s: None,
        )
        with pytest.raises(ConnectorHTTPError):
            orch_fail.ingest_dataset(
                db_session,
                dataset_code="CPCB_CAAQM_AIR_QUALITY",
                target_period_hint="cpcb_fail_404",
            )

    failed_job = db_session.execute(
        select(IngestionJob).where(IngestionJob.target_period_hint == "cpcb_fail_404")
    ).scalar_one()
    assert failed_job.status == "failed"
    assert failed_job.finished_at is not None
    assert "SUPER_SECRET_OGD_KEY_999" not in (failed_job.error_summary or "")

    err_logs = db_session.execute(
        select(IngestionLog).where(
            IngestionLog.job_id == failed_job.id,
            IngestionLog.level == "ERROR",
        )
    ).scalars().all()
    assert len(err_logs) == 1
    assert "SUPER_SECRET_OGD_KEY_999" not in err_logs[0].message


def test_duplicate_ingestion_concurrent_lock_and_restricted_block(db_session, tmp_path):
    """Verify idempotency deduplication, SHA-256 dedup, concurrent job rejection, and NSE/BSE block."""
    payload = _wb_payload(
        rows=[
            {
                "indicator": {"id": "SP.POP.TOTL", "value": "Population, total"},
                "country": {"id": "IND", "value": "India"},
                "countryiso3code": "IND",
                "date": "2024",
                "value": 1450935791,
            }
        ]
    )

    with httpx.Client(
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(200, content=payload, headers={"content-type": "application/json"})
        )
    ) as client:
        orch = RawIngestionOrchestrator(
            archive_writer=RawArchiveWriter(tmp_path),
            http_client=client,
            sleeper=lambda _s: None,
        )
        req = FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "SP.POP.TOTL"})
        first = orch.ingest_dataset(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=req,
            target_period_hint="pop_2024",
        )
        assert first.raw_records_inserted == 1

        # Exact idempotency replay is skipped cleanly without hitting API
        second = orch.ingest_dataset(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=req,
            target_period_hint="pop_2024",
        )
        assert second.skipped_duplicate is True
        assert second.job_id == first.job_id

        # Forced new job with identical payload detects identical SHA-256 without duplicating RawDatasetRecord
        third = orch.ingest_dataset(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=req,
            target_period_hint="pop_2024",
            force_new_job=True,
        )
        assert third.raw_records_inserted == 0
        assert third.raw_records_deduplicated == 1
        assert third.skipped_duplicate is True

    # Concurrent active job lock check
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()
    db_session.add(
        IngestionJob(
            dataset_id=wb_ds.id,
            trigger_type="scheduled",
            idempotency_key=f"lock_{uuid.uuid4().hex}",
            target_period_hint="active_lock_period",
            status="running",
            attempt_count=1,
        )
    )
    db_session.commit()

    with pytest.raises(ConcurrentIngestionJobError):
        orch.ingest_dataset(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "SP.POP.TOTL"}),
            target_period_hint="active_lock_period",
        )

    # NSE/BSE restricted feeds remain hard blocked
    for code in ("NSE_EQUITY_INDICES_BHAVCOPY", "BSE_SENSEX_ARCHIVES"):
        with pytest.raises(ConnectorDisabledError):
            orch.ingest_dataset(db_session, dataset_code=code)


def test_sha256_tamper_detection_and_csv_staging_parsing(db_session, tmp_path):
    """Verify SHA-256 tamper detection on raw files and clean CSV staging + NULL preservation."""
    csv_body = (
        "indicator_code,region_code,freq_code,methodology_code,vintage_tag,source_record_id,"
        "period_start_date,period_end_date,reference_period_label,value,original_unit_code,"
        "normalized_unit_code,revision_status,publication_date\n"
        "WB_INFLATION_CPI_PCT,IND,A,WB_WDI_CPI_INFLATION_YOY,CSV_V1,row1,2023-01-01,2023-12-31,2023,5.65,PCT_YOY,PCT_YOY,Actual,2024-05-01\n"
        "WB_INFLATION_CPI_PCT,IND,A,WB_WDI_CPI_INFLATION_YOY,CSV_V1,row2,2024-01-01,2024-12-31,2024,N.A.,PCT_YOY,PCT_YOY,Actual,2025-05-01\n"
    ).encode("utf-8")

    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()

    writer = RawArchiveWriter(tmp_path)
    from app.pipelines.base import RetrievedPage, compute_sha256

    real_sha = compute_sha256(csv_body)
    page = RetrievedPage(
        page_number=1,
        source_url="https://api.worldbank.org/v2/sample.csv",
        http_status=200,
        mime_type="text/csv",
        original_filename="sample_cpi.csv",
        payload_bytes=csv_body,
        sha256=real_sha,
        retrieved_at=datetime.now(timezone.utc),
    )
    art = writer.write_artifact(
        institution_code="WORLDBANK",
        dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
        page=page,
    )

    job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="manual_admin",
        idempotency_key=f"csv_{uuid.uuid4().hex}",
        status="running",
        attempt_count=1,
    )
    db_session.add(job)
    db_session.flush()

    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=wb_ds.id,
        source_url="https://api.worldbank.org/v2/sample.csv",
        source_record_id="csv_sample",
        http_status=200,
        content_type="text/csv",
        payload_sha256=real_sha,
        raw_blob_uri=art.relative_uri,
        retrieved_at=page.retrieved_at,
    )
    db_session.add(raw_rec)
    db_session.commit()

    # Stage untampered CSV
    dq_svc = StagingDataQualityService(archive_reader=RawArchiveReader(tmp_path))
    report = dq_svc.stage_and_validate_job(db_session, job_id=job.id)
    assert report.staged_count == 2
    assert report.passed_count == 2
    assert report.missing_preserved_count == 1

    # Tamper archived file -> reader & provenance verify_archive_checksum must detect corruption
    art.artifact_path.write_bytes(csv_body + b"\nTAMPERED")
    with pytest.raises(ConnectorIntegrityError, match="SHA-256 mismatch"):
        RawArchiveReader(tmp_path).read_verified_bytes(raw_rec)

    trn = CanonicalObservationTransformer().promote_job_observations(db_session, job_id=job.id)
    assert trn.inserted_count == 2
    trace = ProvenanceLineageService(archive_root=tmp_path).trace_observation(
        db_session, observation_id=trn.observation_ids[0], verify_archive_checksum=True
    )
    assert trace.archive_checksum_verified is False


def test_dq_categories_base_year_isolation_and_outlier_shock_workflow(db_session, tmp_path):
    """Test all DQ validation categories, base-year block, and outlier quarantine -> admin approval."""
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()

    # Register an unconvertible unit sharing currency_usd_current family to test normalized_value=None
    unconv_unit = UnitAndCurrency(
        unit_code="USD_MILLION_UNMAPPED",
        display_symbol="US$ Mn",
        dimension_family="currency_usd_current",
        canonical_unit_code="USD_MILLION_UNMAPPED",
        scale_to_canonical=Decimal("1.0"),
    )
    db_session.add(unconv_unit)
    db_session.flush()

    job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="backfill",
        idempotency_key=f"dq_matrix_{uuid.uuid4().hex}",
        status="running",
        attempt_count=1,
    )
    db_session.add(job)
    db_session.flush()

    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=wb_ds.id,
        source_url="https://api.worldbank.org/v2/synthetic-dq-test",
        source_record_id="dq_batch_1",
        http_status=200,
        content_type="application/json",
        payload_sha256="a" * 64,
        raw_payload_json={"meta": {}, "records": []},
        retrieved_at=datetime.now(timezone.utc),
    )
    db_session.add(raw_rec)
    db_session.flush()

    # 6 normal baseline GDP growth points + 1 extreme shock (-23.9) + several invalid DQ error cases
    candidates = [
        StagingCandidate(
            raw_record_id=raw_rec.id,
            indicator_code="WB_GDP_GROWTH_PCT",
            region_code="IND",
            freq_code="A",
            methodology_code="WB_WDI_GDP_GROWTH_2015",
            vintage_tag="DQ_V1",
            source_record_id=f"normal_{yr}",
            period_start_date=date(yr, 1, 1),
            period_end_date=date(yr, 12, 31),
            reference_period_label=str(yr),
            raw_value_text=val,
            original_unit_code="PCT_YOY",
            normalized_unit_code="PCT_YOY",
            revision_status="Actual",
        )
        for yr, val in [
            (2016, "8.26"),
            (2017, "6.80"),
            (2018, "6.45"),
            (2019, "3.87"),
            (2021, "9.05"),
            (2022, "7.00"),
        ]
    ]
    candidates.extend(
        [
            # Genuine extreme contraction (-23.9%): flagged by MAD outlier check, NOT auto-rejected
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_GROWTH_PCT",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_GROWTH_2015",
                vintage_tag="DQ_V1",
                source_record_id="shock_2020",
                period_start_date=date(2020, 1, 1),
                period_end_date=date(2020, 12, 31),
                reference_period_label="2020",
                raw_value_text="-23.9",
                original_unit_code="PCT_YOY",
                normalized_unit_code="PCT_YOY",
                revision_status="Actual",
            ),
            # Type error: invalid number literal
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_GROWTH_PCT",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_GROWTH_2015",
                vintage_tag="DQ_V1",
                source_record_id="bad_type",
                period_start_date=date(2015, 1, 1),
                period_end_date=date(2015, 12, 31),
                reference_period_label="2015",
                raw_value_text="NOT_A_NUMBER",
                original_unit_code="PCT_YOY",
                normalized_unit_code="PCT_YOY",
                revision_status="Actual",
            ),
            # Base-year incompatibility: source declares 2011-12 base under 2015 methodology
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_CONSTANT_2015_USD",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_CONST_2015",
                vintage_tag="DQ_V1",
                source_record_id="base_year_mismatch",
                period_start_date=date(2023, 1, 1),
                period_end_date=date(2023, 12, 31),
                reference_period_label="2023",
                raw_value_text="3100000000000",
                original_unit_code="USD_CONST_2015",
                normalized_unit_code="USD_BN_CONST_2015",
                revision_status="Actual",
                declared_base_year="2011-12",
            ),
            # Unit dimension mismatch (INR_CRORE into USD indicator)
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_CURRENT_USD",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_CURRENT_USD",
                vintage_tag="DQ_V1",
                source_record_id="unit_mismatch",
                period_start_date=date(2023, 1, 1),
                period_end_date=date(2023, 12, 31),
                reference_period_label="2023",
                raw_value_text="29500000",
                original_unit_code="INR_CRORE",
                normalized_unit_code="USD_BN_CURR",
                revision_status="Actual",
            ),
            # Unknown region & negative physical population
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_POPULATION_TOTAL",
                region_code="INVALID_REG",
                freq_code="A",
                methodology_code="WB_WDI_POPULATION_MIDYEAR",
                vintage_tag="DQ_V1",
                source_record_id="bad_geo_neg_pop",
                period_start_date=date(2023, 1, 1),
                period_end_date=date(2023, 12, 31),
                reference_period_label="2023",
                raw_value_text="-500",
                original_unit_code="PERSONS",
                normalized_unit_code="PERSONS",
                revision_status="Actual",
            ),
            # Duplicate of 2016 normal point in same batch
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_GROWTH_PCT",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_GROWTH_2015",
                vintage_tag="DQ_V1",
                source_record_id="dup_2016",
                period_start_date=date(2016, 1, 1),
                period_end_date=date(2016, 12, 31),
                reference_period_label="2016",
                raw_value_text="8.26",
                original_unit_code="PCT_YOY",
                normalized_unit_code="PCT_YOY",
                revision_status="Actual",
            ),
            # Same-family unit without direct conversion to USD_BN_CURR -> normalized_value stays NULL!
            StagingCandidate(
                raw_record_id=raw_rec.id,
                indicator_code="WB_GDP_CURRENT_USD",
                region_code="IND",
                freq_code="A",
                methodology_code="WB_WDI_GDP_CURRENT_USD",
                vintage_tag="DQ_V1",
                source_record_id="unconverted_unit_valid",
                period_start_date=date(2022, 1, 1),
                period_end_date=date(2022, 12, 31),
                reference_period_label="2022",
                raw_value_text="3385090",
                original_unit_code="USD_MILLION_UNMAPPED",
                normalized_unit_code="USD_BN_CURR",
                revision_status="Actual",
            ),
        ]
    )

    dq_svc = StagingDataQualityService(archive_reader=RawArchiveReader(tmp_path))
    rep = dq_svc.stage_and_validate_job(
        db_session,
        job_id=job.id,
        extra_candidates=candidates,
    )
    assert rep.passed_count == 7  # 6 normal + 1 unconverted_unit_valid
    assert rep.quarantined_count == 6  # 1 shock outlier + 5 invalid ERROR rows
    assert rep.outlier_flagged_count == 1
    assert rep.job_status == "partial_quarantined"

    rule_codes = {
        r.rule_code
        for r in db_session.execute(
            select(DataValidationResult).where(DataValidationResult.job_id == job.id)
        )
        .scalars()
        .all()
    }
    assert {
        "DQ_STATISTICAL_OUTLIER",
        "DQ_VALUE_TYPE",
        "DQ_BASE_YEAR_INCOMPATIBILITY",
        "DQ_INVALID_UNIT",
        "DQ_GEOGRAPHIC_INCONSISTENCY",
        "DQ_IMPOSSIBLE_VALUE",
        "DQ_DUPLICATE_RECORD",
    }.issubset(rule_codes)

    # First promotion: ONLY PASSED rows enter core (none of quarantined/outlier enter yet)
    trn1 = CanonicalObservationTransformer().promote_job_observations(db_session, job_id=job.id)
    assert trn1.inserted_count == 7

    # Check USD_MILLION_UNMAPPED left normalized_value=None cleanly
    unconv_obs = db_session.execute(
        select(EconomicObservation).where(EconomicObservation.source_record_id == "unconverted_unit_valid")
    ).scalar_one()
    assert unconv_obs.original_value == Decimal("3385090.00000000")
    assert unconv_obs.normalized_value is None

    # Now reviewer verifies the -23.9% shock -> CONFIRMED_VALID_SHOCK promotes as PASSED_OUTLIER_VERIFIED
    outlier_res = db_session.execute(
        select(DataValidationResult).where(
            DataValidationResult.job_id == job.id,
            DataValidationResult.outcome == "OUTLIER_FLAGGED",
        )
    ).scalar_one()
    assert outlier_res.severity == "WARNING"
    dq_svc.review_outlier_validation(
        db_session,
        validation_result_id=outlier_res.id,
        decision="CONFIRMED_VALID_SHOCK",
    )

    trn2 = CanonicalObservationTransformer().promote_job_observations(db_session, job_id=job.id)
    assert trn2.inserted_count == 1
    assert trn2.skipped_existing_count == 7

    shock_obs = db_session.execute(
        select(EconomicObservation).where(EconomicObservation.source_record_id == "shock_2020")
    ).scalar_one()
    assert shock_obs.is_outlier_flagged is True
    assert shock_obs.validation_status == "PASSED_OUTLIER_VERIFIED"
    assert shock_obs.original_value == Decimal("-23.90000000")


def test_historical_vintage_preservation_and_base_year_series_separation(db_session, tmp_path):
    """Verify historical revisions preserve old vintages AND current vs constant-2015 GDP stay separated."""
    payload_v1 = _wb_payload(
        lastupdated="2026-03-31",
        rows=[
            {
                "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                "country": {"id": "IND", "value": "India"},
                "countryiso3code": "IND",
                "date": "2024",
                "value": 3730000000000.00,
            }
        ],
    )
    payload_v2 = _wb_payload(
        lastupdated="2026-11-11",
        rows=[
            {
                "indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"},
                "country": {"id": "IND", "value": "India"},
                "countryiso3code": "IND",
                "date": "2024",
                "value": 3760813470500.86,
            }
        ],
    )
    payload_const = _wb_payload(
        lastupdated="2026-11-11",
        rows=[
            {
                "indicator": {"id": "NY.GDP.MKTP.KD", "value": "GDP (constant 2015 US$)"},
                "country": {"id": "IND", "value": "India"},
                "countryiso3code": "IND",
                "date": "2024",
                "value": 3290000000000.00,
            }
        ],
    )

    responses = [payload_v1, payload_v2, payload_const]
    idx = {"i": 0}

    def seq_handler(_req: httpx.Request) -> httpx.Response:
        body = responses[idx["i"]]
        idx["i"] += 1
        return httpx.Response(200, content=body, headers={"content-type": "application/json"})

    with httpx.Client(transport=httpx.MockTransport(seq_handler)) as client:
        pipeline = EndToEndEtlPipeline(archive_root=tmp_path, http_client=client, sleeper=lambda _s: None)
        r1 = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.CD"}),
            target_period_hint="rev_v1",
        )
        r2 = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.CD"}),
            target_period_hint="rev_v2",
        )
        r3 = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.KD"}),
            target_period_hint="const_2015",
        )

    assert r1.transformation and r1.transformation.inserted_count == 1
    assert r2.transformation and r2.transformation.inserted_count == 1
    assert r2.transformation.revisions_superseded_count == 1
    assert r3.transformation and r3.transformation.inserted_count == 1

    history = ProvenanceLineageService.get_revision_history(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        period_start_date=date(2024, 1, 1),
        methodology_code="WB_WDI_GDP_CURRENT_USD",
    )
    assert len(history) == 2
    assert history[0]["vintage_tag"] == "WB_2026-03-31"
    assert history[0]["is_latest_for_period"] is False
    assert history[0]["original_value"] == "3730000000000.00000000"
    assert history[1]["vintage_tag"] == "WB_2026-11-11"
    assert history[1]["is_latest_for_period"] is True
    assert history[1]["supersedes_vintage_id"] == history[0]["vintage_id"]

    # Constant 2015 GDP remains strictly separated under its own indicator + base-year='2015'
    assert r3.sample_lineage is not None
    assert r3.sample_lineage.base_year == "2015"
    assert r3.sample_lineage.price_basis == "constant"
