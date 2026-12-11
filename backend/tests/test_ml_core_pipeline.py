"""Phases 7.1-7.6 tests for ML governance, dataset engineering, forecasting, XAI, backtesting, and scenarios."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from sqlalchemy import select, text

from app.core.errors import AppError
from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.audit import AuditEvent
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion
from app.db.models.ml_layer import (
    ForecastRecord,
    ForecastUncertaintyInterval,
    ModelEvaluation,
    ModelRegistry,
    PolicySimulation,
    TrainingDatasetSnapshot,
    XaiExplanation,
)
from app.db.models.user import User
from app.ml.dataset_engineering import EconomicDatasetEngineer
from app.ml.forecasters import SeasonalNaiveForecaster
from app.ml.governance import MlGovernanceService, ModelArtifactStore
from app.ml.scenarios import EconomicScenarioService, SCENARIO_DISCLAIMER
from app.ml.training_pipeline import MlTrainingPipeline
from app.repositories.user_repo import UserRepository
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series

STRONG_PASS = "MacroPulse#2026!"


@pytest.fixture(autouse=True)
def reset_ml_and_core(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

    def _clean() -> None:
        db_session.execute(
            text(
                "TRUNCATE TABLE "
                "ml.policy_simulations, "
                "ml.xai_explanations, "
                "ml.forecast_uncertainty_intervals, "
                "ml.forecast_records, "
                "ml.model_evaluations, "
                "ml.model_registry, "
                "ml.training_dataset_snapshots, "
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


def _create_admin(db_session) -> User:
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    user = UserRepository.create_user(
        db_session,
        email="ml_admin@example.org",
        full_name="ML Admin",
        password_hash=hash_password(STRONG_PASS),
        email_verified=True,
        status="active",
    )
    UserRepository.assign_role(db_session, user, reg_role)
    UserRepository.assign_role(db_session, user, admin_role)
    db_session.commit()
    return user


def _insert_synthetic_quarterly_gdp(db_session, n_quarters: int = 28):
    """Deterministic quarterly constant-price fixture (strictly synthetic test fixture)."""
    pts = []
    start_year = 2018
    for i in range(n_quarters):
        yr = start_year + (i // 4)
        q = (i % 4) + 1
        sm = (q - 1) * 3 + 1
        em = sm + 2
        ed = 31 if em in {3, 12} else 30
        # Smooth upward trend + deterministic quarterly seasonality
        seasonal = [0.0, 4.0, -2.0, 6.0][q - 1]
        val = Decimal(str(round(100.0 + 3.2 * i + seasonal, 4)))
        pts.append((date(yr, sm, 1), date(yr, em, ed), f"{yr} Q{q}", val, val))
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="Q",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="TEST_Q_28",
        points=pts,
    )


def test_dataset_suitability_gates_leakage_prevention_and_missing_drop(db_session):
    """Verify suitability classification, strict causal lags (zero leakage), and NULL gap non-imputation."""
    # 1. Insert 10 annual points with 1 missing middle value (11 total spans) -> short coverage
    pts = []
    for y in range(2015, 2026):
        v = None if y == 2020 else Decimal(str(1000 + (y - 2015) * 80))
        pts.append((date(y, 1, 1), date(y, 12, 31), str(y), v, v))
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CURRENT_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CURRENT_USD",
        unit_code="USD_BN_CURR",
        norm_unit_code="USD_BN_CURR",
        vintage_tag="TEST_SHORT",
        points=pts,
    )
    # Trailing contiguous block after 2020 missing gap is only 5 years (2021..2025) -> INSUFFICIENT_DATA
    prep_short = EconomicDatasetEngineer.prepare_dataset(
        db_session, indicator_code="WB_GDP_CURRENT_USD", region_code="IND"
    )
    assert prep_short.assessment.missing_periods == 1
    assert prep_short.assessment.suitability_status == "INSUFFICIENT_DATA"
    assert prep_short.assessment.baseline_suitable is False
    assert prep_short.assessment.complex_ml_suitable is False

    # Training even baseline must fail cleanly on INSUFFICIENT_DATA
    with pytest.raises(AppError) as exc_info:
        MlTrainingPipeline().train_and_evaluate(
            db_session, indicator_code="WB_GDP_CURRENT_USD", region_code="IND", model_code="BASELINE_NAIVE"
        )
    assert exc_info.value.code == "INSUFFICIENT_DATA"

    # 2. Insert 11 continuous annual points -> SUITABLE_BASELINE_ONLY; complex ML blocked cleanly
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="TEST_11Y",
        points=[
            (date(y, 1, 1), date(y, 12, 31), str(y), Decimal(str(1300 + (y - 2015) * 15)), Decimal(str(1300 + (y - 2015) * 15)))
            for y in range(2015, 2026)
        ],
    )
    prep_11 = EconomicDatasetEngineer.prepare_dataset(
        db_session, indicator_code="WB_POPULATION_TOTAL", region_code="IND"
    )
    assert prep_11.assessment.suitability_status == "SUITABLE_BASELINE_ONLY"
    assert prep_11.assessment.baseline_suitable is True
    assert prep_11.assessment.complex_ml_suitable is False
    # Verify exact causal features at sample index 0 (year 2018 uses 2017, 2016, 2015 ONLY)
    s0 = prep_11.samples[0]
    assert s0.reference_period_label == "2018"
    assert s0.features["lag_1"] == 1330.0
    assert s0.features["lag_2"] == 1315.0
    assert s0.features["rolling_mean_3"] == (1300.0 + 1315.0 + 1330.0) / 3.0

    # Complex ML on 11 points rejected cleanly with INSUFFICIENT_DATA_FOR_COMPLEX_ML
    with pytest.raises(AppError) as ml_exc:
        MlTrainingPipeline().train_and_evaluate(
            db_session, indicator_code="WB_POPULATION_TOTAL", region_code="IND", model_code="ML_RANDOM_FOREST"
        )
    assert ml_exc.value.code == "INSUFFICIENT_DATA_FOR_COMPLEX_ML"


def test_full_ml_lifecycle_baselines_trees_treeshap_backtests_and_deployment(db_session, tmp_path):
    """Test training, dual walk-forward backtests, TreeSHAP additivity, artifact SHA-256, and approval/deploy lifecycle."""
    admin = _create_admin(db_session)
    _insert_synthetic_quarterly_gdp(db_session, n_quarters=28)

    store = ModelArtifactStore(tmp_path)
    pipe = MlTrainingPipeline(artifact_store=store)

    # 1. Naive baseline -> EVALUATED, XAI honestly marked unsupported
    naive_res = pipe.train_and_evaluate(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        model_code="BASELINE_NAIVE",
        version_tag="v1_naive",
        horizon_steps=2,
    )
    assert naive_res.lifecycle_state == "EVALUATED"
    assert naive_res.xai_explanation_id is None
    assert len(naive_res.forecast_ids) == 2

    # 2. Gradient Boosting ML -> EVALUATED with Exact TreeSHAP & Permutation Importance
    gb_res = pipe.train_and_evaluate(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        model_code="ML_GRADIENT_BOOSTING",
        version_tag="v1_gb",
        horizon_steps=3,
    )
    assert gb_res.lifecycle_state == "EVALUATED"
    assert gb_res.expanding_backtest.folds_evaluated >= 15
    assert gb_res.rolling_backtest.folds_evaluated >= 15
    assert gb_res.expanding_backtest.beats_or_matches_baseline is True
    assert gb_res.xai_explanation_id is not None

    # Verify serialized artifact SHA-256 on disk outside Git
    loaded_art = store.load_verified_artifact(
        artifact_uri=gb_res.artifact_uri, expected_sha256=gb_res.artifact_sha256
    )
    assert loaded_art["model_code"] == "ML_GRADIENT_BOOSTING__WB_GDP_CONSTANT_2015_USD__IND"

    # Verify TreeSHAP exact additivity error near zero and causality disclaimer present
    xai_row = db_session.execute(
        select(XaiExplanation).where(XaiExplanation.id == gb_res.xai_explanation_id)
    ).scalar_one()
    assert xai_row.explanation_type == "shap_local"
    assert xai_row.attributions_json["additivity_error"] < 1e-4
    assert "causation" in xai_row.attributions_json["causality_disclaimer"].lower()
    assert len(xai_row.attributions_json["local_contributions"]) == 8  # 6 causal + 2 seasonal

    # Verify forecast records carry Derived_Model and 80%/95% intervals
    f_rows = db_session.execute(
        select(ForecastRecord).where(ForecastRecord.model_id == gb_res.model_id)
    ).scalars().all()
    assert len(f_rows) == 3
    assert all(f.data_status == "Derived_Model" for f in f_rows)
    intervals = db_session.execute(
        select(ForecastUncertaintyInterval).where(ForecastUncertaintyInterval.forecast_id == f_rows[0].id)
    ).scalars().all()
    assert {iv.confidence_level_pct for iv in intervals} == {80, 95}

    # Governance test: cannot deploy before approval
    with pytest.raises(AppError) as dep_err:
        MlGovernanceService.deploy_model(db_session, model_id=gb_res.model_id, actor=admin)
    assert dep_err.value.code == "MODEL_APPROVAL_REQUIRED"

    # Approve then Deploy cleanly
    MlGovernanceService.approve_model(
        db_session,
        model_id=gb_res.model_id,
        actor=admin,
        notes="Beats naive baseline MAE in expanding & rolling walk-forward backtests.",
    )
    deployed = MlGovernanceService.deploy_model(db_session, model_id=gb_res.model_id, actor=admin)
    assert deployed.status == "production"
    assert MlGovernanceService.get_governance_meta(deployed)["lifecycle_state"] == "DEPLOYED"

    # Audit events created
    assert (
        db_session.execute(
            select(AuditEvent).where(AuditEvent.action == "ml.model.deploy", AuditEvent.target_id == str(gb_res.model_id))
        ).scalar_one_or_none()
        is not None
    )


def test_scenario_simulation_honesty_and_persistence(db_session):
    """Verify unavailable domestic scenarios report UNAVAILABLE_DOMESTIC_DATA and valid pairs persist cleanly."""
    admin = _create_admin(db_session)

    # Unavailable domestic series -> refuses synthetic calculation
    unavail = EconomicScenarioService.run_scenario(
        db_session,
        scenario_code="crude_oil_increase",
        shock_delta=15.0,
        region_code="IND",
        actor=admin,
    )
    assert unavail.status == "UNAVAILABLE_DOMESTIC_DATA"
    assert unavail.computed is False
    assert unavail.projected_target_value is None
    assert "GLOBAL_BRENT_CRUDE_USD" in unavail.missing_required_series

    # Compatible pair present -> computes empirical OLS sensitivity + uncertainty band + persists
    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_BN_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="SCEN_1",
        points=[
            (date(2018 + i, 1, 1), date(2018 + i, 12, 31), str(2018 + i), Decimal(str(2000 + i * 100)), Decimal(str(2000 + i * 100)))
            for i in range(6)
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_INFLATION_CPI_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_CPI_INFLATION_YOY",
        unit_code="PCT_YOY",
        norm_unit_code="PCT_YOY",
        vintage_tag="SCEN_2",
        points=[
            (date(2018 + i, 1, 1), date(2018 + i, 12, 31), str(2018 + i), Decimal(str(4.0 + i * 0.5)), Decimal(str(4.0 + i * 0.5)))
            for i in range(6)
        ],
    )
    ok_scen = EconomicScenarioService.run_scenario(
        db_session,
        scenario_code="custom_gdp_cpi",
        shock_delta=100.0,
        region_code="IND",
        scenario_name="GDP Expansion Sensitivity Test",
        driver_indicator_override="WB_GDP_CONSTANT_2015_USD",
        target_indicator_override="WB_INFLATION_CPI_PCT",
        actor=admin,
        persist=True,
    )
    assert ok_scen.status == "COMPUTED"
    assert ok_scen.computed is True
    assert ok_scen.simulation_id is not None
    assert ok_scen.projected_delta == pytest.approx(0.5, abs=1e-4)
    assert ok_scen.disclaimer == SCENARIO_DISCLAIMER
    assert db_session.execute(select(PolicySimulation)).scalar_one().id == ok_scen.simulation_id
