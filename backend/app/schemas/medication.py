"""Medication, normalization, confirmation audit, and API schemas."""

from datetime import UTC, date, datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    ConfirmedByRole,
    MedicationStatus,
    NormalizationStatus,
    SourceType,
    StrictBaseModel,
)


class IngredientComponent(StrictBaseModel):
    """Single active ingredient component with explicit strength and unit."""

    active_ingredient: str
    strength_value: float = Field(gt=0)
    strength_unit: str


class CanonicalMedication(StrictBaseModel):
    """Approved reference catalogue medication entry."""

    id: UUID
    display_name: str
    active_ingredient: str | None = None
    active_ingredients: list[str] = Field(default_factory=list)
    ingredient_components: list[IngredientComponent] = Field(default_factory=list)
    strength_value: float | None = Field(default=None, gt=0)
    strength_unit: str | None = None
    dosage_form: str | None = None
    route: str | None = None
    normalization_source_id: str | None = None
    normalization_status: NormalizationStatus


class PrescriptionItemRecord(StrictBaseModel):
    """Source-linked prescription entry preserving extracted and confirmed data."""

    id: UUID
    source_id: UUID
    patient_id: UUID
    medication_id: UUID | None = None
    extraction_run_seq: int = Field(default=1, ge=1)
    is_superseded: bool = False
    source_text: str
    brand_name: str | None = None
    active_ingredient_extracted: str | None = None
    strength_value: float | None = Field(default=None, gt=0)
    strength_unit: str | None = None
    ingredient_components: list[IngredientComponent] | None = None
    strength_text: str | None = None
    dose_text: str | None = None
    frequency_text: str | None = None
    duration_text: str | None = None
    route_text: str | None = None
    timing_text: str | None = None
    status: MedicationStatus = MedicationStatus.UNCERTAIN
    extraction_confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_confirmation: bool = True
    uncertainty_reasons: list[str] = Field(default_factory=list)
    normalization_status: NormalizationStatus = NormalizationStatus.UNVERIFIED
    normalization_source_id: str | None = None
    confirmed_by_role: str | None = None
    confirmed_at: datetime | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class MedicationConfirmationEvent(StrictBaseModel):
    """Append-only confirmation/correction audit event."""

    id: UUID
    prescription_item_id: UUID
    previous_values: dict[str, object]
    confirmed_values: dict[str, object]
    confirmed_by_role: str
    actor_user_id: UUID
    confirmation_notes: str | None = None
    confirmed_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class ConfirmedFieldsInput(StrictBaseModel):
    """Human-confirmed medication fields supplied for confirmation & normalization."""

    brand_name: str | None = None
    active_ingredient: str | None = None
    strength_value: float | None = Field(default=None, gt=0)
    strength_unit: str | None = None
    ingredient_components: list[IngredientComponent] | None = None
    strength_text: str | None = None
    dose_text: str | None = None
    frequency_text: str | None = None
    duration_text: str | None = None
    route_text: str | None = None
    timing_text: str | None = None
    status: MedicationStatus


class NormalizationResult(StrictBaseModel):
    """Outcome of normalizing a medication entry against the approved reference."""

    medication_id: UUID | None = None
    display_name: str | None = None
    active_ingredient: str | None = None
    active_ingredients: list[str] = Field(default_factory=list)
    ingredient_components: list[IngredientComponent] = Field(default_factory=list)
    normalization_source_id: str | None = None
    normalization_status: NormalizationStatus
    needs_confirmation: bool
    uncertainty_reasons: list[str] = Field(default_factory=list)


class MedicationConfirmRequest(StrictBaseModel):
    prescription_item_id: UUID
    confirmed_fields: ConfirmedFieldsInput
    confirmed_by_role: ConfirmedByRole
    confirmation_notes: str | None = Field(default=None, max_length=500)


class MedicationConfirmResponse(StrictBaseModel):
    confirmation_event_id: UUID
    prescription_item_id: UUID
    status: str = "saved"
    needs_confirmation: bool
    normalization_status: NormalizationStatus
    medication_id: UUID | None = None
    confirmed_at: datetime


class MedicationItemWithProvenance(StrictBaseModel):
    prescription_item_id: UUID
    source_id: UUID
    source_type: SourceType
    source_label: str
    prescriber_label: str | None = None
    prescription_date: date | None = None
    source_text: str
    brand_name: str | None = None
    active_ingredient: str | None = None
    active_ingredients: list[str] = Field(default_factory=list)
    ingredient_components: list[IngredientComponent] = Field(default_factory=list)
    medication_id: UUID | None = None
    normalization_status: NormalizationStatus
    normalization_source_id: str | None = None
    strength_value: float | None = None
    strength_unit: str | None = None
    strength_text: str | None = None
    dose_text: str | None = None
    frequency_text: str | None = None
    duration_text: str | None = None
    route_text: str | None = None
    timing_text: str | None = None
    status: MedicationStatus
    extraction_confidence: float | None = None
    needs_confirmation: bool
    uncertainty_reasons: list[str] = Field(default_factory=list)
    confirmed_by_role: str | None = None
    confirmed_at: datetime | None = None


class PatientMedicationsResponse(StrictBaseModel):
    patient_id: UUID
    medications: list[MedicationItemWithProvenance]
