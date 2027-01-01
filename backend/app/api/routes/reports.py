"""Clinician review report routes under /api/v1/reports."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_report_service
from app.core.security import AuthenticatedUser
from app.schemas.analysis import ReportResponse
from app.services.report_service import ReportService

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get(
    "/{analysis_id}",
    response_model=ReportResponse,
    summary="Generate an informational clinician review report from stored snapshot",
)
async def get_clinician_report(
    analysis_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    report_service: Annotated[ReportService, Depends(get_report_service)],
) -> ReportResponse:
    return report_service.generate_report(
        analysis_id=analysis_id,
        actor_user_id=current_user.user_id,
    )
