"""Prescription source domain schemas."""

from datetime import UTC, date, datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import ExtractionStatus, SourceType, StrictBaseModel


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
