"""Unit tests for source-aware stack consolidation and cross-patient isolation."""

from uuid import uuid4

import pytest

from app.core.errors import AuthorizationError
from app.fixtures.synthetic_scenarios import (
    DEMO_ACTOR_UUID,
    create_synthetic_patient,
    create_synthetic_source,
)
from app.repositories.medication_repository import InMemoryMedicationRepository
from app.repositories.source_repository import InMemorySourceRepository
from app.repositories.stack_repository import InMemoryStackRepository
from app.schemas.common import MedicationStatus, NormalizationStatus, SourceType
from app.schemas.medication import ConfirmedFieldsInput, PrescriptionItemRecord
from app.services.normalization_service import NormalizationService
from app.services.stack_service import StackService


def test_stack_preserves_distinct_entries_and_source_attribution() -> None:
    source_repo = InMemorySourceRepository()
    med_repo = InMemoryMedicationRepository()
    stack_repo = InMemoryStackRepository()
    norm_svc = NormalizationService(med_repo)
    stack_svc = StackService(source_repo, med_repo, stack_repo)

    patient = create_synthetic_patient("STACK-01")
    src_a = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "STK-A",
            SourceType.TYPED_TEXT,
            "Clinic A (Synthetic)",
            "SynthBrand Alpha 500 mg",
            prescriber_label="Clinic A",
        )
    )
    src_c = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "STK-C",
            SourceType.PATIENT_REPORTED,
            "OTC Package (Synthetic)",
            "SynthOTC Relief 500 mg",
        )
    )

    item_a = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src_a.id,
            patient_id=patient.id,
            source_text="SynthBrand Alpha 500 mg",
        )
    )
    item_c = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src_c.id,
            patient_id=patient.id,
            source_text="SynthOTC Relief 500 mg",
        )
    )

    norm_svc.confirm_and_normalize(
        item_a.id,
        ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=500.0,
            strength_unit="mg",
            dose_text="1 tablet",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
        "demo_reviewer",
        DEMO_ACTOR_UUID,
    )
    norm_svc.confirm_and_normalize(
        item_c.id,
        ConfirmedFieldsInput(
            brand_name="SynthOTC Relief",
            strength_value=500.0,
            strength_unit="mg",
            dose_text="1 caplet",
            frequency_text="twice daily",
            status=MedicationStatus.OTC,
        ),
        "demo_reviewer",
        DEMO_ACTOR_UUID,
    )

    stack = stack_svc.create_stack(
        patient_id=patient.id,
        prescription_item_ids=[item_a.id, item_c.id],
        stack_label="Combined A+C",
    )

    # Distinct entries sharing SYNTH-ING-001 must NEVER be merged.
    assert stack.included_items == 2
    assert stack.excluded_uncertain_items == 0
    assert len(stack.entries) == 2
    assert stack.entries[0].source_label == "Clinic A (Synthetic)"
    assert stack.entries[0].prescriber_label == "Clinic A"
    assert stack.entries[1].source_label == "OTC Package (Synthetic)"
    assert stack.entries[1].status == MedicationStatus.OTC


def test_stack_excludes_uncertain_and_unverified_items_from_evaluation() -> None:
    source_repo = InMemorySourceRepository()
    med_repo = InMemoryMedicationRepository()
    stack_repo = InMemoryStackRepository()
    stack_svc = StackService(source_repo, med_repo, stack_repo)

    patient = create_synthetic_patient("STACK-02")
    src = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "STK-UNC",
            SourceType.IMAGE,
            "Blurry Scan (Synthetic)",
            "Illegible strength item",
        )
    )
    uncertain_item = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src.id,
            patient_id=patient.id,
            source_text="Illegible strength item",
            status=MedicationStatus.UNCERTAIN,
            needs_confirmation=True,
            normalization_status=NormalizationStatus.UNVERIFIED,
            uncertainty_reasons=["Strength unreadable"],
        )
    )

    stack = stack_svc.create_stack(patient.id, [uncertain_item.id])
    assert stack.included_items == 0
    assert stack.excluded_uncertain_items == 1
    assert stack.entries[0].included_in_evaluation is False
    assert "needs_confirmation" in (stack.entries[0].exclusion_reason or "")


def test_stack_rejects_cross_patient_item_injection() -> None:
    source_repo = InMemorySourceRepository()
    med_repo = InMemoryMedicationRepository()
    stack_repo = InMemoryStackRepository()
    stack_svc = StackService(source_repo, med_repo, stack_repo)

    patient_a = create_synthetic_patient("A")
    patient_b = create_synthetic_patient("B")
    src_b = source_repo.save_source(
        create_synthetic_source(
            patient_b.id,
            "B-SRC",
            SourceType.TYPED_TEXT,
            "Clinic B",
            "SynthBrand Beta 250 mg",
        )
    )
    item_b = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src_b.id,
            patient_id=patient_b.id,
            source_text="SynthBrand Beta 250 mg",
        )
    )

    with pytest.raises(AuthorizationError) as exc_info:
        stack_svc.create_stack(patient_a.id, [item_b.id])
    assert exc_info.value.code == "CROSS_PATIENT_ITEM"
