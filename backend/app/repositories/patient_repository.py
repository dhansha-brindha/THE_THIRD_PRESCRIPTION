"""In-memory repository for patients, structured contexts, and consent history."""

from uuid import UUID

from app.schemas.patient import (
    ClinicianConsentEvent,
    PatientContextRecord,
    PatientRecord,
)


class InMemoryPatientRepository:
    """In-memory implementation of PatientRepositoryProtocol."""

    def __init__(self) -> None:
        self._patients: dict[UUID, PatientRecord] = {}
        self._contexts: dict[UUID, PatientContextRecord] = {}
        self._consents: dict[UUID, list[ClinicianConsentEvent]] = {}

    def save_patient(self, patient: PatientRecord) -> PatientRecord:
        stored = patient.model_copy(deep=True)
        self._patients[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_patient(self, patient_id: UUID) -> PatientRecord | None:
        found = self._patients.get(patient_id)
        return found.model_copy(deep=True) if found else None

    def list_patients_for_user(self, user_id: UUID) -> list[PatientRecord]:
        results = [
            p.model_copy(deep=True)
            for p in self._patients.values()
            if p.owner_user_id == user_id
        ]
        return sorted(results, key=lambda p: p.created_at)

    def save_context(self, context: PatientContextRecord) -> PatientContextRecord:
        stored = context.model_copy(deep=True)
        self._contexts[stored.patient_id] = stored
        return stored.model_copy(deep=True)

    def get_context(self, patient_id: UUID) -> PatientContextRecord | None:
        found = self._contexts.get(patient_id)
        return found.model_copy(deep=True) if found else None

    def append_consent_event(
        self, event: ClinicianConsentEvent
    ) -> ClinicianConsentEvent:
        stored = event.model_copy(deep=True)
        self._consents.setdefault(stored.patient_id, []).append(stored)
        return stored.model_copy(deep=True)

    def list_consent_events(
        self, patient_id: UUID
    ) -> list[ClinicianConsentEvent]:
        events = self._consents.get(patient_id, [])
        return sorted(
            [ev.model_copy(deep=True) for ev in events],
            key=lambda e: e.created_at,
        )
