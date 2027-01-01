"""Deterministic safety analysis execution and snapshot retrieval routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.api.dependencies import (
    get_analysis_service,
    get_consent_service,
    get_current_user,
    get_stack_service,
)
from app.core.security import AuthenticatedUser
from app.schemas.analysis import (
    AnalysisDetailResponse,
    AnalysisListResponse,
    AnalysisRunRecord,
    AnalysisSummaryResponse,
    AnalyzeRequest,
)
from app.schemas.common import ConsentScope, FindingStatus
from app.services.analysis_service import AnalysisService
from app.services.consent_service import ConsentService
from app.services.stack_service import StackService

router = APIRouter(tags=["analysis"])


def _to_detail_response(run: AnalysisRunRecord) -> AnalysisDetailResponse:
    return AnalysisDetailResponse(
        analysis_id=run.id,
        patient_id=run.patient_id,
        stack_id=run.stack_id,
        previous_analysis_id=run.previous_analysis_id,
        trigger_source_id=run.trigger_source_id,
        stack_snapshot=list(run.stack_snapshot),
        patient_context_snapshot=dict(run.patient_context_snapshot),
        engine_version=run.engine_version,
        rule_mode=run.rule_mode,
        status=run.status,
        findings=list(run.findings),
        missing_context=list(run.missing_context),
        disclaimer=run.disclaimer,
        created_at=run.created_at,
    )


@router.post(
    "/analyze",
    response_model=AnalysisDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Evaluate the complete medication stack deterministically",
)
async def analyze_medication_stack(
    payload: AnalyzeRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    stack_service: Annotated[StackService, Depends(get_stack_service)],
    analysis_service: Annotated[AnalysisService, Depends(get_analysis_service)],
) -> AnalysisDetailResponse:
    stack = stack_service.get_stack(payload.stack_id)
    consent_service.require_patient_access(
        patient_id=stack.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.CONFIRM_AND_REVIEW,
    )
    run = analysis_service.run_analysis(
        stack_id=payload.stack_id,
        rule_mode=payload.rule_mode,
        patient_context_override=payload.patient_context,
        previous_analysis_id=payload.previous_analysis_id,
        trigger_source_id=payload.trigger_source_id,
    )
    return _to_detail_response(run)


@router.get(
    "/patients/{patient_id}/analyses",
    response_model=AnalysisListResponse,
    summary="List chronological immutable analysis runs for a patient",
)
async def list_patient_analyses(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    analysis_service: Annotated[AnalysisService, Depends(get_analysis_service)],
) -> AnalysisListResponse:
    consent_service.require_patient_access(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )
    runs = analysis_service.list_analyses(patient_id)
    return AnalysisListResponse(
        patient_id=patient_id,
        analyses=[
            AnalysisSummaryResponse(
                analysis_id=run.id,
                patient_id=run.patient_id,
                stack_id=run.stack_id,
                previous_analysis_id=run.previous_analysis_id,
                trigger_source_id=run.trigger_source_id,
                engine_version=run.engine_version,
                rule_mode=run.rule_mode,
                status=run.status,
                finding_count=len(run.findings),
                potential_concern_count=sum(
                    1
                    for f in run.findings
                    if f.status == FindingStatus.POTENTIAL_CONCERN
                ),
                missing_context=list(run.missing_context),
                created_at=run.created_at,
            )
            for run in runs
        ],
    )


@router.get(
    "/analyses/{analysis_id}",
    response_model=AnalysisDetailResponse,
    summary="Retrieve an immutable analysis snapshot and risk findings",
)
async def get_analysis_detail(
    analysis_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    analysis_service: Annotated[AnalysisService, Depends(get_analysis_service)],
) -> AnalysisDetailResponse:
    run = analysis_service.get_analysis(analysis_id)
    consent_service.require_patient_access(
        patient_id=run.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )
    return _to_detail_response(run)
