"""Idempotent reference registry seeding service for Phase 5.1."""

from __future__ import annotations

from dataclasses import dataclass, field
import logging
from typing import Any, Dict, List
import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.data.reference_registry_catalog import OFFICIAL_DATASETS, OFFICIAL_INSTITUTIONS
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetAccessConfig,
    DatasetRegistry,
)

logger = logging.getLogger("economic_pulse.registry_seed")

REGISTRY_NAMESPACE = uuid.UUID("7f3d5c2e-9a4b-4c6e-9c3f-4e8d71a51001")


def stable_registry_uuid(kind: str, code: str) -> uuid.UUID:
    """Return a deterministic UUIDv5 identifier for a canonical catalog entity."""
    return uuid.uuid5(REGISTRY_NAMESPACE, f"economic-pulse:{kind}:{code}")


@dataclass
class SeedSummary:
    """Structured summary of an idempotent registry seed execution."""

    institutions_inserted: int = 0
    institutions_preserved: int = 0
    datasets_inserted: int = 0
    datasets_preserved: int = 0
    access_configs_inserted: int = 0
    access_configs_preserved: int = 0
    total_institutions_in_db: int = 0
    total_datasets_in_db: int = 0
    priority_distribution: Dict[str, int] = field(default_factory=dict)
    redistribution_distribution: Dict[str, int] = field(default_factory=dict)
    active_dataset_count: int = 0
    disabled_dataset_count: int = 0


class RegistrySeedService:
    """Seeds official institutions, datasets, and access configurations idempotently."""

    @staticmethod
    def seed_all(db: Session, *, dry_run: bool = False) -> SeedSummary:
        """
        Insert missing institutions, datasets, and access configs without duplicates.

        Existing database rows are preserved untouched so operator-modified metadata
        (e.g., legal clearance flags, schedules, custom legal notes) is never overwritten.
        """
        summary = SeedSummary()
        inst_by_code: Dict[str, DataSourceInstitution] = {}

        existing_institutions = db.execute(select(DataSourceInstitution)).scalars().all()
        for existing in existing_institutions:
            inst_by_code[existing.code] = existing

        # 1. Seed 18 official institutions
        for item in OFFICIAL_INSTITUTIONS:
            code = item["code"]
            if code in inst_by_code:
                summary.institutions_preserved += 1
                logger.info("Preserved existing institution: code=%s", code)
                continue

            inst = DataSourceInstitution(
                id=stable_registry_uuid("institution", code),
                code=code,
                name=item["name"],
                short_name=item["short_name"],
                jurisdiction=item["jurisdiction"],
                official_url=item["official_url"],
                default_license_type=item["default_license_type"],
                requires_legal_clearance=item["requires_legal_clearance"],
            )
            db.add(inst)
            inst_by_code[code] = inst
            summary.institutions_inserted += 1
            logger.info("Seeded institution: code=%s", code)

        db.flush()

        # Map institution catalog_metadata for quick access lookup if needed cleanly
        inst_meta_by_code = {
            item["code"]: item.get("catalog_metadata", {}) for item in OFFICIAL_INSTITUTIONS
        }

        # 2. Seed 30 datasets + 1:1 access configurations
        existing_datasets = {
            row.dataset_code: row
            for row in db.execute(select(DatasetRegistry)).scalars().all()
        }
        existing_configs = {
            row.dataset_id: row
            for row in db.execute(select(DatasetAccessConfig)).scalars().all()
        }

        for ds_item in OFFICIAL_DATASETS:
            ds_code = ds_item["dataset_code"]
            inst_code = ds_item["institution_code"]
            inst_obj = inst_by_code.get(inst_code)
            if inst_obj is None:
                raise ValueError(
                    f"Dataset {ds_code} references unknown institution code '{inst_code}'."
                )

            # Enforce safety invariant: restricted commercial feeds stay inactive at seed time
            redistribution = ds_item["redistribution_status"]
            is_active = bool(ds_item["is_active"])
            if redistribution == "COMMERCIAL_LICENSE_REQUIRED":
                is_active = False

            dataset_obj = existing_datasets.get(ds_code)
            if dataset_obj is None:
                dataset_obj = DatasetRegistry(
                    id=stable_registry_uuid("dataset", ds_code),
                    institution_id=inst_obj.id,
                    dataset_code=ds_code,
                    official_name=ds_item["official_name"],
                    priority_tier=ds_item["priority_tier"],
                    source_portal_url=ds_item["source_portal_url"],
                    redistribution_status=redistribution,
                    legal_notes=ds_item.get("legal_notes"),
                    expected_update_cadence=ds_item["expected_update_cadence"],
                    is_active=is_active,
                )
                db.add(dataset_obj)
                existing_datasets[ds_code] = dataset_obj
                summary.datasets_inserted += 1
                logger.info(
                    "Seeded dataset: code=%s institution=%s tier=%s active=%s",
                    ds_code,
                    inst_code,
                    ds_item["priority_tier"],
                    is_active,
                )
            else:
                summary.datasets_preserved += 1
                logger.info("Preserved existing dataset: code=%s", ds_code)

            db.flush()

            cfg_spec = ds_item.get("access_config")
            if cfg_spec is not None:
                if dataset_obj.id in existing_configs:
                    summary.access_configs_preserved += 1
                else:
                    params: Dict[str, Any] = dict(cfg_spec.get("connector_params_json") or {})
                    params.setdefault("institution_metadata", inst_meta_by_code.get(inst_code, {}))
                    cfg_obj = DatasetAccessConfig(
                        id=stable_registry_uuid("access_config", ds_code),
                        dataset_id=dataset_obj.id,
                        connector_type=cfg_spec["connector_type"],
                        base_url=cfg_spec["base_url"],
                        endpoint_template=cfg_spec.get("endpoint_template"),
                        response_format=cfg_spec["response_format"],
                        auth_mechanism=cfg_spec["auth_mechanism"],
                        credential_env_key=cfg_spec.get("credential_env_key"),
                        rate_limit_rpm=cfg_spec.get("rate_limit_rpm"),
                        cron_schedule=cfg_spec.get("cron_schedule"),
                        connector_params_json=params,
                    )
                    db.add(cfg_obj)
                    existing_configs[dataset_obj.id] = cfg_obj
                    summary.access_configs_inserted += 1

        db.flush()

        # Compute authoritative totals from DB state prior to commit/rollback
        all_institutions = db.execute(select(DataSourceInstitution)).scalars().all()
        all_datasets = db.execute(select(DatasetRegistry)).scalars().all()

        summary.total_institutions_in_db = len(all_institutions)
        summary.total_datasets_in_db = len(all_datasets)

        prio_counts: Dict[str, int] = {"P0": 0, "P1": 0, "P2": 0}
        redist_counts: Dict[str, int] = {}
        active_cnt = 0
        disabled_cnt = 0
        for row in all_datasets:
            prio_counts[row.priority_tier] = prio_counts.get(row.priority_tier, 0) + 1
            redist_counts[row.redistribution_status] = (
                redist_counts.get(row.redistribution_status, 0) + 1
            )
            if row.is_active:
                active_cnt += 1
            else:
                disabled_cnt += 1

        summary.priority_distribution = prio_counts
        summary.redistribution_distribution = redist_counts
        summary.active_dataset_count = active_cnt
        summary.disabled_dataset_count = disabled_cnt

        if dry_run:
            db.rollback()
            logger.info("Dry run complete; rolled back transaction.")
        else:
            db.commit()
            logger.info(
                "Committed registry seed: institutions=%d, datasets=%d",
                summary.total_institutions_in_db,
                summary.total_datasets_in_db,
            )

        return summary
