"""Medication listing and confirmation audit routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.api.dependencies import (
    get_consent_service,
    get_current_user,
    get_normalization_service,
    get_store,
)
from app.core.errors import NotFoundError
from app.core.security import AuthenticatedUser
from app.repositories.memory_store import InMemoryStore
from app.schemas.common import ConsentScope
from app.schemas.medication import (
    MedicationConfirmRequest,
    MedicationConfirmResponse,
    MedicationItemWithProvenance,
    PatientMedicationsResponse,
)
from app.services.consent_service import ConsentService
from app.services.normalization_service import NormalizationService

router = APIRouter(tags=["medications"])


@router.get(
    "/patients/{patient_id}/medications",
    response_model=PatientMedicationsResponse,
    summary="List all active (non-superseded) prescription items with provenance",
)
async def list_patient_medications(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> PatientMedicationsResponse:
    consent_service.require_patient_access(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )

    items = store.medications.list_items_for_patient(patient_id)
    results: list[MedicationItemWithProvenance] = []
    for item in items:
        source = store.sources.get_source(item.source_id)
        if source is None:
            continue
        canonical = (
            store.medications.get_canonical_medication(item.medication_id)
            if item.medication_id is not None
            else None
        )
        results.append(
            MedicationItemWithProvenance(
                prescription_item_id=item.id,
                source_id=source.id,
                source_type=source.source_type,
                source_label=source.source_label,
                prescriber_label=source.prescriber_label,
                prescription_date=source.prescription_date,
                source_text=item.source_text,
                brand_name=item.brand_name,
                active_ingredient=(
                    canonical.active_ingredient
                    if canonical
                    else item.active_ingredient_extracted
                ),
                active_ingredients=(
                    list(canonical.active_ingredients)
                    if canonical
                    else (
                        [item.active_ingredient_extracted]
                        if item.active_ingredient_extracted
                        else []
                    )
                ),
                ingredient_components=(
                    list(item.ingredient_components)
                    if item.ingredient_components
                    else (list(canonical.ingredient_components) if canonical else [])
                ),
                medication_id=item.medication_id,
                normalization_status=item.normalization_status,
                normalization_source_id=item.normalization_source_id,
                strength_value=item.strength_value,
                strength_unit=item.strength_unit,
                strength_text=item.strength_text,
                dose_text=item.dose_text,
                frequency_text=item.frequency_text,
                duration_text=item.duration_text,
                route_text=item.route_text,
                timing_text=item.timing_text,
                status=item.status,
                extraction_confidence=item.extraction_confidence,
                needs_confirmation=item.needs_confirmation,
                uncertainty_reasons=list(item.uncertainty_reasons),
                confirmed_by_role=item.confirmed_by_role,
                confirmed_at=item.confirmed_at,
            )
        )
    return PatientMedicationsResponse(patient_id=patient_id, medications=results)


@router.post(
    "/medications/confirm",
    response_model=MedicationConfirmResponse,
    summary="Confirm or correct extracted fields and append audit history",
)
async def confirm_medication(
    payload: MedicationConfirmRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    normalization_service: Annotated[
        NormalizationService, Depends(get_normalization_service)
    ],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> MedicationConfirmResponse:
    existing = store.medications.get_item(payload.prescription_item_id)
    if existing is None:
        raise NotFoundError(
            f"Prescription item {payload.prescription_item_id} was not found."
        )

    consent_service.require_patient_access(
        patient_id=existing.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.CONFIRM_AND_REVIEW,
    )

    saved_item, audit_event = normalization_service.confirm_and_normalize(
        prescription_item_id=payload.prescription_item_id,
        confirmed_fields=payload.confirmed_fields,
        confirmed_by_role=payload.confirmed_by_role,
        actor_user_id=current_user.user_id,
        confirmation_notes=payload.confirmation_notes,
    )
    return MedicationConfirmResponse(
        confirmation_event_id=audit_event.id,
        prescription_item_id=saved_item.id,
        status="saved",
        needs_confirmation=saved_item.needs_confirmation,
        normalization_status=saved_item.normalization_status,
        medication_id=saved_item.medication_id,
        confirmed_at=audit_event.confirmed_at,
    )
