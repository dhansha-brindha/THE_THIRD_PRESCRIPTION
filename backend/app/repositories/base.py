"""Abstract storage-independent repository protocols."""

from typing import Protocol
from uuid import UUID

from app.schemas.analysis import (
    AnalysisRunRecord,
    EvidenceSourceRecord,
    SafetyRuleRecord,
)
from app.schemas.medication import (
    CanonicalMedication,
    MedicationConfirmationEvent,
    PrescriptionItemRecord,
)
from app.schemas.patient import (
    ClinicianConsentEvent,
    PatientContextRecord,
    PatientRecord,
)
from app.schemas.source import PrescriptionSourceRecord
from app.schemas.stack import MedicationStackRecord


class PatientRepositoryProtocol(Protocol):
    """Contract for patient, context, and consent persistence."""

    def save_patient(self, patient: PatientRecord) -> PatientRecord: ...
    def get_patient(self, patient_id: UUID) -> PatientRecord | None: ...
    def list_patients_for_user(self, user_id: UUID) -> list[PatientRecord]: ...
    def save_context(self, context: PatientContextRecord) -> PatientContextRecord: ...
    def get_context(self, patient_id: UUID) -> PatientContextRecord | None: ...
    def append_consent_event(
        self, event: ClinicianConsentEvent
    ) -> ClinicianConsentEvent: ...
    def list_consent_events(
        self, patient_id: UUID
    ) -> list[ClinicianConsentEvent]: ...


class SourceRepositoryProtocol(Protocol):
    """Contract for prescription source persistence."""

    def save_source(
        self, source: PrescriptionSourceRecord
    ) -> PrescriptionSourceRecord: ...
    def get_source(self, source_id: UUID) -> PrescriptionSourceRecord | None: ...
    def list_sources_for_patient(
        self, patient_id: UUID
    ) -> list[PrescriptionSourceRecord]: ...


class MedicationRepositoryProtocol(Protocol):
    """Contract for prescription items, confirmation audit events, and catalogue."""

    def save_item(self, item: PrescriptionItemRecord) -> PrescriptionItemRecord: ...
    def get_item(self, item_id: UUID) -> PrescriptionItemRecord | None: ...
    def list_items_for_source(
        self, source_id: UUID, include_superseded: bool = False
    ) -> list[PrescriptionItemRecord]: ...
    def list_items_for_patient(
        self, patient_id: UUID, include_superseded: bool = False
    ) -> list[PrescriptionItemRecord]: ...
    def append_confirmation_event(
        self, event: MedicationConfirmationEvent
    ) -> MedicationConfirmationEvent: ...
    def list_confirmation_events(
        self, prescription_item_id: UUID
    ) -> list[MedicationConfirmationEvent]: ...
    def get_canonical_medication(
        self, medication_id: UUID
    ) -> CanonicalMedication | None: ...
    def list_canonical_medications(self) -> list[CanonicalMedication]: ...


class StackRepositoryProtocol(Protocol):
    """Contract for consolidated medication stack persistence."""

    def save_stack(self, stack: MedicationStackRecord) -> MedicationStackRecord: ...
    def get_stack(self, stack_id: UUID) -> MedicationStackRecord | None: ...
    def list_stacks_for_patient(
        self, patient_id: UUID
    ) -> list[MedicationStackRecord]: ...


class AnalysisRepositoryProtocol(Protocol):
    """Contract for immutable analysis runs, rules, and evidence records."""

    def save_analysis(self, run: AnalysisRunRecord) -> AnalysisRunRecord: ...
    def get_analysis(self, analysis_id: UUID) -> AnalysisRunRecord | None: ...
    def list_analyses_for_patient(
        self, patient_id: UUID
    ) -> list[AnalysisRunRecord]: ...
    def save_rule(self, rule: SafetyRuleRecord) -> SafetyRuleRecord: ...
    def get_rule(self, rule_id: UUID) -> SafetyRuleRecord | None: ...
    def list_rules(self) -> list[SafetyRuleRecord]: ...
    def save_evidence(
        self, evidence: EvidenceSourceRecord
    ) -> EvidenceSourceRecord: ...
    def get_evidence(self, evidence_id: UUID) -> EvidenceSourceRecord | None: ...
    def get_evidence_by_code(
        self, source_code: str
    ) -> EvidenceSourceRecord | None: ...
    def list_evidence(self) -> list[EvidenceSourceRecord]: ...
