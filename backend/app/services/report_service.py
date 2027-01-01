"""Structured clinician review report generation service."""

from uuid import UUID

from app.core.errors import NotFoundError
from app.repositories.base import (
    AnalysisRepositoryProtocol,
    PatientRepositoryProtocol,
)
from app.schemas.analysis import ReportResponse
from app.schemas.common import (
    ConsentScope,
    PatientConsentStatus,
    RuleMode,
    RuleOrigin,
)
from app.services.consent_service import ConsentService


class ReportService:
    """Assemble informational clinician review reports strictly from stored snapshots."""

    def __init__(
        self,
        patient_repo: PatientRepositoryProtocol,
        analysis_repo: AnalysisRepositoryProtocol,
        consent_service: ConsentService,
    ) -> None:
        self._patient_repo = patient_repo
        self._analysis_repo = analysis_repo
        self._consent_service = consent_service

    def generate_report(
        self, analysis_id: UUID, actor_user_id: UUID
    ) -> ReportResponse:
        """Build a report strictly from an immutable analysis snapshot."""
        run = self._analysis_repo.get_analysis(analysis_id)
        if run is None:
            raise NotFoundError(f"Analysis run {analysis_id} was not found.")

        patient = self._consent_service.require_patient_access(
            patient_id=run.patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.READ_ONLY,
        )

        evaluated_entries = [
            entry for entry in run.stack_snapshot if entry.included_in_evaluation
        ]
        excluded_uncertain = [
            entry for entry in run.stack_snapshot if not entry.included_in_evaluation
        ]

        contains_synthetic = (
            patient.consent_status == PatientConsentStatus.SYNTHETIC_DEMO
            or run.rule_mode == RuleMode.SYNTHETIC_DEMO_ONLY
            or any(
                f.rule_origin == RuleOrigin.SYNTHETIC_TEST_ONLY for f in run.findings
            )
        )

        return ReportResponse(
            analysis_id=run.id,
            patient_id=patient.id,
            patient_display_label=patient.display_label,
            patient_consent_status=patient.consent_status,
            stack_id=run.stack_id,
            previous_analysis_id=run.previous_analysis_id,
            trigger_source_id=run.trigger_source_id,
            engine_version=run.engine_version,
            rule_mode=run.rule_mode,
            analysis_status=run.status,
            contains_synthetic_demo_data=contains_synthetic,
            generated_from_created_at=run.created_at,
            patient_context_snapshot=dict(run.patient_context_snapshot),
            evaluated_entries=evaluated_entries,
            excluded_uncertain_items=excluded_uncertain,
            findings=list(run.findings),
            missing_context=list(run.missing_context),
            disclaimer=run.disclaimer,
        )
