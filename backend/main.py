"""
Economic Pulse - FastAPI Backend Service.
Provides enterprise-grade macroeconomic indicators, financial market telemetry,
causal transmission mechanisms, and secure PostgreSQL-backed auth & RBAC.
"""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
import time
import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.api import api_router
from app.core.config import get_settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging, correlation_id_ctx, get_logger
from app.core.monitoring import api_metrics
from app.db.session import check_database_connectivity, dispose_engine

settings = get_settings()
configure_logging(settings.LOG_LEVEL)
logger = get_logger("economic_pulse.app")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Starting Economic Pulse API", extra={"event": "app.startup"})
    yield
    dispose_engine()
    logger.info("Economic Pulse API shutdown complete", extra={"event": "app.shutdown"})


app = FastAPI(
    title=settings.APP_NAME,
    version="1.1.0",
    description="Macroeconomic intelligence, financial market transmission, and secure RBAC API for Economic Pulse.",
    docs_url="/docs" if settings.APP_ENV != "production" else None,
    redoc_url="/redoc" if settings.APP_ENV != "production" else None,
    lifespan=lifespan,
)

# Register unified exception handlers
register_exception_handlers(app)

# Explicit CORS allowlist (never wildcard with credentials)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token", "X-Correlation-ID"],
)


@app.middleware("http")
async def correlation_id_middleware(request: Request, call_next):
    cid = request.headers.get("X-Correlation-ID") or str(uuid.uuid4())
    token = correlation_id_ctx.set(cid)
    t0 = time.perf_counter()
    try:
        response = await call_next(request)
        duration_ms = (time.perf_counter() - t0) * 1000.0
        api_metrics.record(status_code=response.status_code, duration_ms=duration_ms)

        response.headers["X-Correlation-ID"] = cid
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "geolocation=(), microphone=(), camera=()")
        if settings.APP_ENV == "production":
            response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
        if request.url.path.startswith("/api/v1/auth") or request.url.path.startswith("/api/v1/admin"):
            response.headers.setdefault("Cache-Control", "no-store")
        return response
    finally:
        correlation_id_ctx.reset(token)


# Register v1 API Router
app.include_router(api_router, prefix="/api/v1")


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "Economic Pulse API",
        "status": "operational",
        "version": "1.1.0",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "docs": "/docs" if settings.APP_ENV != "production" else None,
    }


@app.get("/health", tags=["Health"])
def health_check():
    db_ok = check_database_connectivity()
    return {
        "status": "healthy" if db_ok else "degraded",
        "database": "connected" if db_ok else "unreachable",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)
