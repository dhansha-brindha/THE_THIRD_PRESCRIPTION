"""In-memory repository store wiring all storage-agnostic repository instances."""

from app.repositories.analysis_repository import InMemoryAnalysisRepository
from app.repositories.medication_repository import InMemoryMedicationRepository
from app.repositories.patient_repository import InMemoryPatientRepository
from app.repositories.source_repository import InMemorySourceRepository
from app.repositories.stack_repository import InMemoryStackRepository


class InMemoryStore:
    """Container holding isolated in-memory repositories and private file bytes."""

    def __init__(self, preload_synthetic: bool = True) -> None:
        self.patients = InMemoryPatientRepository()
        self.sources = InMemorySourceRepository()
        self.medications = InMemoryMedicationRepository(
            preload_synthetic_catalogue=preload_synthetic
        )
        self.stacks = InMemoryStackRepository()
        self.analyses = InMemoryAnalysisRepository(
            preload_synthetic_rules=preload_synthetic
        )
        self._private_files: dict[str, bytes] = {}

    def put_private_file(self, storage_reference: str, content: bytes) -> None:
        """Store uploaded file bytes under a private non-public key."""
        self._private_files[storage_reference] = bytes(content)

    def get_private_file(self, storage_reference: str) -> bytes | None:
        """Retrieve stored private file bytes by internal storage key."""
        return self._private_files.get(storage_reference)
