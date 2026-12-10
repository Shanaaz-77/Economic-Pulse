"""Phase 6.1 integration tests for Analyst DQ Review & Admin ETL APIs (/api/v1/admin/etl)."""

from __future__ import annotations

from datetime import date, datetime, timezone
from decimal import Decimal
import json
import uuid

import httpx
import pytest
from sqlalchemy import select, text

from app.core.permissions import RoleName
from app.core.security import hash_password
from app.db.models.audit import AuditEvent
from app.db.models.core_metadata import DatasetRegistry
from app.db.models.core_observations import EconomicObservation
from app.db.models.raw_ingestion import IngestionJob, IngestionLog, RawDatasetRecord
from app.db.models.staging_dq import DataValidationResult, StagingObservation
from app.db.models.user import User
from app.pipelines.base import FetchRequest
from app.pipelines.etl_runner import EndToEndEtlPipeline
from app.repositories.user_repo import UserRepository
from app.services.admin_etl_service import AdminEtlService
from app.services.dimension_seed_service import DimensionSeedService
from app.services.registry_seed_service import RegistrySeedService

STRONG_PASS = "MacroPulse#2026!"


@pytest.fixture(autouse=True)
def reset_etl_tables(db_session):
    db_name = db_session.execute(text("SELECT current_database()")).scalar_one()
    assert db_name.endswith("_test")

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


def _create_verified_user(db_session, *, email: str, full_name: str, is_admin: bool = False) -> User:
    reg_role = UserRepository.ensure_role(db_session, RoleName.REGISTERED_USER.value)
    admin_role = UserRepository.ensure_role(db_session, RoleName.ADMIN.value)
    user = UserRepository.create_user(
        db_session,
        email=email.lower(),
        full_name=full_name,
        password_hash=hash_password(STRONG_PASS),
        email_verified=True,
        status="active",
    )
    UserRepository.assign_role(db_session, user, reg_role)
    if is_admin:
        UserRepository.assign_role(db_session, user, admin_role)
    db_session.commit()
    return user


def _login(client, email: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": STRONG_PASS})
    assert resp.status_code == 200, resp.text
    return resp.json()["csrf_token"]


def _seed_shock_batch(db_session, tmp_path):
    """Ingest a World Bank growth series where 2020 (-5.77772471) triggers MAD outlier quarantine."""
    rows = [
        {"indicator": {"id": "NY.GDP.MKTP.KD.ZG", "value": "GDP growth"}, "country": {"id": "IN", "value": "India"}, "countryiso3code": "IND", "date": str(y), "value": v}
        for y, v in [
            (2016, 8.256),
            (2017, 6.795),
            (2018, 6.453),
            (2019, 3.871),
            (2020, -5.77772471),
            (2021, 9.05),
            (2022, 7.0),
            (2023, 8.15),
        ]
    ]
    payload = json.dumps([{"page": 1, "pages": 1, "per_page": 20, "total": len(rows), "lastupdated": "2026-11-11"}, rows]).encode("utf-8")

    with httpx.Client(
        transport=httpx.MockTransport(
            lambda _r: httpx.Response(200, content=payload, headers={"content-type": "application/json"})
        )
    ) as http:
        pipeline = EndToEndEtlPipeline(archive_root=tmp_path, http_client=http, sleeper=lambda _s: None)
        res = pipeline.run(
            db_session,
            dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
            request=FetchRequest(endpoint_params={"iso": "IND", "indicator_code": "NY.GDP.MKTP.KD.ZG"}),
            target_period_hint="shock_batch",
        )
    return res


def test_admin_etl_rbac_boundaries_and_inspection_endpoints(client, db_session, tmp_path):
    _create_verified_user(db_session, email="analyst_viewer@example.org", full_name="Viewer", is_admin=False)
    _create_verified_user(db_session, email="etl_admin@example.org", full_name="ETL Admin", is_admin=True)
    res = _seed_shock_batch(db_session, tmp_path)

    quarantined = db_session.execute(
        select(StagingObservation).where(StagingObservation.dq_state == "QUARANTINED")
    ).scalar_one()

    endpoints = [
        ("GET", "/api/v1/admin/etl/jobs"),
        ("GET", f"/api/v1/admin/etl/jobs/{res.ingestion.job_id}"),
        ("GET", "/api/v1/admin/etl/datasets"),
        ("GET", "/api/v1/admin/etl/quality-results"),
        ("GET", "/api/v1/admin/etl/quarantined"),
        ("GET", f"/api/v1/admin/etl/quarantined/{quarantined.id}"),
    ]

    # 1. Guest rejected with 401
    for method, url in endpoints:
        assert client.request(method, url).status_code == 401

    # 2. Non-admin registered user rejected with 403
    user_csrf = _login(client, "analyst_viewer@example.org")
    for method, url in endpoints:
        assert client.request(method, url).status_code == 403
    assert (
        client.post(
            f"/api/v1/admin/etl/quarantined/{quarantined.id}/review",
            json={"decision": "CONFIRMED_VALID_SHOCK", "explanation": "Unauthorized check"},
            headers={"X-CSRF-Token": user_csrf},
        ).status_code
        == 403
    )

    # 3. Admin authenticated can inspect all endpoints
    admin_csrf = _login(client, "etl_admin@example.org")
    assert admin_csrf

    jobs_resp = client.get("/api/v1/admin/etl/jobs")
    assert jobs_resp.status_code == 200
    assert jobs_resp.json()["total"] == 1
    assert jobs_resp.json()["items"][0]["records_quarantined"] == 1

    job_detail = client.get(f"/api/v1/admin/etl/jobs/{res.ingestion.job_id}").json()
    assert len(job_detail["logs"]) >= 2
    assert len(job_detail["raw_records"]) == 1
    assert len(job_detail["staging_observations"]) == 8

    ds_resp = client.get("/api/v1/admin/etl/datasets")
    assert ds_resp.status_code == 200
    assert ds_resp.json()["total"] == 30

    dq_resp = client.get("/api/v1/admin/etl/quality-results?outcome=OUTLIER_FLAGGED")
    assert dq_resp.status_code == 200
    assert dq_resp.json()["total"] == 1

    q_detail = client.get(f"/api/v1/admin/etl/quarantined/{quarantined.id}")
    assert q_detail.status_code == 200
    assert q_detail.json()["can_approve_shock"] is True
    assert q_detail.json()["observation"]["reference_period_label"] == "2020"


def test_quarantine_review_shock_approval_duplicate_prevention_and_audit(client, db_session, tmp_path):
    admin = _create_verified_user(db_session, email="chief_analyst@example.org", full_name="Chief Analyst", is_admin=True)
    _seed_shock_batch(db_session, tmp_path)

    quarantined = db_session.execute(
        select(StagingObservation).where(StagingObservation.dq_state == "QUARANTINED")
    ).scalar_one()
    assert quarantined.parsed_original_value == Decimal("-5.77772471")

    admin_csrf = _login(client, "chief_analyst@example.org")

    # Missing CSRF rejected
    no_csrf = client.post(
        f"/api/v1/admin/etl/quarantined/{quarantined.id}/review",
        json={"decision": "CONFIRMED_VALID_SHOCK", "explanation": "Missing CSRF should block"},
    )
    assert no_csrf.status_code == 403

    # Approve genuine 2020 contraction shock with explicit explanation
    ok_resp = client.post(
        f"/api/v1/admin/etl/quarantined/{quarantined.id}/review",
        json={
            "decision": "CONFIRMED_VALID_SHOCK",
            "explanation": "Verified genuine COVID-19 contraction against official World Bank WDI 2026-11-11 release.",
        },
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert ok_resp.status_code == 200, ok_resp.text
    body = ok_resp.json()
    assert body["previous_dq_state"] == "QUARANTINED"
    assert body["new_dq_state"] == "PASSED"
    assert body["promoted_to_core"] is True
    assert body["canonical_observation_id"] is not None
    assert body["reviewed_by_email"] == "chief_analyst@example.org"
    assert "DQ_STATISTICAL_OUTLIER:WARNING:OUTLIER_FLAGGED" in body["preserved_validation_rules"]

    # Confirm DB states: original validation rule/outcome preserved intact + canonical row promoted
    dv = db_session.execute(
        select(DataValidationResult).where(DataValidationResult.staging_record_id == quarantined.id)
    ).scalar_one()
    assert dv.rule_code == "DQ_STATISTICAL_OUTLIER"
    assert dv.severity == "WARNING"
    assert dv.outcome == "OUTLIER_FLAGGED"
    assert dv.review_decision == "CONFIRMED_VALID_SHOCK"
    assert dv.reviewed_by_user_id == admin.id

    obs = db_session.execute(
        select(EconomicObservation).where(EconomicObservation.staging_record_id == quarantined.id)
    ).scalar_one()
    assert obs.validation_status == "PASSED_OUTLIER_VERIFIED"
    assert obs.is_outlier_flagged is True

    # Audit event persisted
    audit_ev = db_session.execute(
        select(AuditEvent).where(
            AuditEvent.action == "etl.quarantine.review",
            AuditEvent.target_id == str(quarantined.id),
        )
    ).scalar_one()
    assert audit_ev.actor_id == admin.id
    assert audit_ev.outcome == "success"

    # Duplicate/conflicting second review blocked with 409
    dup_resp = client.post(
        f"/api/v1/admin/etl/quarantined/{quarantined.id}/review",
        json={
            "decision": "CONFIRMED_BAD_DATA",
            "explanation": "Conflicting second review attempt should be rejected.",
        },
        headers={"X-CSRF-Token": admin_csrf},
    )
    assert dup_resp.status_code == 409
    assert dup_resp.json()["error"]["code"] == "DUPLICATE_REVIEW_CONFLICT"


def test_quarantine_reject_bad_data_and_block_error_approval(client, db_session):
    _create_verified_user(db_session, email="dq_reviewer@example.org", full_name="DQ Reviewer", is_admin=True)
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()

    job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="manual_admin",
        idempotency_key=f"q_mix_{uuid.uuid4().hex}",
        status="partial_quarantined",
        attempt_count=1,
    )
    db_session.add(job)
    db_session.flush()
    raw_rec = RawDatasetRecord(
        job_id=job.id,
        dataset_id=wb_ds.id,
        source_url="https://api.worldbank.org/v2/test",
        source_record_id="test_src",
        http_status=200,
        content_type="application/json",
        payload_sha256="b" * 64,
        raw_payload_json={"meta": {}, "records": []},
        retrieved_at=datetime.now(timezone.utc),
    )
    db_session.add(raw_rec)
    db_session.flush()

    st_outlier = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="IND",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        vintage_tag="V_BAD",
        source_record_id="bad_outlier_1",
        period_start_date=date(2019, 1, 1),
        period_end_date=date(2019, 12, 31),
        reference_period_label="2019",
        raw_value_text="999.0",
        parsed_original_value=Decimal("999.0"),
        original_unit_code="PCT_YOY",
        normalized_unit_code="PCT_YOY",
        revision_status="Actual",
        dq_state="QUARANTINED",
    )
    st_error = StagingObservation(
        job_id=job.id,
        raw_record_id=raw_rec.id,
        indicator_code="WB_GDP_GROWTH_PCT",
        region_code="BAD_REG",
        freq_code="A",
        methodology_code="WB_WDI_GDP_GROWTH_2015",
        vintage_tag="V_BAD",
        source_record_id="err_row_2",
        period_start_date=date(2018, 1, 1),
        period_end_date=date(2018, 12, 31),
        reference_period_label="2018",
        raw_value_text="6.5",
        parsed_original_value=Decimal("6.5"),
        original_unit_code="PCT_YOY",
        normalized_unit_code="PCT_YOY",
        revision_status="Actual",
        dq_state="QUARANTINED",
    )
    db_session.add_all([st_outlier, st_error])
    db_session.flush()

    db_session.add_all(
        [
            DataValidationResult(
                staging_record_id=st_outlier.id,
                job_id=job.id,
                rule_code="DQ_STATISTICAL_OUTLIER",
                severity="WARNING",
                outcome="OUTLIER_FLAGGED",
                diagnostic_detail="Spurious 999% growth value.",
            ),
            DataValidationResult(
                staging_record_id=st_error.id,
                job_id=job.id,
                rule_code="DQ_GEOGRAPHIC_INCONSISTENCY",
                severity="ERROR",
                outcome="FAILED",
                diagnostic_detail="Unregistered region BAD_REG.",
            ),
        ]
    )
    db_session.commit()

    csrf = _login(client, "dq_reviewer@example.org")

    # Blocking ERROR row cannot be approved as valid shock
    blocked = client.post(
        f"/api/v1/admin/etl/quarantined/{st_error.id}/review",
        json={"decision": "CONFIRMED_VALID_SHOCK", "explanation": "Should fail because ERROR exists."},
        headers={"X-CSRF-Token": csrf},
    )
    assert blocked.status_code == 409
    assert blocked.json()["error"]["code"] == "BLOCKING_VALIDATION_ERRORS"

    # Reject erroneous outlier -> moves to REJECTED without entering core
    rejected = client.post(
        f"/api/v1/admin/etl/quarantined/{st_outlier.id}/review",
        json={"decision": "CONFIRMED_BAD_DATA", "explanation": "Confirmed decimal shift error against official report."},
        headers={"X-CSRF-Token": csrf},
    )
    assert rejected.status_code == 200
    assert rejected.json()["new_dq_state"] == "REJECTED"
    assert rejected.json()["promoted_to_core"] is False
    assert (
        db_session.execute(
            select(EconomicObservation).where(EconomicObservation.staging_record_id == st_outlier.id)
        ).scalar_one_or_none()
        is None
    )


def test_etl_job_retry_safety(client, db_session, tmp_path, monkeypatch):
    admin = _create_verified_user(db_session, email="retry_admin@example.org", full_name="Retry Admin", is_admin=True)
    wb_ds = db_session.execute(
        select(DatasetRegistry).where(DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS")
    ).scalar_one()

    failed_job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="scheduled",
        idempotency_key=f"failed_{uuid.uuid4().hex}",
        target_period_hint="retry_test_hint",
        status="failed",
        attempt_count=1,
        error_summary="Transient upstream 503",
    )
    completed_job = IngestionJob(
        dataset_id=wb_ds.id,
        trigger_type="scheduled",
        idempotency_key=f"done_{uuid.uuid4().hex}",
        target_period_hint="done_hint",
        status="completed",
        attempt_count=1,
    )
    db_session.add_all([failed_job, completed_job])
    db_session.flush()
    db_session.add(
        IngestionLog(
            job_id=failed_job.id,
            level="INFO",
            stage="fetch",
            message="Started fetch",
            context_json={"endpoint_params": {"iso": "IND", "indicator_code": "SP.POP.TOTL"}, "query_params": {}},
        )
    )
    db_session.commit()

    csrf = _login(client, "retry_admin@example.org")

    # Retrying completed job rejected safely
    bad_retry = client.post(
        f"/api/v1/admin/etl/jobs/{completed_job.id}/retry",
        headers={"X-CSRF-Token": csrf},
    )
    assert bad_retry.status_code == 409
    assert bad_retry.json()["error"]["code"] == "INVALID_JOB_RETRY_STATE"

    # Retrying failed job executes full pipeline cleanly with mocked HTTP
    body = json.dumps(
        [
            {"page": 1, "pages": 1, "per_page": 1, "total": 1, "lastupdated": "2026-11-11"},
            [{"indicator": {"id": "SP.POP.TOTL", "value": "Population"}, "country": {"id": "IN", "value": "India"}, "countryiso3code": "IND", "date": "2024", "value": 1450935791}],
        ]
    ).encode("utf-8")

    class _PatchedPipeline(EndToEndEtlPipeline):
        def __init__(self, **_kwargs):
            client_mock = httpx.Client(
                transport=httpx.MockTransport(
                    lambda _r: httpx.Response(200, content=body, headers={"content-type": "application/json"})
                )
            )
            super().__init__(archive_root=tmp_path, http_client=client_mock, sleeper=lambda _s: None)

    monkeypatch.setattr("app.services.admin_etl_service.EndToEndEtlPipeline", _PatchedPipeline)

    ok_retry = client.post(
        f"/api/v1/admin/etl/jobs/{failed_job.id}/retry",
        headers={"X-CSRF-Token": csrf},
    )
    assert ok_retry.status_code == 200, ok_retry.text
    rj = ok_retry.json()
    assert rj["original_job_id"] == str(failed_job.id)
    assert rj["retry_job_id"] != str(failed_job.id)
    assert rj["canonical_inserted"] == 1
    assert (
        db_session.execute(
            select(AuditEvent).where(
                AuditEvent.action == "etl.job.retry",
                AuditEvent.target_id == rj["retry_job_id"],
                AuditEvent.actor_id == admin.id,
            )
        ).scalar_one_or_none()
        is not None
    )
