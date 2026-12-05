"""
API v1 Router Configuration.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import admin, auth, health, markets, qa

api_router = APIRouter()
api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin"])
api_router.include_router(markets.router, prefix="/markets", tags=["Financial Markets"])
api_router.include_router(qa.router, prefix="/qa", tags=["RAG AI Assistant"])
