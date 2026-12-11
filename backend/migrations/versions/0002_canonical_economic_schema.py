"""Canonical economic schemas (core, raw, staging, analytics, ml) and 26 domain tables.

Revision ID: 0002_canonical_economic_schema
Revises: 0001_initial_auth_and_audit
Create Date: 2026-12-05 22:55:00
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0002_canonical_economic_schema"
down_revision: Union[str, None] = "0001_initial_auth_and_audit"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

DOMAIN_SCHEMAS = ("raw", "staging", "core", "analytics", "ml")


def upgrade() -> None:
    for schema_name in DOMAIN_SCHEMAS:
        op.execute(sa.text(f"CREATE SCHEMA IF NOT EXISTS {schema_name}"))

    # 1. core independent lookups
    op.create_table(
        "data_source_institutions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("code", sa.String(length=48), nullable=False),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("short_name", sa.String(length=64), nullable=False),
        sa.Column("jurisdiction", sa.String(length=32), nullable=False),
        sa.Column("official_url", sa.String(length=512), nullable=False),
        sa.Column("default_license_type", sa.String(length=64), nullable=False),
        sa.Column("requires_legal_clearance", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "jurisdiction IN ('india_central', 'india_state', 'international')",
            name="ck_institutions_jurisdiction",
        ),
        sa.CheckConstraint(
            "default_license_type IN ('GODL_INDIA', 'CC_BY_4_0', 'NIC_ATTRIBUTION', 'RESTRICTED_COMMERCIAL', 'REQUIRES_LEGAL_REVIEW')",
            name="ck_institutions_license_type",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code", name="uq_institutions_code"),
        schema="core",
    )
    op.create_index(
        "ix_institutions_jurisdiction",
        "data_source_institutions",
        ["jurisdiction"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "units_and_currencies",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("unit_code", sa.String(length=48), nullable=False),
        sa.Column("display_symbol", sa.String(length=32), nullable=False),
        sa.Column("dimension_family", sa.String(length=32), nullable=False),
        sa.Column("canonical_unit_code", sa.String(length=48), nullable=False),
        sa.Column("scale_to_canonical", sa.Numeric(precision=20, scale=10), server_default="1.0", nullable=False),
        sa.CheckConstraint("scale_to_canonical > 0", name="ck_units_positive_scale"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("unit_code", name="uq_units_code"),
        schema="core",
    )
    op.create_index("ix_units_family", "units_and_currencies", ["dimension_family"], unique=False, schema="core")

    op.create_table(
        "frequency_definitions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("freq_code", sa.String(length=8), nullable=False),
        sa.Column("name", sa.String(length=32), nullable=False),
        sa.Column("approx_days", sa.Integer(), nullable=False),
        sa.Column("allowed_rollup_method", sa.String(length=32), nullable=False),
        sa.CheckConstraint("approx_days > 0", name="ck_freq_approx_days_positive"),
        sa.CheckConstraint(
            "allowed_rollup_method IN ('mean', 'end_of_period', 'sum_flow', 'none_cumulative')",
            name="ck_freq_rollup_method",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("freq_code", name="uq_freq_code"),
        schema="core",
    )

    op.create_table(
        "geographic_regions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_code", sa.String(length=48), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("region_level", sa.String(length=24), nullable=False),
        sa.Column("parent_region_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("iso_code", sa.String(length=16), nullable=True),
        sa.Column("lgd_code", sa.String(length=32), nullable=True),
        sa.Column("latitude", sa.Numeric(precision=9, scale=6), nullable=True),
        sa.Column("longitude", sa.Numeric(precision=9, scale=6), nullable=True),
        sa.Column("valid_from", sa.Date(), server_default="1950-01-01", nullable=False),
        sa.Column("valid_to", sa.Date(), nullable=True),
        sa.Column("successor_region_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("geometry_key", sa.String(length=64), nullable=True),
        sa.CheckConstraint(
            "region_level IN ('global', 'country', 'state', 'ut', 'district', 'city', 'station_or_mandi')",
            name="ck_regions_level",
        ),
        sa.CheckConstraint("valid_to IS NULL OR valid_to >= valid_from", name="ck_regions_validity_window"),
        sa.ForeignKeyConstraint(["parent_region_id"], ["core.geographic_regions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["successor_region_id"], ["core.geographic_regions.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("region_code", name="uq_regions_code"),
        schema="core",
    )
    op.create_index("ix_regions_lgd", "geographic_regions", ["lgd_code"], unique=False, schema="core")
    op.create_index(
        "ix_regions_parent_level",
        "geographic_regions",
        ["parent_region_id", "region_level"],
        unique=False,
        schema="core",
    )

    # 2. core dataset catalog & dimensions
    op.create_table(
        "dataset_registry",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("institution_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_code", sa.String(length=80), nullable=False),
        sa.Column("official_name", sa.String(length=255), nullable=False),
        sa.Column("priority_tier", sa.String(length=8), nullable=False),
        sa.Column("source_portal_url", sa.String(length=512), nullable=False),
        sa.Column("redistribution_status", sa.String(length=48), nullable=False),
        sa.Column("legal_notes", sa.Text(), nullable=True),
        sa.Column("expected_update_cadence", sa.String(length=32), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("priority_tier IN ('P0', 'P1', 'P2')", name="ck_dataset_priority"),
        sa.CheckConstraint(
            "redistribution_status IN ('OPEN_ATTRIBUTION', 'NON_COMMERCIAL_ONLY', 'PERMISSION_REQUIRED', 'COMMERCIAL_LICENSE_REQUIRED')",
            name="ck_dataset_redistribution_status",
        ),
        sa.ForeignKeyConstraint(["institution_id"], ["core.data_source_institutions.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_code", name="uq_dataset_registry_code"),
        schema="core",
    )
    op.create_index(
        "ix_dataset_registry_inst_tier",
        "dataset_registry",
        ["institution_id", "priority_tier"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "dataset_access_configs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("connector_type", sa.String(length=32), nullable=False),
        sa.Column("base_url", sa.String(length=512), nullable=False),
        sa.Column("endpoint_template", sa.String(length=512), nullable=True),
        sa.Column("response_format", sa.String(length=24), nullable=False),
        sa.Column("auth_mechanism", sa.String(length=32), nullable=False),
        sa.Column("credential_env_key", sa.String(length=128), nullable=True),
        sa.Column("rate_limit_rpm", sa.Integer(), nullable=True),
        sa.Column("cron_schedule", sa.String(length=64), nullable=True),
        sa.Column("connector_params_json", postgresql.JSONB(astext_type=sa.Text()), server_default="{}", nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "connector_type IN ('REST_JSON', 'SDMX_REST', 'OGD_API', 'HTTP_XLSX', 'HTTP_CSV', 'HTTP_NETCDF', 'PDF_MANUAL_ASSISTED')",
            name="ck_dataset_access_connector_type",
        ),
        sa.CheckConstraint(
            "response_format IN ('json', 'sdmx_json', 'csv', 'xlsx', 'netcdf', 'pdf', 'xml')",
            name="ck_dataset_access_response_format",
        ),
        sa.CheckConstraint(
            "auth_mechanism IN ('none', 'api_key_query', 'api_key_header', 'jwt_login', 'portal_session')",
            name="ck_dataset_access_auth_mechanism",
        ),
        sa.ForeignKeyConstraint(["dataset_id"], ["core.dataset_registry.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", name="uq_dataset_access_dataset_id"),
        schema="core",
    )
    op.create_index(
        "ix_dataset_access_connector_type",
        "dataset_access_configs",
        ["connector_type"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "dataset_publications",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("publication_title", sa.String(length=255), nullable=False),
        sa.Column("official_release_url", sa.String(length=512), nullable=True),
        sa.Column("publication_date", sa.Date(), nullable=False),
        sa.Column("published_timestamp", sa.DateTime(timezone=True), nullable=True),
        sa.Column("release_notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["dataset_id"], ["core.dataset_registry.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", "publication_date", "publication_title", name="uq_dataset_pub_release"),
        schema="core",
    )
    op.create_index(
        "ix_dataset_pub_date",
        "dataset_publications",
        ["dataset_id", "publication_date"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "data_vintages",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("publication_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("vintage_date", sa.Date(), nullable=False),
        sa.Column("revision_status", sa.String(length=24), nullable=False),
        sa.Column("vintage_tag", sa.String(length=64), nullable=False),
        sa.Column("supersedes_vintage_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "revision_status IN ('Advance', 'Quick', 'Provisional', 'BE', 'RE', 'Revised', 'Final', 'Actual')",
            name="ck_vintages_rev_status",
        ),
        sa.ForeignKeyConstraint(["dataset_id"], ["core.dataset_registry.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["publication_id"], ["core.dataset_publications.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["supersedes_vintage_id"], ["core.data_vintages.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", "vintage_tag", name="uq_data_vintages_tag"),
        schema="core",
    )
    op.create_index(
        "ix_data_vintages_dataset_date",
        "data_vintages",
        ["dataset_id", "vintage_date"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "economic_indicators",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("indicator_code", sa.String(length=80), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("short_label", sa.String(length=64), nullable=False),
        sa.Column("domain_category", sa.String(length=48), nullable=False),
        sa.Column("primary_dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("canonical_unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("canonical_frequency_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("higher_is_better", sa.Boolean(), nullable=True),
        sa.Column("priority_tier", sa.String(length=8), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("editorial_dossier_json", postgresql.JSONB(astext_type=sa.Text()), server_default="{}", nullable=False),
        sa.Column("is_public", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("priority_tier IN ('P0', 'P1', 'P2')", name="ck_indicators_priority"),
        sa.ForeignKeyConstraint(["canonical_frequency_id"], ["core.frequency_definitions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["canonical_unit_id"], ["core.units_and_currencies.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["primary_dataset_id"], ["core.dataset_registry.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("indicator_code", name="uq_indicators_code"),
        schema="core",
    )
    op.create_index(
        "ix_indicators_domain_tier",
        "economic_indicators",
        ["domain_category", "priority_tier"],
        unique=False,
        schema="core",
    )

    op.create_table(
        "methodology_versions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("methodology_code", sa.String(length=80), nullable=False),
        sa.Column("indicator_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("base_year", sa.String(length=24), nullable=True),
        sa.Column("price_basis", sa.String(length=24), nullable=False),
        sa.Column("calendar_system", sa.String(length=24), nullable=False),
        sa.Column("effective_from", sa.Date(), nullable=True),
        sa.Column("effective_to", sa.Date(), nullable=True),
        sa.Column("methodology_reference_url", sa.String(length=512), nullable=True),
        sa.Column("methodology_summary", sa.Text(), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.CheckConstraint(
            "price_basis IN ('constant', 'current', 'index', 'rate_pct', 'ratio', 'physical')",
            name="ck_methodology_price_basis",
        ),
        sa.CheckConstraint(
            "calendar_system IN ('FY_APR_MAR', 'CALENDAR', 'AGRI_JUL_JUN')",
            name="ck_methodology_calendar_system",
        ),
        sa.CheckConstraint(
            "effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from",
            name="ck_methodology_effective_dates",
        ),
        sa.ForeignKeyConstraint(["indicator_id"], ["core.economic_indicators.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("methodology_code", name="uq_methodology_code"),
        schema="core",
    )
    op.create_index("ix_methodology_base_year", "methodology_versions", ["base_year"], unique=False, schema="core")

    # 3. raw layer
    op.create_table(
        "ingestion_jobs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("trigger_type", sa.String(length=24), nullable=False),
        sa.Column("triggered_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("idempotency_key", sa.String(length=128), nullable=False),
        sa.Column("target_period_hint", sa.String(length=64), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="pending", nullable=False),
        sa.Column("attempt_count", sa.Integer(), server_default="0", nullable=False),
        sa.Column("records_fetched", sa.Integer(), server_default="0", nullable=False),
        sa.Column("records_passed", sa.Integer(), server_default="0", nullable=False),
        sa.Column("records_quarantined", sa.Integer(), server_default="0", nullable=False),
        sa.Column("payload_sha256", sa.String(length=64), nullable=True),
        sa.Column("correlation_id", sa.String(length=128), server_default="-", nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("error_summary", sa.Text(), nullable=True),
        sa.CheckConstraint(
            "trigger_type IN ('scheduled', 'manual_admin', 'backfill')",
            name="ck_ingestion_jobs_trigger_type",
        ),
        sa.CheckConstraint(
            "status IN ('pending', 'running', 'completed', 'partial_quarantined', 'failed')",
            name="ck_ingestion_jobs_status",
        ),
        sa.CheckConstraint(
            "attempt_count >= 0 AND records_fetched >= 0 AND records_passed >= 0 AND records_quarantined >= 0",
            name="ck_ingestion_jobs_non_negative_counts",
        ),
        sa.ForeignKeyConstraint(["dataset_id"], ["core.dataset_registry.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["triggered_by_user_id"], ["public.users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("idempotency_key", name="uq_ingestion_jobs_idemp"),
        schema="raw",
    )
    op.create_index("ix_ingestion_jobs_dataset_started", "ingestion_jobs", ["dataset_id", "started_at"], unique=False, schema="raw")
    op.create_index("ix_ingestion_jobs_status", "ingestion_jobs", ["status"], unique=False, schema="raw")

    op.create_table(
        "ingestion_logs",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("level", sa.String(length=16), nullable=False),
        sa.Column("stage", sa.String(length=32), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column("context_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("logged_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("level IN ('INFO', 'WARNING', 'ERROR')", name="ck_ingestion_logs_level"),
        sa.CheckConstraint("stage IN ('fetch', 'parse', 'stage', 'validate', 'promote')", name="ck_ingestion_logs_stage"),
        sa.ForeignKeyConstraint(["job_id"], ["raw.ingestion_jobs.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="raw",
    )
    op.create_index("ix_ingestion_logs_job_time", "ingestion_logs", ["job_id", "logged_at"], unique=False, schema="raw")

    op.create_table(
        "raw_dataset_records",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("dataset_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_url", sa.String(length=512), nullable=False),
        sa.Column("source_record_id", sa.String(length=255), nullable=False),
        sa.Column("http_status", sa.Integer(), nullable=True),
        sa.Column("content_type", sa.String(length=64), nullable=False),
        sa.Column("payload_sha256", sa.String(length=64), nullable=False),
        sa.Column("raw_payload_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("raw_blob_uri", sa.String(length=512), nullable=True),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["dataset_id"], ["core.dataset_registry.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["job_id"], ["raw.ingestion_jobs.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("dataset_id", "source_record_id", "payload_sha256", name="uq_raw_records_dedup"),
        schema="raw",
    )
    op.create_index("ix_raw_records_job", "raw_dataset_records", ["job_id"], unique=False, schema="raw")
    op.create_index(
        "ix_raw_records_retrieved_brin",
        "raw_dataset_records",
        ["retrieved_at"],
        unique=False,
        postgresql_using="brin",
        schema="raw",
    )

    # 4. staging layer
    op.create_table(
        "staging_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("raw_record_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("indicator_code", sa.String(length=80), nullable=False),
        sa.Column("region_code", sa.String(length=48), nullable=False),
        sa.Column("freq_code", sa.String(length=8), nullable=False),
        sa.Column("methodology_code", sa.String(length=80), nullable=False),
        sa.Column("vintage_tag", sa.String(length=64), nullable=False),
        sa.Column("source_record_id", sa.String(length=255), nullable=False),
        sa.Column("period_start_date", sa.Date(), nullable=True),
        sa.Column("period_end_date", sa.Date(), nullable=True),
        sa.Column("reference_period_label", sa.String(length=64), nullable=False),
        sa.Column("raw_value_text", sa.String(length=64), nullable=True),
        sa.Column("parsed_original_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("original_unit_code", sa.String(length=48), nullable=False),
        sa.Column("candidate_normalized_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("normalized_unit_code", sa.String(length=48), nullable=False),
        sa.Column("revision_status", sa.String(length=24), nullable=False),
        sa.Column("publication_date", sa.Date(), nullable=True),
        sa.Column("is_ytd_cumulative", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("dq_state", sa.String(length=24), server_default="PENDING", nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("dq_state IN ('PENDING', 'PASSED', 'QUARANTINED', 'REJECTED')", name="ck_staging_dq_state"),
        sa.CheckConstraint(
            "period_end_date IS NULL OR period_start_date IS NULL OR period_end_date >= period_start_date",
            name="ck_staging_period_order",
        ),
        sa.ForeignKeyConstraint(["job_id"], ["raw.ingestion_jobs.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["raw_record_id"], ["raw.raw_dataset_records.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        schema="staging",
    )
    op.create_index("ix_staging_job_state", "staging_observations", ["job_id", "dq_state"], unique=False, schema="staging")
    op.create_index(
        "ix_staging_lookup",
        "staging_observations",
        ["indicator_code", "region_code", "period_start_date"],
        unique=False,
        schema="staging",
    )

    op.create_table(
        "data_validation_results",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("staging_record_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("job_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("rule_code", sa.String(length=48), nullable=False),
        sa.Column("severity", sa.String(length=16), nullable=False),
        sa.Column("outcome", sa.String(length=24), nullable=False),
        sa.Column("diagnostic_detail", sa.Text(), nullable=False),
        sa.Column("diagnostic_json", postgresql.JSONB(astext_type=sa.Text()), nullable=True),
        sa.Column("reviewed_by_user_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("review_decision", sa.String(length=24), nullable=True),
        sa.Column("reviewed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("severity IN ('ERROR', 'WARNING', 'INFO')", name="ck_dq_severity"),
        sa.CheckConstraint("outcome IN ('PASSED', 'FAILED', 'OUTLIER_FLAGGED')", name="ck_dq_outcome"),
        sa.CheckConstraint(
            "review_decision IS NULL OR review_decision IN ('CONFIRMED_VALID_SHOCK', 'CONFIRMED_BAD_DATA')",
            name="ck_dq_review_decision",
        ),
        sa.ForeignKeyConstraint(["job_id"], ["raw.ingestion_jobs.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["reviewed_by_user_id"], ["public.users.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["staging_record_id"], ["staging.staging_observations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="staging",
    )
    op.create_index(
        "ix_dq_results_job_outcome",
        "data_validation_results",
        ["job_id", "outcome", "severity"],
        unique=False,
        schema="staging",
    )
    op.create_index(
        "ix_dq_results_staging",
        "data_validation_results",
        ["staging_record_id"],
        unique=False,
        schema="staging",
    )

    # 5. core validated economic observations
    op.create_table(
        "economic_observations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("frequency_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("methodology_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("vintage_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("staging_record_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("period_start_date", sa.Date(), nullable=False),
        sa.Column("period_end_date", sa.Date(), nullable=False),
        sa.Column("reference_period_label", sa.String(length=64), nullable=False),
        sa.Column("is_ytd_cumulative", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("source_record_id", sa.String(length=255), nullable=False),
        sa.Column("original_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("original_unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("normalized_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("normalized_unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("is_missing", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("is_outlier_flagged", sa.Boolean(), server_default="false", nullable=False),
        sa.Column("is_latest_for_period", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("data_status", sa.String(length=32), nullable=False),
        sa.Column("validation_status", sa.String(length=24), nullable=False),
        sa.Column("retrieved_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("validated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("period_end_date >= period_start_date", name="ck_obs_period_order"),
        sa.CheckConstraint(
            "validation_status IN ('PASSED', 'PASSED_OUTLIER_VERIFIED')",
            name="ck_obs_validation_gate",
        ),
        sa.CheckConstraint(
            "data_status IN ('Official_Verified', 'Licensed_Market', 'Delayed_EOD')",
            name="ck_obs_data_status",
        ),
        sa.CheckConstraint(
            "(is_missing = true AND original_value IS NULL AND normalized_value IS NULL) OR (is_missing = false AND original_value IS NOT NULL)",
            name="ck_obs_missing_consistency",
        ),
        sa.ForeignKeyConstraint(["frequency_id"], ["core.frequency_definitions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["indicator_id"], ["core.economic_indicators.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["methodology_id"], ["core.methodology_versions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["normalized_unit_id"], ["core.units_and_currencies.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["original_unit_id"], ["core.units_and_currencies.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["staging_record_id"], ["staging.staging_observations.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["vintage_id"], ["core.data_vintages.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "indicator_id",
            "region_id",
            "frequency_id",
            "period_start_date",
            "period_end_date",
            "methodology_id",
            "vintage_id",
            name="uq_obs_vintage_key",
        ),
        schema="core",
    )
    op.create_index("ix_obs_region_date", "economic_observations", ["region_id", "period_start_date"], unique=False, schema="core")
    op.create_index(
        "ix_obs_series_latest",
        "economic_observations",
        ["indicator_id", "region_id", "period_start_date"],
        unique=False,
        postgresql_where=sa.text("is_latest_for_period = true"),
        schema="core",
    )
    op.create_index(
        "ix_obs_vintage_lookup",
        "economic_observations",
        ["indicator_id", "vintage_id", "period_start_date"],
        unique=False,
        schema="core",
    )

    # 6. analytics layer
    op.create_table(
        "analytics_indicator_snapshots",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("methodology_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("latest_observation_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("latest_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("yoy_delta", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("qoq_delta", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("sparkline_json", postgresql.JSONB(astext_type=sa.Text()), server_default="[]", nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["indicator_id"], ["core.economic_indicators.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["latest_observation_id"], ["core.economic_observations.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["methodology_id"], ["core.methodology_versions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("indicator_id", "region_id", "methodology_id", name="uq_analytics_snap_key"),
        schema="analytics",
    )
    op.create_index(
        "ix_analytics_snap_ind_reg",
        "analytics_indicator_snapshots",
        ["indicator_id", "region_id"],
        unique=False,
        schema="analytics",
    )

    op.create_table(
        "analytics_transmission_metrics",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("source_indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("lag_periods", sa.Integer(), server_default="0", nullable=False),
        sa.Column("window_start_date", sa.Date(), nullable=False),
        sa.Column("window_end_date", sa.Date(), nullable=False),
        sa.Column("pearson_r", sa.Numeric(precision=10, scale=6), nullable=True),
        sa.Column("p_value", sa.Numeric(precision=12, scale=8), nullable=True),
        sa.Column("sample_size", sa.Integer(), nullable=False),
        sa.Column("methodology_note", sa.Text(), nullable=True),
        sa.Column("computed_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("window_end_date >= window_start_date", name="ck_analytics_trans_window_order"),
        sa.CheckConstraint(
            "pearson_r IS NULL OR (pearson_r >= -1.0 AND pearson_r <= 1.0)",
            name="ck_analytics_trans_pearson_bounds",
        ),
        sa.CheckConstraint("sample_size >= 0", name="ck_analytics_trans_sample_size"),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["source_indicator_id"], ["core.economic_indicators.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["target_indicator_id"], ["core.economic_indicators.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "source_indicator_id",
            "target_indicator_id",
            "region_id",
            "lag_periods",
            "window_end_date",
            name="uq_analytics_trans_pair",
        ),
        schema="analytics",
    )
    op.create_index(
        "ix_analytics_trans_pair",
        "analytics_transmission_metrics",
        ["source_indicator_id", "target_indicator_id", "region_id"],
        unique=False,
        schema="analytics",
    )

    op.create_table(
        "evidence_claims",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("claim_code", sa.String(length=80), nullable=False),
        sa.Column("claim_text", sa.Text(), nullable=False),
        sa.Column("verdict_status", sa.String(length=32), nullable=False),
        sa.Column("verdict_summary", sa.Text(), nullable=False),
        sa.Column("evidence_indicator_ids", postgresql.ARRAY(postgresql.UUID(as_uuid=True)), nullable=False),
        sa.Column("methodology_notes", sa.Text(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "verdict_status IN ('SUPPORTED', 'PARTIALLY_SUPPORTED', 'CONTEXT_DEPENDENT', 'REFUTED', 'UNVERIFIED')",
            name="ck_evidence_claim_verdict",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("claim_code", name="uq_evidence_claim_code"),
        schema="analytics",
    )

    # 7. ml layer
    op.create_table(
        "training_dataset_snapshots",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("as_of_vintage_date", sa.Date(), nullable=False),
        sa.Column("feature_manifest_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("imputation_policy", sa.String(length=64), nullable=False),
        sa.Column("snapshot_sha256", sa.String(length=64), nullable=False),
        sa.Column("row_count", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("row_count >= 0", name="ck_ml_snapshot_row_count"),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["target_indicator_id"], ["core.economic_indicators.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("snapshot_sha256", name="uq_ml_snapshot_hash"),
        schema="ml",
    )
    op.create_index(
        "ix_ml_snapshot_target_vintage",
        "training_dataset_snapshots",
        ["target_indicator_id", "as_of_vintage_date"],
        unique=False,
        schema="ml",
    )

    op.create_table(
        "model_registry",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("model_code", sa.String(length=80), nullable=False),
        sa.Column("version_tag", sa.String(length=48), nullable=False),
        sa.Column("model_family", sa.String(length=48), nullable=False),
        sa.Column("target_indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("training_snapshot_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("hyperparameters_json", postgresql.JSONB(astext_type=sa.Text()), server_default="{}", nullable=False),
        sa.Column("artifact_uri", sa.String(length=512), nullable=True),
        sa.Column("status", sa.String(length=24), server_default="candidate", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("status IN ('candidate', 'production', 'archived')", name="ck_ml_model_status"),
        sa.ForeignKeyConstraint(["target_indicator_id"], ["core.economic_indicators.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["training_snapshot_id"], ["ml.training_dataset_snapshots.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("model_code", "version_tag", name="uq_ml_model_version"),
        schema="ml",
    )
    op.create_index(
        "ix_ml_model_target_status",
        "model_registry",
        ["target_indicator_id", "status"],
        unique=False,
        schema="ml",
    )

    op.create_table(
        "model_evaluations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("model_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("fold_id", sa.String(length=48), nullable=False),
        sa.Column("evaluation_window_start", sa.Date(), nullable=False),
        sa.Column("evaluation_window_end", sa.Date(), nullable=False),
        sa.Column("horizon_steps", sa.Integer(), nullable=False),
        sa.Column("rmse", sa.Numeric(precision=20, scale=8), nullable=True),
        sa.Column("mae", sa.Numeric(precision=20, scale=8), nullable=True),
        sa.Column("mape", sa.Numeric(precision=12, scale=6), nullable=True),
        sa.Column("directional_accuracy", sa.Numeric(precision=8, scale=4), nullable=True),
        sa.Column("evaluated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("evaluation_window_end >= evaluation_window_start", name="ck_ml_eval_window_order"),
        sa.CheckConstraint("horizon_steps > 0", name="ck_ml_eval_horizon_positive"),
        sa.ForeignKeyConstraint(["model_id"], ["ml.model_registry.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="ml",
    )
    op.create_index("ix_ml_eval_model_horizon", "model_evaluations", ["model_id", "horizon_steps"], unique=False, schema="ml")

    op.create_table(
        "forecast_records",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("model_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("target_indicator_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("forecast_reference_start", sa.Date(), nullable=False),
        sa.Column("forecast_reference_end", sa.Date(), nullable=False),
        sa.Column("horizon_step", sa.Integer(), nullable=False),
        sa.Column("point_forecast", sa.Numeric(precision=24, scale=8), nullable=False),
        sa.Column("unit_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("data_status", sa.String(length=32), server_default="Derived_Model", nullable=False),
        sa.Column("generated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint("forecast_reference_end >= forecast_reference_start", name="ck_ml_forecast_period_order"),
        sa.CheckConstraint("horizon_step > 0", name="ck_ml_forecast_horizon_positive"),
        sa.CheckConstraint("data_status = 'Derived_Model'", name="ck_ml_forecast_derived_status"),
        sa.ForeignKeyConstraint(["model_id"], ["ml.model_registry.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["target_indicator_id"], ["core.economic_indicators.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["unit_id"], ["core.units_and_currencies.id"], ondelete="RESTRICT"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "model_id",
            "region_id",
            "forecast_reference_start",
            "horizon_step",
            name="uq_ml_forecast_key",
        ),
        schema="ml",
    )
    op.create_index(
        "ix_ml_forecast_target_region_gen",
        "forecast_records",
        ["target_indicator_id", "region_id", "generated_at"],
        unique=False,
        schema="ml",
    )

    op.create_table(
        "forecast_uncertainty_intervals",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("forecast_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("confidence_level_pct", sa.Integer(), nullable=False),
        sa.Column("lower_bound", sa.Numeric(precision=24, scale=8), nullable=False),
        sa.Column("upper_bound", sa.Numeric(precision=24, scale=8), nullable=False),
        sa.CheckConstraint(
            "confidence_level_pct > 0 AND confidence_level_pct < 100",
            name="ck_ml_uncertainty_level_range",
        ),
        sa.CheckConstraint("upper_bound >= lower_bound", name="ck_ml_uncertainty_bounds_order"),
        sa.ForeignKeyConstraint(["forecast_id"], ["ml.forecast_records.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("forecast_id", "confidence_level_pct", name="uq_ml_uncertainty_forecast_level"),
        schema="ml",
    )

    op.create_table(
        "xai_explanations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("model_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("forecast_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("explanation_type", sa.String(length=24), nullable=False),
        sa.Column("base_value", sa.Numeric(precision=24, scale=8), nullable=True),
        sa.Column("attributions_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("computed_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.CheckConstraint(
            "explanation_type IN ('shap_global', 'shap_local', 'lime_local')",
            name="ck_ml_xai_type",
        ),
        sa.ForeignKeyConstraint(["forecast_id"], ["ml.forecast_records.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["model_id"], ["ml.model_registry.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="ml",
    )
    op.create_index("ix_ml_xai_forecast", "xai_explanations", ["forecast_id"], unique=False, schema="ml")
    op.create_index("ix_ml_xai_model_type", "xai_explanations", ["model_id", "explanation_type"], unique=False, schema="ml")

    op.create_table(
        "policy_simulations",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("region_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("scenario_name", sa.String(length=160), nullable=False),
        sa.Column("shock_inputs_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("projected_impacts_json", postgresql.JSONB(astext_type=sa.Text()), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["region_id"], ["core.geographic_regions.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["user_id"], ["public.users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        schema="ml",
    )
    op.create_index("ix_ml_sim_user_created", "policy_simulations", ["user_id", "created_at"], unique=False, schema="ml")


def downgrade() -> None:
    # Reverse dependency order; preserves public auth/RBAC/audit tables untouched.
    op.drop_index("ix_ml_sim_user_created", table_name="policy_simulations", schema="ml")
    op.drop_table("policy_simulations", schema="ml")

    op.drop_index("ix_ml_xai_model_type", table_name="xai_explanations", schema="ml")
    op.drop_index("ix_ml_xai_forecast", table_name="xai_explanations", schema="ml")
    op.drop_table("xai_explanations", schema="ml")

    op.drop_table("forecast_uncertainty_intervals", schema="ml")

    op.drop_index("ix_ml_forecast_target_region_gen", table_name="forecast_records", schema="ml")
    op.drop_table("forecast_records", schema="ml")

    op.drop_index("ix_ml_eval_model_horizon", table_name="model_evaluations", schema="ml")
    op.drop_table("model_evaluations", schema="ml")

    op.drop_index("ix_ml_model_target_status", table_name="model_registry", schema="ml")
    op.drop_table("model_registry", schema="ml")

    op.drop_index("ix_ml_snapshot_target_vintage", table_name="training_dataset_snapshots", schema="ml")
    op.drop_table("training_dataset_snapshots", schema="ml")

    op.drop_table("evidence_claims", schema="analytics")

    op.drop_index("ix_analytics_trans_pair", table_name="analytics_transmission_metrics", schema="analytics")
    op.drop_table("analytics_transmission_metrics", schema="analytics")

    op.drop_index("ix_analytics_snap_ind_reg", table_name="analytics_indicator_snapshots", schema="analytics")
    op.drop_table("analytics_indicator_snapshots", schema="analytics")

    op.drop_index("ix_obs_vintage_lookup", table_name="economic_observations", schema="core")
    op.drop_index("ix_obs_series_latest", table_name="economic_observations", schema="core")
    op.drop_index("ix_obs_region_date", table_name="economic_observations", schema="core")
    op.drop_table("economic_observations", schema="core")

    op.drop_index("ix_dq_results_staging", table_name="data_validation_results", schema="staging")
    op.drop_index("ix_dq_results_job_outcome", table_name="data_validation_results", schema="staging")
    op.drop_table("data_validation_results", schema="staging")

    op.drop_index("ix_staging_lookup", table_name="staging_observations", schema="staging")
    op.drop_index("ix_staging_job_state", table_name="staging_observations", schema="staging")
    op.drop_table("staging_observations", schema="staging")

    op.drop_index("ix_raw_records_retrieved_brin", table_name="raw_dataset_records", schema="raw")
    op.drop_index("ix_raw_records_job", table_name="raw_dataset_records", schema="raw")
    op.drop_table("raw_dataset_records", schema="raw")

    op.drop_index("ix_ingestion_logs_job_time", table_name="ingestion_logs", schema="raw")
    op.drop_table("ingestion_logs", schema="raw")

    op.drop_index("ix_ingestion_jobs_status", table_name="ingestion_jobs", schema="raw")
    op.drop_index("ix_ingestion_jobs_dataset_started", table_name="ingestion_jobs", schema="raw")
    op.drop_table("ingestion_jobs", schema="raw")

    op.drop_index("ix_methodology_base_year", table_name="methodology_versions", schema="core")
    op.drop_table("methodology_versions", schema="core")

    op.drop_index("ix_indicators_domain_tier", table_name="economic_indicators", schema="core")
    op.drop_table("economic_indicators", schema="core")

    op.drop_index("ix_data_vintages_dataset_date", table_name="data_vintages", schema="core")
    op.drop_table("data_vintages", schema="core")

    op.drop_index("ix_dataset_pub_date", table_name="dataset_publications", schema="core")
    op.drop_table("dataset_publications", schema="core")

    op.drop_index("ix_dataset_access_connector_type", table_name="dataset_access_configs", schema="core")
    op.drop_table("dataset_access_configs", schema="core")

    op.drop_index("ix_dataset_registry_inst_tier", table_name="dataset_registry", schema="core")
    op.drop_table("dataset_registry", schema="core")

    op.drop_index("ix_regions_parent_level", table_name="geographic_regions", schema="core")
    op.drop_index("ix_regions_lgd", table_name="geographic_regions", schema="core")
    op.drop_table("geographic_regions", schema="core")

    op.drop_table("frequency_definitions", schema="core")

    op.drop_index("ix_units_family", table_name="units_and_currencies", schema="core")
    op.drop_table("units_and_currencies", schema="core")

    op.drop_index("ix_institutions_jurisdiction", table_name="data_source_institutions", schema="core")
    op.drop_table("data_source_institutions", schema="core")

    for schema_name in ("ml", "analytics", "staging", "raw", "core"):
        op.execute(sa.text(f"DROP SCHEMA IF EXISTS {schema_name} RESTRICT"))
