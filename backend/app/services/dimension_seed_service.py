"""Idempotent canonical reference dimension seeder (units, frequencies, regions, indicators, methodologies)."""

from __future__ import annotations

from dataclasses import dataclass
import logging
from typing import Dict

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.canonical_dimensions_catalog import (
    CANONICAL_FREQUENCIES,
    CANONICAL_REGIONS,
    CANONICAL_UNITS,
    INDIA_METHODOLOGY_VERSIONS,
    STATE_ECONOMIC_INDICATORS,
    STATE_SUPPLEMENTAL_DATASETS,
    WORLDBANK_INDICATORS,
)
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetAccessConfig,
    DatasetRegistry,
    EconomicIndicator,
    FrequencyDefinition,
    GeographicRegion,
    MethodologyVersion,
    UnitAndCurrency,
)
from app.services.registry_seed_service import stable_registry_uuid

logger = logging.getLogger("economic_pulse.dimension_seed")


@dataclass
class DimensionSeedSummary:
    frequencies_inserted: int = 0
    units_inserted: int = 0
    regions_inserted: int = 0
    indicators_inserted: int = 0
    methodologies_inserted: int = 0


class DimensionSeedService:
    """Seeds canonical units, frequencies, regions, indicators, and methodologies idempotently."""

    @staticmethod
    def seed_all(db: Session, *, commit: bool = True) -> DimensionSeedSummary:
        summary = DimensionSeedSummary()

        # 1. Frequencies
        freq_by_code: Dict[str, FrequencyDefinition] = {
            row.freq_code: row
            for row in db.execute(select(FrequencyDefinition)).scalars().all()
        }
        for spec in CANONICAL_FREQUENCIES:
            if spec["freq_code"] not in freq_by_code:
                obj = FrequencyDefinition(
                    id=stable_registry_uuid("frequency", spec["freq_code"]),
                    freq_code=spec["freq_code"],
                    name=spec["name"],
                    approx_days=spec["approx_days"],
                    allowed_rollup_method=spec["allowed_rollup_method"],
                )
                db.add(obj)
                freq_by_code[spec["freq_code"]] = obj
                summary.frequencies_inserted += 1

        # 2. Units & Currencies
        unit_by_code: Dict[str, UnitAndCurrency] = {
            row.unit_code: row
            for row in db.execute(select(UnitAndCurrency)).scalars().all()
        }
        for spec in CANONICAL_UNITS:
            if spec["unit_code"] not in unit_by_code:
                obj = UnitAndCurrency(
                    id=stable_registry_uuid("unit", spec["unit_code"]),
                    unit_code=spec["unit_code"],
                    display_symbol=spec["display_symbol"],
                    dimension_family=spec["dimension_family"],
                    canonical_unit_code=spec["canonical_unit_code"],
                    scale_to_canonical=spec["scale_to_canonical"],
                )
                db.add(obj)
                unit_by_code[spec["unit_code"]] = obj
                summary.units_inserted += 1

        db.flush()

        # 3. Geographic Regions (ordered root-first for parent links)
        region_by_code: Dict[str, GeographicRegion] = {
            row.region_code: row
            for row in db.execute(select(GeographicRegion)).scalars().all()
        }
        for spec in CANONICAL_REGIONS:
            if spec["region_code"] not in region_by_code:
                parent_code = spec.get("parent_region_code")
                parent_id = (
                    region_by_code[parent_code].id if parent_code and parent_code in region_by_code else None
                )
                obj = GeographicRegion(
                    id=stable_registry_uuid("region", spec["region_code"]),
                    region_code=spec["region_code"],
                    name=spec["name"],
                    region_level=spec["region_level"],
                    parent_region_id=parent_id,
                    iso_code=spec.get("iso_code"),
                    lgd_code=spec.get("lgd_code"),
                    valid_from=spec["valid_from"],
                )
                db.add(obj)
                db.flush()
                region_by_code[spec["region_code"]] = obj
                summary.regions_inserted += 1

        # 4. Verified Indicators + Methodologies
        dataset_by_code: Dict[str, DatasetRegistry] = {
            row.dataset_code: row
            for row in db.execute(select(DatasetRegistry)).scalars().all()
        }
        indicator_by_code: Dict[str, EconomicIndicator] = {
            row.indicator_code: row
            for row in db.execute(select(EconomicIndicator)).scalars().all()
        }
        meth_by_code: Dict[str, MethodologyVersion] = {
            row.methodology_code: row
            for row in db.execute(select(MethodologyVersion)).scalars().all()
        }

        for spec in WORLDBANK_INDICATORS:
            ds = dataset_by_code.get(spec["primary_dataset_code"])
            if ds is None:
                continue
            ind = indicator_by_code.get(spec["indicator_code"])
            if ind is None:
                ind = EconomicIndicator(
                    id=stable_registry_uuid("indicator", spec["indicator_code"]),
                    indicator_code=spec["indicator_code"],
                    title=spec["title"],
                    short_label=spec["short_label"],
                    domain_category=spec["domain_category"],
                    primary_dataset_id=ds.id,
                    canonical_unit_id=unit_by_code[spec["canonical_unit_code"]].id,
                    canonical_frequency_id=freq_by_code[spec["canonical_freq_code"]].id,
                    higher_is_better=spec["higher_is_better"],
                    priority_tier=spec["priority_tier"],
                    description=spec["description"],
                )
                db.add(ind)
                db.flush()
                indicator_by_code[spec["indicator_code"]] = ind
                summary.indicators_inserted += 1

            m_spec = spec["methodology"]
            if m_spec["methodology_code"] not in meth_by_code:
                m_obj = MethodologyVersion(
                    id=stable_registry_uuid("methodology", m_spec["methodology_code"]),
                    methodology_code=m_spec["methodology_code"],
                    indicator_id=ind.id,
                    base_year=m_spec.get("base_year"),
                    price_basis=m_spec["price_basis"],
                    calendar_system=m_spec["calendar_system"],
                    methodology_reference_url=m_spec.get("methodology_reference_url"),
                    methodology_summary=m_spec["methodology_summary"],
                    is_active=True,
                )
                db.add(m_obj)
                meth_by_code[m_spec["methodology_code"]] = m_obj
                summary.methodologies_inserted += 1

        for m_spec in INDIA_METHODOLOGY_VERSIONS:
            if m_spec["methodology_code"] not in meth_by_code:
                m_obj = MethodologyVersion(
                    id=stable_registry_uuid("methodology", m_spec["methodology_code"]),
                    methodology_code=m_spec["methodology_code"],
                    indicator_id=None,
                    base_year=m_spec.get("base_year"),
                    price_basis=m_spec["price_basis"],
                    calendar_system=m_spec["calendar_system"],
                    effective_from=m_spec.get("effective_from"),
                    effective_to=m_spec.get("effective_to"),
                    methodology_reference_url=m_spec.get("methodology_reference_url"),
                    methodology_summary=m_spec["methodology_summary"],
                    is_active=True,
                )
                db.add(m_obj)
                meth_by_code[m_spec["methodology_code"]] = m_obj
                summary.methodologies_inserted += 1

        db.flush()
        if commit:
            db.commit()
        logger.info(
            "Seeded canonical dimensions: freqs=%d units=%d regions=%d indicators=%d methodologies=%d",
            summary.frequencies_inserted,
            summary.units_inserted,
            summary.regions_inserted,
            summary.indicators_inserted,
            summary.methodologies_inserted,
        )
        return summary

    @classmethod
    def seed_state_economic_dimensions(
        cls, db: Session, *, commit: bool = True
    ) -> DimensionSeedSummary:
        """
        Idempotently register verified GOI Economic Survey state-level datasets
        (OPEN_ATTRIBUTION), 8 state economic indicators, and their strict methodologies.
        """
        summary = cls.seed_all(db, commit=False)

        inst_by_code: Dict[str, DataSourceInstitution] = {
            row.code: row for row in db.execute(select(DataSourceInstitution)).scalars().all()
        }
        dataset_by_code: Dict[str, DatasetRegistry] = {
            row.dataset_code: row for row in db.execute(select(DatasetRegistry)).scalars().all()
        }

        for ds_spec in STATE_SUPPLEMENTAL_DATASETS:
            if ds_spec["dataset_code"] in dataset_by_code:
                continue
            inst = inst_by_code.get(ds_spec["institution_code"])
            if inst is None:
                continue
            ds_obj = DatasetRegistry(
                id=stable_registry_uuid("dataset", ds_spec["dataset_code"]),
                dataset_code=ds_spec["dataset_code"],
                institution_id=inst.id,
                official_name=ds_spec["official_name"],
                priority_tier=ds_spec["priority_tier"],
                source_portal_url=ds_spec["source_portal_url"],
                redistribution_status=ds_spec["redistribution_status"],
                legal_notes=ds_spec.get("legal_notes"),
                expected_update_cadence=ds_spec["expected_update_cadence"],
                is_active=bool(ds_spec.get("is_active", True)),
            )
            db.add(ds_obj)
            db.flush()

            cfg = ds_spec["access_config"]
            db.add(
                DatasetAccessConfig(
                    id=stable_registry_uuid("access_config", ds_spec["dataset_code"]),
                    dataset_id=ds_obj.id,
                    connector_type=cfg["connector_type"],
                    base_url=cfg["base_url"],
                    endpoint_template=cfg.get("endpoint_template"),
                    response_format=cfg["response_format"],
                    auth_mechanism=cfg["auth_mechanism"],
                    credential_env_key=cfg.get("credential_env_key"),
                    rate_limit_rpm=cfg.get("rate_limit_rpm"),
                    cron_schedule=cfg.get("cron_schedule"),
                    connector_params_json=cfg.get("connector_params_json") or {},
                )
            )
            db.flush()
            dataset_by_code[ds_spec["dataset_code"]] = ds_obj

        unit_by_code: Dict[str, UnitAndCurrency] = {
            row.unit_code: row for row in db.execute(select(UnitAndCurrency)).scalars().all()
        }
        freq_by_code: Dict[str, FrequencyDefinition] = {
            row.freq_code: row for row in db.execute(select(FrequencyDefinition)).scalars().all()
        }
        indicator_by_code: Dict[str, EconomicIndicator] = {
            row.indicator_code: row for row in db.execute(select(EconomicIndicator)).scalars().all()
        }
        meth_by_code: Dict[str, MethodologyVersion] = {
            row.methodology_code: row for row in db.execute(select(MethodologyVersion)).scalars().all()
        }

        for spec in STATE_ECONOMIC_INDICATORS:
            ds = dataset_by_code.get(spec["primary_dataset_code"])
            if ds is None:
                continue
            ind = indicator_by_code.get(spec["indicator_code"])
            if ind is None:
                ind = EconomicIndicator(
                    id=stable_registry_uuid("indicator", spec["indicator_code"]),
                    indicator_code=spec["indicator_code"],
                    title=spec["title"],
                    short_label=spec["short_label"],
                    domain_category=spec["domain_category"],
                    primary_dataset_id=ds.id,
                    canonical_unit_id=unit_by_code[spec["canonical_unit_code"]].id,
                    canonical_frequency_id=freq_by_code[spec["canonical_freq_code"]].id,
                    higher_is_better=spec["higher_is_better"],
                    priority_tier=spec["priority_tier"],
                    description=spec["description"],
                )
                db.add(ind)
                db.flush()
                indicator_by_code[spec["indicator_code"]] = ind
                summary.indicators_inserted += 1

            m_spec = spec["methodology"]
            if m_spec["methodology_code"] not in meth_by_code:
                m_obj = MethodologyVersion(
                    id=stable_registry_uuid("methodology", m_spec["methodology_code"]),
                    methodology_code=m_spec["methodology_code"],
                    indicator_id=ind.id,
                    base_year=m_spec.get("base_year"),
                    price_basis=m_spec["price_basis"],
                    calendar_system=m_spec["calendar_system"],
                    methodology_reference_url=m_spec.get("methodology_reference_url"),
                    methodology_summary=m_spec["methodology_summary"],
                    is_active=True,
                )
                db.add(m_obj)
                meth_by_code[m_spec["methodology_code"]] = m_obj
                summary.methodologies_inserted += 1

        db.flush()
        if commit:
            db.commit()
        return summary
