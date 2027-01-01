"""Medication stack domain and API schemas preserving provenance and eligibility."""

from datetime import UTC, date, datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    MedicationStatus,
    NormalizationStatus,
    SourceType,
    StrictBaseModel,
)
from app.schemas.medication import IngredientComponent


class StackEntrySnapshot(StrictBaseModel):
    """Frozen source-attributed medication entry inside a medication stack."""

    prescription_item_id: UUID
    source_id: UUID
    source_type: SourceType
    source_label: str
    prescriber_label: str | None = None
    prescription_date: date | None = None
    source_text: str
    brand_name: str | None = None
    medication_id: UUID | None = None
    active_ingredient: str | None = None
    active_ingredients: list[str] = Field(default_factory=list)
    ingredient_components: list[IngredientComponent] = Field(default_factory=list)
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
    needs_confirmation: bool
    uncertainty_reasons: list[str] = Field(default_factory=list)
    confirmed_at: datetime | None = None
    included_in_evaluation: bool
    exclusion_reason: str | None = None


class MedicationStackRecord(StrictBaseModel):
    """Persisted medication stack metadata and item snapshots."""

    id: UUID
    patient_id: UUID
    previous_stack_id: UUID | None = None
    trigger_source_id: UUID | None = None
    stack_label: str | None = None
    included_items: int = Field(ge=0)
    excluded_uncertain_items: int = Field(ge=0)
    entries: list[StackEntrySnapshot] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class StackCreateRequest(StrictBaseModel):
    patient_id: UUID
    stack_label: str | None = Field(default=None, max_length=150)
    previous_stack_id: UUID | None = None
    trigger_source_id: UUID | None = None
    prescription_item_ids: list[UUID] = Field(min_length=1)


class StackCreateResponse(StrictBaseModel):
    stack_id: UUID
    patient_id: UUID
    previous_stack_id: UUID | None = None
    trigger_source_id: UUID | None = None
    stack_label: str | None = None
    included_items: int
    excluded_uncertain_items: int
    created_at: datetime


class StackDetailResponse(StrictBaseModel):
    stack_id: UUID
    patient_id: UUID
    previous_stack_id: UUID | None = None
    trigger_source_id: UUID | None = None
    stack_label: str | None = None
    included_items: int
    excluded_uncertain_items: int
    entries: list[StackEntrySnapshot]
    created_at: datetime
    updated_at: datetime


class StackListResponse(StrictBaseModel):
    patient_id: UUID
    stacks: list[StackCreateResponse]
