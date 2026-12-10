"""Core governance, catalog, unit, frequency, methodology, geography, and vintage ORM models."""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base_class import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class DataSourceInstitution(Base):
    __tablename__ = "data_source_institutions"
    __table_args__ = (
        UniqueConstraint("code", name="uq_institutions_code"),
        CheckConstraint(
            "jurisdiction IN ('india_central', 'india_state', 'international')",
            name="ck_institutions_jurisdiction",
        ),
        CheckConstraint(
            "default_license_type IN ('GODL_INDIA', 'CC_BY_4_0', 'NIC_ATTRIBUTION', 'RESTRICTED_COMMERCIAL', 'REQUIRES_LEGAL_REVIEW')",
            name="ck_institutions_license_type",
        ),
        Index("ix_institutions_jurisdiction", "jurisdiction"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(String(48), nullable=False)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    short_name: Mapped[str] = mapped_column(String(64), nullable=False)
    jurisdiction: Mapped[str] = mapped_column(String(32), nullable=False)
    official_url: Mapped[str] = mapped_column(String(512), nullable=False)
    default_license_type: Mapped[str] = mapped_column(String(64), nullable=False)
    requires_legal_clearance: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )

    datasets: Mapped[List["DatasetRegistry"]] = relationship(
        "DatasetRegistry", back_populates="institution"
    )


class DatasetRegistry(Base):
    __tablename__ = "dataset_registry"
    __table_args__ = (
        UniqueConstraint("dataset_code", name="uq_dataset_registry_code"),
        CheckConstraint("priority_tier IN ('P0', 'P1', 'P2')", name="ck_dataset_priority"),
        CheckConstraint(
            "redistribution_status IN ('OPEN_ATTRIBUTION', 'NON_COMMERCIAL_ONLY', 'PERMISSION_REQUIRED', 'COMMERCIAL_LICENSE_REQUIRED')",
            name="ck_dataset_redistribution_status",
        ),
        Index("ix_dataset_registry_inst_tier", "institution_id", "priority_tier"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    institution_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.data_source_institutions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    dataset_code: Mapped[str] = mapped_column(String(80), nullable=False)
    official_name: Mapped[str] = mapped_column(String(255), nullable=False)
    priority_tier: Mapped[str] = mapped_column(String(8), nullable=False)
    source_portal_url: Mapped[str] = mapped_column(String(512), nullable=False)
    redistribution_status: Mapped[str] = mapped_column(String(48), nullable=False)
    legal_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    expected_update_cadence: Mapped[str] = mapped_column(String(32), nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, server_default="false"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )

    institution: Mapped["DataSourceInstitution"] = relationship(
        "DataSourceInstitution", back_populates="datasets"
    )
    access_config: Mapped[Optional["DatasetAccessConfig"]] = relationship(
        "DatasetAccessConfig", back_populates="dataset", uselist=False, cascade="all, delete-orphan"
    )
    publications: Mapped[List["DatasetPublication"]] = relationship(
        "DatasetPublication", back_populates="dataset"
    )
    vintages: Mapped[List["DataVintage"]] = relationship(
        "DataVintage", back_populates="dataset"
    )
    indicators: Mapped[List["EconomicIndicator"]] = relationship(
        "EconomicIndicator", back_populates="primary_dataset"
    )


class DatasetAccessConfig(Base):
    __tablename__ = "dataset_access_configs"
    __table_args__ = (
        UniqueConstraint("dataset_id", name="uq_dataset_access_dataset_id"),
        CheckConstraint(
            "connector_type IN ('REST_JSON', 'SDMX_REST', 'OGD_API', 'HTTP_XLSX', 'HTTP_CSV', 'HTTP_NETCDF', 'PDF_MANUAL_ASSISTED')",
            name="ck_dataset_access_connector_type",
        ),
        CheckConstraint(
            "response_format IN ('json', 'sdmx_json', 'csv', 'xlsx', 'netcdf', 'pdf', 'xml')",
            name="ck_dataset_access_response_format",
        ),
        CheckConstraint(
            "auth_mechanism IN ('none', 'api_key_query', 'api_key_header', 'jwt_login', 'portal_session')",
            name="ck_dataset_access_auth_mechanism",
        ),
        Index("ix_dataset_access_connector_type", "connector_type"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="CASCADE"),
        nullable=False,
    )
    connector_type: Mapped[str] = mapped_column(String(32), nullable=False)
    base_url: Mapped[str] = mapped_column(String(512), nullable=False)
    endpoint_template: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    response_format: Mapped[str] = mapped_column(String(24), nullable=False)
    auth_mechanism: Mapped[str] = mapped_column(String(32), nullable=False)
    credential_env_key: Mapped[Optional[str]] = mapped_column(String(128), nullable=True)
    rate_limit_rpm: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    cron_schedule: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    connector_params_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )

    dataset: Mapped["DatasetRegistry"] = relationship(
        "DatasetRegistry", back_populates="access_config"
    )


class DatasetPublication(Base):
    __tablename__ = "dataset_publications"
    __table_args__ = (
        UniqueConstraint(
            "dataset_id", "publication_date", "publication_title", name="uq_dataset_pub_release"
        ),
        Index("ix_dataset_pub_date", "dataset_id", "publication_date"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="RESTRICT"),
        nullable=False,
    )
    publication_title: Mapped[str] = mapped_column(String(255), nullable=False)
    official_release_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    publication_date: Mapped[date] = mapped_column(Date, nullable=False)
    published_timestamp: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    release_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    dataset: Mapped["DatasetRegistry"] = relationship(
        "DatasetRegistry", back_populates="publications"
    )
    vintages: Mapped[List["DataVintage"]] = relationship(
        "DataVintage", back_populates="publication"
    )


class UnitAndCurrency(Base):
    __tablename__ = "units_and_currencies"
    __table_args__ = (
        UniqueConstraint("unit_code", name="uq_units_code"),
        CheckConstraint("scale_to_canonical > 0", name="ck_units_positive_scale"),
        Index("ix_units_family", "dimension_family"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    unit_code: Mapped[str] = mapped_column(String(48), nullable=False)
    display_symbol: Mapped[str] = mapped_column(String(32), nullable=False)
    dimension_family: Mapped[str] = mapped_column(String(32), nullable=False)
    canonical_unit_code: Mapped[str] = mapped_column(String(48), nullable=False)
    scale_to_canonical: Mapped[Decimal] = mapped_column(
        Numeric(20, 10), nullable=False, default=Decimal("1.0"), server_default="1.0"
    )


class FrequencyDefinition(Base):
    __tablename__ = "frequency_definitions"
    __table_args__ = (
        UniqueConstraint("freq_code", name="uq_freq_code"),
        CheckConstraint("approx_days > 0", name="ck_freq_approx_days_positive"),
        CheckConstraint(
            "allowed_rollup_method IN ('mean', 'end_of_period', 'sum_flow', 'none_cumulative')",
            name="ck_freq_rollup_method",
        ),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    freq_code: Mapped[str] = mapped_column(String(8), nullable=False)
    name: Mapped[str] = mapped_column(String(32), nullable=False)
    approx_days: Mapped[int] = mapped_column(Integer, nullable=False)
    allowed_rollup_method: Mapped[str] = mapped_column(String(32), nullable=False)


class GeographicRegion(Base):
    __tablename__ = "geographic_regions"
    __table_args__ = (
        UniqueConstraint("region_code", name="uq_regions_code"),
        CheckConstraint(
            "region_level IN ('global', 'country', 'state', 'ut', 'district', 'city', 'station_or_mandi')",
            name="ck_regions_level",
        ),
        CheckConstraint(
            "valid_to IS NULL OR valid_to >= valid_from",
            name="ck_regions_validity_window",
        ),
        Index("ix_regions_parent_level", "parent_region_id", "region_level"),
        Index("ix_regions_lgd", "lgd_code"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    region_code: Mapped[str] = mapped_column(String(48), nullable=False)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    region_level: Mapped[str] = mapped_column(String(24), nullable=False)
    parent_region_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="RESTRICT"),
        nullable=True,
    )
    iso_code: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    lgd_code: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    latitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(9, 6), nullable=True)
    longitude: Mapped[Optional[Decimal]] = mapped_column(Numeric(9, 6), nullable=True)
    valid_from: Mapped[date] = mapped_column(
        Date, nullable=False, default=date(1950, 1, 1), server_default="1950-01-01"
    )
    valid_to: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    successor_region_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.geographic_regions.id", ondelete="SET NULL"),
        nullable=True,
    )
    geometry_key: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)

    parent_region: Mapped[Optional["GeographicRegion"]] = relationship(
        "GeographicRegion",
        remote_side="GeographicRegion.id",
        foreign_keys=[parent_region_id],
        back_populates="child_regions",
    )
    child_regions: Mapped[List["GeographicRegion"]] = relationship(
        "GeographicRegion",
        foreign_keys=[parent_region_id],
        back_populates="parent_region",
    )


class EconomicIndicator(Base):
    __tablename__ = "economic_indicators"
    __table_args__ = (
        UniqueConstraint("indicator_code", name="uq_indicators_code"),
        CheckConstraint("priority_tier IN ('P0', 'P1', 'P2')", name="ck_indicators_priority"),
        Index("ix_indicators_domain_tier", "domain_category", "priority_tier"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    indicator_code: Mapped[str] = mapped_column(String(80), nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    short_label: Mapped[str] = mapped_column(String(64), nullable=False)
    domain_category: Mapped[str] = mapped_column(String(48), nullable=False)
    primary_dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="RESTRICT"),
        nullable=False,
    )
    canonical_unit_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.units_and_currencies.id", ondelete="RESTRICT"),
        nullable=False,
    )
    canonical_frequency_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.frequency_definitions.id", ondelete="RESTRICT"),
        nullable=False,
    )
    higher_is_better: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    priority_tier: Mapped[str] = mapped_column(String(8), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    editorial_dossier_json: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, default=dict, server_default="{}"
    )
    is_public: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow, server_default=func.now()
    )

    primary_dataset: Mapped["DatasetRegistry"] = relationship(
        "DatasetRegistry", back_populates="indicators"
    )
    canonical_unit: Mapped["UnitAndCurrency"] = relationship("UnitAndCurrency")
    canonical_frequency: Mapped["FrequencyDefinition"] = relationship("FrequencyDefinition")
    methodologies: Mapped[List["MethodologyVersion"]] = relationship(
        "MethodologyVersion", back_populates="indicator"
    )


class MethodologyVersion(Base):
    __tablename__ = "methodology_versions"
    __table_args__ = (
        UniqueConstraint("methodology_code", name="uq_methodology_code"),
        CheckConstraint(
            "price_basis IN ('constant', 'current', 'index', 'rate_pct', 'ratio', 'physical')",
            name="ck_methodology_price_basis",
        ),
        CheckConstraint(
            "calendar_system IN ('FY_APR_MAR', 'CALENDAR', 'AGRI_JUL_JUN')",
            name="ck_methodology_calendar_system",
        ),
        CheckConstraint(
            "effective_to IS NULL OR effective_from IS NULL OR effective_to >= effective_from",
            name="ck_methodology_effective_dates",
        ),
        Index("ix_methodology_base_year", "base_year"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    methodology_code: Mapped[str] = mapped_column(String(80), nullable=False)
    indicator_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.economic_indicators.id", ondelete="SET NULL"),
        nullable=True,
    )
    base_year: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    price_basis: Mapped[str] = mapped_column(String(24), nullable=False)
    calendar_system: Mapped[str] = mapped_column(String(24), nullable=False)
    effective_from: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    effective_to: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    methodology_reference_url: Mapped[Optional[str]] = mapped_column(String(512), nullable=True)
    methodology_summary: Mapped[str] = mapped_column(Text, nullable=False)
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )

    indicator: Mapped[Optional["EconomicIndicator"]] = relationship(
        "EconomicIndicator", back_populates="methodologies"
    )


class DataVintage(Base):
    __tablename__ = "data_vintages"
    __table_args__ = (
        UniqueConstraint("dataset_id", "vintage_tag", name="uq_data_vintages_tag"),
        CheckConstraint(
            "revision_status IN ('Advance', 'Quick', 'Provisional', 'BE', 'RE', 'Revised', 'Final', 'Actual')",
            name="ck_vintages_rev_status",
        ),
        Index("ix_data_vintages_dataset_date", "dataset_id", "vintage_date"),
        {"schema": "core"},
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    dataset_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_registry.id", ondelete="RESTRICT"),
        nullable=False,
    )
    publication_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.dataset_publications.id", ondelete="RESTRICT"),
        nullable=True,
    )
    vintage_date: Mapped[date] = mapped_column(Date, nullable=False)
    revision_status: Mapped[str] = mapped_column(String(24), nullable=False)
    vintage_tag: Mapped[str] = mapped_column(String(64), nullable=False)
    supersedes_vintage_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("core.data_vintages.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utcnow, server_default=func.now()
    )

    dataset: Mapped["DatasetRegistry"] = relationship(
        "DatasetRegistry", back_populates="vintages"
    )
    publication: Mapped[Optional["DatasetPublication"]] = relationship(
        "DatasetPublication", back_populates="vintages"
    )
