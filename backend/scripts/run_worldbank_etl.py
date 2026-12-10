r"""CLI runner for initial verified World Bank WDI live ETL execution (Phases 5.3-5.7).

Usage (from backend/):
  .\.venv\Scripts\python.exe -B -m scripts.run_worldbank_etl
"""

from __future__ import annotations

import logging
from pathlib import Path
import sys
from typing import List, Tuple

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import select  # noqa: E402

from app.db.models.core_observations import EconomicObservation  # noqa: E402
from app.db.models.raw_ingestion import IngestionJob, RawDatasetRecord  # noqa: E402
from app.db.models.staging_dq import DataValidationResult, StagingObservation  # noqa: E402
from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.pipelines.base import FetchRequest  # noqa: E402
from app.pipelines.etl_runner import EndToEndEtlPipeline  # noqa: E402
from app.services.dimension_seed_service import DimensionSeedService  # noqa: E402

INITIAL_WORLDBANK_SERIES: Tuple[Tuple[str, str, str], ...] = (
    ("IND", "NY.GDP.MKTP.CD", "2015:2025"),
    ("IND", "NY.GDP.MKTP.KD", "2015:2025"),
    ("IND", "NY.GDP.MKTP.KD.ZG", "2015:2025"),
    ("IND", "NY.GDP.PCAP.CD", "2015:2025"),
    ("IND", "FP.CPI.TOTL.ZG", "2015:2025"),
    ("IND", "SP.POP.TOTL", "2015:2025"),
    ("USA", "NY.GDP.MKTP.CD", "2015:2025"),
    ("WLD", "NY.GDP.MKTP.CD", "2015:2025"),
)


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    session_factory = get_session_factory()
    pipeline = EndToEndEtlPipeline()

    try:
        with session_factory() as db:
            dim_summary = DimensionSeedService.seed_all(db, commit=True)
            print(
                "CANONICAL DIMENSIONS SEEDED:",
                f"freqs+={dim_summary.frequencies_inserted}",
                f"units+={dim_summary.units_inserted}",
                f"regions+={dim_summary.regions_inserted}",
                f"indicators+={dim_summary.indicators_inserted}",
                f"methodologies+={dim_summary.methodologies_inserted}",
            )

            sample_traces: List[dict] = []
            for iso, indicator_code, date_range in INITIAL_WORLDBANK_SERIES:
                req = FetchRequest(
                    endpoint_params={"iso": iso, "indicator_code": indicator_code},
                    query_params={"date": date_range, "per_page": 100},
                    max_pages=5,
                )
                result = pipeline.run(
                    db,
                    dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
                    request=req,
                    trigger_type="manual_admin",
                    target_period_hint=f"{iso}:{indicator_code}:{date_range}",
                )
                print(
                    f"SERIES {iso}/{indicator_code}: status={result.ingestion.status} "
                    f"skipped_dup={result.ingestion.skipped_duplicate} "
                    f"raw_inserted={result.ingestion.raw_records_inserted} "
                    f"staged={result.staging.staged_count if result.staging else 0} "
                    f"passed={result.staging.passed_count if result.staging else 0} "
                    f"quarantined={result.staging.quarantined_count if result.staging else 0} "
                    f"core_inserted={result.transformation.inserted_count if result.transformation else 0}"
                )
                if result.sample_lineage and len(sample_traces) < 1:
                    sample_traces.append(result.sample_lineage.to_dict())

            total_jobs = len(db.execute(select(IngestionJob)).scalars().all())
            total_raw = len(db.execute(select(RawDatasetRecord)).scalars().all())
            total_staged = len(db.execute(select(StagingObservation)).scalars().all())
            total_dq = len(db.execute(select(DataValidationResult)).scalars().all())
            total_core = len(db.execute(select(EconomicObservation)).scalars().all())
            print(
                f"DATABASE TOTALS: jobs={total_jobs}, raw_records={total_raw}, "
                f"staging_rows={total_staged}, validation_results={total_dq}, "
                f"canonical_observations={total_core}"
            )
            if sample_traces:
                tr = sample_traces[0]
                print(
                    "SAMPLE LINEAGE TRACE:",
                    f"inst={tr['institution_code']} -> ds={tr['dataset_code']} -> "
                    f"job={tr['ingestion_job_id']} -> raw={tr['raw_blob_uri']} "
                    f"(checksum_ok={tr['archive_checksum_verified']}, sidecar_ok={tr['sidecar_metadata_verified']}) -> "
                    f"stg={tr['staging_record_id']} ({tr['staging_dq_state']}) -> "
                    f"obs={tr['observation_id']} ({tr['indicator_code']} {tr['region_code']} {tr['reference_period_label']} "
                    f"orig={tr['original_value']} {tr['original_unit_code']} norm={tr['normalized_value']} {tr['normalized_unit_code']})"
                )
        return 0
    finally:
        dispose_engine()


if __name__ == "__main__":
    raise SystemExit(main())
