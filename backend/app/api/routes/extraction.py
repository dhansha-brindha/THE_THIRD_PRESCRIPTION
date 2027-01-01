"""Prescription synthetic extraction routes under /api/v1/extract."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_extraction_service
from app.core.security import AuthenticatedUser
from app.schemas.extraction import ExtractRequest, ExtractResponse
from app.services.extraction_service import ExtractionService

router = APIRouter(tags=["extraction"])


@router.post(
    "/extract",
    response_model=ExtractResponse,
    summary="Extract medication details using synthetic demo extractor",
)
async def extract_source(
    payload: ExtractRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    extraction_service: Annotated[ExtractionService, Depends(get_extraction_service)],
) -> ExtractResponse:
    return extraction_service.extract_source(
        source_id=payload.source_id,
        actor_user_id=current_user.user_id,
        force_reextract=payload.force_reextract,
    )
