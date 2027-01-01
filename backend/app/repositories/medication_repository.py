"""In-memory repository for prescription items, audit history, and canonical meds."""

from uuid import UUID

from app.fixtures.synthetic_catalogue import build_synthetic_catalogue
from app.schemas.medication import (
    CanonicalMedication,
    MedicationConfirmationEvent,
    PrescriptionItemRecord,
)


class InMemoryMedicationRepository:
    """In-memory implementation of MedicationRepositoryProtocol."""

    def __init__(self, preload_synthetic_catalogue: bool = True) -> None:
        self._items: dict[UUID, PrescriptionItemRecord] = {}
        self._confirmations: dict[UUID, list[MedicationConfirmationEvent]] = {}
        self._catalogue: dict[UUID, CanonicalMedication] = {}
        if preload_synthetic_catalogue:
            for med in build_synthetic_catalogue():
                self._catalogue[med.id] = med.model_copy(deep=True)

    def save_item(self, item: PrescriptionItemRecord) -> PrescriptionItemRecord:
        stored = item.model_copy(deep=True)
        self._items[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_item(self, item_id: UUID) -> PrescriptionItemRecord | None:
        found = self._items.get(item_id)
        return found.model_copy(deep=True) if found else None

    def list_items_for_source(
        self, source_id: UUID, include_superseded: bool = False
    ) -> list[PrescriptionItemRecord]:
        items = [
            item.model_copy(deep=True)
            for item in self._items.values()
            if item.source_id == source_id
            and (include_superseded or not item.is_superseded)
        ]
        return sorted(items, key=lambda i: i.created_at)

    def list_items_for_patient(
        self, patient_id: UUID, include_superseded: bool = False
    ) -> list[PrescriptionItemRecord]:
        items = [
            item.model_copy(deep=True)
            for item in self._items.values()
            if item.patient_id == patient_id
            and (include_superseded or not item.is_superseded)
        ]
        return sorted(items, key=lambda i: i.created_at)

    def append_confirmation_event(
        self, event: MedicationConfirmationEvent
    ) -> MedicationConfirmationEvent:
        stored = event.model_copy(deep=True)
        self._confirmations.setdefault(stored.prescription_item_id, []).append(stored)
        return stored.model_copy(deep=True)

    def list_confirmation_events(
        self, prescription_item_id: UUID
    ) -> list[MedicationConfirmationEvent]:
        events = self._confirmations.get(prescription_item_id, [])
        return [ev.model_copy(deep=True) for ev in events]

    def get_canonical_medication(
        self, medication_id: UUID
    ) -> CanonicalMedication | None:
        found = self._catalogue.get(medication_id)
        return found.model_copy(deep=True) if found else None

    def list_canonical_medications(self) -> list[CanonicalMedication]:
        return [med.model_copy(deep=True) for med in self._catalogue.values()]
