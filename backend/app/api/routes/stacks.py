"""Medication stack consolidation and retrieval routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import (
    get_consent_service,
    get_current_user,
    get_stack_service,
)
from app.core.security import AuthenticatedUser
from app.schemas.common import ConsentScope
from app.schemas.stack import (
    StackCreateRequest,
    StackCreateResponse,
    StackDetailResponse,
    StackListResponse,
)
from app.services.consent_service import ConsentService
from app.services.stack_service import StackService

router = APIRouter(tags=["stacks"])


@router.post(
    "/stacks",
    response_model=StackCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a consolidated source-aware medication stack",
)
async def create_stack(
    payload: StackCreateRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    stack_service: Annotated[StackService, Depends(get_stack_service)],
) -> StackCreateResponse:
    consent_service.require_patient_access(
        patient_id=payload.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.CONFIRM_AND_REVIEW,
    )
    stack = stack_service.create_stack(
        patient_id=payload.patient_id,
        prescription_item_ids=payload.prescription_item_ids,
        stack_label=payload.stack_label,
        previous_stack_id=payload.previous_stack_id,
        trigger_source_id=payload.trigger_source_id,
    )
    return StackCreateResponse(
        stack_id=stack.id,
        patient_id=stack.patient_id,
        previous_stack_id=stack.previous_stack_id,
        trigger_source_id=stack.trigger_source_id,
        stack_label=stack.stack_label,
        included_items=stack.included_items,
        excluded_uncertain_items=stack.excluded_uncertain_items,
        created_at=stack.created_at,
    )


@router.get(
    "/patients/{patient_id}/stacks",
    response_model=StackListResponse,
    summary="List chronological medication stack progression for a patient",
)
async def list_patient_stacks(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    stack_service: Annotated[StackService, Depends(get_stack_service)],
) -> StackListResponse:
    consent_service.require_patient_access(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )
    stacks = stack_service.list_stacks(patient_id)
    return StackListResponse(
        patient_id=patient_id,
        stacks=[
            StackCreateResponse(
                stack_id=s.id,
                patient_id=s.patient_id,
                previous_stack_id=s.previous_stack_id,
                trigger_source_id=s.trigger_source_id,
                stack_label=s.stack_label,
                included_items=s.included_items,
                excluded_uncertain_items=s.excluded_uncertain_items,
                created_at=s.created_at,
            )
            for s in stacks
        ],
    )


@router.get(
    "/stacks/{stack_id}",
    response_model=StackDetailResponse,
    summary="Retrieve a consolidated medication stack with provenance and status",
)
async def get_stack_detail(
    stack_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    stack_service: Annotated[StackService, Depends(get_stack_service)],
) -> StackDetailResponse:
    stack = stack_service.get_stack(stack_id)
    consent_service.require_patient_access(
        patient_id=stack.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )
    return StackDetailResponse(
        stack_id=stack.id,
        patient_id=stack.patient_id,
        previous_stack_id=stack.previous_stack_id,
        trigger_source_id=stack.trigger_source_id,
        stack_label=stack.stack_label,
        included_items=stack.included_items,
        excluded_uncertain_items=stack.excluded_uncertain_items,
        entries=list(stack.entries),
        created_at=stack.created_at,
        updated_at=stack.updated_at,
    )
