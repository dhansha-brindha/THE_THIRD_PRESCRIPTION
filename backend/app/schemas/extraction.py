"""Strict Pydantic v2 schemas for AI-assisted extraction contract."""

from datetime import date
from uuid import UUID

from pydantic import Field, model_validator

from app.schemas.common import (
    ExtractionStatus,
    MedicationStatus,
    NormalizationStatus,
    SourceType,
    StrictBaseModel,
)


class ExtractedStrength(StrictBaseModel):
    """Structured strength object matching ai_extraction_contract.md."""

    value: float | None = Field(default=None, gt=0)
    unit: str | None = None


class ExtractedMedicationItem(StrictBaseModel):
    """Single extracted medication item strictly validated against contract."""

    source_text: str = Field(min_length=1)
    brand_name: str | None = None
    active_ingredient: str | None = None
    strength: ExtractedStrength | None = None
    strength_text: str | None = None
    dose_text: str | None = None
    frequency_text: str | None = None
    duration_text: str | None = None
    route: str | None = None
    status: MedicationStatus
    confidence: float = Field(ge=0.0, le=1.0)
    needs_confirmation: bool
    uncertainty_reasons: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def enforce_uncertainty_invariants(self) -> "ExtractedMedicationItem":
        """Ensure incomplete or low-confidence extractions always require confirmation."""
        reasons = list(self.uncertainty_reasons)
        must_confirm = self.needs_confirmation

        if not self.brand_name and not self.active_ingredient:
            must_confirm = True
            if "Missing medication name and active ingredient." not in reasons:
                reasons.append("Missing medication name and active ingredient.")
        if (
            self.strength is None
            or self.strength.value is None
            or not self.strength.unit
        ):
            must_confirm = True
            if "Missing or unreadable strength." not in reasons:
                reasons.append("Missing or unreadable strength.")
        if not self.dose_text:
            must_confirm = True
            if "Missing dose instruction." not in reasons:
                reasons.append("Missing dose instruction.")
        if not self.frequency_text:
            must_confirm = True
            if "Missing frequency instruction." not in reasons:
                reasons.append("Missing frequency instruction.")
        if self.status == MedicationStatus.UNCERTAIN:
            must_confirm = True
            if "Medication status is uncertain." not in reasons:
                reasons.append("Medication status is uncertain.")
        if self.confidence < 0.85:
            must_confirm = True
            if "Extraction confidence is below automatic threshold." not in reasons:
                reasons.append("Extraction confidence is below automatic threshold.")

        self.needs_confirmation = must_confirm
        self.uncertainty_reasons = reasons
        return self


class AIExtractionPayload(StrictBaseModel):
    """Strict model-output payload defined in ai_extraction_contract.md."""

    source_id: UUID
    source_type: SourceType
    prescriber_label: str | None = None
    prescription_date: date | None = None
    medications: list[ExtractedMedicationItem]
    document_warnings: list[str] = Field(default_factory=list)


class ExtractRequest(StrictBaseModel):
    """Request body for POST /api/v1/extract."""

    source_id: UUID
    force_reextract: bool = False


class ExtractedMedicationResponseItem(StrictBaseModel):
    """Persisted extracted medication item returned by POST /extract and GET /sources/{id}."""

    prescription_item_id: UUID
    source_text: str
    brand_name: str | None = None
    active_ingredient: str | None = None
    strength: ExtractedStrength | None = None
    strength_text: str | None = None
    dose_text: str | None = None
    frequency_text: str | None = None
    duration_text: str | None = None
    route: str | None = None
    status: MedicationStatus
    confidence: float | None = Field(default=None, ge=0.0, le=1.0)
    needs_confirmation: bool
    uncertainty_reasons: list[str] = Field(default_factory=list)
    normalization_status: NormalizationStatus


class ExtractResponse(StrictBaseModel):
    """Response body for POST /api/v1/extract."""

    source_id: UUID
    source_type: SourceType
    extraction_status: ExtractionStatus
    extraction_version: int = Field(ge=1)
    prescriber_label: str | None = None
    prescription_date: date | None = None
    medications: list[ExtractedMedicationResponseItem]
    document_warnings: list[str] = Field(default_factory=list)
    synthetic_demo_extraction: bool = True
