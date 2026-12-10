"""Tests for Phase 8 (8.1–8.8): Data Expansion, Coverage, 8-Domain Analytics, Model Validation/Drift, Regional States, Scenarios, and Security Headers/Monitoring."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
import json
import uuid

import httpx
import pytest
from sqlalchemy import select, text

from app.data.canonical_dimensions_catalog import WORLDBANK_INDICATORS
from app.db.models.core_metadata import DatasetRegistry, EconomicIndicator, GeographicRegion
from app.db.models.raw_ingestion import RawDatasetRecord
from app.ml.dataset_engineering import EconomicDatasetEngineer
from app.ml.training_pipeline import MlTrainingPipeline
from app.ml.validation_monitoring import ModelValidationService
from app.pipelines.base import FetchRequest, RawArchiveWriter
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.pipelines.staging import RawArchiveReader, StagingDataQualityService
from app.services.analytics_engine_service import EconomicAnalyticsEngine
from app.services.dimension_seed_service import DimensionSeedService
from app.services.economic_analysis_service import EconomicAnalysisService
from app.services.registry_seed_service import RegistrySeedService
from app.services.transmission_service import EconomicTransmissionService
from tests.test_admin_rbac import _create_verified_user, _login


@pytest.fixture(autouse=True)
def reset_phase8_test_db(db_session):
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
    yield
    _clean()


def _seed_wdi_multi_decade_series(
    db_session,
    *,
    indicator_code: str,
    wb_code: str,
    region_code: str,
    years_and_values: list[tuple[int, float]],
    vintage_date_str: str = "2026-12-01",
    tmp_path=None,
):
    RegistrySeedService.seed_all(db_session)
    DimensionSeedService.seed_all(db_session, commit=True)

    def handler(_request: httpx.Request) -> httpx.Response:
        body = [
            {"page": 1, "pages": 1, "lastupdated": vintage_date_str},
            [
                {
                    "indicator": {"id": wb_code},
                    "country": {"id": region_code[:2]},
                    "countryiso3code": region_code,
                    "date": str(yr),
                    "value": val,
                }
                for yr, val in reversed(years_and_values)
            ],
        ]
        return httpx.Response(200, content=json.dumps(body).encode("utf-8"))

    mock_http = httpx.Client(transport=httpx.MockTransport(handler))
    pipeline = EndToEndEtlPipeline(
        archive_root=tmp_path,
        http_client=mock_http,
        sleeper=lambda _: None,
    )
    return pipeline.run(
        db_session,
        dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
        request=FetchRequest(endpoint_params={"iso": region_code, "indicator_code": wb_code}),
        trigger_type="backfill",
        target_period_hint=f"test:{region_code}:{wb_code}:{vintage_date_str}",
    )


def test_phase8_data_expansion_trending_mad_and_coverage_vintages(db_session, tmp_path):
    assert len(WORLDBANK_INDICATORS) == 30

    # Exponential compounding FX reserves over 25 years should NOT false-flag modern values as outliers
    fx_res_points = [(1999 + i, float(40e9 * (1.14 ** i))) for i in range(25)]
    res = _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_FX_RESERVES_USD",
        wb_code="FI.RES.TOTL.CD",
        region_code="IND",
        years_and_values=fx_res_points,
        vintage_date_str="2026-11-01",
        tmp_path=tmp_path,
    )
    assert res.ingestion.status == "completed"
    assert res.staging.passed_count == 25
    assert res.staging.quarantined_count == 0
    assert res.transformation.inserted_count == 25

    # Ingest a newer vintage revising 2023 value while preserving 2026-11-01 vintage intact
    fx_res_v2 = list(fx_res_points)
    fx_res_v2[-1] = (2023, fx_res_v2[-1][1] * 1.02)
    res_v2 = _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_FX_RESERVES_USD",
        wb_code="FI.RES.TOTL.CD",
        region_code="IND",
        years_and_values=fx_res_v2,
        vintage_date_str="2026-12-06",
        tmp_path=tmp_path,
    )
    assert res_v2.transformation.revisions_superseded_count >= 1

    # Coverage Dashboard & Vintage Comparison
    cov = EconomicAnalyticsEngine.compute_data_coverage(
        db_session, region_code="IND", indicator_code="WB_FX_RESERVES_USD"
    )
    assert len(cov) == 1
    assert cov[0]["observation_count"] == 25
    assert cov[0]["first_period"] == "1999"
    assert cov[0]["latest_period"] == "2023"
    assert cov[0]["vintage_count"] == 2
    assert cov[0]["latest_vintage_tag"] == "WB_2026-12-06"

    vin_cmp = EconomicAnalyticsEngine.compare_indicator_vintages(
        db_session, indicator_code="WB_FX_RESERVES_USD", region_code="IND"
    )
    assert len(vin_cmp["vintages"]) == 2
    assert len(vin_cmp["revisions_detected"]) == 1
    assert vin_cmp["revisions_detected"][0]["period"] == "2023"


def test_phase8_8domains_regional_priority_states_validation_and_scenarios(db_session, tmp_path):
    # Seed 25 years of INR/USD FX + Imports (% GDP) so both 8-domain analytics, ML RF (>=20), & FX scenario work
    fx_points = [(2000 + i, 44.0 + 1.45 * i) for i in range(25)]
    imp_points = [(2000 + i, 14.0 + 0.35 * i + (0.4 if i % 3 == 0 else -0.2)) for i in range(25)]

    _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_FX_INR_PER_USD",
        wb_code="PA.NUS.FCRF",
        region_code="IND",
        years_and_values=fx_points,
        vintage_date_str="2026-12-01",
        tmp_path=tmp_path,
    )
    _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_IMPORTS_PCT_GDP",
        wb_code="NE.IMP.GNFS.ZS",
        region_code="IND",
        years_and_values=imp_points,
        vintage_date_str="2026-12-01",
        tmp_path=tmp_path,
    )

    # Phase 8.3: 8 Macroeconomic Intelligence Domains & Expanded Empirical Transmission
    domains = EconomicAnalysisService.analyze_intelligence_domains(db_session, region_code="IND")
    assert domains["total_domains"] == 8
    dom_map = {d["domain_code"]: d for d in domains["domains"]}
    assert dom_map["monetary_policy"]["status"] == "AVAILABLE"
    assert dom_map["external_sector"]["status"] == "AVAILABLE"
    assert dom_map["fiscal_analysis"]["status"] == "AWAITING_OFFICIAL_DATA"

    channels = EconomicTransmissionService.analyze_all_channels(db_session, region_code="IND")
    fx_imp = next(c for c in channels if c.channel_code == "fx_rate_imports_share")
    assert fx_imp.evidence_status == "SUFFICIENT_COMPATIBLE_DATA"
    assert fx_imp.sample_size == 25
    assert fx_imp.statistical_association["pearson_r"] is not None

    # Phase 8.5: Regional Intelligence priority Indian states report AWAITING_OFFICIAL_DATA honestly
    reg = EconomicAnalysisService.analyze_regional(db_session)
    sub_codes = {s.region_code: s for s in reg.subnational_regions}
    for required_state in ("IN-AP", "IN-TG", "IN-TN", "IN-KA", "IN-MH"):
        assert required_state in sub_codes
        assert sub_codes[required_state].status == "AWAITING_OFFICIAL_DATA"
        assert sub_codes[required_state].observation_count == 0

    # Phase 8.4: Complex ML (>20 obs), Validation Report, Drift Detection, and Approval Block/Pass
    pipeline = MlTrainingPipeline(artifact_store=None)
    from app.ml.governance import ModelArtifactStore

    ml_store = ModelArtifactStore(tmp_path / "ml_artifacts")
    ml_pipe = MlTrainingPipeline(artifact_store=ml_store)

    rf_res = ml_pipe.train_and_evaluate(
        db_session,
        indicator_code="WB_FX_INR_PER_USD",
        region_code="IND",
        model_code="ML_RANDOM_FOREST",
        version_tag=f"v_p8_{uuid.uuid4().hex[:8]}",
    )
    report = ModelValidationService.evaluate_model_readiness(db_session, model_id=rf_res.model_id)
    assert report.folds_total >= 20
    assert report.drift_detected is True  # monotonic 25y linear trend triggers drift alert > 2 SD cleanly
    assert report.validation_verdict in {"ELIGIBLE_FOR_APPROVAL", "REVIEW_CAUTION", "BELOW_BASELINE_REJECT"}

    mon = ModelValidationService.get_governance_monitoring(db_session)
    assert mon["total_models"] == 1
    assert mon["production_count"] == 0  # Never auto-deployed


def test_phase8_public_and_admin_endpoints_security_headers_and_monitoring(client, db_session, tmp_path):
    _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_FX_INR_PER_USD",
        wb_code="PA.NUS.FCRF",
        region_code="IND",
        years_and_values=[(2000 + i, 44.0 + 1.45 * i) for i in range(25)],
        tmp_path=tmp_path,
    )
    _seed_wdi_multi_decade_series(
        db_session,
        indicator_code="WB_IMPORTS_PCT_GDP",
        wb_code="NE.IMP.GNFS.ZS",
        region_code="IND",
        years_and_values=[(2000 + i, 14.0 + 0.35 * i) for i in range(25)],
        tmp_path=tmp_path,
    )

    # Public Coverage, Vintages, 8 Domains, ML Governance Monitoring & Scenario Preview
    cov_resp = client.get("/api/v1/economy/coverage?region_code=IND")
    assert cov_resp.status_code == 200
    assert cov_resp.headers.get("X-Content-Type-Options") == "nosniff"
    assert cov_resp.headers.get("X-Frame-Options") == "DENY"
    assert cov_resp.json()["available_series"] >= 2

    vin_resp = client.get("/api/v1/economy/vintages?indicator_code=WB_FX_INR_PER_USD&region_code=IND")
    assert vin_resp.status_code == 200
    assert len(vin_resp.json()["vintages"]) == 1

    dom_resp = client.get("/api/v1/economy/intelligence-domains?region_code=IND")
    assert dom_resp.status_code == 200
    assert dom_resp.json()["total_domains"] == 8

    # Empirical FX scenario returns R^2 & 95% bounds; Crude oil stays UNAVAILABLE_DOMESTIC_DATA
    sc_ok = client.get(
        "/api/v1/ml/scenarios/evaluate?scenario_code=exchange_rate_depreciation_fx&shock_delta=5"
    )
    assert sc_ok.status_code == 200
    sc_data = sc_ok.json()
    assert sc_data["status"] == "COMPUTED"
    assert "r_squared" in sc_data["uncertainty_band"]

    sc_unavail = client.get(
        "/api/v1/ml/scenarios/evaluate?scenario_code=crude_oil_increase&shock_delta=10"
    )
    assert sc_unavail.status_code == 200
    assert sc_unavail.json()["status"] == "UNAVAILABLE_DOMESTIC_DATA"

    # Admin System Monitoring requires Admin RBAC and sends Cache-Control: no-store
    unauth = client.get("/api/v1/admin/system/monitoring")
    assert unauth.status_code == 401
    assert "no-store" in unauth.headers.get("Cache-Control", "")

    _create_verified_user(
        db_session,
        email="admin.p8@economicpulse.in",
        full_name="Phase8 Admin",
        is_admin=True,
    )
    _login(client, "admin.p8@economicpulse.in")
    mon_resp = client.get("/api/v1/admin/system/monitoring")
    assert mon_resp.status_code == 200
    mon_body = mon_resp.json()
    assert mon_body["database"]["status"] == "connected"
    assert mon_body["api_metrics"]["total_requests"] >= 5
    assert "no-store" in mon_resp.headers.get("Cache-Control", "")
