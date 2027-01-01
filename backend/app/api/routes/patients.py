"""Patient and structured context API routes under /api/v1/patients."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import get_current_user, get_patient_service
from app.core.security import AuthenticatedUser
from app.schemas.patient import (
    PatientContextResponse,
    PatientContextUpdateRequest,
    PatientCreateRequest,
    PatientListResponse,
    PatientResponse,
    PatientSummaryResponse,
)
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["patients"])


@router.post(
    "",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a minimal, consent-aware patient record",
)
async def create_patient(
    payload: PatientCreateRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientResponse:
    patient = patient_service.create_patient(
        owner_user_id=current_user.user_id,
        display_label=payload.display_label,
        consent_status=payload.consent_status,
    )
    return PatientResponse(
        patient_id=patient.id,
        display_label=patient.display_label,
        consent_status=patient.consent_status,
        consent_recorded_at=patient.consent_recorded_at,
        consent_withdrawn_at=patient.consent_withdrawn_at,
        created_at=patient.created_at,
    )


@router.get(
    "",
    response_model=PatientListResponse,
    summary="List patients owned by or actively shared with the authenticated user",
)
async def list_patients(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientListResponse:
    patients = patient_service.list_patients(current_user.user_id)
    return PatientListResponse(patients=patients)


@router.get(
    "/{patient_id}",
    response_model=PatientSummaryResponse,
    summary="Retrieve patient summary for dashboard hydration",
)
async def get_patient(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientSummaryResponse:
    return patient_service.get_patient_summary(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
    )


@router.get(
    "/{patient_id}/context",
    response_model=PatientContextResponse,
    summary="Retrieve minimal structured patient context",
)
async def get_patient_context(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientContextResponse:
    ctx = patient_service.get_context(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
    )
    if ctx is None:
        return PatientContextResponse(patient_id=patient_id)
    return PatientContextResponse(
        patient_id=ctx.patient_id,
        age_years=ctx.age_years,
        renal_status=ctx.renal_status,
        hepatic_status=ctx.hepatic_status,
        pregnancy_status=ctx.pregnancy_status,
        context_attributes=dict(ctx.context_attributes),
        updated_at=ctx.updated_at,
    )


@router.put(
    "/{patient_id}/context",
    response_model=PatientContextResponse,
    summary="Update minimal structured patient context",
)
async def update_patient_context(
    patient_id: UUID,
    payload: PatientContextUpdateRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientContextResponse:
    ctx = patient_service.update_context(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        payload=payload,
    )
    return PatientContextResponse(
        patient_id=ctx.patient_id,
        age_years=ctx.age_years,
        renal_status=ctx.renal_status,
        hepatic_status=ctx.hepatic_status,
        pregnancy_status=ctx.pregnancy_status,
        context_attributes=dict(ctx.context_attributes),
        updated_at=ctx.updated_at,
    )
