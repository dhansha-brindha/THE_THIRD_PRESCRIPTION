"""Version 1 API router aggregating domain route modules under /api/v1."""

from fastapi import APIRouter

from app.api.routes import (
    analysis,
    consents,
    evidence,
    extraction,
    medications,
    patients,
    reports,
    sources,
    stacks,
)
from app.schemas.common import ApiV1StatusResponse

MOUNTED_ROUTER_MODULES = [
    "patients",
    "consents",
    "sources",
    "extraction",
    "medications",
    "stacks",
    "analysis",
    "evidence",
    "reports",
]

api_v1_router = APIRouter()


@api_v1_router.get(
    "/status",
    response_model=ApiV1StatusResponse,
    tags=["system"],
    summary="Inspect API v1 router status",
)
async def get_v1_status() -> ApiV1StatusResponse:
    """Return informational-only API v1 readiness metadata."""
    return ApiV1StatusResponse(
        api_version="v1",
        status="ready",
        mounted_routers=list(MOUNTED_ROUTER_MODULES),
        informational_only=True,
    )


api_v1_router.include_router(patients.router)
api_v1_router.include_router(consents.router)
api_v1_router.include_router(sources.router)
api_v1_router.include_router(extraction.router)
api_v1_router.include_router(medications.router)
api_v1_router.include_router(stacks.router)
api_v1_router.include_router(analysis.router)
api_v1_router.include_router(evidence.router)
api_v1_router.include_router(reports.router)
