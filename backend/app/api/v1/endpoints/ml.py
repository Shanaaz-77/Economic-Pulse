"""Public & Authenticated User ML APIs (/api/v1/ml/*)."""

from __future__ import annotations

from typing import Dict, List, Optional
import uuid

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.core.errors import AppError
from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    get_current_principal_optional,
    require_permission,
)
from app.db.models.core_metadata import EconomicIndicator, GeographicRegion, UnitAndCurrency
from app.db.models.ml_layer import (
    ForecastRecord,
    ModelEvaluation,
    ModelRegistry,
    PolicySimulation,
    TrainingDatasetSnapshot,
    XaiExplanation,
)
from app.db.session import get_db
from app.ml.dataset_engineering import EconomicDatasetEngineer
from app.ml.explainability import XAI_CAUSALITY_DISCLAIMER
from app.ml.governance import MlGovernanceService
from app.ml.scenarios import SCENARIO_TEMPLATES, EconomicScenarioService
from app.ml.validation_monitoring import ModelValidationService
from app.schemas.ml import (
    DatasetSuitabilityItem,
    MlBacktestDirectoryResponse,
    MlEvaluationFoldItem,
    MlExplanationResponse,
    MlForecastCompareResponse,
    MlForecastPointItem,
    MlForecastsResponse,
    MlModelListResponse,
    MlModelMetricsResponse,
    MlModelSummaryItem,
    MlScenarioDirectoryResponse,
    MlScenarioRequest,
    MlScenarioResponse,
    MlScenarioTemplateItem,
    UncertaintyIntervalItem,
)

router = APIRouter()


def to_model_summary(
    db: Session,
    model: ModelRegistry,
    *,
    ind_cache: Optional[Dict[uuid.UUID, EconomicIndicator]] = None,
    snap_cache: Optional[Dict[uuid.UUID, TrainingDatasetSnapshot]] = None,
    reg_cache: Optional[Dict[uuid.UUID, GeographicRegion]] = None,
) -> MlModelSummaryItem:
    gov = MlGovernanceService.get_governance_meta(model)
    ind = (
        ind_cache[model.target_indicator_id]
        if ind_cache and model.target_indicator_id in ind_cache
        else db.execute(
            select(EconomicIndicator).where(EconomicIndicator.id == model.target_indicator_id)
        ).scalar_one()
    )
    snap = (
        snap_cache[model.training_snapshot_id]
        if snap_cache and model.training_snapshot_id in snap_cache
        else db.execute(
            select(TrainingDatasetSnapshot).where(TrainingDatasetSnapshot.id == model.training_snapshot_id)
        ).scalar_one()
    )
    reg = (
        reg_cache[snap.region_id]
        if reg_cache and snap.region_id in reg_cache
        else db.execute(select(GeographicRegion).where(GeographicRegion.id == snap.region_id)).scalar_one()
    )

    return MlModelSummaryItem(
        model_id=model.id,
        model_code=model.model_code,
        model_name=gov.get("model_name", model.model_code),
        version_tag=model.version_tag,
        model_family=model.model_family,
        db_status=model.status,
        lifecycle_state=gov.get("lifecycle_state", "REGISTERED"),
        target_indicator_code=ind.indicator_code,
        target_indicator_title=ind.title,
        region_code=reg.region_code,
        training_period_start=gov.get("training_period_start"),
        training_period_end=gov.get("training_period_end"),
        training_data_vintage=gov.get("training_data_vintage"),
        feature_list=list(gov.get("feature_list") or []),
        evaluation_summary=gov.get("evaluation_summary"),
        baseline_comparison=gov.get("baseline_comparison"),
        limitations=list(gov.get("limitations") or []),
        xai_supported=gov.get("xai_supported"),
        xai_note=gov.get("xai_note"),
        approved_by_email=gov.get("approved_by_email"),
        approved_at=gov.get("approved_at"),
        deployed_by_email=gov.get("deployed_by_email"),
        deployed_at=gov.get("deployed_at"),
        created_at=model.created_at,
    )


def _to_suitability_schema(a) -> DatasetSuitabilityItem:
    return DatasetSuitabilityItem(
        indicator_code=a.indicator_code,
        indicator_title=a.indicator_title,
        region_code=a.region_code,
        region_name=a.region_name,
        frequency_code=a.frequency_code,
        methodology_code=a.methodology_code,
        base_year=a.base_year,
        unit_code=a.unit_code,
        total_periods=a.total_periods,
        usable_observations=a.usable_observations,
        missing_periods=a.missing_periods,
        quarantined_periods=a.quarantined_periods,
        revision_vintages_count=a.revision_vintages_count,
        structural_breaks=a.structural_breaks,
        baseline_suitable=a.baseline_suitable,
        complex_ml_suitable=a.complex_ml_suitable,
        suitability_status=a.suitability_status,
        required_observations_note=a.required_observations_note,
    )


def _to_forecast_item(
    db: Session,
    f_rec: ForecastRecord,
    model: ModelRegistry,
    ind: EconomicIndicator,
    reg: GeographicRegion,
    unit: UnitAndCurrency,
) -> MlForecastPointItem:
    gov = MlGovernanceService.get_governance_meta(model)
    l_state = gov.get("lifecycle_state", "REGISTERED")
    return MlForecastPointItem(
        forecast_id=f_rec.id,
        model_id=model.id,
        model_code=model.model_code,
        model_name=gov.get("model_name", model.model_code),
        version_tag=model.version_tag,
        lifecycle_state=l_state,
        is_operational_forecast=(model.status == "production" or l_state in {"APPROVED", "DEPLOYED"}),
        target_indicator_code=ind.indicator_code,
        target_indicator_title=ind.title,
        region_code=reg.region_code,
        region_name=reg.name,
        frequency_code=ind.canonical_frequency.freq_code,
        forecast_reference_start=f_rec.forecast_reference_start,
        forecast_reference_end=f_rec.forecast_reference_end,
        horizon_step=f_rec.horizon_step,
        point_forecast=f_rec.point_forecast,
        unit_code=unit.unit_code,
        unit_symbol=unit.display_symbol,
        data_status=f_rec.data_status,
        training_period_start=gov.get("training_period_start"),
        training_period_end=gov.get("training_period_end"),
        training_data_vintage=gov.get("training_data_vintage"),
        evaluation_summary=gov.get("evaluation_summary"),
        uncertainty_intervals=[
            UncertaintyIntervalItem(
                confidence_level_pct=iv.confidence_level_pct,
                lower_bound=iv.lower_bound,
                upper_bound=iv.upper_bound,
            )
            for iv in sorted(f_rec.uncertainty_intervals, key=lambda x: x.confidence_level_pct)
        ],
        generated_at=f_rec.generated_at,
    )


@router.get("/models", response_model=MlModelListResponse, summary="List evaluated/approved forecasting models & data suitability")
def list_public_models(
    region_code: str = Query(default="IND", max_length=48),
    indicator_code: Optional[str] = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
):
    models = db.execute(
        select(ModelRegistry).order_by(ModelRegistry.created_at.desc())
    ).scalars().all()
    ind_cache = {i.id: i for i in db.execute(select(EconomicIndicator)).scalars().all()}
    snap_cache = {s.id: s for s in db.execute(select(TrainingDatasetSnapshot)).scalars().all()}
    reg_cache = {r.id: r for r in db.execute(select(GeographicRegion)).scalars().all()}
    summaries = [
        to_model_summary(db, m, ind_cache=ind_cache, snap_cache=snap_cache, reg_cache=reg_cache)
        for m in models
    ]
    if indicator_code:
        summaries = [s for s in summaries if s.target_indicator_code == indicator_code]

    inds = db.execute(
        select(EconomicIndicator).where(EconomicIndicator.is_public.is_(True)).order_by(EconomicIndicator.indicator_code.asc())
    ).scalars().all()
    suitability = []
    for ind in inds:
        if indicator_code and ind.indicator_code != indicator_code:
            continue
        _seg, assess = EconomicDatasetEngineer.assess_coverage(
            db, indicator_code=ind.indicator_code, region_code=region_code
        )
        suitability.append(_to_suitability_schema(assess))

    return MlModelListResponse(models=summaries, dataset_suitability=suitability)


@router.get("/models/{model_id}", response_model=MlModelSummaryItem, summary="Get ML model metadata & governance details")
def get_public_model_detail(model_id: uuid.UUID = Path(...), db: Session = Depends(get_db)):
    model = db.execute(select(ModelRegistry).where(ModelRegistry.id == model_id)).scalar_one_or_none()
    if model is None:
        raise AppError(
            code="MODEL_NOT_FOUND",
            message=f"Model '{model_id}' not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return to_model_summary(db, model)


@router.get("/models/{model_id}/metrics", response_model=MlModelMetricsResponse, summary="Get walk-forward backtest metrics for a model")
def get_public_model_metrics(model_id: uuid.UUID = Path(...), db: Session = Depends(get_db)):
    model = db.execute(
        select(ModelRegistry)
        .options(selectinload(ModelRegistry.evaluations))
        .where(ModelRegistry.id == model_id)
    ).scalar_one_or_none()
    if model is None:
        raise AppError(
            code="MODEL_NOT_FOUND",
            message=f"Model '{model_id}' not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return MlModelMetricsResponse(
        model=to_model_summary(db, model),
        folds=[
            MlEvaluationFoldItem(
                id=ev.id,
                fold_id=ev.fold_id,
                evaluation_window_start=ev.evaluation_window_start,
                evaluation_window_end=ev.evaluation_window_end,
                horizon_steps=ev.horizon_steps,
                rmse=ev.rmse,
                mae=ev.mae,
                mape=ev.mape,
            )
            for ev in sorted(model.evaluations, key=lambda x: (x.fold_id, x.evaluation_window_start))
        ],
    )


@router.get("/forecasts", response_model=MlForecastsResponse, summary="List model forecasts with uncertainty bands and vintage details")
def list_forecasts(
    indicator_code: str = Query(default="WB_GDP_CURRENT_USD", max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    operational_only: bool = Query(default=False),
    db: Session = Depends(get_db),
):
    ind = db.execute(
        select(EconomicIndicator)
        .options(selectinload(EconomicIndicator.canonical_frequency))
        .where(EconomicIndicator.indicator_code == indicator_code)
    ).scalar_one_or_none()
    reg = db.execute(
        select(GeographicRegion).where(GeographicRegion.region_code == region_code)
    ).scalar_one_or_none()
    if ind is None or reg is None:
        raise AppError(
            code="TARGET_NOT_FOUND",
            message="Requested indicator or geography was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    _seg, assess = EconomicDatasetEngineer.assess_coverage(
        db, indicator_code=indicator_code, region_code=region_code
    )
    rows = db.execute(
        select(ForecastRecord, ModelRegistry, UnitAndCurrency)
        .join(ModelRegistry, ModelRegistry.id == ForecastRecord.model_id)
        .join(UnitAndCurrency, UnitAndCurrency.id == ForecastRecord.unit_id)
        .options(selectinload(ForecastRecord.uncertainty_intervals))
        .where(
            ForecastRecord.target_indicator_id == ind.id,
            ForecastRecord.region_id == reg.id,
            ModelRegistry.status != "archived",
        )
        .order_by(ForecastRecord.generated_at.desc(), ForecastRecord.horizon_step.asc())
    ).all()

    items: List[MlForecastPointItem] = []
    for f_rec, m_obj, u_obj in rows:
        item = _to_forecast_item(db, f_rec, m_obj, ind, reg, u_obj)
        if operational_only and not item.is_operational_forecast:
            continue
        items.append(item)

    msg = None
    if not items:
        msg = (
            "No operational deployed forecasts exist yet for this indicator."
            if operational_only
            else "No trained forecasting models currently have persisted predictions for this indicator."
        )
    return MlForecastsResponse(
        indicator_code=indicator_code,
        region_code=region_code,
        operational_only=operational_only,
        suitability=_to_suitability_schema(assess),
        forecasts=items,
        availability_message=msg,
    )


@router.get("/forecasts/compare", response_model=MlForecastCompareResponse, summary="Compare alternative trained models side by side")
def compare_forecasts(
    indicator_code: str = Query(default="WB_GDP_CURRENT_USD", max_length=80),
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    ind = db.execute(
        select(EconomicIndicator)
        .options(selectinload(EconomicIndicator.canonical_frequency))
        .where(EconomicIndicator.indicator_code == indicator_code)
    ).scalar_one_or_none()
    reg = db.execute(
        select(GeographicRegion).where(GeographicRegion.region_code == region_code)
    ).scalar_one_or_none()
    if ind is None or reg is None:
        raise AppError(
            code="TARGET_NOT_FOUND",
            message="Requested indicator or geography was not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )

    rows = db.execute(
        select(ForecastRecord, ModelRegistry, UnitAndCurrency)
        .join(ModelRegistry, ModelRegistry.id == ForecastRecord.model_id)
        .join(UnitAndCurrency, UnitAndCurrency.id == ForecastRecord.unit_id)
        .options(selectinload(ForecastRecord.uncertainty_intervals))
        .where(
            ForecastRecord.target_indicator_id == ind.id,
            ForecastRecord.region_id == reg.id,
            ModelRegistry.status != "archived",
        )
        .order_by(ForecastRecord.horizon_step.asc())
    ).all()

    seen_models: Dict[uuid.UUID, MlModelSummaryItem] = {}
    grouped: Dict[str, List[MlForecastPointItem]] = {}
    for f_rec, m_obj, u_obj in rows:
        if m_obj.id not in seen_models:
            seen_models[m_obj.id] = to_model_summary(db, m_obj)
        key = f"{m_obj.model_code}:{m_obj.version_tag}"
        grouped.setdefault(key, []).append(_to_forecast_item(db, f_rec, m_obj, ind, reg, u_obj))

    return MlForecastCompareResponse(
        indicator_code=indicator_code,
        region_code=region_code,
        compared_models=list(seen_models.values()),
        forecasts_by_model=grouped,
    )


@router.get("/forecasts/{forecast_id}", response_model=MlForecastPointItem, summary="Get single forecast point and uncertainty details")
def get_forecast_detail(forecast_id: uuid.UUID = Path(...), db: Session = Depends(get_db)):
    row = db.execute(
        select(ForecastRecord, ModelRegistry, EconomicIndicator, GeographicRegion, UnitAndCurrency)
        .join(ModelRegistry, ModelRegistry.id == ForecastRecord.model_id)
        .join(EconomicIndicator, EconomicIndicator.id == ForecastRecord.target_indicator_id)
        .join(GeographicRegion, GeographicRegion.id == ForecastRecord.region_id)
        .join(UnitAndCurrency, UnitAndCurrency.id == ForecastRecord.unit_id)
        .options(selectinload(ForecastRecord.uncertainty_intervals))
        .where(ForecastRecord.id == forecast_id)
    ).first()
    if row is None:
        raise AppError(
            code="FORECAST_NOT_FOUND",
            message=f"Forecast '{forecast_id}' not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    f_rec, m_obj, ind, reg, unit = row
    return _to_forecast_item(db, f_rec, m_obj, ind, reg, unit)


@router.get("/explanations/{forecast_id}", response_model=MlExplanationResponse, summary="Inspect SHAP / feature attribution for a forecast")
def get_forecast_explanation(forecast_id: uuid.UUID = Path(...), db: Session = Depends(get_db)):
    row = db.execute(
        select(ForecastRecord, ModelRegistry)
        .join(ModelRegistry, ModelRegistry.id == ForecastRecord.model_id)
        .where(ForecastRecord.id == forecast_id)
    ).first()
    if row is None:
        raise AppError(
            code="FORECAST_NOT_FOUND",
            message=f"Forecast '{forecast_id}' not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    f_rec, m_obj = row
    xai = db.execute(
        select(XaiExplanation)
        .where(XaiExplanation.forecast_id == f_rec.id)
        .order_by(XaiExplanation.computed_at.desc())
    ).scalars().first()
    if xai is None:
        xai = db.execute(
            select(XaiExplanation)
            .where(XaiExplanation.model_id == m_obj.id)
            .order_by(XaiExplanation.computed_at.desc())
        ).scalars().first()

    if xai is None:
        gov = MlGovernanceService.get_governance_meta(m_obj)
        return MlExplanationResponse(
            forecast_id=f_rec.id,
            model_id=m_obj.id,
            model_code=m_obj.model_code,
            model_family=m_obj.model_family,
            supported=False,
            explanation_type=None,
            base_value=None,
            attributions={
                "supported": False,
                "reason": gov.get("xai_note") or "SHAP decomposition is unsupported for this model family.",
                "causality_disclaimer": XAI_CAUSALITY_DISCLAIMER,
            },
        )

    return MlExplanationResponse(
        forecast_id=f_rec.id,
        model_id=m_obj.id,
        model_code=m_obj.model_code,
        model_family=m_obj.model_family,
        supported=True,
        explanation_type=xai.explanation_type,
        base_value=xai.base_value,
        attributions=xai.attributions_json,
        computed_at=xai.computed_at,
    )


@router.get("/backtests", response_model=MlBacktestDirectoryResponse, summary="Directory of walk-forward backtest summaries")
def list_backtests(
    indicator_code: Optional[str] = Query(default=None, max_length=80),
    db: Session = Depends(get_db),
):
    models = db.execute(select(ModelRegistry).order_by(ModelRegistry.created_at.desc())).scalars().all()
    items = [to_model_summary(db, m) for m in models]
    if indicator_code:
        items = [i for i in items if i.target_indicator_code == indicator_code]
    return MlBacktestDirectoryResponse(total_models=len(items), models=items)


def _to_scenario_response(out) -> MlScenarioResponse:
    return MlScenarioResponse(
        simulation_id=out.simulation_id,
        scenario_code=out.scenario_code,
        title=out.title,
        region_code=out.region_code,
        status=out.status,
        computed=out.computed,
        driver_indicator_code=out.driver_indicator_code,
        target_indicator_code=out.target_indicator_code,
        shock_input=out.shock_input,
        baseline_value=out.baseline_value,
        baseline_period=out.baseline_period,
        projected_target_value=out.projected_target_value,
        projected_delta=out.projected_delta,
        uncertainty_band=out.uncertainty_band,
        target_unit_code=out.target_unit_code,
        missing_required_series=out.missing_required_series,
        assumptions=out.assumptions,
        limitations=out.limitations,
        disclaimer=out.disclaimer,
        empirical_method=out.empirical_method,
        data_distinction=out.data_distinction,
    )


@router.get("/scenarios", response_model=MlScenarioDirectoryResponse, summary="List scenario templates and user's saved simulations")
def list_scenarios(
    db: Session = Depends(get_db),
    principal: Optional[AuthenticatedPrincipal] = Depends(get_current_principal_optional),
):
    templates = [
        MlScenarioTemplateItem(
            scenario_code=t.scenario_code,
            title=t.title,
            input_parameter=t.input_parameter,
            input_unit=t.input_unit,
            default_shock_value=t.default_shock_value,
            driver_indicator_code=t.driver_indicator_code,
            target_indicator_code=t.target_indicator_code,
            assumptions=list(t.assumptions),
            limitations=list(t.limitations),
        )
        for t in SCENARIO_TEMPLATES.values()
    ]
    saved = []
    if principal is not None:
        rows = db.execute(
            select(PolicySimulation)
            .where(PolicySimulation.user_id == principal.user.id)
            .order_by(PolicySimulation.created_at.desc())
            .limit(20)
        ).scalars().all()
        saved = [
            {
                "id": str(r.id),
                "scenario_name": r.scenario_name,
                "shock_inputs": r.shock_inputs_json,
                "projected_impacts": r.projected_impacts_json,
                "created_at": r.created_at.isoformat(),
            }
            for r in rows
        ]
    return MlScenarioDirectoryResponse(templates=templates, saved_simulations=saved)


@router.post("/scenarios", response_model=MlScenarioResponse, summary="Execute and persist a hypothetical economic scenario simulation")
def run_authenticated_scenario(
    payload: MlScenarioRequest,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    try:
        out = EconomicScenarioService.run_scenario(
            db,
            scenario_code=payload.scenario_code,
            shock_delta=payload.shock_delta,
            region_code=payload.region_code,
            scenario_name=payload.scenario_name,
            driver_indicator_override=payload.driver_indicator_override,
            target_indicator_override=payload.target_indicator_override,
            actor=principal.user,
            persist=True,
        )
    except ValueError as exc:
        raise AppError(
            code="INVALID_SCENARIO_PARAMETERS",
            message=str(exc),
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc
    return _to_scenario_response(out)


@router.get("/scenarios/evaluate", response_model=MlScenarioResponse, summary="Read-only preview of a hypothetical scenario without persisting")
def evaluate_scenario_preview(
    scenario_code: str = Query(..., max_length=64),
    shock_delta: float = Query(default=10.0),
    region_code: str = Query(default="IND", max_length=48),
    db: Session = Depends(get_db),
):
    try:
        out = EconomicScenarioService.run_scenario(
            db,
            scenario_code=scenario_code,
            shock_delta=shock_delta,
            region_code=region_code,
            actor=None,
            persist=False,
        )
    except ValueError as exc:
        raise AppError(
            code="INVALID_SCENARIO_PARAMETERS",
            message=str(exc),
            status_code=status.HTTP_400_BAD_REQUEST,
        ) from exc
    return _to_scenario_response(out)


@router.get("/scenarios/{scenario_id}", summary="Inspect a saved user policy simulation")
def get_saved_scenario(
    scenario_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    sim = db.execute(
        select(PolicySimulation).where(PolicySimulation.id == scenario_id)
    ).scalar_one_or_none()
    if sim is None:
        raise AppError(
            code="SCENARIO_NOT_FOUND",
            message=f"Scenario '{scenario_id}' not found.",
            status_code=status.HTTP_404_NOT_FOUND,
        )
    if sim.user_id != principal.user.id and "admin" not in principal.roles:
        raise AppError(
            code="FORBIDDEN",
            message="You do not have permission to view another user's saved scenario.",
            status_code=status.HTTP_403_FORBIDDEN,
        )
    return {
        "id": str(sim.id),
        "scenario_name": sim.scenario_name,
        "shock_inputs": sim.shock_inputs_json,
        "projected_impacts": sim.projected_impacts_json,
        "created_at": sim.created_at.isoformat(),
    }


@router.get(
    "/governance/monitoring",
    summary="Portfolio-wide ML validation readiness, interval coverage, retraining eligibility & drift monitoring",
)
def get_ml_governance_monitoring(db: Session = Depends(get_db)):
    data = ModelValidationService.get_governance_monitoring(db)
    data["models"] = [m.__dict__ for m in data["models"]]
    return data
