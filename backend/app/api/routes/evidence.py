"""Evidence retrieval routes under /api/v1/evidence."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.api.dependencies import get_current_user, get_evidence_service
from app.core.security import AuthenticatedUser
from app.schemas.analysis import EvidenceDetailResponse
from app.services.evidence_service import EvidenceService

router = APIRouter(prefix="/evidence", tags=["evidence"])


@router.get(
    "/{evidence_id}",
    response_model=EvidenceDetailResponse,
    summary="Retrieve registered evidence metadata by UUID or source_code",
)
async def get_evidence_detail(
    evidence_id: str,
    _: Annotated[AuthenticatedUser, Depends(get_current_user)],
    evidence_service: Annotated[EvidenceService, Depends(get_evidence_service)],
) -> EvidenceDetailResponse:
    return evidence_service.get_evidence(evidence_id)
