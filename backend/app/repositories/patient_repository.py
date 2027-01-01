"""In-memory repository for patients, structured contexts, and consent history."""

from datetime import UTC, datetime
from uuid import UUID

from app.schemas.common import (
    ClinicianConsentStatus,
    ConsentAction,
    PatientConsentStatus,
)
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

    def list_accessible_patients(self, user_id: UUID) -> list[PatientRecord]:
        """Return patients owned by or actively consented to user_id."""
        now = datetime.now(UTC)
        accessible: list[PatientRecord] = []
        for patient in self._patients.values():
            if patient.owner_user_id == user_id:
                accessible.append(patient.model_copy(deep=True))
                continue
            if patient.consent_status == PatientConsentStatus.WITHDRAWN:
                continue
            chains: dict[UUID, ClinicianConsentEvent] = {}
            for ev in self.list_consent_events(patient.id):
                chains[ev.consent_chain_id] = ev
            has_active_grant = any(
                ev.grantee_user_id == user_id
                and ev.event_action == ConsentAction.GRANT
                and ev.status == ClinicianConsentStatus.GRANTED
                and (ev.expires_at is None or ev.expires_at > now)
                for ev in chains.values()
            )
            if has_active_grant:
                accessible.append(patient.model_copy(deep=True))
        return sorted(accessible, key=lambda p: p.created_at)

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
