"""Deterministic analysis orchestration service enforcing consent and rule_mode."""

from uuid import UUID

from app.core.config import Settings
from app.core.errors import AuthorizationError, NotFoundError
from app.repositories.base import (
    AnalysisRepositoryProtocol,
    PatientRepositoryProtocol,
    StackRepositoryProtocol,
)
from app.safety.engine import analyze_stack
from app.safety.rule_registry import RuleRegistry
from app.schemas.analysis import AnalysisRunRecord
from app.schemas.common import PatientConsentStatus, RuleMode
from app.schemas.patient import PatientContextUpdateRequest


class AnalysisService:
    """Coordinate deterministic full-stack evaluation and immutable snapshot persistence."""

    def __init__(
        self,
        patient_repo: PatientRepositoryProtocol,
        stack_repo: StackRepositoryProtocol,
        analysis_repo: AnalysisRepositoryProtocol,
        rule_registry: RuleRegistry,
        settings: Settings,
    ) -> None:
        self._patient_repo = patient_repo
        self._stack_repo = stack_repo
        self._analysis_repo = analysis_repo
        self._rule_registry = rule_registry
        self._settings = settings

    def run_analysis(
        self,
        stack_id: UUID,
        rule_mode: RuleMode = RuleMode.REVIEWED_CLINICAL_ONLY,
        patient_context_override: PatientContextUpdateRequest | dict[str, object] | None = None,
        previous_analysis_id: UUID | None = None,
        trigger_source_id: UUID | None = None,
    ) -> AnalysisRunRecord:
        """Evaluate the complete stack and persist an immutable analysis snapshot."""
        stack = self._stack_repo.get_stack(stack_id)
        if stack is None:
            raise NotFoundError(f"Medication stack {stack_id} was not found.")

        patient = self._patient_repo.get_patient(stack.patient_id)
        if patient is None:
            raise NotFoundError(f"Patient {stack.patient_id} was not found.")

        if patient.consent_status == PatientConsentStatus.WITHDRAWN:
            raise AuthorizationError(
                message="Patient consent has been withdrawn; analysis is blocked.",
                code="CONSENT_WITHDRAWN",
            )

        if rule_mode == RuleMode.SYNTHETIC_DEMO_ONLY and (
            self._settings.APP_ENV == "production"
            or not self._settings.ALLOW_SYNTHETIC_DEMO_RULES
            or patient.consent_status != PatientConsentStatus.SYNTHETIC_DEMO
        ):
            raise AuthorizationError(
                message=(
                    "synthetic_demo_only rule mode is forbidden in production or on "
                    "non-synthetic patient records."
                ),
                code="SYNTHETIC_MODE_DISALLOWED",
            )

        if previous_analysis_id is not None:
            prior_run = self._analysis_repo.get_analysis(previous_analysis_id)
            if prior_run is None:
                raise NotFoundError(
                    f"Previous analysis run {previous_analysis_id} was not found."
                )
            if prior_run.patient_id != patient.id:
                raise AuthorizationError(
                    message="Previous analysis belongs to a different patient.",
                    code="CROSS_PATIENT_ANALYSIS",
                )

        stored_context = self._patient_repo.get_context(patient.id)
        context_snapshot: dict[str, object] = {}
        if stored_context is not None:
            context_snapshot = {
                "age_years": stored_context.age_years,
                "renal_status": stored_context.renal_status,
                "hepatic_status": stored_context.hepatic_status,
                "pregnancy_status": stored_context.pregnancy_status,
                **stored_context.context_attributes,
            }
        if patient_context_override is not None:
            if isinstance(patient_context_override, PatientContextUpdateRequest):
                override_data = patient_context_override.model_dump(exclude_unset=True)
                attrs = override_data.pop("context_attributes", None)
                context_snapshot.update(override_data)
                if isinstance(attrs, dict):
                    context_snapshot.update(attrs)
            else:
                context_snapshot.update(patient_context_override)

        run = analyze_stack(
            stack=stack,
            patient_context=context_snapshot,
            rule_registry=self._rule_registry,
            rule_mode=rule_mode,
            engine_version=self._settings.ENGINE_VERSION,
            previous_analysis_id=previous_analysis_id,
            trigger_source_id=trigger_source_id,
        )
        return self._analysis_repo.save_analysis(run)

    def get_analysis(self, analysis_id: UUID) -> AnalysisRunRecord:
        """Retrieve an immutable analysis snapshot."""
        run = self._analysis_repo.get_analysis(analysis_id)
        if run is None:
            raise NotFoundError(f"Analysis run {analysis_id} was not found.")
        return run

    def list_analyses(self, patient_id: UUID) -> list[AnalysisRunRecord]:
        """List chronological immutable analysis runs for a patient."""
        return self._analysis_repo.list_analyses_for_patient(patient_id)
