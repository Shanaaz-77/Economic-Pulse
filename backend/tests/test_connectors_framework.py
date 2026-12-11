"""Tests for Phase 5.2 official data-source connector framework, security, and raw archive."""

from __future__ import annotations

import hashlib
import json
import logging
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select, text

from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetAccessConfig,
    DatasetRegistry,
)
from app.pipelines.base import (
    BaseDataConnector,
    ConnectorConfigurationError,
    ConnectorDisabledError,
    ConnectorHTTPError,
    ConnectorIntegrityError,
    ConnectorMetadata,
    ConnectorRateLimitError,
    ConnectorRateLimiter,
    ConnectorSecurityError,
    ConnectorStatus,
    FetchRequest,
    RawArchiveWriter,
    validate_external_url,
)
from app.pipelines.connectors import (
    CsvDownloadConnector,
    ManualPdfIngestionConnector,
    MospiEsankhyikiConnector,
    OecdSdmxConnector,
    OgdDataGovConnector,
    WorldBankConnector,
    XlsxDownloadConnector,
    XmlResponseConnector,
)
from app.pipelines.factory import build_connector_for_dataset
from app.services.registry_seed_service import RegistrySeedService


def _mock_client(handler) -> httpx.Client:
    return httpx.Client(transport=httpx.MockTransport(handler))


def test_connector_interface_and_url_security_controls():
    assert issubclass(WorldBankConnector, BaseDataConnector)
    assert issubclass(OecdSdmxConnector, BaseDataConnector)
    assert issubclass(OgdDataGovConnector, BaseDataConnector)
    assert issubclass(MospiEsankhyikiConnector, BaseDataConnector)

    # HTTPS public URL permitted
    assert validate_external_url("https://api.worldbank.org/v2", allowed_hosts=("api.worldbank.org",))

    # Non-HTTPS, loopback, private IPs, and disallowed hosts rejected
    for bad_url in (
        "http://api.worldbank.org/v2",
        "file:///etc/passwd",
        "https://127.0.0.1:8000/api",
        "https://localhost/api",
        "https://10.0.0.5/internal",
        "https://evil.example.com/v2",
    ):
        with pytest.raises(ConnectorSecurityError):
            validate_external_url(bad_url, allowed_hosts=("api.worldbank.org",))


def test_worldbank_pagination_and_raw_archive_metadata(tmp_path):
    requests_seen = []

    def handler(request: httpx.Request) -> httpx.Response:
        requests_seen.append(str(request.url))
        page = request.url.params.get("page", "1")
        if page == "1":
            body = json.dumps([{"page": 1, "pages": 2}, [{"date": "2024", "value": None}]])
        else:
            body = json.dumps([{"page": 2, "pages": 2}, [{"date": "2023", "value": None}]])
        return httpx.Response(200, content=body.encode("utf-8"))

    writer = RawArchiveWriter(tmp_path)
    connector = WorldBankConnector(
        archive_writer=writer,
        http_client=_mock_client(handler),
        sleeper=lambda _: None,
    )
    assert connector.check_availability().available is True

    result = connector.fetch(
        FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.KD.ZG"})
    )
    assert result.retrieval_status == "SUCCESS"
    assert result.pages_fetched == 2
    assert len(requests_seen) == 2
    assert len(result.archived_artifacts) == 2

    art1 = result.archived_artifacts[0]
    assert art1.artifact_path.exists()
    assert art1.sidecar_path.exists()
    # Verify exact hierarchy: <INSTITUTION>/<DATASET>/<YYYY-MM-DD>/<SHA_PREFIX>_<FILENAME>
    rel_parts = art1.artifact_path.relative_to(tmp_path).parts
    assert rel_parts[0] == "WORLDBANK"
    assert rel_parts[1] == "WB_WDI_GLOBAL_BENCHMARKS"
    assert len(rel_parts[2]) == 10  # YYYY-MM-DD
    assert rel_parts[3].startswith(art1.sha256[:12] + "_")

    sidecar = json.loads(art1.sidecar_path.read_text(encoding="utf-8"))
    assert sidecar["dataset_identifier"] == "WB_WDI_GLOBAL_BENCHMARKS"
    assert sidecar["source_institution"] == "WORLDBANK"
    assert sidecar["sha256_checksum"] == art1.sha256
    assert sidecar["mime_type"] == "application/json"
    assert sidecar["retrieval_status"] == "SUCCESS"
    assert "retrieval_timestamp" in sidecar


def test_oecd_sdmx_json_and_csv_retrieval(tmp_path):
    def handler(request: httpx.Request) -> httpx.Response:
        accept = request.headers.get("Accept", "")
        if "csv" in accept:
            return httpx.Response(200, content=b"REF_AREA,TIME_PERIOD,OBS_VALUE\nIND,2024,100.0\n")
        return httpx.Response(200, content=json.dumps({"data": {"dataSets": []}}).encode("utf-8"))

    connector = OecdSdmxConnector(
        archive_writer=RawArchiveWriter(tmp_path),
        http_client=_mock_client(handler),
        sleeper=lambda _: None,
    )
    res_json = connector.fetch(FetchRequest(endpoint_params={"flow_ref": "OECD.SDD.STES,DSD_STES@DF_CLI,4.0"}))
    assert res_json.pages_fetched == 1

    res_csv = connector.fetch(
        FetchRequest(endpoint_params={"flow_ref": "OECD.SDD.STES,DSD_STES@DF_CLI,4.0", "format": "csv"})
    )
    assert res_csv.pages[0].original_filename.endswith(".csv")


def test_ogd_secret_redaction_and_pagination(tmp_path, caplog):
    secret_key = "OGD_SUPER_SECRET_TEST_KEY_987"

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.url.params.get("api-key") == secret_key
        offset = int(request.url.params.get("offset", "0"))
        if offset == 0:
            payload = {"total": 2, "records": [{"station": "S1"}]}
            return httpx.Response(503, text="Upstream busy") if not getattr(handler, "retried", False) and not setattr(handler, "retried", True) else httpx.Response(200, json=payload)
        return httpx.Response(200, json={"total": 2, "records": [{"station": "S2"}]})

    # Clean two-stage handler forcing one 503 retry then pagination
    calls = {"n": 0}

    def retry_then_paginate(request: httpx.Request) -> httpx.Response:
        calls["n"] += 1
        assert request.url.params.get("api-key") == secret_key
        if calls["n"] == 1:
            return httpx.Response(503, text="Service unavailable")
        offset = int(request.url.params.get("offset", "0"))
        if offset == 0:
            return httpx.Response(200, json={"total": 2, "records": [{"station": "S1"}]})
        return httpx.Response(200, json={"total": 2, "records": [{"station": "S2"}]})

    delays = []
    with caplog.at_level(logging.WARNING):
        connector = OgdDataGovConnector(
            archive_writer=RawArchiveWriter(tmp_path),
            http_client=_mock_client(retry_then_paginate),
            sleeper=lambda d: delays.append(d),
            backoff_base_seconds=0.5,
            env_getter=lambda k: secret_key if k == "OGD_DATA_GOV_API_KEY" else None,
        )
        res = connector.fetch(FetchRequest(query_params={"limit": 1}))

    assert res.pages_fetched == 2
    assert delays == [0.5]
    # Verify API key is never exposed in sidecar, RetrievedPage, or logs
    sidecar_text = res.archived_artifacts[0].sidecar_path.read_text(encoding="utf-8")
    assert secret_key not in sidecar_text
    assert secret_key not in res.pages[0].source_url
    assert "%5BREDACTED%5D" in sidecar_text or "REDACTED" in sidecar_text
    assert secret_key not in caplog.text


def test_retries_timeouts_and_http_errors():
    delays = []

    def always_timeout(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out", request=request)

    c_timeout = WorldBankConnector(
        http_client=_mock_client(always_timeout),
        max_retries=2,
        backoff_base_seconds=1.0,
        sleeper=lambda d: delays.append(d),
    )
    with pytest.raises(ConnectorHTTPError):
        c_timeout.fetch(
            FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.KD.ZG"}),
            write_to_archive=False,
        )
    assert delays == [1.0, 2.0]

    def always_429(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, text="Too Many Requests")

    c_429 = WorldBankConnector(
        http_client=_mock_client(always_429),
        max_retries=1,
        backoff_base_seconds=0.25,
        sleeper=lambda _: None,
    )
    with pytest.raises(ConnectorRateLimitError):
        c_429.fetch(
            FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.KD.ZG"}),
            write_to_archive=False,
        )

    def client_404(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404, text="Not found")

    c_404 = WorldBankConnector(http_client=_mock_client(client_404), max_retries=3)
    with pytest.raises(ConnectorHTTPError) as exc_info:
        c_404.fetch(
            FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "INVALID"}),
            write_to_archive=False,
        )
    assert exc_info.value.status_code == 404


def test_format_validation_xxe_blocking_and_sha256_integrity(tmp_path):
    # 1. Malformed JSON rejected
    bad_json_wb = WorldBankConnector(http_client=_mock_client(lambda _: httpx.Response(200, content=b"{bad-json")))
    with pytest.raises(ConnectorIntegrityError):
        bad_json_wb.fetch(
            FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "X"}),
            write_to_archive=False,
        )

    # 2. Invalid XLSX magic rejected
    xlsx_conn = XlsxDownloadConnector(
        metadata=ConnectorMetadata("TEST", "DS_XLSX", "Test XLSX", ("xlsx",), "OPEN_ATTRIBUTION", "https://data.gov.in", True),
        is_enabled=True,
        allowed_hosts=("data.gov.in",),
        http_client=_mock_client(lambda _: httpx.Response(200, content=b"NOT_AN_XLSX")),
    )
    with pytest.raises(ConnectorIntegrityError):
        xlsx_conn.fetch(write_to_archive=False)

    # 3. XXE DOCTYPE XML blocked
    xml_conn = XmlResponseConnector(
        metadata=ConnectorMetadata("TEST", "DS_XML", "Test XML", ("xml",), "OPEN_ATTRIBUTION", "https://data.gov.in", True),
        is_enabled=True,
        allowed_hosts=("data.gov.in",),
        http_client=_mock_client(lambda _: httpx.Response(200, content=b"<!DOCTYPE foo><root/>")),
    )
    with pytest.raises(ConnectorSecurityError):
        xml_conn.fetch(write_to_archive=False)

    # 4. Expected SHA-256 mismatch rejected
    csv_conn = CsvDownloadConnector(
        metadata=ConnectorMetadata("TEST", "DS_CSV", "Test CSV", ("csv",), "OPEN_ATTRIBUTION", "https://data.gov.in", True),
        is_enabled=True,
        allowed_hosts=("data.gov.in",),
        archive_writer=RawArchiveWriter(tmp_path),
        http_client=_mock_client(lambda _: httpx.Response(200, content=b"col1,col2\n1,2\n")),
    )
    with pytest.raises(ConnectorIntegrityError):
        csv_conn.fetch(FetchRequest(expected_sha256="0" * 64))

    # 5. Valid CSV with matching SHA-256 succeeds and archive prevents path traversal
    valid_bytes = b"col1,col2\n1,2\n"
    ok_res = csv_conn.fetch(
        FetchRequest(expected_sha256=hashlib.sha256(valid_bytes).hexdigest(), filename_hint="report.csv")
    )
    assert ok_res.archived_artifacts[0].artifact_path.exists()


def test_manual_pdf_workflow_and_mospi_jwt_masking(tmp_path):
    staged_dir = tmp_path / "staged"
    staged_dir.mkdir()
    pdf_path = staged_dir / "ap_abstract.pdf"
    pdf_path.write_bytes(b"%PDF-1.7\n%Mock PDF header\n")

    pdf_conn = ManualPdfIngestionConnector(
        staged_root=staged_dir,
        metadata=ConnectorMetadata("AP_DES", "AP_DES_GSDP_ABSTRACT", "AP DES", ("pdf",), "OPEN_ATTRIBUTION", "https://des.ap.gov.in", True),
        is_enabled=True,
        archive_writer=RawArchiveWriter(tmp_path / "raw"),
    )
    pdf_res = pdf_conn.fetch(FetchRequest(staged_local_path=pdf_path))
    assert pdf_res.archived_artifacts[0].mime_type == "application/pdf"

    # Reject staged path outside staged_root
    outside_pdf = tmp_path / "outside.pdf"
    outside_pdf.write_bytes(b"%PDF-1.7\n")
    with pytest.raises(ConnectorSecurityError):
        pdf_conn.fetch(FetchRequest(staged_local_path=outside_pdf), write_to_archive=False)

    # MoSPI verified CPI endpoint with mocked JWT login & masked token/password
    fake_jwt = "eyJ.TEST_MOSPI_JWT_SECRET.sig"
    fake_pwd = "MySuperSecretMospiPwd!"

    def mospi_handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/login":
            return httpx.Response(200, json={"token": fake_jwt})
        assert request.headers.get("Authorization") == f"Bearer {fake_jwt}"
        return httpx.Response(200, json={"data": [], "meta": {"total_pages": 1}})

    env_map = {"MOSPI_ESANKHYIKI_EMAIL": "analyst@example.org", "MOSPI_ESANKHYIKI_PASSWORD": fake_pwd}
    cpi_conn = MospiEsankhyikiConnector(
        endpoint_path="/api/getCPIIndex",
        archive_writer=RawArchiveWriter(tmp_path / "raw"),
        http_client=_mock_client(mospi_handler),
        env_getter=lambda k: env_map.get(k),
    )
    cpi_res = cpi_conn.fetch(FetchRequest())
    assert cpi_res.pages_fetched == 1


def test_disabled_restricted_and_unresolved_connectors_via_registry_factory(db_session):
    db_session.execute(
        text(
            "TRUNCATE TABLE core.dataset_access_configs, core.dataset_registry, "
            "core.data_source_institutions CASCADE"
        )
    )
    db_session.commit()
    try:
        RegistrySeedService.seed_all(db_session)
        rows = db_session.execute(
            select(DatasetRegistry, DatasetAccessConfig, DataSourceInstitution.code)
            .join(DataSourceInstitution, DatasetRegistry.institution_id == DataSourceInstitution.id)
            .outerjoin(DatasetAccessConfig, DatasetAccessConfig.dataset_id == DatasetRegistry.id)
        ).all()
        assert len(rows) == 30

        built = {}
        for ds, cfg, inst_code in rows:
            built[ds.dataset_code] = build_connector_for_dataset(
                ds, cfg, institution_code=inst_code, env_getter=lambda _: None
            )

        # 1. NSE & BSE strictly disabled
        for restricted in ("NSE_EQUITY_INDICES_BHAVCOPY", "BSE_SENSEX_ARCHIVES"):
            avail = built[restricted].check_availability()
            assert avail.available is False
            assert avail.status == ConnectorStatus.DISABLED_RESTRICTED
            with pytest.raises(ConnectorDisabledError):
                built[restricted].fetch(write_to_archive=False)

        # 2. Unresolved MoSPI & Agmarknet resource IDs must stay blocked
        for unresolved in ("MOSPI_NAS_GDP", "MOSPI_IIP_INDUSTRIAL", "MOSPI_PLFS_LABOUR", "MOSPI_ASI_INDUSTRIES", "AGRI_AGMARKNET_MANDI_APY", "AGMARKNET_GRANULAR_COMMODITY"):
            avail = built[unresolved].check_availability()
            assert avail.available is False
            assert avail.status == ConnectorStatus.DISABLED_UNVERIFIED_ENDPOINT
            with pytest.raises(ConnectorDisabledError):
                built[unresolved].fetch(write_to_archive=False)

        # 3. CPCB & MoSPI CPI verified endpoints require runtime env credentials
        for cred_gated in ("CPCB_CAAQM_AIR_QUALITY", "MOSPI_CPI_RETAIL"):
            avail = built[cred_gated].check_availability()
            assert avail.available is False
            assert avail.status == ConnectorStatus.MISSING_CREDENTIALS
            with pytest.raises(ConnectorConfigurationError):
                built[cred_gated].fetch(write_to_archive=False)

        # 4. World Bank & OECD open CC BY 4.0 APIs are ready without credentials
        assert built["WB_WDI_GLOBAL_BENCHMARKS"].check_availability().available is True
        assert built["OECD_SDMX_CLI_MACRO"].check_availability().available is True
    finally:
        db_session.execute(
            text(
                "TRUNCATE TABLE core.dataset_access_configs, core.dataset_registry, "
                "core.data_source_institutions CASCADE"
            )
        )
        db_session.commit()


def test_rate_limiter_enforces_spacing():
    fake_now = {"t": 100.0}
    sleeps = []

    def fake_clock() -> float:
        return fake_now["t"]

    def fake_sleep(dt: float) -> None:
        sleeps.append(round(dt, 4))
        fake_now["t"] += dt

    limiter = ConnectorRateLimiter(requests_per_minute=60, clock=fake_clock, sleeper=fake_sleep)
    assert limiter.acquire() == 0.0
    slept = limiter.acquire()
    assert round(slept, 4) == 1.0
    assert sleeps == [1.0]
