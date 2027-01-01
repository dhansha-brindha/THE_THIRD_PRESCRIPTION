"""Prescription source domain and API schemas."""

from datetime import UTC, date, datetime
from uuid import UUID

from pydantic import Field, model_validator

from app.schemas.common import ExtractionStatus, SourceType, StrictBaseModel
from app.schemas.extraction import ExtractedMedicationResponseItem


class PrescriptionSourceRecord(StrictBaseModel):
    """Registered prescription source preserving provenance and warnings."""

    id: UUID
    patient_id: UUID
    source_type: SourceType
    source_label: str
    prescriber_label: str | None = None
    prescription_date: date | None = None
    storage_reference: str | None = None
    file_mime_type: str | None = None
    file_size_bytes: int | None = Field(default=None, ge=0)
    file_sha256: str | None = None
    original_text: str | None = None
    extraction_status: ExtractionStatus = ExtractionStatus.PENDING
    extraction_version: int = Field(default=1, ge=1)
    document_warnings: list[str] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class SourceCreateRequest(StrictBaseModel):
    """JSON registration request for typed_text or patient_reported sources."""

    patient_id: UUID
    source_type: SourceType
    source_label: str = Field(min_length=1, max_length=150)
    prescriber_label: str | None = Field(default=None, max_length=150)
    prescription_date: date | None = None
    original_text: str = Field(min_length=1, max_length=10000)

    @model_validator(mode="after")
    def validate_text_source_type(self) -> "SourceCreateRequest":
        if self.source_type not in (
            SourceType.TYPED_TEXT,
            SourceType.PATIENT_REPORTED,
        ):
            raise ValueError(
                "JSON POST /sources supports only typed_text or patient_reported; "
                "use POST /sources/upload for image or pdf files."
            )
        return self


class SourceCreateResponse(StrictBaseModel):
    """Response for source registration and multipart upload (never exposes storage_reference)."""

    source_id: UUID
    patient_id: UUID
    source_type: SourceType
    source_label: str
    extraction_status: ExtractionStatus
    status: str = "created"
    file_mime_type: str | None = None
    file_size_bytes: int | None = None


class SourceSummaryResponse(StrictBaseModel):
    source_id: UUID
    patient_id: UUID
    source_type: SourceType
    source_label: str
    prescriber_label: str | None = None
    prescription_date: date | None = None
    extraction_status: ExtractionStatus
    extraction_version: int
    document_warnings: list[str] = Field(default_factory=list)
    item_count: int = 0
    created_at: datetime


class SourceListResponse(StrictBaseModel):
    patient_id: UUID
    sources: list[SourceSummaryResponse]


class SourceDetailResponse(StrictBaseModel):
    """Source detail + non-superseded extracted items for Prescription Intake refresh."""

    source_id: UUID
    patient_id: UUID
    source_type: SourceType
    source_label: str
    prescriber_label: str | None = None
    prescription_date: date | None = None
    original_text: str | None = None
    file_mime_type: str | None = None
    file_size_bytes: int | None = None
    extraction_status: ExtractionStatus
    extraction_version: int
    document_warnings: list[str] = Field(default_factory=list)
    medications: list[ExtractedMedicationResponseItem] = Field(default_factory=list)
    created_at: datetime
