"""Patient and append-only clinician consent routes under /api/v1/patients."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import (
    get_consent_service,
    get_current_user,
    get_patient_service,
)
from app.core.security import AuthenticatedUser
from app.schemas.patient import (
    ClinicianConsentEvent,
    ConsentEventResponse,
    ConsentGrantRequest,
    ConsentListResponse,
    ConsentRevokeRequest,
    PatientResponse,
)
from app.services.consent_service import ConsentService
from app.services.patient_service import PatientService

router = APIRouter(prefix="/patients", tags=["consents"])


def _to_consent_response(ev: ClinicianConsentEvent) -> ConsentEventResponse:
    return ConsentEventResponse(
        consent_id=ev.id,
        consent_chain_id=ev.consent_chain_id,
        supersedes_consent_id=ev.supersedes_consent_id,
        patient_id=ev.patient_id,
        grantee_user_id=ev.grantee_user_id,
        granted_by_user_id=ev.granted_by_user_id,
        grantee_role=ev.grantee_role,
        consent_scope=ev.consent_scope,
        event_action=ev.event_action,
        status=ev.status,
        expires_at=ev.expires_at,
        revoked_at=ev.revoked_at,
        reason=ev.reason,
        created_at=ev.created_at,
    )


@router.post(
    "/{patient_id}/consent/withdraw",
    response_model=PatientResponse,
    summary="Immediately withdraw patient-level consent (owner only)",
)
async def withdraw_patient_consent(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    patient_service: Annotated[PatientService, Depends(get_patient_service)],
) -> PatientResponse:
    patient = patient_service.withdraw_consent(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
    )
    return PatientResponse(
        patient_id=patient.id,
        display_label=patient.display_label,
        consent_status=patient.consent_status,
        consent_recorded_at=patient.consent_recorded_at,
        consent_withdrawn_at=patient.consent_withdrawn_at,
        created_at=patient.created_at,
    )


@router.post(
    "/{patient_id}/consents",
    response_model=ConsentEventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Append a clinician or caregiver consent grant event (owner only)",
)
async def grant_clinician_consent(
    patient_id: UUID,
    payload: ConsentGrantRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
) -> ConsentEventResponse:
    event = consent_service.grant_consent(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        grantee_user_id=payload.grantee_user_id,
        grantee_role=payload.grantee_role,
        consent_scope=payload.consent_scope,
        expires_at=payload.expires_at,
        reason=payload.reason,
    )
    return _to_consent_response(event)


@router.post(
    "/{patient_id}/consents/{consent_chain_id}/revoke",
    response_model=ConsentEventResponse,
    summary="Append an immediate consent revocation event (owner only)",
)
async def revoke_clinician_consent(
    patient_id: UUID,
    consent_chain_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    payload: ConsentRevokeRequest | None = None,
) -> ConsentEventResponse:
    event = consent_service.revoke_consent(
        patient_id=patient_id,
        consent_chain_id=consent_chain_id,
        actor_user_id=current_user.user_id,
        reason=payload.reason if payload else None,
    )
    return _to_consent_response(event)


@router.get(
    "/{patient_id}/consents",
    response_model=ConsentListResponse,
    summary="Retrieve append-only consent history and effective grants",
)
async def list_patient_consents(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
) -> ConsentListResponse:
    patient, effective, history = consent_service.list_consent_history(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
    )
    return ConsentListResponse(
        patient_id=patient.id,
        patient_consent_status=patient.consent_status,
        effective_grants=effective,
        history=[_to_consent_response(ev) for ev in history],
    )
