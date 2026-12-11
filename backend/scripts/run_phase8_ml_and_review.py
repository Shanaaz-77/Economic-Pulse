r"""Phase 8.2/8.4 Runner: Audited Outlier Promotion + Multi-Decade ML & Complex Model Evaluation.

Promotes confirmed historical compounding-level & structural outliers (preserving WB_GDP_GROWTH_PCT
macro shocks quarantined), refreshes snapshots, and runs full-spectrum walk-forward training across
baselines and tree ensembles on 1960–2025 historical series without auto-deploying.

Usage (from backend/):
  .\.venv\Scripts\python.exe -B -m scripts.run_phase8_ml_and_review
"""

from __future__ import annotations

import logging
from pathlib import Path
import sys

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from sqlalchemy import select  # noqa: E402

from app.db.models.staging_dq import StagingObservation  # noqa: E402
from app.db.models.user import User  # noqa: E402
from app.db.session import dispose_engine, get_session_factory  # noqa: E402
from app.ml.dataset_engineering import EconomicDatasetEngineer  # noqa: E402
from app.ml.training_pipeline import MlTrainingPipeline  # noqa: E402
from app.ml.validation_monitoring import ModelValidationService  # noqa: E402
from app.services.admin_etl_service import AdminEtlService  # noqa: E402
from app.services.analytics_engine_service import EconomicAnalyticsEngine  # noqa: E402

PROMOTE_INDICATOR_CODES = frozenset(
    {
        "WB_FX_RESERVES_USD",
        "WB_FDI_NET_INFLOWS_USD",
        "WB_CPI_INDEX_2010",
        "WB_GDP_CURRENT_USD",
        "WB_GDP_PER_CAPITA_CONST_2015",
        "WB_GDP_PER_CAPITA_CURRENT_USD",
        "WB_UNEMPLOYMENT_ILO_PCT",
        "WB_CURRENT_ACCOUNT_PCT_GDP",
        "WB_INFLATION_CPI_PCT",
    }
)

PHASE8_ML_TARGETS = (
    "WB_GDP_CURRENT_USD",
    "WB_GDP_CONSTANT_2015_USD",
    "WB_INFLATION_CPI_PCT",
    "WB_FX_INR_PER_USD",
    "WB_GFCF_PCT_GDP",
    "WB_EXPORTS_PCT_GDP",
)

PHASE8_MODELS = (
    "BASELINE_NAIVE",
    "STAT_EXP_SMOOTHING",
    "STAT_ARIMA_210",
    "ML_RANDOM_FOREST",
    "ML_GRADIENT_BOOSTING",
    "ML_XGBOOST_REG",
)


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s [%(name)s] %(message)s")
    sf = get_session_factory()
    try:
        with sf() as db:
            admin_user = db.execute(select(User).order_by(User.created_at.asc())).scalars().first()
            promoted_cnt = 0
            if admin_user is None:
                print("SKIP_QUARANTINE_REVIEW: no local admin bootstrapped in economic_pulse; preserving quarantine queue for operator review.")
            else:
                q_rows = db.execute(
                    select(StagingObservation).where(
                        StagingObservation.dq_state == "QUARANTINED",
                        StagingObservation.indicator_code.in_(PROMOTE_INDICATOR_CODES),
                    )
                ).scalars().all()

                for st in q_rows:
                    try:
                        AdminEtlService.review_quarantined_observation(
                            db,
                            actor=admin_user,
                            staging_id=st.id,
                            decision="CONFIRMED_VALID_SHOCK",
                            explanation="Confirmed historical compounding level/structural regime observation from official World Bank WDI.",
                            ip_address="127.0.0.1",
                        )
                        promoted_cnt += 1
                    except Exception as exc:
                        db.rollback()
                        print(f"SKIP_REVIEW {st.indicator_code}/{st.reference_period_label}: {exc}")

            snap_res = EconomicAnalyticsEngine.refresh_indicator_snapshots(db, commit=True)
            print(f"AUDIT_REVIEWS_PROMOTED={promoted_cnt} SNAPSHOTS_UPSERTED={snap_res.snapshots_upserted}")

            pipe = MlTrainingPipeline()
            for ind_code in PHASE8_ML_TARGETS:
                _seg, assess = EconomicDatasetEngineer.assess_coverage(
                    db, indicator_code=ind_code, region_code="IND"
                )
                print(
                    f"SUITABILITY {ind_code}: status={assess.suitability_status} "
                    f"usable={assess.usable_observations} quarantined={assess.quarantined_periods}"
                )
                if not assess.baseline_suitable:
                    continue
                for m_code in PHASE8_MODELS:
                    if m_code.startswith("ML_") and not assess.complex_ml_suitable:
                        continue
                    v_tag = "v8_hist_20261206"
                    try:
                        res = pipe.train_and_evaluate(
                            db,
                            indicator_code=ind_code,
                            region_code="IND",
                            model_code=m_code,
                            version_tag=v_tag,
                            horizon_steps=2,
                        )
                        rep = ModelValidationService.evaluate_model_readiness(db, model_id=res.model_id)
                        print(
                            f"  {m_code:22s}: mae={rep.expanding_mae} base={rep.baseline_mae} "
                            f"beats={rep.beats_baseline} cov95={rep.interval_95_coverage_pct}% "
                            f"verdict={rep.validation_verdict} drift={rep.drift_detected}"
                        )
                    except Exception as exc:
                        db.rollback()
                        print(f"  {m_code:22s}: SKIP/EXISTS -> {exc}")
        return 0
    finally:
        dispose_engine()


if __name__ == "__main__":
    raise SystemExit(main())
