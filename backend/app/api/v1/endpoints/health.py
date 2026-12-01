"""Liveness and PostgreSQL readiness health endpoints."""

from datetime import datetime, timezone
from fastapi import APIRouter, Response, status

from app.db.session import check_database_connectivity

router = APIRouter()


@router.get("/live", summary="Process liveness check")
def liveness():
    return {
        "status": "alive",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }


@router.get("/ready", summary="Service and PostgreSQL readiness check")
def readiness(response: Response):
    db_ok = check_database_connectivity()
    if not db_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {
            "status": "unavailable",
            "database": "unreachable",
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }
    return {
        "status": "ready",
        "database": "connected",
        "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
