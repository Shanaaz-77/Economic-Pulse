r"""Assess real World Bank target suitability and run interpretable baseline backtests on economic_pulse.

Models remain in EVALUATED state (not auto-deployed); complex ML stays blocked on < 20-point series.
Usage:
  .\.venv\Scripts\python.exe -B -m scripts.evaluate_worldbank_baselines
"""

from __future__ import annotations

import logging
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import select  # noqa: E402

from app.core.errors import AppError  # noqa: E402
from app.db.models.ml_layer import ModelRegistry  # noqa: E402
from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.ml.dataset_engineering import EconomicDatasetEngineer  # noqa: E402
from app.ml.training_pipeline import MlTrainingPipeline  # noqa: E402

TARGETS = [
    ("WB_GDP_CURRENT_USD", "IND"),
    ("WB_GDP_CONSTANT_2015_USD", "IND"),
    ("WB_GDP_GROWTH_PCT", "IND"),
    ("WB_GDP_PER_CAPITA_CURRENT_USD", "IND"),
    ("WB_INFLATION_CPI_PCT", "IND"),
    ("WB_POPULATION_TOTAL", "IND"),
]


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
    sf = get_session_factory()
    pipe = MlTrainingPipeline()

    try:
        with sf() as db:
            print("=== PHASE 7.2 COVERAGE & SUITABILITY ASSESSMENT ===")
            for ind_code, reg_code in TARGETS:
                _seg, a = EconomicDatasetEngineer.assess_coverage(
                    db, indicator_code=ind_code, region_code=reg_code
                )
                print(
                    f"TARGET {ind_code}/{reg_code}: usable={a.usable_observations} missing={a.missing_periods} "
                    f"quarantined={a.quarantined_periods} status={a.suitability_status} | {a.required_observations_note}"
                )

                if not a.baseline_suitable:
                    continue

                for m_code in ("BASELINE_NAIVE", "STAT_EXP_SMOOTHING", "STAT_ARIMA_210"):
                    reg_code_full = f"{m_code}__{ind_code}__{reg_code}"
                    existing = db.execute(
                        select(ModelRegistry).where(ModelRegistry.model_code == reg_code_full)
                    ).scalars().first()
                    if existing is not None:
                        continue
                    try:
                        res = pipe.train_and_evaluate(
                            db,
                            indicator_code=ind_code,
                            region_code=reg_code,
                            model_code=m_code,
                            version_tag="v1_wb_2015_2025",
                            horizon_steps=2,
                        )
                        print(
                            f"  TRAINED {m_code}: state={res.lifecycle_state} "
                            f"MAE={res.expanding_backtest.mae:.4f} vs naive={res.expanding_backtest.baseline_mae:.4f} "
                            f"beats_baseline={res.expanding_backtest.beats_or_matches_baseline}"
                        )
                    except AppError as exc:
                        print(f"  SKIPPED {m_code}: {exc.code} -> {exc.message}")

                # Confirm complex ML blocks honestly on 11-point series
                try:
                    pipe.train_and_evaluate(
                        db,
                        indicator_code=ind_code,
                        region_code=reg_code,
                        model_code="ML_RANDOM_FOREST",
                        version_tag="v1_check",
                    )
                except AppError as exc:
                    print(f"  GATE CHECK ML_RANDOM_FOREST: {exc.code} ({exc.message})")
        return 0
    finally:
        dispose_engine()


if __name__ == "__main__":
    raise SystemExit(main())
