"""Execute official State-Level Economic ETL via RAW -> STAGING -> VALIDATED -> ANALYTICS pipeline.

Sources ingested (with OPEN_ATTRIBUTION / GOI primary attribution to State DES & MoSPI):
  - Economic Survey 2025-26 Statistical Appendix (https://www.indiabudget.gov.in/economicsurvey/):
    * Table 1.10A: State NSDP at Current Prices (2011-12 Series, INR Crore, FY 2016-17..2024-25)
    * Table 1.10B: Growth of NSDP at Current Prices (% YoY, FY 2016-17..2024-25)
    * Table 1.11A: Per Capita NSDP at Current Prices (2011-12 Series, INR, FY 2016-17..2024-25)
    * Table 1.11B: Growth of Per Capita NSDP at Current Prices (% YoY, FY 2016-17..2024-25)
    * Table 8.9A:  Real GSDP Growth (Constant 2011-12 Prices, %, 20 Major States, FY 2023-24..2024-25)
    * Table 8.10:  Quarterly PLFS State LFPR (Age 15+ CWS, %, 2025-26 Q1-Q2)
    * Table 8.11:  Quarterly PLFS State WPR (Age 15+ CWS, %, 2025-26 Q1-Q2)
    * Table 8.12:  Quarterly PLFS State Unemployment Rate (Age 15+ CWS, %, 2025-26 Q1-Q2)
"""

from __future__ import annotations

from pathlib import Path
import sys
from typing import List, Tuple

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func, select  # noqa: E402

from app.db.models.core_metadata import EconomicIndicator, GeographicRegion  # noqa: E402
from app.db.models.core_observations import EconomicObservation  # noqa: E402
from app.db.models.staging_dq import DataValidationResult, StagingObservation  # noqa: E402
from app.db.session import get_session_factory  # noqa: E402
from app.pipelines.base import FetchRequest  # noqa: E402
from app.pipelines.etl_runner import EndToEndEtlPipeline  # noqa: E402
from app.pipelines.staging import StagingDataQualityService  # noqa: E402
from app.services.analytics_engine_service import EconomicAnalyticsEngine  # noqa: E402
from app.services.dimension_seed_service import DimensionSeedService  # noqa: E402


OFFICIAL_STATE_TABLES: List[Tuple[str, str, str]] = [
    ("GOI_ES_STATE_INCOME_APPENDIX", "tab1.10a.pdf", "es26_tab1_10a_nsdp_curr"),
    ("GOI_ES_STATE_INCOME_APPENDIX", "tab1.10b.pdf", "es26_tab1_10b_nsdp_growth"),
    ("GOI_ES_STATE_INCOME_APPENDIX", "tab1.11a.pdf", "es26_tab1_11a_pc_nsdp_curr"),
    ("GOI_ES_STATE_INCOME_APPENDIX", "tab1.11b.pdf", "es26_tab1_11b_pc_nsdp_growth"),
    ("GOI_ES_STATE_INCOME_APPENDIX", "tab8.9a.pdf", "es26_tab8_9a_gsdp_const_growth"),
    ("GOI_ES_STATE_PLFS_APPENDIX", "tab8.10.pdf", "es26_tab8_10_plfs_lfpr"),
    ("GOI_ES_STATE_PLFS_APPENDIX", "tab8.11.pdf", "es26_tab8_11_plfs_wpr"),
    ("GOI_ES_STATE_PLFS_APPENDIX", "tab8.12.pdf", "es26_tab8_12_plfs_ur"),
]


def main() -> None:
    pipeline = EndToEndEtlPipeline()
    db = get_session_factory()()
    try:
        seed_sum = DimensionSeedService.seed_state_economic_dimensions(db, commit=True)
        print(
            f"[SEED] regions+={seed_sum.regions_inserted}, units+={seed_sum.units_inserted}, "
            f"indicators+={seed_sum.indicators_inserted}, methodologies+={seed_sum.methodologies_inserted}"
        )

        total_inserted = 0
        for dataset_code, table_file, period_hint in OFFICIAL_STATE_TABLES:
            res = pipeline.run(
                db,
                dataset_code=dataset_code,
                request=FetchRequest(
                    endpoint_params={"table_file": table_file},
                    filename_hint=f"es2025_26_{table_file}",
                ),
                trigger_type="manual_admin",
                target_period_hint=period_hint,
            )
            ing = res.ingestion
            st = res.staging
            tr = res.transformation
            print(
                f"[ETL] {table_file:<12} raw_ins={ing.raw_records_inserted} "
                f"staged={st.staged_count if st else 0} passed={st.passed_count if st else 0} "
                f"quarantined={st.quarantined_count if st else 0} missing={st.missing_preserved_count if st else 0} "
                f"core_ins={tr.inserted_count if tr else 0} core_skip={tr.skipped_existing_count if tr else 0}"
            )
            if st and st.quarantined_count > 0:
                q_rows = db.execute(
                    select(StagingObservation, DataValidationResult)
                    .join(DataValidationResult, DataValidationResult.staging_record_id == StagingObservation.id)
                    .where(StagingObservation.job_id == ing.job_id, StagingObservation.dq_state == "QUARANTINED")
                ).all()
                for q_st, q_vr in q_rows[:12]:
                    print(
                        f"   [QUARANTINED] {q_st.indicator_code} | {q_st.region_code} | "
                        f"{q_st.reference_period_label} | val={q_st.raw_value_text} | {q_vr.rule_code}: {q_vr.diagnostic_detail}"
                    )

            total_inserted += tr.inserted_count if tr else 0

        # Refresh analytics snapshots
        snap_sum = EconomicAnalyticsEngine.refresh_indicator_snapshots(db, commit=True)
        print(
            f"[SNAPSHOTS] upserted={snap_sum.snapshots_upserted}, "
            f"segments={snap_sum.segments_evaluated}, missing_only={snap_sum.skipped_missing_only}"
        )

        # Print summary count per state indicator in Core Observations
        rows = db.execute(
            select(EconomicIndicator.indicator_code, func.count(EconomicObservation.id))
            .join(EconomicObservation, EconomicObservation.indicator_id == EconomicIndicator.id)
            .where(EconomicIndicator.indicator_code.like("IN_STATE_%"))
            .group_by(EconomicIndicator.indicator_code)
            .order_by(EconomicIndicator.indicator_code)
        ).all()
        for ind_code, cnt in rows:
            print(f"[CORE COUNT] {ind_code}: {cnt}")

        tg_cnt = db.execute(
            select(func.count(EconomicObservation.id))
            .join(GeographicRegion, GeographicRegion.id == EconomicObservation.region_id)
            .where(GeographicRegion.region_code == "IN-TG", EconomicObservation.is_missing.is_(False))
        ).scalar_one()
        print(f"[TELANGANA CORE NON-MISSING] IN-TG: {tg_cnt}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
