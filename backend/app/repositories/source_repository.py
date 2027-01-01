"""In-memory repository for prescription sources."""

from uuid import UUID

from app.schemas.source import PrescriptionSourceRecord


class InMemorySourceRepository:
    """In-memory implementation of SourceRepositoryProtocol."""

    def __init__(self) -> None:
        self._sources: dict[UUID, PrescriptionSourceRecord] = {}

    def save_source(
        self, source: PrescriptionSourceRecord
    ) -> PrescriptionSourceRecord:
        stored = source.model_copy(deep=True)
        self._sources[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_source(self, source_id: UUID) -> PrescriptionSourceRecord | None:
        found = self._sources.get(source_id)
        return found.model_copy(deep=True) if found else None

    def list_sources_for_patient(
        self, patient_id: UUID
    ) -> list[PrescriptionSourceRecord]:
        items = [
            src.model_copy(deep=True)
            for src in self._sources.values()
            if src.patient_id == patient_id
        ]
        return sorted(items, key=lambda s: s.created_at)
