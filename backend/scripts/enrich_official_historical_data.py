r"""Phase 8.1 & 8.2 Official Historical Data Expansion & Multi-Decade Backfill CLI.

Seeds expanded canonical units, regions (including priority Indian states), and 30 verified
World Bank WDI indicators (CC BY 4.0) across National Accounts, Monetary/Banking, Inflation,
Fiscal, Employment, Industrial, and External domains, then executes idempotent 1960:2025 backfill.

Usage (from backend/):
  .\.venv\Scripts\python.exe -B -m scripts.enrich_official_historical_data
"""

from __future__ import annotations

import logging
from pathlib import Path
import sys
import time
from typing import List, Tuple

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import func, select  # noqa: E402

from app.data.canonical_dimensions_catalog import WORLDBANK_INDICATORS  # noqa: E402
from app.db.models.core_observations import EconomicObservation  # noqa: E402
from app.db.models.staging_dq import StagingObservation  # noqa: E402
from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.pipelines.base import FetchRequest  # noqa: E402
from app.pipelines.etl_runner import EndToEndEtlPipeline  # noqa: E402
from app.services.analytics_engine_service import EconomicAnalyticsEngine  # noqa: E402
from app.services.dimension_seed_service import DimensionSeedService  # noqa: E402

BACKFILL_BENCHMARK_PEERS: Tuple[Tuple[str, str], ...] = (
    ("USA", "NY.GDP.MKTP.CD"),
    ("WLD", "NY.GDP.MKTP.CD"),
    ("CHN", "NY.GDP.MKTP.CD"),
    ("GBR", "NY.GDP.MKTP.CD"),
    ("USA", "NY.GDP.PCAP.CD"),
    ("CHN", "NY.GDP.PCAP.CD"),
    ("GBR", "NY.GDP.PCAP.CD"),
    ("USA", "FP.CPI.TOTL.ZG"),
    ("GBR", "FP.CPI.TOTL.ZG"),
    ("USA", "NY.GDP.MKTP.KD.ZG"),
    ("CHN", "NY.GDP.MKTP.KD.ZG"),
)


def main() -> int:
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    session_factory = get_session_factory()
    pipeline = EndToEndEtlPipeline()

    series_queue: List[Tuple[str, str]] = [
        ("IND", item["wb_code"]) for item in WORLDBANK_INDICATORS
    ]
    for iso, wb_code in BACKFILL_BENCHMARK_PEERS:
        series_queue.append((iso, wb_code))

    try:
        with session_factory() as db:
            dim_summary = DimensionSeedService.seed_all(db, commit=True)
            print(
                "CANONICAL DIMENSIONS SEEDED:",
                f"units+={dim_summary.units_inserted}",
                f"regions+={dim_summary.regions_inserted}",
                f"indicators+={dim_summary.indicators_inserted}",
                f"methodologies+={dim_summary.methodologies_inserted}",
            )

            for idx, (iso, wb_code) in enumerate(series_queue, start=1):
                req = FetchRequest(
                    endpoint_params={"iso": iso, "indicator_code": wb_code},
                    query_params={"per_page": 100},
                    max_pages=5,
                )
                try:
                    result = pipeline.run(
                        db,
                        dataset_code="WB_WDI_GLOBAL_BENCHMARKS",
                        request=req,
                        trigger_type="backfill",
                        target_period_hint=f"backfill:{iso}:{wb_code}:1960_2025",
                    )
                    print(
                        f"[{idx:02d}/{len(series_queue)}] {iso}/{wb_code:20s}: "
                        f"status={result.ingestion.status} skipped_dup={result.ingestion.skipped_duplicate} "
                        f"staged={result.staging.staged_count if result.staging else 0} "
                        f"passed={result.staging.passed_count if result.staging else 0} "
                        f"quarantined={result.staging.quarantined_count if result.staging else 0} "
                        f"core+={result.transformation.inserted_count if result.transformation else 0}"
                    )
                except Exception as exc:
                    db.rollback()
                    print(f"[{idx:02d}/{len(series_queue)}] {iso}/{wb_code:20s}: TRANSIENT_ERROR={exc}")
                time.sleep(0.5)

            snap_res = EconomicAnalyticsEngine.refresh_indicator_snapshots(db, commit=True)
            total_obs = int(db.scalar(select(func.count(EconomicObservation.id))) or 0)
            total_q = int(
                db.scalar(
                    select(func.count(StagingObservation.id)).where(
                        StagingObservation.dq_state == "QUARANTINED"
                    )
                )
                or 0
            )
            print(
                f"ENRICHMENT SUMMARY: core_observations={total_obs}, "
                f"quarantined_rows={total_q}, snapshots_upserted={snap_res.snapshots_upserted}"
            )
        return 0
    finally:
        dispose_engine()


if __name__ == "__main__":
    raise SystemExit(main())
