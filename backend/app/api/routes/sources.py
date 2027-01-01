"""Prescription source registration, upload, and retrieval routes."""

import hashlib
from datetime import date
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, UploadFile, status

from app.api.dependencies import (
    get_app_settings,
    get_consent_service,
    get_current_user,
    get_store,
)
from app.core.config import Settings
from app.core.errors import NotFoundError, ValidationAppError
from app.core.security import AuthenticatedUser
from app.repositories.memory_store import InMemoryStore
from app.schemas.common import ConsentScope, ExtractionStatus, SourceType
from app.schemas.extraction import ExtractedMedicationResponseItem, ExtractedStrength
from app.schemas.source import (
    PrescriptionSourceRecord,
    SourceCreateRequest,
    SourceCreateResponse,
    SourceDetailResponse,
    SourceListResponse,
    SourceSummaryResponse,
)
from app.services.consent_service import ConsentService

router = APIRouter(tags=["sources"])


ALLOWED_MIME_BY_SOURCE_TYPE: dict[SourceType, frozenset[str]] = {
    SourceType.IMAGE: frozenset({"image/png", "image/jpeg"}),
    SourceType.PDF: frozenset({"application/pdf"}),
}


def _matches_file_signature(content_type: str, data: bytes) -> bool:
    """Verify actual magic-byte file signature matches declared MIME type."""
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "application/pdf":
        return data.startswith(b"%PDF-")
    return False


@router.post(
    "/sources",
    response_model=SourceCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a typed_text or patient_reported prescription source",
)
async def create_text_source(
    payload: SourceCreateRequest,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> SourceCreateResponse:
    consent_service.require_patient_access(
        patient_id=payload.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.CONFIRM_AND_REVIEW,
    )
    record = PrescriptionSourceRecord(
        id=uuid4(),
        patient_id=payload.patient_id,
        source_type=payload.source_type,
        source_label=payload.source_label,
        prescriber_label=payload.prescriber_label,
        prescription_date=payload.prescription_date,
        original_text=payload.original_text,
        extraction_status=ExtractionStatus.PENDING,
    )
    saved = store.sources.save_source(record)
    return SourceCreateResponse(
        source_id=saved.id,
        patient_id=saved.patient_id,
        source_type=saved.source_type,
        source_label=saved.source_label,
        extraction_status=saved.extraction_status,
        status="created",
    )


@router.post(
    "/sources/upload",
    response_model=SourceCreateResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload an image or PDF prescription artifact into private storage",
)
async def upload_source_file(
    patient_id: Annotated[UUID, Form()],
    source_type: Annotated[SourceType, Form()],
    source_label: Annotated[str, Form(min_length=1, max_length=150)],
    file: Annotated[UploadFile, File()],
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    store: Annotated[InMemoryStore, Depends(get_store)],
    settings: Annotated[Settings, Depends(get_app_settings)],
    prescriber_label: Annotated[str | None, Form(max_length=150)] = None,
    prescription_date: Annotated[date | None, Form()] = None,
) -> SourceCreateResponse:
    if source_type not in (SourceType.IMAGE, SourceType.PDF):
        raise ValidationAppError(
            message="POST /sources/upload supports only source_type 'image' or 'pdf'.",
            code="INVALID_UPLOAD_SOURCE_TYPE",
        )

    consent_service.require_patient_access(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.CONFIRM_AND_REVIEW,
    )

    content_type = (file.content_type or "").lower()
    allowed_for_type = ALLOWED_MIME_BY_SOURCE_TYPE[source_type]
    if (
        content_type not in settings.ALLOWED_UPLOAD_MIME_TYPES
        or content_type not in allowed_for_type
    ):
        raise ValidationAppError(
            message=f"Unsupported file MIME type '{content_type or 'unknown'}' for {source_type.value}.",
            code="UNSUPPORTED_MEDIA_TYPE",
        )

    raw_bytes = await file.read(settings.MAX_UPLOAD_BYTES + 1)
    if not raw_bytes:
        raise ValidationAppError(
            message="Uploaded file is empty.",
            code="EMPTY_FILE",
        )
    if len(raw_bytes) > settings.MAX_UPLOAD_BYTES:
        raise ValidationAppError(
            message=f"Uploaded file exceeds MAX_UPLOAD_BYTES ({settings.MAX_UPLOAD_BYTES}).",
            code="FILE_TOO_LARGE",
        )
    if not _matches_file_signature(content_type, raw_bytes):
        raise ValidationAppError(
            message="Uploaded file content does not match the declared file type signature.",
            code="INVALID_FILE_SIGNATURE",
        )

    source_id = uuid4()
    private_key = f"private://patients/{patient_id}/sources/{source_id}"
    file_hash = hashlib.sha256(raw_bytes).hexdigest()
    store.put_private_file(private_key, raw_bytes)

    record = PrescriptionSourceRecord(
        id=source_id,
        patient_id=patient_id,
        source_type=source_type,
        source_label=source_label,
        prescriber_label=prescriber_label,
        prescription_date=prescription_date,
        storage_reference=private_key,
        file_mime_type=content_type,
        file_size_bytes=len(raw_bytes),
        file_sha256=file_hash,
        extraction_status=ExtractionStatus.PENDING,
    )
    saved = store.sources.save_source(record)
    return SourceCreateResponse(
        source_id=saved.id,
        patient_id=saved.patient_id,
        source_type=saved.source_type,
        source_label=saved.source_label,
        extraction_status=saved.extraction_status,
        status="created",
        file_mime_type=saved.file_mime_type,
        file_size_bytes=saved.file_size_bytes,
    )


@router.get(
    "/patients/{patient_id}/sources",
    response_model=SourceListResponse,
    summary="List prescription sources for a patient",
)
async def list_patient_sources(
    patient_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> SourceListResponse:
    consent_service.require_patient_access(
        patient_id=patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )
    sources = store.sources.list_sources_for_patient(patient_id)
    summaries: list[SourceSummaryResponse] = []
    for src in sources:
        items = store.medications.list_items_for_source(src.id)
        summaries.append(
            SourceSummaryResponse(
                source_id=src.id,
                patient_id=src.patient_id,
                source_type=src.source_type,
                source_label=src.source_label,
                prescriber_label=src.prescriber_label,
                prescription_date=src.prescription_date,
                extraction_status=src.extraction_status,
                extraction_version=src.extraction_version,
                document_warnings=list(src.document_warnings),
                item_count=len(items),
                created_at=src.created_at,
            )
        )
    return SourceListResponse(patient_id=patient_id, sources=summaries)


@router.get(
    "/sources/{source_id}",
    response_model=SourceDetailResponse,
    summary="Retrieve source metadata and active extracted items for refresh",
)
async def get_source_detail(
    source_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> SourceDetailResponse:
    source = store.sources.get_source(source_id)
    if source is None:
        raise NotFoundError(f"Prescription source {source_id} was not found.")

    consent_service.require_patient_access(
        patient_id=source.patient_id,
        actor_user_id=current_user.user_id,
        required_scope=ConsentScope.READ_ONLY,
    )

    items = store.medications.list_items_for_source(source.id)
    meds = [
        ExtractedMedicationResponseItem(
            prescription_item_id=item.id,
            source_text=item.source_text,
            brand_name=item.brand_name,
            active_ingredient=item.active_ingredient_extracted,
            strength=(
                ExtractedStrength(value=item.strength_value, unit=item.strength_unit)
                if item.strength_value is not None or item.strength_unit is not None
                else None
            ),
            strength_text=item.strength_text,
            dose_text=item.dose_text,
            frequency_text=item.frequency_text,
            duration_text=item.duration_text,
            route=item.route_text,
            status=item.status,
            confidence=item.extraction_confidence,
            needs_confirmation=item.needs_confirmation,
            uncertainty_reasons=list(item.uncertainty_reasons),
            normalization_status=item.normalization_status,
        )
        for item in items
    ]
    return SourceDetailResponse(
        source_id=source.id,
        patient_id=source.patient_id,
        source_type=source.source_type,
        source_label=source.source_label,
        prescriber_label=source.prescriber_label,
        prescription_date=source.prescription_date,
        original_text=source.original_text,
        file_mime_type=source.file_mime_type,
        file_size_bytes=source.file_size_bytes,
        extraction_status=source.extraction_status,
        extraction_version=source.extraction_version,
        document_warnings=list(source.document_warnings),
        medications=meds,
        created_at=source.created_at,
    )
