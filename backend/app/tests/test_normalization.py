"""Unit tests for medication normalization and append-only confirmation audit."""

from uuid import uuid4

from app.fixtures.synthetic_scenarios import (
    DEMO_ACTOR_UUID,
    create_synthetic_patient,
    create_synthetic_source,
)
from app.repositories.medication_repository import InMemoryMedicationRepository
from app.schemas.common import MedicationStatus, NormalizationStatus, SourceType
from app.schemas.medication import (
    ConfirmedFieldsInput,
    IngredientComponent,
    PrescriptionItemRecord,
)
from app.services.normalization_service import NormalizationService


def test_known_brand_and_strength_normalizes_with_source_preserved() -> None:
    repo = InMemoryMedicationRepository()
    svc = NormalizationService(repo)

    res = svc.normalize(
        brand_name="SynthBrand Alpha",
        strength_value=500.0,
        strength_unit="mg",
    )
    assert res.normalization_status == NormalizationStatus.VERIFIED
    assert res.needs_confirmation is False
    assert res.active_ingredient == "SYNTH-ING-001"
    assert res.normalization_source_id == "SYNTH-CAT-v0.1"


def test_different_strengths_are_not_treated_as_identical() -> None:
    repo = InMemoryMedicationRepository()
    svc = NormalizationService(repo)

    res_500 = svc.normalize("SynthBrand Alpha", strength_value=500.0, strength_unit="mg")
    res_250 = svc.normalize("SynthBrand Alpha", strength_value=250.0, strength_unit="mg")
    res_999 = svc.normalize("SynthBrand Alpha", strength_value=999.0, strength_unit="mg")

    assert res_500.medication_id != res_250.medication_id
    assert res_999.normalization_status == NormalizationStatus.UNVERIFIED
    assert res_999.needs_confirmation is True


def test_combination_product_retains_all_active_ingredients() -> None:
    repo = InMemoryMedicationRepository()
    svc = NormalizationService(repo)

    res = svc.normalize(
        brand_name="SynthCombo Dual",
        ingredient_components=[
            IngredientComponent(
                active_ingredient="SYNTH-ING-001",
                strength_value=325.0,
                strength_unit="mg",
            ),
            IngredientComponent(
                active_ingredient="SYNTH-ING-004",
                strength_value=10.0,
                strength_unit="mg",
            ),
        ],
    )
    assert res.normalization_status == NormalizationStatus.VERIFIED
    assert set(res.active_ingredients) == {"SYNTH-ING-001", "SYNTH-ING-004"}
    assert len(res.ingredient_components) == 2


def test_ambiguous_and_unknown_brands_require_confirmation() -> None:
    repo = InMemoryMedicationRepository()
    svc = NormalizationService(repo)

    ambiguous_no_strength = svc.normalize(brand_name="SynthBrand Alpha")
    assert ambiguous_no_strength.normalization_status == NormalizationStatus.AMBIGUOUS
    assert ambiguous_no_strength.needs_confirmation is True

    ambiguous_alias = svc.normalize(brand_name="SynthAmbiguous Plus")
    assert ambiguous_alias.normalization_status == NormalizationStatus.AMBIGUOUS
    assert ambiguous_alias.needs_confirmation is True

    unknown = svc.normalize(brand_name="Unknown Fictional Elixir")
    assert unknown.normalization_status == NormalizationStatus.UNVERIFIED
    assert unknown.needs_confirmation is True
    assert unknown.medication_id is None


def test_confirmation_appends_audit_history_and_preserves_source_text() -> None:
    repo = InMemoryMedicationRepository()
    svc = NormalizationService(repo)
    patient = create_synthetic_patient("NORM-01")
    source = create_synthetic_source(
        patient.id,
        "NORM-SRC-01",
        SourceType.TYPED_TEXT,
        "Clinic A (Synthetic)",
        "SynthBrand Alpha unclear dose",
    )

    raw_item = PrescriptionItemRecord(
        id=uuid4(),
        source_id=source.id,
        patient_id=patient.id,
        source_text="SynthBrand Alpha unclear dose",
        brand_name="SynthBrand Alpha",
        status=MedicationStatus.UNCERTAIN,
        needs_confirmation=True,
        uncertainty_reasons=["Missing strength"],
    )
    repo.save_item(raw_item)

    first_item, ev1 = svc.confirm_and_normalize(
        prescription_item_id=raw_item.id,
        confirmed_fields=ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=500.0,
            strength_unit="mg",
            strength_text="500 mg",
            dose_text="1 tablet",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
        confirmed_by_role="demo_reviewer",
        actor_user_id=DEMO_ACTOR_UUID,
        confirmation_notes="Initial confirmation",
    )
    assert first_item.source_text == "SynthBrand Alpha unclear dose"
    assert first_item.normalization_status == NormalizationStatus.VERIFIED
    assert first_item.needs_confirmation is False

    second_item, ev2 = svc.confirm_and_normalize(
        prescription_item_id=raw_item.id,
        confirmed_fields=ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=250.0,
            strength_unit="mg",
            strength_text="250 mg",
            dose_text="1 tablet",
            frequency_text="twice daily",
            status=MedicationStatus.ACTIVE,
        ),
        confirmed_by_role="clinician",
        actor_user_id=DEMO_ACTOR_UUID,
        confirmation_notes="Updated strength after review",
    )
    assert second_item.source_text == "SynthBrand Alpha unclear dose"
    events = repo.list_confirmation_events(raw_item.id)
    assert len(events) == 2
    assert events[0].id == ev1.id
    assert events[1].id == ev2.id
    assert events[1].previous_values["strength_value"] == 500.0
