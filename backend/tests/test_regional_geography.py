"""Regression tests for Regional Analysis Economic Geography Explorer (hotspots, state profiles, district explorer)."""

from __future__ import annotations

import zlib

import pytest
from sqlalchemy import text

from app.pipelines.base import FetchRequest
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService


@pytest.fixture(autouse=True)
def clean_regional_geo_test_db(db_session):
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
    DimensionSeedService.seed_state_economic_dimensions(db_session, commit=True)
    yield
    _wipe()


def _build_synthetic_pdf(streams: list[bytes]) -> bytes:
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


def _seed_ap_tg_tn_nsdp(db_session, tmp_path) -> None:
    stream = (
        b"BT 1 0 0 1 128.4 737.5 Tm (Table 1.10A: Net State Domestic Product at Current Prices)Tj ET\n"
        b"BT 1 0 0 1 60.7 696.6 Tm (State/UT)Tj ET\n"
        b"BT 1 0 0 1 252.6 696.6 Tm (2018-19)Tj ET\n"
        b"BT 1 0 0 1 294.6 696.6 Tm (2019-20)Tj ET\n"
        b"BT 1 0 0 1 420.5 696.6 Tm (2022-23)Tj ET\n"
        b"BT 1 0 0 1 462.5 696.6 Tm (2023-24)Tj ET\n"
        b"BT 1 0 0 1 504.5 696.6 Tm (2024-25)Tj ET\n"
        b"BT 1 0 0 1 60.7 668.3 Tm (Andhra Pradesh)Tj ET\n"
        b"BT 1 0 0 1 255.6 668.3 Tm (810000)Tj ET\n"
        b"BT 1 0 0 1 297.6 668.3 Tm (890000)Tj ET\n"
        b"BT 1 0 0 1 423.5 668.3 Tm (1210000)Tj ET\n"
        b"BT 1 0 0 1 465.5 668.3 Tm (1340000)Tj ET\n"
        b"BT 1 0 0 1 507.5 668.3 Tm (1480000)Tj ET\n"
        b"BT 1 0 0 1 60.7 650.3 Tm (Telangana)Tj ET\n"
        b"BT 1 0 0 1 255.6 650.3 Tm (778391)Tj ET\n"
        b"BT 1 0 0 1 297.6 650.3 Tm (865688)Tj ET\n"
        b"BT 1 0 0 1 423.5 650.3 Tm (1185792)Tj ET\n"
        b"BT 1 0 0 1 465.5 650.3 Tm (1327608)Tj ET\n"
        b"BT 1 0 0 1 507.5 650.3 Tm (1487039)Tj ET\n"
        b"BT 1 0 0 1 60.7 632.3 Tm (Tamil Nadu)Tj ET\n"
        b"BT 1 0 0 1 255.6 632.3 Tm (1450000)Tj ET\n"
        b"BT 1 0 0 1 297.6 632.3 Tm (1610000)Tj ET\n"
        b"BT 1 0 0 1 423.5 632.3 Tm (2150000)Tj ET\n"
        b"BT 1 0 0 1 465.5 632.3 Tm (2410000)Tj ET\n"
        b"BT 1 0 0 1 507.5 632.3 Tm (2720000)Tj ET\n"
    )
    pdf_path = tmp_path / "tab1.10a_multi.pdf"
    pdf_path.write_bytes(_build_synthetic_pdf([stream]))
    pipeline = EndToEndEtlPipeline(archive_root=tmp_path / "archive")
    res = pipeline.run(
        db_session,
        dataset_code="GOI_ES_STATE_INCOME_APPENDIX",
        request=FetchRequest(staged_local_path=pdf_path, filename_hint="tab1.10a_multi.pdf"),
        target_period_hint="test_multi_state_10a",
    )
    assert res.transformation.inserted_count >= 15

    stream_10b = (
        b"BT 1 0 0 1 104.1 737.0 Tm (Table 1.10B: Growth of Net State Domestic Product)Tj ET\n"
        b"BT 1 0 0 1 60.7 694.8 Tm (State/UT)Tj ET\n"
        b"BT 1 0 0 1 176.1 694.8 Tm (2016-17)Tj ET\n"
        b"BT 1 0 0 1 217.1 694.8 Tm (2017-18)Tj ET\n"
        b"BT 1 0 0 1 258.2 694.8 Tm (2018-19)Tj ET\n"
        b"BT 1 0 0 1 299.2 694.8 Tm (2019-20)Tj ET\n"
        b"BT 1 0 0 1 505.8 694.8 Tm (2024-25)Tj ET\n"
        b"BT 1 0 0 1 60.7 668.3 Tm (Andhra Pradesh)Tj ET\n"
        b"BT 1 0 0 1 516.7 668.3 Tm (10.45)Tj ET\n"
        b"BT 1 0 0 1 60.7 650.3 Tm (Telangana)Tj ET\n"
        b"BT 1 0 0 1 516.7 650.3 Tm (12.01)Tj ET\n"
        b"BT 1 0 0 1 60.7 632.3 Tm (Tamil Nadu)Tj ET\n"
        b"BT 1 0 0 1 516.7 632.3 Tm (11.20)Tj ET\n"
    )
    pdf_10b = tmp_path / "tab1.10b_multi.pdf"
    pdf_10b.write_bytes(_build_synthetic_pdf([stream_10b]))
    res_10b = pipeline.run(
        db_session,
        dataset_code="GOI_ES_STATE_INCOME_APPENDIX",
        request=FetchRequest(staged_local_path=pdf_10b, filename_hint="tab1.10b_multi.pdf"),
        target_period_hint="test_multi_state_10b",
    )
    assert res_10b.transformation.inserted_count == 3


def test_regional_hotspots_endpoint_enforces_honesty(client):
    res_all = client.get("/api/v1/economy/regional/hotspots")
    assert res_all.status_code == 200
    body_all = res_all.json()
    assert body_all["total_hotspots"] >= 45
    assert len(body_all["categories"]) >= 6
    assert all(h["quantitative_status"] == "PLANT_OUTPUT_UNAVAILABLE" for h in body_all["hotspots"])

    res_ap = client.get("/api/v1/economy/regional/hotspots", params={"region_code": "IN-AP"})
    assert res_ap.status_code == 200
    body_ap = res_ap.json()
    assert body_ap["total_hotspots"] >= 4
    assert all(h["region_code"] == "IN-AP" for h in body_ap["hotspots"])
    names = " ".join(h["name"] for h in body_ap["hotspots"])
    assert "Visakhapatnam" in names


def test_state_profile_endpoint_tailored_timelines_and_honest_missing_gaps(client, db_session, tmp_path):
    _seed_ap_tg_tn_nsdp(db_session, tmp_path)

    # Andhra Pradesh tailored profile
    res_ap = client.get("/api/v1/economy/regional/state/IN-AP")
    assert res_ap.status_code == 200
    ap = res_ap.json()
    assert ap["region_code"] == "IN-AP"
    assert ap["observation_count"] == 6
    assert len(ap["timelines"]) == 2
    by_code = {tl["indicator_code"]: tl for tl in ap["timelines"]}
    assert by_code["IN_STATE_NSDP_CURRENT_INR"]["latest_period"] == "2024-25"
    assert len(by_code["IN_STATE_NSDP_CURRENT_INR"]["points"]) == 5
    assert len(ap["peer_benchmarks"]) == 1
    assert ap["peer_benchmarks"][0]["indicator_code"] == "IN_STATE_NSDP_GROWTH_PCT"
    assert ap["peer_benchmarks"][0]["peer_state_count"] == 3
    assert ap["peer_benchmarks"][0]["peer_median_value"] == 11.2
    assert ap["district_data_status"]["boundaries_available"] is True
    assert ap["district_data_status"]["quantitative_district_series_available"] is False

    # Tamil Nadu has different values and distinct hotspots
    res_tn = client.get("/api/v1/economy/regional/state/IN-TN")
    assert res_tn.status_code == 200
    tn = res_tn.json()
    assert tn["region_code"] == "IN-TN"
    assert tn["timelines"][0]["latest_value"] != ap["timelines"][0]["latest_value"]
    assert {h["hotspot_id"] for h in tn["hotspots"]}.isdisjoint({h["hotspot_id"] for h in ap["hotspots"]})

    # Verify availability matrix honestly flags missing dimensions
    matrix_by_key = {row["dimension_key"]: row for row in ap["availability_matrix"]}
    assert matrix_by_key["nsdp_level"]["status"] == "AVAILABLE"
    assert matrix_by_key["sectoral_composition"]["status"] == "UNAVAILABLE"
    assert matrix_by_key["district_output"]["status"] == "UNAVAILABLE"

    # Lakshadweep has 0 observations -> empty timelines, no fabricated rows
    res_ld = client.get("/api/v1/economy/regional/state/IN-LD")
    assert res_ld.status_code == 200
    ld = res_ld.json()
    assert ld["observation_count"] == 0
    assert ld["timelines"] == []

    # Invalid region code returns 404
    res_bad = client.get("/api/v1/economy/regional/state/IN-ZZ")
    assert res_bad.status_code == 404


def test_district_profile_never_substitutes_parent_state_totals(client, db_session, tmp_path):
    _seed_ap_tg_tn_nsdp(db_session, tmp_path)

    res_vizag = client.get("/api/v1/economy/regional/district/IN-AP/Visakhapatnam")
    assert res_vizag.status_code == 200
    vizag = res_vizag.json()
    assert vizag["region_code"] == "IN-AP"
    assert vizag["district_name"] == "Visakhapatnam"
    assert vizag["status"] == "OFFICIAL_DISTRICT_DATA_UNAVAILABLE"
    assert vizag["quantitative_observations_count"] == 0
    assert len(vizag["matched_hotspots"]) >= 1
    assert "NEVER reported as district estimates" in vizag["strict_non_substitution_notice"]

    # District with no mapped industrial hotspot reports matched_hotspots=[] and unavailable status cleanly
    res_skl = client.get("/api/v1/economy/regional/district/IN-AP/Srikakulam")
    assert res_skl.status_code == 200
    skl = res_skl.json()
    assert skl["status"] == "OFFICIAL_DISTRICT_DATA_UNAVAILABLE"
    assert skl["quantitative_observations_count"] == 0
    assert skl["matched_hotspots"] == []
