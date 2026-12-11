"""Phase 6.2 unit and DB integration tests for EconomicAnalyticsEngine."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
import uuid

import pytest
from sqlalchemy import select, text

from app.db.models.analytics_layer import AnalyticsIndicatorSnapshot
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
from app.services.analytics_engine_service import EconomicAnalyticsEngine
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService


@pytest.fixture(autouse=True)
def reset_core_tables(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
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


def _insert_obs_series(
    db_session,
    *,
    indicator_code: str,
    region_code: str,
    freq_code: str,
    methodology_code: str,
    unit_code: str,
    norm_unit_code: str,
    points: list[tuple[date, date, str, Optional[Decimal], Optional[Decimal]]],
    vintage_tag: str = "TEST_V1",
    is_ytd: bool = False,
):
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()
    ind = db_session.execute(
        select(EconomicIndicator).where(EconomicIndicator.indicator_code == indicator_code)
    ).scalar_one()
    reg = db_session.execute(
        select(GeographicRegion).where(GeographicRegion.region_code == region_code)
    ).scalar_one()
    freq = db_session.execute(
        select(FrequencyDefinition).where(FrequencyDefinition.freq_code == freq_code)
    ).scalar_one()
    meth = db_session.execute(
        select(MethodologyVersion).where(MethodologyVersion.methodology_code == methodology_code)
    ).scalar_one()
    orig_u = db_session.execute(
        select(UnitAndCurrency).where(UnitAndCurrency.unit_code == unit_code)
    ).scalar_one()
    norm_u = db_session.execute(
        select(UnitAndCurrency).where(UnitAndCurrency.unit_code == norm_unit_code)
    ).scalar_one()

    vin = db_session.execute(
        select(DataVintage).where(DataVintage.dataset_id == wb_ds.id, DataVintage.vintage_tag == vintage_tag)
    ).scalar_one_or_none()
    if vin is None:
        vin = DataVintage(
            dataset_id=wb_ds.id,
            vintage_date=date(2026, 11, 11),
            revision_status="Actual",
            vintage_tag=vintage_tag,
        )
        db_session.add(vin)
        db_session.flush()

    job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="backfill",
        idempotency_key=f"a_job_{uuid.uuid4().hex}",
        status="completed",
        attempt_count=1,
    )
    db_session.add(job)
    db_session.flush()
    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=wb_ds.id,
        source_url="https://api.worldbank.org/v2/test",
        source_record_id=f"raw_{uuid.uuid4().hex[:8]}",
        http_status=200,
        content_type="application/json",
        payload_sha256="c" * 64,
        retrieved_at=datetime.now(timezone.utc),
    )
    db_session.add(raw_rec)
    db_session.flush()

    for idx, (p_start, p_end, label, orig_v, norm_v) in enumerate(points):
        st = StagingObservation(
            job_id=job.id,
            raw_record_id=raw_rec.id,
            indicator_code=indicator_code,
            region_code=region_code,
            freq_code=freq_code,
            methodology_code=methodology_code,
            vintage_tag=vintage_tag,
            source_record_id=f"obs_{uuid.uuid4().hex[:8]}_{idx}",
            period_start_date=p_start,
            period_end_date=p_end,
            reference_period_label=label,
            raw_value_text=str(orig_v) if orig_v is not None else None,
            parsed_original_value=orig_v,
            original_unit_code=unit_code,
            candidate_normalized_value=norm_v,
            normalized_unit_code=norm_unit_code,
            revision_status="Actual",
            is_ytd_cumulative=is_ytd,
            dq_state="PASSED",
        )
        db_session.add(st)
        db_session.flush()

        db_session.add(
            EconomicObservation(
                indicator_id=ind.id,
                region_id=reg.id,
                frequency_id=freq.id,
                methodology_id=meth.id,
                vintage_id=vin.id,
                staging_record_id=st.id,
                period_start_date=p_start,
                period_end_date=p_end,
                reference_period_label=label,
                is_ytd_cumulative=is_ytd,
                source_record_id=st.source_record_id,
                original_value=orig_v,
                original_unit_id=orig_u.id,
                normalized_value=norm_v,
                normalized_unit_id=norm_u.id,
                is_missing=(orig_v is None),
                is_outlier_flagged=False,
                is_latest_for_period=True,
                data_status="Official_Verified",
                validation_status="PASSED",
                retrieved_at=datetime.now(timezone.utc),
                validated_at=datetime.now(timezone.utc),
            )
        )
    db_session.commit()


def test_annual_growth_missing_period_and_snapshot_refresh(db_session):
    """Verify exact YoY growth math ((110-100)/100*100 = 10%), missing NULL gap handling, and snapshot persistence."""
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_CURR",
        norm_unit_code="USD_BN_CURR",
        points=[
            (date(2020, 1, 1), date(2020, 12, 31), "2020", Decimal("100000000000"), Decimal("100")),
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("110000000000"), Decimal("110")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", None, None),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("121000000000"), Decimal("121")),
        ],
    )

    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db_session, indicator_code="WB_GDP_CURRENT_USD", region_code="IND"
    )
    assert len(segs) == 1
    seg = segs[0]
    assert seg.missing_period_count == 1
    by_lbl = {p.reference_period_label: p for p in seg.points}

    assert by_lbl["2021"].yoy_pct_change == Decimal("10.0000")
    assert by_lbl["2021"].yoy_abs_change == Decimal("10.00000000")
    # 2022 missing -> NOT replaced with zero; 2023 has missing prior -> NOT interpolated
    assert by_lbl["2022"].is_missing is True
    assert by_lbl["2022"].yoy_pct_change is None
    assert by_lbl["2023"].yoy_pct_change is None
    assert "Missing prior or current official value" in (by_lbl["2023"].derivation_note or "")

    snap_summary = EconomicAnalyticsEngine.refresh_indicator_snapshots(db_session)
    assert snap_summary.snapshots_upserted == 1
    snap = db_session.execute(select(AnalyticsIndicatorSnapshot)).scalar_one()
    assert snap.latest_value == Decimal("121.00000000")
    assert len(snap.sparkline_json) == 4


def test_quarterly_qoq_and_methodology_frequency_isolation(db_session):
    """Verify QoQ only calculates on compatible quarterly data and never crosses methodology/base years."""
    # Add a second methodology for constant GDP to verify separate segments never mix
    ind = db_session.execute(
        select(EconomicIndicator).where(EconomicIndicator.indicator_code == "WB_GDP_CONSTANT_2015_USD")
    ).scalar_one()
    alt_meth = MethodologyVersion(
        methodology_code="TEST_ALT_BASE_2022_23",
        indicator_id=ind.id,
        base_year="2022-23",
        price_basis="constant",
        calendar_system="CALENDAR",
        methodology_summary="Test separate base year",
        is_active=True,
    )
    db_session.add(alt_meth)
    db_session.commit()

    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="Q",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="VQ_1",
        points=[
            (date(2024, 1, 1), date(2024, 3, 31), "2024 Q1", Decimal("100"), Decimal("100")),
            (date(2024, 4, 1), date(2024, 6, 30), "2024 Q2", Decimal("105"), Decimal("105")),
            (date(2024, 7, 1), date(2024, 9, 30), "2024 Q3", Decimal("110.25"), Decimal("110.25")),
            (date(2025, 1, 1), date(2025, 3, 31), "2025 Q1", Decimal("112"), Decimal("112")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="Q",
        methodology_code="TEST_ALT_BASE_2022_23",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="VQ_2",
        points=[
            (date(2025, 4, 1), date(2025, 6, 30), "2025 Q2", Decimal("200"), Decimal("200")),
        ],
    )

    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db_session, indicator_code="WB_GDP_CONSTANT_2015_USD", region_code="IND"
    )
    # Two distinct methodologies stay isolated in separate segments
    assert len(segs) == 2
    s_2015 = next(s for s in segs if s.methodology_code == "WB_WDI_GDP_CONST_2015")
    pts = {p.reference_period_label: p for p in s_2015.points}
    assert pts["2024 Q2"].qoq_pct_change == Decimal("5.0000")
    assert pts["2024 Q3"].qoq_pct_change == Decimal("5.0000")
    # 2025 Q1 skips 2024 Q4 -> QoQ is None (not computed across gap), YoY vs 2024 Q1 IS 12.0000%!
    assert pts["2025 Q1"].qoq_pct_change is None
    assert pts["2025 Q1"].yoy_pct_change == Decimal("12.0000")


def test_inflation_rate_pp_delta_and_ytd_cumulative_guard(db_session):
    """Verify rate indicators report pp deltas and YTD cumulative rows never emit misleading period growth."""
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="VCPI",
        points=[
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
        ],
    )
    segs = EconomicAnalyticsEngine.compute_indicator_series(
        db_session, indicator_code="WB_INFLATION_CPI_PCT", region_code="IND"
    )
    p23 = segs[0].points[1]
    assert p23.yoy_abs_change == Decimal("-1.05000000")
    assert p23.yoy_pct_change is None

    # Test YTD cumulative guard
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="VPOP_YTD",
        is_ytd=True,
        points=[
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("1400"), Decimal("1400")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("1420"), Decimal("1420")),
        ],
    )
    pop_segs = EconomicAnalyticsEngine.compute_indicator_series(
        db_session, indicator_code="WB_POPULATION_TOTAL", region_code="IND"
    )
    assert pop_segs[0].points[1].yoy_pct_change is None
    assert "Cumulative YTD flow" in (pop_segs[0].points[1].derivation_note or "")
