"""RBAC-protected RAG AI Assistant endpoints for Economic Pulse."""

from fastapi import APIRouter, Depends, Query, Request

from app.core.permissions import (
    AuthenticatedPrincipal,
    Permission,
    extract_client_ip,
    require_permission,
)
from app.core.rate_limit import auth_rate_limiter
from app.rag.generator import RagAssistantService
from app.schemas.qa import RagAskRequest, RagAskResponse, RagSuggestionsResponse

router = APIRouter()


@router.get(
    "/suggestions",
    response_model=RagSuggestionsResponse,
    summary="Get curated starter questions for the Economic Pulse AI Assistant",
)
def get_qa_suggestions(
    language: str = Query(default="en", pattern="^(en|hi|te)$"),
    _principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    return RagSuggestionsResponse(suggestions=RagAssistantService.get_suggestions(language=language))


@router.post(
    "/ask",
    response_model=RagAskResponse,
    summary="Ask an evidence-grounded question to the Economic Pulse RAG AI Assistant",
)
def ask_rag_assistant(
    payload: RagAskRequest,
    request: Request,
    principal: AuthenticatedPrincipal = Depends(require_permission(Permission.ANALYTICS_USE)),
):
    ip = extract_client_ip(request)
    auth_rate_limiter.check(f"qa:{principal.user.id}:{ip}", max_requests=30)
    result = RagAssistantService.answer_question(payload.question, language=payload.language)
    return RagAskResponse(
        answer=result.answer,
        abstained=result.abstained,
        answer_type=result.answer_type,
        provider_mode=result.provider_mode,
        citations=result.citations,
        limitations=result.limitations,
        suggested_followups=result.suggested_followups,
    )
