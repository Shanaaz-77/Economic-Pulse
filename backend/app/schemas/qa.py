"""Pydantic request and response schemas for the RAG AI Assistant API."""

from typing import List, Optional
from pydantic import BaseModel, Field, field_validator


class RagAskRequest(BaseModel):
    question: str = Field(..., min_length=2, max_length=1000)
    language: str = Field(default="en", pattern="^(en|hi|te)$")

    @field_validator("question", mode="before")
    @classmethod
    def clean_question(cls, v: object) -> object:
        if isinstance(v, str):
            return " ".join(v.strip().split())
        return v


class RagCitationItem(BaseModel):
    citation_id: str
    title: str
    category: str
    section: str
    publisher: str
    period: str
    excerpt: str
    page_tab: str
    page_label: str
    is_demo: bool = False
    relevance_score: float


class RagAskResponse(BaseModel):
    answer: str
    abstained: bool = False
    answer_type: str
    provider_mode: str
    citations: List[RagCitationItem]
    limitations: List[str]
    suggested_followups: List[str]


class RagSuggestionsResponse(BaseModel):
    suggestions: List[str]
