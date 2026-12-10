"""Phase 6.6 integration tests for Public Economic Data APIs (/api/v1/economy)."""

from __future__ import annotations

from datetime import date
from decimal import Decimal
import json

import httpx
import pytest
from sqlalchemy import text

from app.db.models.analytics_layer import EvidenceClaim
from app.pipelines.base import FetchRequest
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService
from tests.test_analytics_engine import _insert_obs_series


@pytest.fixture(autouse=True)
def reset_economy_test_db(db_session):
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


def _seed_sample_official_data(db_session, tmp_path):
    rows_nom = [
        {"indicator": {"id": "NY.GDP.MKTP.CD", "value": "GDP (current US$)"}, "country": {"id": "IN", "value": "India"}, "countryiso3code": "IND", "date": str(y), "value": v}
        for y, v in [(2021, 3150306834280.0), (2022, 3353470496886.0), (2023, 3500906030644.76), (2024, 3760813470500.86)]
    ]
    payload = json.dumps([{"page": 1, "pages": 1, "per_page": 10, "total": 4, "lastupdated": "2026-11-11"}, rows_nom]).encode("utf-8")

    with httpx.Client(
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(200, content=payload, headers={"content-type": "application/json"})
        )
    ) as http:
        pipeline = EndToEndEtlPipeline(archive_root=tmp_path, http_client=http, sleeper=lambda _s: None)
        res = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.CD"}),
            target_period_hint="economy_api_seed",
        )

    _insert_obs_series(
        db_session,
        indicator_code="WB_GDP_CONSTANT_2015_USD",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_CONST_2015",
        unit_code="USD_CONST_2015",
        norm_unit_code="USD_BN_CONST_2015",
        vintage_tag="WB_2026-11-11",
        points=[
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("3100000000000"), Decimal("3100")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("3290000000000"), Decimal("3290")),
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
        vintage_tag="WB_2026-11-11",
        points=[
            (date(2021, 1, 1), date(2021, 12, 31), "2021", Decimal("5.13"), Decimal("5.13")),
            (date(2022, 1, 1), date(2022, 12, 31), "2022", Decimal("6.70"), Decimal("6.70")),
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("5.65"), Decimal("5.65")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("4.95"), Decimal("4.95")),
        ],
    )
    _insert_obs_series(
        db_session,
        indicator_code="WB_POPULATION_TOTAL",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_POPULATION_MIDYEAR",
        unit_code="PERSONS",
        norm_unit_code="PERSONS",
        vintage_tag="WB_2026-11-11",
        points=[
            (date(2023, 1, 1), date(2023, 12, 31), "2023", Decimal("1438069596"), Decimal("1438069596")),
            (date(2024, 1, 1), date(2024, 12, 31), "2024", Decimal("1450935791"), Decimal("1450935791")),
        ],
    )
    return res


def test_public_economy_endpoints_full_surface(client, db_session, tmp_path):
    res = _seed_sample_official_data(db_session, tmp_path)
    sample_obs_id = res.transformation.observation_ids[0]

    # 1. Indicators catalog & ETag header
    ind_list = client.get("/api/v1/economy/indicators?region_code=IND&page_size=50")
    assert ind_list.status_code == 200
    assert "etag" in ind_list.headers
    items = ind_list.json()["items"]
    assert len(items) >= 24
    by_code = {i["indicator_code"]: i for i in items}
    assert by_code["WB_GDP_CURRENT_USD"]["data_available"] is True
    assert by_code["WB_GDP_PER_CAPITA_CURRENT_USD"]["data_available"] is False
    assert "not currently available" in by_code["WB_GDP_PER_CAPITA_CURRENT_USD"]["availability_message"]

    # 2. Indicator detail + Observations pagination + Trend
    detail = client.get("/api/v1/economy/indicators/WB_GDP_CURRENT_USD")
    assert detail.status_code == 200
    assert detail.json()["indicator"]["institution_code"] == "WORLDBANK"

    obs = client.get("/api/v1/economy/indicators/WB_GDP_CURRENT_USD/observations?page=1&page_size=2")
    assert obs.status_code == 200
    obs_data = obs.json()
    assert obs_data["total_observations"] == 4
    assert obs_data["total_pages"] == 2
    assert len(obs_data["segments"][0]["observations"]) == 2
    assert obs_data["segments"][0]["observations"][0]["vintage_tag"] == "WB_2026-11-11"

    trend = client.get("/api/v1/economy/indicators/WB_GDP_CURRENT_USD/trend")
    assert trend.status_code == 200
    assert trend.json()["data_available"] is True

    # 3. Compare endpoint enforces compatibility guard
    bad_cmp = client.get(
        "/api/v1/economy/indicators/compare?indicator_codes=WB_GDP_CURRENT_USD&indicator_codes=WB_GDP_CONSTANT_2015_USD&region_codes=IND"
    )
    assert bad_cmp.status_code == 400
    assert bad_cmp.json()["error"]["code"] == "INCOMPATIBLE_SERIES_COMPARISON"

    ok_cmp = client.get(
        "/api/v1/economy/indicators/compare?indicator_codes=WB_GDP_CURRENT_USD&region_codes=IND"
    )
    assert ok_cmp.status_code == 200
    assert ok_cmp.json()["compatible"] is True

    # 4. GDP, Inflation, Population, Regional
    gdp = client.get("/api/v1/economy/gdp")
    assert gdp.status_code == 200
    assert gdp.json()["nominal_gdp"]["price_basis"] == "current"
    assert gdp.json()["real_gdp_2015"]["base_year"] == "2015"

    inf = client.get("/api/v1/economy/inflation")
    assert inf.status_code == 200
    assert inf.json()["category_breakdown_available"] is False

    pop = client.get("/api/v1/economy/population")
    assert pop.status_code == 200
    assert pop.json()["population_series"]["indicator_code"] == "WB_POPULATION_TOTAL"

    reg = client.get("/api/v1/economy/regional")
    assert reg.status_code == 200
    assert reg.json()["status"] == "AWAITING_OFFICIAL_DATA"
    assert reg.json()["state_observations_available"] == 0

    # 5. Transmission
    from app.services.transmission_service import TRANSMISSION_CHANNELS

    trans = client.get("/api/v1/economy/transmission")
    assert trans.status_code == 200
    assert len(trans.json()["channels"]) == len(TRANSMISSION_CHANNELS)

    # 6. Claims list, detail, and live evaluation
    claims = client.get("/api/v1/economy/claims")
    assert claims.status_code == 200
    assert len(claims.json()) >= 4

    c_detail = client.get("/api/v1/economy/claims/IND_INFLATION_CONTINUOUS_5Y")
    assert c_detail.status_code == 200
    assert c_detail.json()["verdict_status"] == "REFUTED"

    c_eval = client.get("/api/v1/economy/claims/evaluate?q=India+population+continuously+increased+over+the+last+2+years")
    assert c_eval.status_code == 200
    assert c_eval.json()["verdict_status"] == "SUPPORTED"

    # 7. Sources & Public Provenance (ensure no internal secrets/emails/filesystem roots exposed)
    sources = client.get("/api/v1/economy/sources")
    assert sources.status_code == 200
    assert sources.json()["institutions_count"] == 18
    assert sources.json()["datasets_count"] == 30

    prov = client.get(f"/api/v1/economy/provenance/{sample_obs_id}")
    assert prov.status_code == 200
    prov_json = prov.json()
    assert prov_json["institution_code"] == "WORLDBANK"
    assert prov_json["dataset_code"] == "WB_WDI_GLOBAL_BENCHMARKS"
    assert len(prov_json["raw_payload_sha256"]) == 64
    assert "reviewed_by_email" not in prov_json
    assert "raw_blob_uri" not in prov_json
