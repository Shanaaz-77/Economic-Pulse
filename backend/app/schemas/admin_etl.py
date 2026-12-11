"""Pydantic schemas for Admin ETL & Analyst Data Quality Review APIs (/api/v1/admin/etl)."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Dict, List, Literal, Optional
import uuid

from pydantic import BaseModel, Field


class AdminEtlJobItem(BaseModel):
    id: uuid.UUID
    dataset_id: uuid.UUID
    dataset_code: str
    institution_code: str
    trigger_type: str
    triggered_by_user_id: Optional[uuid.UUID] = None
    idempotency_key: str
    target_period_hint: Optional[str] = None
    status: str
    attempt_count: int
    records_fetched: int
    records_passed: int
    records_quarantined: int
    payload_sha256: Optional[str] = None
    started_at: datetime
    finished_at: Optional[datetime] = None
    error_summary: Optional[str] = None


class PaginatedAdminEtlJobsResponse(BaseModel):
    items: List[AdminEtlJobItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminEtlLogItem(BaseModel):
    id: uuid.UUID
    level: str
    stage: str
    message: str
    context_json: Optional[Dict[str, Any]] = None
    logged_at: datetime


class AdminEtlRawRecordItem(BaseModel):
    id: uuid.UUID
    source_url: str
    source_record_id: str
    http_status: Optional[int] = None
    content_type: str
    payload_sha256: str
    raw_blob_uri: Optional[str] = None
    retrieved_at: datetime


class AdminEtlStagingSummaryItem(BaseModel):
    id: uuid.UUID
    indicator_code: str
    region_code: str
    freq_code: str
    methodology_code: str
    vintage_tag: str
    reference_period_label: str
    parsed_original_value: Optional[Decimal] = None
    original_unit_code: str
    dq_state: str


class AdminEtlJobDetailResponse(BaseModel):
    job: AdminEtlJobItem
    logs: List[AdminEtlLogItem]
    raw_records: List[AdminEtlRawRecordItem]
    staging_observations: List[AdminEtlStagingSummaryItem]


class AdminEtlRetryResponse(BaseModel):
    original_job_id: uuid.UUID
    retry_job_id: uuid.UUID
    dataset_code: str
    status: str
    records_fetched: int
    records_passed: int
    records_quarantined: int
    canonical_inserted: int
    message: str


class AdminEtlDatasetItem(BaseModel):
    id: uuid.UUID
    dataset_code: str
    official_name: str
    institution_code: str
    institution_name: str
    priority_tier: str
    redistribution_status: str
    expected_update_cadence: str
    is_active: bool
    connector_type: Optional[str] = None
    response_format: Optional[str] = None
    auth_mechanism: Optional[str] = None
    latest_job_status: Optional[str] = None
    latest_job_at: Optional[datetime] = None
    latest_vintage_tag: Optional[str] = None
    latest_vintage_date: Optional[date] = None
    total_jobs: int = 0
    total_observations: int = 0


class PaginatedAdminEtlDatasetsResponse(BaseModel):
    items: List[AdminEtlDatasetItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminQualityResultItem(BaseModel):
    id: uuid.UUID
    staging_record_id: uuid.UUID
    job_id: uuid.UUID
    indicator_code: str
    region_code: str
    reference_period_label: str
    dq_state: str
    rule_code: str
    severity: str
    outcome: str
    diagnostic_detail: str
    diagnostic_json: Optional[Dict[str, Any]] = None
    reviewed_by_user_id: Optional[uuid.UUID] = None
    review_decision: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime


class PaginatedAdminQualityResultsResponse(BaseModel):
    items: List[AdminQualityResultItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminQuarantinedItem(BaseModel):
    id: uuid.UUID
    job_id: uuid.UUID
    raw_record_id: uuid.UUID
    dataset_code: str
    indicator_code: str
    region_code: str
    freq_code: str
    methodology_code: str
    vintage_tag: str
    source_record_id: str
    period_start_date: Optional[date] = None
    period_end_date: Optional[date] = None
    reference_period_label: str
    raw_value_text: Optional[str] = None
    parsed_original_value: Optional[Decimal] = None
    original_unit_code: str
    normalized_unit_code: str
    revision_status: str
    dq_state: str
    processed_at: datetime
    validation_results: List[AdminQualityResultItem]


class PaginatedAdminQuarantinedResponse(BaseModel):
    items: List[AdminQuarantinedItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class AdminQuarantinedDetailResponse(BaseModel):
    observation: AdminQuarantinedItem
    raw_source_url: str
    raw_payload_sha256: str
    raw_blob_uri: Optional[str] = None
    retrieved_at: datetime
    can_approve_shock: bool
    blocking_error_count: int


class AdminQuarantineReviewRequest(BaseModel):
    decision: Literal["CONFIRMED_VALID_SHOCK", "CONFIRMED_BAD_DATA"]
    explanation: str = Field(min_length=8, max_length=1000)


class AdminQuarantineReviewResponse(BaseModel):
    staging_id: uuid.UUID
    previous_dq_state: str
    new_dq_state: str
    decision: str
    explanation: str
    reviewed_by_user_id: uuid.UUID
    reviewed_by_email: str
    reviewed_at: datetime
    promoted_to_core: bool
    canonical_observation_id: Optional[uuid.UUID] = None
    preserved_validation_rules: List[str]
