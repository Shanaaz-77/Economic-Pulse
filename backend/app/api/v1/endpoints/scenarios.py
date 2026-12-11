"""Macroeconomic Scenario Laboratory APIs (/api/v1/scenarios/*)."""

from __future__ import annotations

from typing import List
import uuid

from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.orm import Session

from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    get_current_principal_optional,
    require_permission,
)
from app.db.session import get_db
from app.schemas.scenarios import (
    ResearchBriefResponse,
    SavedScenarioItem,
    ScenarioCompareRequest,
    ScenarioCompareResponse,
    ScenarioDirectoryResponse,
    ScenarioEvaluateRequest,
    ScenarioEvaluateResponse,
    ScenarioRenameRequest,
)
from app.services.scenario_lab_service import ScenarioLabService
from app.services.scenario_pdf_exporter import render_research_brief_pdf

router = APIRouter()


@router.get(
    "/catalog",
    response_model=ScenarioDirectoryResponse,
    summary="List Scenario Laboratory categories, templates, active indicators, and user saved scenarios",
)
def get_scenario_catalog(
    region_code: str = Query(default="IND", max_length=24),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal | None = Depends(get_current_principal_optional),
):
    return ScenarioLabService.get_directory(
        db,
        region_code=region_code,
        actor=principal.user if principal else None,
    )


@router.post(
    "/evaluate",
    response_model=ScenarioEvaluateResponse,
    summary="Statelessly evaluate a hypothetical economic shock scenario",
)
def evaluate_scenario(
    payload: ScenarioEvaluateRequest,
    db: Session = Depends(get_db),
):
    return ScenarioLabService.evaluate_scenario(db, payload, actor=None, persist=False)


@router.post(
    "/compare",
    response_model=ScenarioCompareResponse,
    summary="Compare two hypothetical economic shock scenarios side by side",
)
def compare_scenarios(
    payload: ScenarioCompareRequest,
    db: Session = Depends(get_db),
):
    return ScenarioLabService.compare_scenarios(db, payload)


@router.post(
    "/brief",
    response_model=ResearchBriefResponse,
    summary="Generate a 12-section traceable economic research brief for a scenario",
)
def generate_research_brief(
    payload: ScenarioEvaluateRequest,
    db: Session = Depends(get_db),
):
    return ScenarioLabService.generate_research_brief(db, payload)


@router.post(
    "/brief/pdf",
    summary="Export a 12-section traceable Scenario Research Brief as a valid PDF document",
)
def export_research_brief_pdf(
    payload: ScenarioEvaluateRequest,
    db: Session = Depends(get_db),
):
    brief = ScenarioLabService.generate_research_brief(db, payload)
    pdf_bytes = render_research_brief_pdf(brief)
    safe_code = "".join(c if c.isalnum() or c in {"_", "-"} else "_" for c in (payload.scenario_code or "scenario"))
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="economic_pulse_{safe_code}_brief.pdf"',
            "Cache-Control": "no-store",
        },
    )


@router.get(
    "/saved",
    response_model=List[SavedScenarioItem],
    summary="List saved scenarios owned by the authenticated user",
)
def list_saved_scenarios(
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.list_saved_scenarios(db, actor=principal.user)


@router.post(
    "/saved",
    response_model=ScenarioEvaluateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate and save a verifiable macroeconomic scenario for the authenticated user",
)
def create_saved_scenario(
    payload: ScenarioEvaluateRequest,
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.evaluate_scenario(db, payload, actor=principal.user, persist=True)


@router.get(
    "/saved/{scenario_id}",
    response_model=SavedScenarioItem,
    summary="Retrieve a specific saved scenario owned by the authenticated user",
)
def get_saved_scenario(
    scenario_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.get_saved_scenario(
        db, scenario_id=scenario_id, actor=principal.user, roles=principal.roles
    )


@router.patch(
    "/saved/{scenario_id}",
    response_model=SavedScenarioItem,
    summary="Rename a saved scenario owned by the authenticated user",
)
def rename_saved_scenario(
    payload: ScenarioRenameRequest,
    scenario_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.rename_saved_scenario(
        db,
        scenario_id=scenario_id,
        new_name=payload.scenario_name,
        actor=principal.user,
        roles=principal.roles,
    )


@router.post(
    "/saved/{scenario_id}/duplicate",
    response_model=SavedScenarioItem,
    status_code=status.HTTP_201_CREATED,
    summary="Duplicate a saved scenario owned by the authenticated user",
)
def duplicate_saved_scenario(
    scenario_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.duplicate_saved_scenario(
        db,
        scenario_id=scenario_id,
        actor=principal.user,
        roles=principal.roles,
    )


@router.delete(
    "/saved/{scenario_id}",
    summary="Delete a saved scenario owned by the authenticated user",
)
def delete_saved_scenario(
    scenario_id: uuid.UUID = Path(...),
    db: Session = Depends(get_db),
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return ScenarioLabService.delete_saved_scenario(
        db,
        scenario_id=scenario_id,
        actor=principal.user,
        roles=principal.roles,
    )
