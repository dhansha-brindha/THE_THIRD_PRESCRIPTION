"""In-memory repository for consolidated medication stacks."""

from uuid import UUID

from app.schemas.stack import MedicationStackRecord


class InMemoryStackRepository:
    """In-memory implementation of StackRepositoryProtocol."""

    def __init__(self) -> None:
        self._stacks: dict[UUID, MedicationStackRecord] = {}

    def save_stack(self, stack: MedicationStackRecord) -> MedicationStackRecord:
        stored = stack.model_copy(deep=True)
        self._stacks[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_stack(self, stack_id: UUID) -> MedicationStackRecord | None:
        found = self._stacks.get(stack_id)
        return found.model_copy(deep=True) if found else None

    def list_stacks_for_patient(
        self, patient_id: UUID
    ) -> list[MedicationStackRecord]:
        stacks = [
            st.model_copy(deep=True)
            for st in self._stacks.values()
            if st.patient_id == patient_id
        ]
        return sorted(stacks, key=lambda s: s.created_at)
