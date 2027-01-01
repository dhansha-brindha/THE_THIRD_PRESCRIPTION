"""Patient profile and structured patient context service."""

from collections import Counter
from datetime import UTC, datetime
from uuid import UUID, uuid4

from app.core.errors import ValidationAppError
from app.repositories.base import (
    AnalysisRepositoryProtocol,
    MedicationRepositoryProtocol,
    PatientRepositoryProtocol,
    SourceRepositoryProtocol,
    StackRepositoryProtocol,
)
from app.schemas.common import ConsentScope, PatientConsentStatus
from app.schemas.patient import (
    PatientContextRecord,
    PatientContextUpdateRequest,
    PatientRecord,
    PatientSummaryResponse,
)
from app.services.consent_service import ConsentService


class PatientService:
    """Manage minimal, consent-aware patient records and structured contexts."""

    def __init__(
        self,
        patient_repo: PatientRepositoryProtocol,
        source_repo: SourceRepositoryProtocol,
        medication_repo: MedicationRepositoryProtocol,
        stack_repo: StackRepositoryProtocol,
        analysis_repo: AnalysisRepositoryProtocol,
        consent_service: ConsentService,
    ) -> None:
        self._patient_repo = patient_repo
        self._source_repo = source_repo
        self._medication_repo = medication_repo
        self._stack_repo = stack_repo
        self._analysis_repo = analysis_repo
        self._consent_service = consent_service

    def create_patient(
        self,
        owner_user_id: UUID,
        display_label: str,
        consent_status: PatientConsentStatus = PatientConsentStatus.SYNTHETIC_DEMO,
    ) -> PatientRecord:
        """Create a minimal patient record owned strictly by the verified user."""
        if consent_status == PatientConsentStatus.WITHDRAWN:
            raise ValidationAppError(
                message="New patient records cannot be created in withdrawn state.",
                code="INVALID_CONSENT_STATUS",
            )
        now = datetime.now(UTC)
        record = PatientRecord(
            id=uuid4(),
            owner_user_id=owner_user_id,
            display_label=display_label,
            consent_status=consent_status,
            consent_recorded_at=now,
            created_at=now,
        )
        return self._patient_repo.save_patient(record)

    def _build_summary(self, patient: PatientRecord) -> PatientSummaryResponse:
        sources = self._source_repo.list_sources_for_patient(patient.id)
        items = self._medication_repo.list_items_for_patient(patient.id)
        stacks = self._stack_repo.list_stacks_for_patient(patient.id)
        analyses = self._analysis_repo.list_analyses_for_patient(patient.id)

        counts = Counter(item.status.value for item in items)
        needs_confirmation_count = sum(
            1 for item in items if item.needs_confirmation
        )
        return PatientSummaryResponse(
            patient_id=patient.id,
            display_label=patient.display_label,
            consent_status=patient.consent_status,
            consent_recorded_at=patient.consent_recorded_at,
            consent_withdrawn_at=patient.consent_withdrawn_at,
            created_at=patient.created_at,
            source_count=len(sources),
            medication_count=len(items),
            status_counts=dict(counts),
            needs_confirmation_count=needs_confirmation_count,
            latest_stack_id=stacks[-1].id if stacks else None,
            latest_analysis_id=analyses[-1].id if analyses else None,
        )

    def list_patients(self, actor_user_id: UUID) -> list[PatientSummaryResponse]:
        """List patient summaries owned by or actively shared with actor_user_id."""
        patients = self._patient_repo.list_accessible_patients(actor_user_id)
        return [self._build_summary(p) for p in patients]

    def get_patient_summary(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> PatientSummaryResponse:
        """Retrieve a patient summary enforcing ownership or active consent."""
        patient = self._consent_service.require_patient_access(
            patient_id=patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.READ_ONLY,
            allow_withdrawn_read=True,
        )
        return self._build_summary(patient)

    def withdraw_consent(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> PatientRecord:
        """Immediately withdraw patient-level consent (owner-only)."""
        patient = self._consent_service.require_patient_owner(
            patient_id, actor_user_id
        )
        if patient.consent_status == PatientConsentStatus.WITHDRAWN:
            return patient
        updated = patient.model_copy(
            update={
                "consent_status": PatientConsentStatus.WITHDRAWN,
                "consent_withdrawn_at": datetime.now(UTC),
            }
        )
        return self._patient_repo.save_patient(updated)

    def get_context(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> PatientContextRecord | None:
        """Retrieve minimal structured patient context."""
        self._consent_service.require_patient_access(
            patient_id=patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.READ_ONLY,
        )
        return self._patient_repo.get_context(patient_id)

    def update_context(
        self,
        patient_id: UUID,
        actor_user_id: UUID,
        payload: PatientContextUpdateRequest,
    ) -> PatientContextRecord:
        """Create or update minimal structured patient context."""
        self._consent_service.require_patient_access(
            patient_id=patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.CONFIRM_AND_REVIEW,
        )
        existing = self._patient_repo.get_context(patient_id)
        now = datetime.now(UTC)
        record = PatientContextRecord(
            id=existing.id if existing else uuid4(),
            patient_id=patient_id,
            age_years=payload.age_years,
            renal_status=payload.renal_status,
            hepatic_status=payload.hepatic_status,
            pregnancy_status=payload.pregnancy_status,
            context_attributes=dict(payload.context_attributes),
            updated_at=now,
        )
        return self._patient_repo.save_context(record)
