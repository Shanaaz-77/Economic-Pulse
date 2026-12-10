r"""Idempotent CLI script to seed the 18 official institutions and 30 canonical datasets.

Usage (from backend/):
  .\.venv\Scripts\python.exe -B -m scripts.seed_reference_registry
  .\.venv\Scripts\python.exe -B -m scripts.seed_reference_registry --dry-run
"""

from __future__ import annotations

import argparse
import logging
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.services.registry_seed_service import RegistrySeedService  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Idempotently seed official institutions and dataset registry metadata."
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate and log insertions without committing changes to PostgreSQL.",
    )
    args = parser.parse_args()

    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    session_factory = get_session_factory()
    try:
        with session_factory() as db:
            summary = RegistrySeedService.seed_all(db, dry_run=args.dry_run)
            print("REFERENCE REGISTRY SEED SUMMARY")
            print(f"  dry_run: {args.dry_run}")
            print(
                f"  institutions: inserted={summary.institutions_inserted}, "
                f"preserved={summary.institutions_preserved}, total_in_db={summary.total_institutions_in_db}"
            )
            print(
                f"  datasets: inserted={summary.datasets_inserted}, "
                f"preserved={summary.datasets_preserved}, total_in_db={summary.total_datasets_in_db}"
            )
            print(
                f"  access_configs: inserted={summary.access_configs_inserted}, "
                f"preserved={summary.access_configs_preserved}"
            )
            print(f"  priority_distribution: {summary.priority_distribution}")
            print(f"  redistribution_distribution: {summary.redistribution_distribution}")
            print(
                f"  active_datasets={summary.active_dataset_count}, "
                f"disabled_datasets={summary.disabled_dataset_count}"
            )
        return 0
    finally:
        dispose_engine()


if __name__ == "__main__":
    raise SystemExit(main())
