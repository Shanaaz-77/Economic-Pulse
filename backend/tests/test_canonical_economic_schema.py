"""Tests for Phase 4 canonical economic schemas, models, constraints, rollbacks, and Alembic 0002."""

from datetime import date, datetime, timezone
from decimal import Decimal
from pathlib import Path
import uuid

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
import pytest
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

from app.core.config import get_settings
from app.db.base import Base
from app.db.models import (
    AnalyticsIndicatorSnapshot,
    DataSourceInstitution,
    DataValidationResult,
    DataVintage,
    DatasetRegistry,
    EconomicIndicator,
    EconomicObservation,
    ForecastRecord,
    ForecastUncertaintyInterval,
    FrequencyDefinition,
    GeographicRegion,
    IngestionJob,
    MethodologyVersion,
    ModelRegistry,
    RawDatasetRecord,
    StagingObservation,
    TrainingDatasetSnapshot,
    UnitAndCurrency,
)
from app.db.session import dispose_engine, get_engine


EXPECTED_DOMAIN_TABLES = {
    "core": {
        "data_source_institutions",
        "dataset_registry",
        "dataset_access_configs",
        "dataset_publications",
        "units_and_currencies",
        "frequency_definitions",
        "geographic_regions",
        "economic_indicators",
        "methodology_versions",
        "data_vintages",
        "economic_observations",
    },
    "raw": {"ingestion_jobs", "ingestion_logs", "raw_dataset_records"},
    "staging": {"staging_observations", "data_validation_results"},
    "analytics": {
        "analytics_indicator_snapshots",
        "analytics_transmission_metrics",
        "evidence_claims",
    },
    "ml": {
        "training_dataset_snapshots",
        "model_registry",
        "model_evaluations",
        "forecast_records",
        "forecast_uncertainty_intervals",
        "xai_explanations",
        "policy_simulations",
    },
}


def _seed_minimal_lineage_chain(db_session):
    """Insert a minimal synthetic test fixture chain across core -> raw -> staging -> core."""
    now = datetime.now(timezone.utc)
    inst = DataSourceInstitution(
        code=f"INST_{uuid.uuid4().hex[:8]}",
        name="Test Statistical Agency",
        short_name="TSA",
        jurisdiction="india_central",
        official_url="https://example.gov.in",
        default_license_type="GODL_INDIA",
        requires_legal_clearance=False,
    )
    unit = UnitAndCurrency(
        unit_code=f"PCT_{uuid.uuid4().hex[:6]}",
        display_symbol="%",
        dimension_family="rate_pct",
        canonical_unit_code="PCT_YOY",
        scale_to_canonical=Decimal("1.0"),
    )
    freq = FrequencyDefinition(
        freq_code=f"Q{uuid.uuid4().hex[:4]}",
        name="Quarterly",
        approx_days=91,
        allowed_rollup_method="mean",
    )
    region = GeographicRegion(
        region_code=f"IND_{uuid.uuid4().hex[:6]}",
        name="India Test",
        region_level="country",
        iso_code="IND",
        valid_from=date(1950, 1, 1),
    )
    db_session.add_all([inst, unit, freq, region])
    db_session.flush()

    dataset = DatasetRegistry(
        institution_id=inst.id,
        dataset_code=f"DS_{uuid.uuid4().hex[:8]}",
        official_name="Test Macroeconomic Dataset",
        priority_tier="P0",
        source_portal_url="https://example.gov.in/ds",
        redistribution_status="OPEN_ATTRIBUTION",
        expected_update_cadence="quarterly",
        is_active=True,
    )
    db_session.add(dataset)
    db_session.flush()

    indicator = EconomicIndicator(
        indicator_code=f"IND_GDP_{uuid.uuid4().hex[:6]}",
        title="Test Real GDP Growth",
        short_label="Real GDP",
        domain_category="growth",
        primary_dataset_id=dataset.id,
        canonical_unit_id=unit.id,
        canonical_frequency_id=freq.id,
        higher_is_better=True,
        priority_tier="P0",
        description="Test indicator fixture",
    )
    methodology = MethodologyVersion(
        methodology_code=f"NAS_2022_23_{uuid.uuid4().hex[:6]}",
        base_year="2022-23",
        price_basis="constant",
        calendar_system="FY_APR_MAR",
        methodology_summary="Test constant base methodology",
    )
    vintage = DataVintage(
        dataset_id=dataset.id,
        vintage_date=date(2026, 11, 30),
        revision_status="Provisional",
        vintage_tag=f"V1_{uuid.uuid4().hex[:6]}",
    )
    job = IngestionJob(
        dataset_id=dataset.id,
        trigger_type="manual_admin",
        idempotency_key=f"idemp_{uuid.uuid4().hex}",
        status="completed",
        attempt_count=1,
        records_fetched=1,
        records_passed=1,
        records_quarantined=0,
    )
    db_session.add_all([indicator, methodology, vintage, job])
    db_session.flush()

    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=dataset.id,
        source_url="https://example.gov.in/api",
        source_record_id=f"row_{uuid.uuid4().hex[:6]}",
        http_status=200,
        content_type="application/json",
        payload_sha256=uuid.uuid4().hex * 2,
        raw_payload_json={"test": True},
        retrieved_at=now,
    )
    db_session.add(raw_rec)
    db_session.flush()

    staging_rec = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code=indicator.indicator_code,
        region_code=region.region_code,
        freq_code=freq.freq_code,
        methodology_code=methodology.methodology_code,
        vintage_tag=vintage.vintage_tag,
        source_record_id=raw_rec.source_record_id,
        period_start_date=date(2020, 4, 1),
        period_end_date=date(2020, 6, 30),
        reference_period_label="FY2020-21 Q1 (Test)",
        raw_value_text="-23.9",
        parsed_original_value=Decimal("-23.9"),
        original_unit_code=unit.unit_code,
        candidate_normalized_value=Decimal("-23.9"),
        normalized_unit_code=unit.unit_code,
        revision_status="Provisional",
        dq_state="PASSED",
    )
    db_session.add(staging_rec)
    db_session.flush()

    dq_res = DataValidationResult(
        staging_record_id=staging_rec.id,
        job_id=job.id,
        rule_code="DQ_STATISTICAL_OUTLIER",
        severity="WARNING",
        outcome="OUTLIER_FLAGGED",
        diagnostic_detail="Verified economic shock retained",
        review_decision="CONFIRMED_VALID_SHOCK",
        reviewed_at=now,
    )
    db_session.add(dq_res)
    db_session.flush()

    return {
        "now": now,
        "inst": inst,
        "unit": unit,
        "freq": freq,
        "region": region,
        "dataset": dataset,
        "indicator": indicator,
        "methodology": methodology,
        "vintage": vintage,
        "job": job,
        "raw_rec": raw_rec,
        "staging_rec": staging_rec,
    }


def test_test_database_isolation_and_metadata_count():
    settings = get_settings()
    assert settings.DATABASE_URL.endswith("_test")
    assert len(Base.metadata.tables) == 33


def test_all_schemas_and_26_domain_tables_exist():
    insp = inspect(get_engine())
    schemas = set(insp.get_schema_names())
    assert {"public", "raw", "staging", "core", "analytics", "ml"}.issubset(schemas)

    for schema_name, expected_tables in EXPECTED_DOMAIN_TABLES.items():
        actual_tables = set(insp.get_table_names(schema=schema_name))
        assert expected_tables.issubset(actual_tables), f"Missing tables in {schema_name}"


def test_negative_shock_values_cross_schema_fks_and_rollback(db_session):
    ctx = _seed_minimal_lineage_chain(db_session)
    obs = EconomicObservation(
        indicator_id=ctx["indicator"].id,
        region_id=ctx["region"].id,
        frequency_id=ctx["freq"].id,
        methodology_id=ctx["methodology"].id,
        vintage_id=ctx["vintage"].id,
        staging_record_id=ctx["staging_rec"].id,
        period_start_date=date(2020, 4, 1),
        period_end_date=date(2020, 6, 30),
        reference_period_label="FY2020-21 Q1 (Test)",
        source_record_id="row_neg_shock",
        original_value=Decimal("-23.90000000"),
        original_unit_id=ctx["unit"].id,
        normalized_value=Decimal("-23.90000000"),
        normalized_unit_id=ctx["unit"].id,
        is_missing=False,
        is_outlier_flagged=True,
        is_latest_for_period=True,
        data_status="Official_Verified",
        validation_status="PASSED_OUTLIER_VERIFIED",
        retrieved_at=ctx["now"],
    )
    db_session.add(obs)
    db_session.flush()

    snap = AnalyticsIndicatorSnapshot(
        indicator_id=ctx["indicator"].id,
        region_id=ctx["region"].id,
        methodology_id=ctx["methodology"].id,
        latest_observation_id=obs.id,
        latest_value=Decimal("-23.90000000"),
        sparkline_json=[{"period": "FY21-Q1", "value": -23.9}],
    )
    ml_snap = TrainingDatasetSnapshot(
        target_indicator_id=ctx["indicator"].id,
        region_id=ctx["region"].id,
        as_of_vintage_date=date(2026, 11, 30),
        feature_manifest_json={"features": ["cpi"]},
        imputation_policy="none",
        snapshot_sha256=uuid.uuid4().hex * 2,
        row_count=10,
    )
    db_session.add_all([snap, ml_snap])
    db_session.flush()

    model = ModelRegistry(
        model_code=f"ARIMA_{uuid.uuid4().hex[:6]}",
        version_tag="v1",
        model_family="ARIMA",
        target_indicator_id=ctx["indicator"].id,
        training_snapshot_id=ml_snap.id,
        status="candidate",
    )
    db_session.add(model)
    db_session.flush()

    forecast = ForecastRecord(
        model_id=model.id,
        target_indicator_id=ctx["indicator"].id,
        region_id=ctx["region"].id,
        forecast_reference_start=date(2027, 1, 1),
        forecast_reference_end=date(2027, 3, 31),
        horizon_step=1,
        point_forecast=Decimal("6.80000000"),
        unit_id=ctx["unit"].id,
    )
    db_session.add(forecast)
    db_session.flush()

    interval = ForecastUncertaintyInterval(
        forecast_id=forecast.id,
        confidence_level_pct=80,
        lower_bound=Decimal("6.10000000"),
        upper_bound=Decimal("7.50000000"),
    )
    db_session.add(interval)
    db_session.flush()

    # Rollback isolation check: rolling back leaves zero persisted test institution rows
    inst_id = ctx["inst"].id
    db_session.rollback()
    remaining = db_session.execute(
        text("SELECT count(*) FROM core.data_source_institutions WHERE id = :id"),
        {"id": inst_id},
    ).scalar()
    assert remaining == 0


def test_unique_and_check_constraints_enforced(db_session):
    ctx = _seed_minimal_lineage_chain(db_session)

    # 1. Invalid period ordering rejected
    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(
                EconomicObservation(
                    indicator_id=ctx["indicator"].id,
                    region_id=ctx["region"].id,
                    frequency_id=ctx["freq"].id,
                    methodology_id=ctx["methodology"].id,
                    vintage_id=ctx["vintage"].id,
                    staging_record_id=ctx["staging_rec"].id,
                    period_start_date=date(2026, 9, 30),
                    period_end_date=date(2026, 7, 1),
                    reference_period_label="Invalid",
                    source_record_id="bad_dates",
                    original_value=Decimal("1.0"),
                    original_unit_id=ctx["unit"].id,
                    normalized_value=Decimal("1.0"),
                    normalized_unit_id=ctx["unit"].id,
                    data_status="Official_Verified",
                    validation_status="PASSED",
                    retrieved_at=ctx["now"],
                )
            )

    # 2. Failed/unvalidated status blocked from core
    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(
                EconomicObservation(
                    indicator_id=ctx["indicator"].id,
                    region_id=ctx["region"].id,
                    frequency_id=ctx["freq"].id,
                    methodology_id=ctx["methodology"].id,
                    vintage_id=ctx["vintage"].id,
                    staging_record_id=ctx["staging_rec"].id,
                    period_start_date=date(2026, 7, 1),
                    period_end_date=date(2026, 9, 30),
                    reference_period_label="Invalid Gate",
                    source_record_id="bad_gate",
                    original_value=Decimal("1.0"),
                    original_unit_id=ctx["unit"].id,
                    normalized_value=Decimal("1.0"),
                    normalized_unit_id=ctx["unit"].id,
                    data_status="Official_Verified",
                    validation_status="QUARANTINED",
                    retrieved_at=ctx["now"],
                )
            )

    # 3. Missing-value invariant enforced
    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(
                EconomicObservation(
                    indicator_id=ctx["indicator"].id,
                    region_id=ctx["region"].id,
                    frequency_id=ctx["freq"].id,
                    methodology_id=ctx["methodology"].id,
                    vintage_id=ctx["vintage"].id,
                    staging_record_id=ctx["staging_rec"].id,
                    period_start_date=date(2026, 7, 1),
                    period_end_date=date(2026, 9, 30),
                    reference_period_label="Bad Missing",
                    source_record_id="bad_missing",
                    original_value=Decimal("1.0"),
                    original_unit_id=ctx["unit"].id,
                    normalized_value=Decimal("1.0"),
                    normalized_unit_id=ctx["unit"].id,
                    is_missing=True,
                    data_status="Official_Verified",
                    validation_status="PASSED",
                    retrieved_at=ctx["now"],
                )
            )

    # 4. Duplicate observation vintage identity rejected
    obs1 = EconomicObservation(
        indicator_id=ctx["indicator"].id,
        region_id=ctx["region"].id,
        frequency_id=ctx["freq"].id,
        methodology_id=ctx["methodology"].id,
        vintage_id=ctx["vintage"].id,
        staging_record_id=ctx["staging_rec"].id,
        period_start_date=date(2026, 7, 1),
        period_end_date=date(2026, 9, 30),
        reference_period_label="FY27 Q2",
        source_record_id="ok_row",
        original_value=Decimal("7.1"),
        original_unit_id=ctx["unit"].id,
        normalized_value=Decimal("7.1"),
        normalized_unit_id=ctx["unit"].id,
        data_status="Official_Verified",
        validation_status="PASSED",
        retrieved_at=ctx["now"],
    )
    db_session.add(obs1)
    db_session.flush()

    with pytest.raises(IntegrityError):
        with db_session.begin_nested():
            db_session.add(
                EconomicObservation(
                    indicator_id=ctx["indicator"].id,
                    region_id=ctx["region"].id,
                    frequency_id=ctx["freq"].id,
                    methodology_id=ctx["methodology"].id,
                    vintage_id=ctx["vintage"].id,
                    staging_record_id=ctx["staging_rec"].id,
                    period_start_date=date(2026, 7, 1),
                    period_end_date=date(2026, 9, 30),
                    reference_period_label="FY27 Q2 Dup",
                    source_record_id="dup_row",
                    original_value=Decimal("7.2"),
                    original_unit_id=ctx["unit"].id,
                    normalized_value=Decimal("7.2"),
                    normalized_unit_id=ctx["unit"].id,
                    data_status="Official_Verified",
                    validation_status="PASSED",
                    retrieved_at=ctx["now"],
                )
            )

    db_session.rollback()


def test_alembic_0002_downgrade_and_upgrade_isolated_test_db():
    """Verify safe downgrade to 0001 preserves auth tables/roles, then upgrade back to head."""
    settings = get_settings()
    assert settings.DATABASE_URL.endswith("_test")

    backend_dir = Path(__file__).resolve().parents[1]
    cfg = Config(str(backend_dir / "alembic.ini"))
    cfg.set_main_option("script_location", str(backend_dir / "migrations"))

    dispose_engine()
    try:
        command.downgrade(cfg, "0001_initial_auth_and_audit")
        eng = get_engine()
        with eng.connect() as conn:
            rev_down = MigrationContext.configure(conn).get_current_revision()
            roles = conn.execute(text("SELECT name FROM public.roles ORDER BY name")).scalars().all()
        assert rev_down == "0001_initial_auth_and_audit"
        assert roles == ["admin", "registered_user"]

        insp_down = inspect(eng)
        assert "core" not in insp_down.get_schema_names()
        assert "users" in insp_down.get_table_names(schema="public")
    finally:
        dispose_engine()
        command.upgrade(cfg, "head")
        eng_up = get_engine()
        with eng_up.connect() as conn:
            rev_up = MigrationContext.configure(conn).get_current_revision()
        assert rev_up == "0002_canonical_economic_schema"
        dispose_engine()
