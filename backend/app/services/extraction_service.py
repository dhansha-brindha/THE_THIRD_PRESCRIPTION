"""Synthetic demo extraction service (strictly non-LLM placeholder for M3)."""

import re
from uuid import UUID, uuid4

from app.core.errors import NotFoundError, ValidationAppError
from app.repositories.base import (
    MedicationRepositoryProtocol,
    SourceRepositoryProtocol,
)
from app.schemas.common import (
    ConsentScope,
    ExtractionStatus,
    MedicationStatus,
    NormalizationStatus,
    SourceType,
)
from app.schemas.extraction import (
    AIExtractionPayload,
    ExtractedMedicationItem,
    ExtractedMedicationResponseItem,
    ExtractedStrength,
    ExtractResponse,
)
from app.schemas.medication import PrescriptionItemRecord
from app.schemas.source import PrescriptionSourceRecord
from app.services.consent_service import ConsentService

_SYNTHETIC_KNOWN_BRANDS: tuple[tuple[str, str | None, MedicationStatus], ...] = (
    ("synthbrand alpha", "SYNTH-ING-001", MedicationStatus.ACTIVE),
    ("synthbrand beta", "SYNTH-ING-002", MedicationStatus.ACTIVE),
    ("synthbrand gamma", "SYNTH-ING-003", MedicationStatus.ACTIVE),
    ("synthotc relief", "SYNTH-ING-001", MedicationStatus.OTC),
    ("synthcombo dual", None, MedicationStatus.OTC),
    ("synthambiguous plus", None, MedicationStatus.UNCERTAIN),
)

_STRENGTH_RE = re.compile(r"\b(\d+(?:\.\d+)?)\s*(mg|g|mcg)\b", re.IGNORECASE)
_DOSE_RE = re.compile(
    r"\b(\d+(?:\.\d+)?\s*(?:tablet|tablets|caplet|caplets|capsule|capsules))\b",
    re.IGNORECASE,
)
_FREQ_RE = re.compile(
    r"\b(once daily|twice daily|three times daily|four times daily|"
    r"every 24 hours|every 12 hours|every 8 hours|every 6 hours|daily)\b",
    re.IGNORECASE,
)
_DURATION_RE = re.compile(r"\bfor\s+(\d+\s+(?:day|days|week|weeks))\b", re.IGNORECASE)
_TIMING_RE = re.compile(
    r"\b(around meals|morning or evening|as needed|as directed|morning|evening|bedtime|noon)\b",
    re.IGNORECASE,
)


def _canonical_brand_title(lowered_brand: str) -> str:
    if lowered_brand == "synthotc relief":
        return "SynthOTC Relief"
    return " ".join(part.capitalize() for part in lowered_brand.split())


def _parse_synthetic_line(
    line: str, source_type: SourceType
) -> ExtractedMedicationItem:
    """Parse synthetic fixture text deterministically without guessing missing fields."""
    lowered = line.lower()

    matched_brand: str | None = None
    matched_ingredient: str | None = None
    status = (
        MedicationStatus.OTC
        if source_type == SourceType.PATIENT_REPORTED and "otc" in lowered
        else MedicationStatus.UNCERTAIN
    )
    for brand_key, ingredient, default_status in _SYNTHETIC_KNOWN_BRANDS:
        if brand_key in lowered:
            matched_brand = _canonical_brand_title(brand_key)
            matched_ingredient = ingredient
            status = default_status
            break

    if "discontinued" in lowered:
        status = MedicationStatus.DISCONTINUED
    elif "historical" in lowered:
        status = MedicationStatus.HISTORICAL
    elif "leftover" in lowered:
        status = MedicationStatus.LEFTOVER

    strength_match = _STRENGTH_RE.search(line)
    strength_obj: ExtractedStrength | None = None
    strength_text: str | None = None
    if strength_match:
        strength_obj = ExtractedStrength(
            value=float(strength_match.group(1)),
            unit=strength_match.group(2).lower(),
        )
        strength_text = f"{strength_match.group(1)} {strength_match.group(2).lower()}"

    dose_match = _DOSE_RE.search(line)
    dose_text = dose_match.group(1) if dose_match else None

    freq_match = _FREQ_RE.search(line)
    frequency_text = freq_match.group(1).lower() if freq_match else None

    dur_match = _DURATION_RE.search(line)
    duration_text = dur_match.group(1).lower() if dur_match else None

    route = "oral" if "oral" in lowered else None

    reasons: list[str] = [
        "Synthetic demo extraction output; human confirmation required."
    ]
    timing_match = _TIMING_RE.search(line)
    if timing_match and timing_match.group(1).lower() in (
        "around meals",
        "morning or evening",
        "as needed",
        "as directed",
    ):
        reasons.append(
            f"Ambiguous timing instruction preserved ('{timing_match.group(1)}')."
        )

    confidence = 0.78 if matched_brand and strength_obj else 0.35

    return ExtractedMedicationItem(
        source_text=line,
        brand_name=matched_brand,
        active_ingredient=matched_ingredient,
        strength=strength_obj,
        strength_text=strength_text,
        dose_text=dose_text,
        frequency_text=frequency_text,
        duration_text=duration_text,
        route=route,
        status=status,
        confidence=confidence,
        needs_confirmation=True,
        uncertainty_reasons=reasons,
    )


class ExtractionService:
    """Coordinate synthetic/demo extraction and idempotent item persistence."""

    def __init__(
        self,
        source_repo: SourceRepositoryProtocol,
        medication_repo: MedicationRepositoryProtocol,
        consent_service: ConsentService,
    ) -> None:
        self._source_repo = source_repo
        self._medication_repo = medication_repo
        self._consent_service = consent_service

    @staticmethod
    def _to_response_item(
        item: PrescriptionItemRecord,
    ) -> ExtractedMedicationResponseItem:
        strength = (
            ExtractedStrength(value=item.strength_value, unit=item.strength_unit)
            if item.strength_value is not None or item.strength_unit is not None
            else None
        )
        return ExtractedMedicationResponseItem(
            prescription_item_id=item.id,
            source_text=item.source_text,
            brand_name=item.brand_name,
            active_ingredient=item.active_ingredient_extracted,
            strength=strength,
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

    def _run_synthetic_extractor(
        self, source: PrescriptionSourceRecord
    ) -> AIExtractionPayload:
        """Produce strictly validated synthetic demo extraction output (no LLM)."""
        if source.source_type in (SourceType.IMAGE, SourceType.PDF):
            warnings = [
                "Synthetic demo mode: OCR/Gemini extraction is disabled in Milestone 3.",
                "Uploaded binary artifact retained privately; manual entry/confirmation required.",
            ]
            placeholder = ExtractedMedicationItem(
                source_text=f"Uploaded synthetic artifact ({source.source_label}) — awaiting manual review",
                brand_name=None,
                active_ingredient=None,
                strength=None,
                strength_text=None,
                dose_text=None,
                frequency_text=None,
                duration_text=None,
                route=None,
                status=MedicationStatus.UNCERTAIN,
                confidence=0.0,
                needs_confirmation=True,
                uncertainty_reasons=[
                    "Binary document OCR not enabled in Milestone 3; confirm medication details manually."
                ],
            )
            return AIExtractionPayload(
                source_id=source.id,
                source_type=source.source_type,
                prescriber_label=source.prescriber_label,
                prescription_date=source.prescription_date,
                medications=[placeholder],
                document_warnings=warnings,
            )

        raw_text = (source.original_text or "").strip()
        lines = [
            segment.strip()
            for segment in re.split(r"[\n;]+", raw_text)
            if segment.strip()
        ]
        meds = [_parse_synthetic_line(line, source.source_type) for line in lines]
        warnings = [
            "Synthetic demo extraction only; not OCR or clinically verified medication truth."
        ]
        return AIExtractionPayload(
            source_id=source.id,
            source_type=source.source_type,
            prescriber_label=source.prescriber_label,
            prescription_date=source.prescription_date,
            medications=meds,
            document_warnings=warnings,
        )

    def extract_source(
        self,
        source_id: UUID,
        actor_user_id: UUID,
        force_reextract: bool = False,
    ) -> ExtractResponse:
        """Extract medication items for a source with idempotency and confirmation gating."""
        source = self._source_repo.get_source(source_id)
        if source is None:
            raise NotFoundError(f"Prescription source {source_id} was not found.")

        self._consent_service.require_patient_access(
            patient_id=source.patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.CONFIRM_AND_REVIEW,
        )

        existing_items = self._medication_repo.list_items_for_source(source.id)
        if (
            not force_reextract
            and source.extraction_status
            in (ExtractionStatus.EXTRACTED, ExtractionStatus.NEEDS_CONFIRMATION)
            and existing_items
        ):
            return ExtractResponse(
                source_id=source.id,
                source_type=source.source_type,
                extraction_status=source.extraction_status,
                extraction_version=source.extraction_version,
                prescriber_label=source.prescriber_label,
                prescription_date=source.prescription_date,
                medications=[self._to_response_item(it) for it in existing_items],
                document_warnings=list(source.document_warnings),
                synthetic_demo_extraction=True,
            )

        if force_reextract and existing_items:
            for item in existing_items:
                if self._medication_repo.list_confirmation_events(item.id):
                    raise ValidationAppError(
                        message=(
                            "Cannot re-extract a source that already has confirmed "
                            "medication audit history."
                        ),
                        code="CONFIRMATION_ALREADY_RECORDED",
                    )
            for item in existing_items:
                self._medication_repo.save_item(
                    item.model_copy(update={"is_superseded": True})
                )
            next_version = source.extraction_version + 1
        else:
            next_version = source.extraction_version

        payload = self._run_synthetic_extractor(source)
        persisted_items: list[PrescriptionItemRecord] = []

        for extracted in payload.medications:
            timing_match = _TIMING_RE.search(extracted.source_text)
            timing_text = timing_match.group(1).lower() if timing_match else None
            record = PrescriptionItemRecord(
                id=uuid4(),
                source_id=source.id,
                patient_id=source.patient_id,
                extraction_run_seq=next_version,
                is_superseded=False,
                source_text=extracted.source_text,
                brand_name=extracted.brand_name,
                active_ingredient_extracted=extracted.active_ingredient,
                strength_value=(
                    extracted.strength.value if extracted.strength else None
                ),
                strength_unit=extracted.strength.unit if extracted.strength else None,
                strength_text=extracted.strength_text,
                dose_text=extracted.dose_text,
                frequency_text=extracted.frequency_text,
                duration_text=extracted.duration_text,
                route_text=extracted.route,
                timing_text=timing_text,
                status=extracted.status,
                extraction_confidence=extracted.confidence,
                needs_confirmation=extracted.needs_confirmation,
                uncertainty_reasons=list(extracted.uncertainty_reasons),
                normalization_status=NormalizationStatus.UNVERIFIED,
            )
            persisted_items.append(self._medication_repo.save_item(record))

        if not persisted_items:
            new_status = ExtractionStatus.UNREADABLE
        elif any(item.needs_confirmation for item in persisted_items):
            new_status = ExtractionStatus.NEEDS_CONFIRMATION
        else:
            new_status = ExtractionStatus.EXTRACTED

        updated_source = self._source_repo.save_source(
            source.model_copy(
                update={
                    "extraction_status": new_status,
                    "extraction_version": next_version,
                    "document_warnings": list(payload.document_warnings),
                }
            )
        )

        return ExtractResponse(
            source_id=updated_source.id,
            source_type=updated_source.source_type,
            extraction_status=updated_source.extraction_status,
            extraction_version=updated_source.extraction_version,
            prescriber_label=updated_source.prescriber_label,
            prescription_date=updated_source.prescription_date,
            medications=[self._to_response_item(it) for it in persisted_items],
            document_warnings=list(updated_source.document_warnings),
            synthetic_demo_extraction=True,
        )
