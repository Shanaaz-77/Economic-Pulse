"""Tests for Phase 5.1 official institution and dataset reference registry seeding."""

from sqlalchemy import select, text

from app.data.reference_registry_catalog import OFFICIAL_DATASETS, OFFICIAL_INSTITUTIONS
from app.db.models.core_metadata import (
    DataSourceInstitution,
    DatasetAccessConfig,
    DatasetRegistry,
)
from app.services.registry_seed_service import RegistrySeedService


def _cleanup_registry_tables(db_session) -> None:
    db_session.execute(
        text(
            "TRUNCATE TABLE core.dataset_access_configs, core.dataset_registry, "
            "core.data_source_institutions CASCADE"
        )
    )
    db_session.commit()


def test_seed_creates_18_institutions_and_30_datasets_idempotently(db_session):
    _cleanup_registry_tables(db_session)
    try:
        first = RegistrySeedService.seed_all(db_session)
        assert first.institutions_inserted == 18
        assert first.datasets_inserted == 30
        assert first.access_configs_inserted == 30
        assert first.total_institutions_in_db == 18
        assert first.total_datasets_in_db == 30
        assert first.priority_distribution == {"P0": 12, "P1": 10, "P2": 8}

        # Verify every dataset links to a valid institution in DB
        inst_ids = set(
            db_session.execute(select(DataSourceInstitution.id)).scalars().all()
        )
        assert len(inst_ids) == len(OFFICIAL_INSTITUTIONS) == 18

        datasets = db_session.execute(select(DatasetRegistry)).scalars().all()
        assert len(datasets) == len(OFFICIAL_DATASETS) == 30
        assert all(ds.institution_id in inst_ids for ds in datasets)

        configs = db_session.execute(select(DatasetAccessConfig)).scalars().all()
        assert len(configs) == 30

        # Re-run seed and confirm zero duplicates + zero unintended overwrites
        second = RegistrySeedService.seed_all(db_session)
        assert second.institutions_inserted == 0
        assert second.institutions_preserved == 18
        assert second.datasets_inserted == 0
        assert second.datasets_preserved == 30
        assert second.access_configs_inserted == 0
        assert second.access_configs_preserved == 30
        assert second.total_institutions_in_db == 18
        assert second.total_datasets_in_db == 30
    finally:
        _cleanup_registry_tables(db_session)


def test_licensing_restrictions_and_manual_edit_preservation(db_session):
    _cleanup_registry_tables(db_session)
    try:
        RegistrySeedService.seed_all(db_session)

        # NSE & BSE must stay disabled and commercially restricted
        for restricted_code in ("NSE_EQUITY_INDICES_BHAVCOPY", "BSE_SENSEX_ARCHIVES"):
            ds = db_session.execute(
                select(DatasetRegistry).where(DatasetRegistry.dataset_code == restricted_code)
            ).scalar_one()
            assert ds.is_active is False
            assert ds.redistribution_status == "COMMERCIAL_LICENSE_REQUIRED"

        # Legal-clearance / permission-required sources must stay inactive until cleared
        restricted_until_cleared = (
            "RBI_DBIE_MONETARY_RATES",
            "RBI_DBIE_EXTERNAL_SECTOR",
            "RBI_DBIE_GSEC_DEBT",
            "CGA_MONTHLY_ACCOUNTS",
            "MOF_UNION_BUDGET_DEBT",
            "TRADESTAT_MERCHANDISE",
            "SEBI_HBS_FPI_MUTUAL_FUNDS",
            "AP_DES_GSDP_ABSTRACT",
            "IMD_RAINFALL_DISTRICT_GRIDDED",
            "WTO_TRADESTAT_BILATERAL_HS",
        )
        for code in restricted_until_cleared:
            ds = db_session.execute(
                select(DatasetRegistry).where(DatasetRegistry.dataset_code == code)
            ).scalar_one()
            assert ds.is_active is False
            assert ds.redistribution_status in {
                "NON_COMMERCIAL_ONLY",
                "PERMISSION_REQUIRED",
            }

        # Open CC BY 4.0 sources verified active
        wb = db_session.execute(
            select(DatasetRegistry).where(
                DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS"
            )
        ).scalar_one()
        assert wb.is_active is True
        assert wb.redistribution_status == "OPEN_ATTRIBUTION"

        # Simulate operator updating legal_notes manually, then re-seed and verify preservation
        wb.legal_notes = "Custom verified legal note preserved across re-seed"
        db_session.commit()

        res = RegistrySeedService.seed_all(db_session)
        assert res.datasets_preserved == 30

        refreshed = db_session.execute(
            select(DatasetRegistry).where(
                DatasetRegistry.dataset_code == "WB_WDI_GLOBAL_BENCHMARKS"
            )
        ).scalar_one()
        assert refreshed.legal_notes == "Custom verified legal note preserved across re-seed"
    finally:
        _cleanup_registry_tables(db_session)
