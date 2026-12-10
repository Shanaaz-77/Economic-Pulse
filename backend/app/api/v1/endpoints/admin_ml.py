"""Admin ML Governance APIs (/api/v1/admin/ml/*)."""

from __future__ import annotations

from typing import List
import uuid

from fastapi import APIRouter, Depends, Path, Query, Request
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.v1.endpoints.ml import to_model_summary
from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    extract_client_ip,
    require_permission,
)
from app.db.models.ml_layer import ModelEvaluation, ModelRegistry
from app.db.session import get_db
from app.ml.governance import MlGovernanceService
from app.ml.training_pipeline import MlTrainingPipeline
from app.ml.validation_monitoring import ModelValidationService
from app.schemas.ml import (
    AdminMlApproveRequest,
    AdminMlEvaluationListItem,
    AdminMlRetireRequest,
    AdminMlTrainRequest,
    MlModelSummaryItem,
)

router = APIRouter()


@router.get(
    "/models",
    response_model=List[MlModelSummaryItem],
    summary="List all ML models across full governance lifecycle",
)
def list_admin_ml_models(
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    rows = db.execute(select(ModelRegistry).order_by(ModelRegistry.created_at.desc())).scalars().all()
    return [to_model_summary(db, m) for m in rows]


@router.post(
    "/training-jobs",
    response_model=MlModelSummaryItem,
    summary="Run leakage-free ML training, dual walk-forward evaluation & XAI generation",
)
def run_admin_training_job(
    payload: AdminMlTrainRequest,
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    res = MlTrainingPipeline().train_and_evaluate(
        db,
        indicator_code=payload.indicator_code,
        region_code=payload.region_code,
        model_code=payload.model_code,
        version_tag=payload.version_tag,
        methodology_code=payload.methodology_code,
        horizon_steps=payload.horizon_steps,
        hyperparameters=payload.hyperparameters,
    )
    model = db.execute(select(ModelRegistry).where(ModelRegistry.id == res.model_id)).scalar_one()
    return to_model_summary(db, model)


@router.post(
    "/models/{model_id}/approve",
    response_model=MlModelSummaryItem,
    summary="Approve an evaluated ML model after verifying walk-forward baseline comparison",
)
def approve_admin_model(
    payload: AdminMlApproveRequest,
    request: Request,
    model_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    model = MlGovernanceService.approve_model(
        db,
        model_id=model_id,
        actor=principal.user,
        notes=payload.notes,
        ip_address=extract_client_ip(request),
        allow_below_baseline_override=payload.allow_below_baseline_override,
    )
    return to_model_summary(db, model)


@router.post(
    "/models/{model_id}/deploy",
    response_model=MlModelSummaryItem,
    summary="Deploy an explicitly approved ML model to production (retiring prior deployed version)",
)
def deploy_admin_model(
    request: Request,
    model_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    model = MlGovernanceService.deploy_model(
        db,
        model_id=model_id,
        actor=principal.user,
        ip_address=extract_client_ip(request),
    )
    return to_model_summary(db, model)


@router.post(
    "/models/{model_id}/retire",
    response_model=MlModelSummaryItem,
    summary="Retire an active or candidate ML model cleanly",
)
def retire_admin_model(
    payload: AdminMlRetireRequest,
    request: Request,
    model_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    model = MlGovernanceService.retire_model(
        db,
        model_id=model_id,
        actor=principal.user,
        reason=payload.reason,
        ip_address=extract_client_ip(request),
    )
    return to_model_summary(db, model)


@router.get(
    "/evaluations",
    response_model=List[AdminMlEvaluationListItem],
    summary="Inspect stored walk-forward backtest fold evaluations",
)
def list_admin_evaluations(
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    rows = db.execute(
        select(ModelEvaluation, ModelRegistry)
        .join(ModelRegistry, ModelRegistry.id == ModelEvaluation.model_id)
        .order_by(ModelEvaluation.evaluated_at.desc())
        .limit(limit)
    ).all()
    return [
        AdminMlEvaluationListItem(
            id=ev.id,
            model_id=m.id,
            model_code=m.model_code,
            version_tag=m.version_tag,
            fold_id=ev.fold_id,
            evaluation_window_start=ev.evaluation_window_start,
            evaluation_window_end=ev.evaluation_window_end,
            horizon_steps=ev.horizon_steps,
            rmse=ev.rmse,
            mae=ev.mae,
            mape=ev.mape,
            evaluated_at=ev.evaluated_at,
        )
        for ev, m in rows
    ]


@router.get(
    "/models/{model_id}/validation-report",
    summary="Inspect comprehensive walk-forward validation, interval coverage & drift readiness report",
)
def get_admin_model_validation_report(
    model_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ML_MODELS_MANAGE)),
):
    return ModelValidationService.evaluate_model_readiness(db, model_id=model_id).__dict__
