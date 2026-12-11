"""
API v1 Router Configuration.
"""

from fastapi import APIRouter
from app.api.v1.endpoints import admin, admin_etl, admin_ml, auth, economy, health, markets, ml, qa, scenarios

api_router = APIRouter()
api_router.include_router(health.router, prefix="/health", tags=["Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(admin.router, prefix="/admin", tags=["Admin"])
api_router.include_router(admin_etl.router, prefix="/admin/etl", tags=["Admin ETL & Data Quality"])
api_router.include_router(admin_ml.router, prefix="/admin/ml", tags=["Admin ML Governance"])
api_router.include_router(economy.router, prefix="/economy", tags=["Official Economic Intelligence"])
api_router.include_router(ml.router, prefix="/ml", tags=["Machine Learning & Forecasting"])
api_router.include_router(markets.router, prefix="/markets", tags=["Financial Markets"])
api_router.include_router(qa.router, prefix="/qa", tags=["RAG AI Assistant"])
api_router.include_router(scenarios.router, prefix="/scenarios", tags=["Macroeconomic Scenario Laboratory"])
