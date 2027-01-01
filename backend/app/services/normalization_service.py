"""Medication normalization and human-confirmation audit service."""

from datetime import UTC, datetime
from uuid import UUID, uuid4

from app.core.errors import NotFoundError
from app.fixtures.synthetic_catalogue import (
    SYNTHETIC_BRAND_ALIASES,
    deterministic_synthetic_uuid,
)
from app.repositories.base import MedicationRepositoryProtocol
from app.schemas.common import MedicationStatus, NormalizationStatus
from app.schemas.medication import (
    CanonicalMedication,
    ConfirmedFieldsInput,
    IngredientComponent,
    MedicationConfirmationEvent,
    NormalizationResult,
    PrescriptionItemRecord,
)


def _components_match(
    provided: list[IngredientComponent],
    canonical: list[IngredientComponent],
) -> bool:
    """Compare combination ingredient components regardless of ordering."""
    norm_provided = sorted(
        (c.active_ingredient.upper(), round(c.strength_value, 6), c.strength_unit.lower())
        for c in provided
    )
    norm_canonical = sorted(
        (c.active_ingredient.upper(), round(c.strength_value, 6), c.strength_unit.lower())
        for c in canonical
    )
    return norm_provided == norm_canonical


class NormalizationService:
    """Normalize medication entries strictly against the approved reference catalogue."""

    def __init__(self, medication_repo: MedicationRepositoryProtocol) -> None:
        self._medication_repo = medication_repo

    def _find_brand_candidates(
        self,
        brand_name: str | None,
        active_ingredient: str | None,
        catalogue: list[CanonicalMedication],
    ) -> list[CanonicalMedication]:
        """Locate candidate canonical records from approved aliases or ingredient codes."""
        if brand_name:
            alias_key = brand_name.strip().lower()
            if alias_key in SYNTHETIC_BRAND_ALIASES:
                target_ids = {
                    deterministic_synthetic_uuid(code)
                    for code in SYNTHETIC_BRAND_ALIASES[alias_key]
                }
                return [m for m in catalogue if m.id in target_ids]

            exact_display = [
                m
                for m in catalogue
                if m.display_name.strip().lower() == alias_key
            ]
            if exact_display:
                return exact_display

        if active_ingredient:
            ing_upper = active_ingredient.strip().upper()
            return [
                m
                for m in catalogue
                if (m.active_ingredient and m.active_ingredient.upper() == ing_upper)
                or ing_upper in [code.upper() for code in m.active_ingredients]
            ]

        return []

    def normalize(
        self,
        brand_name: str | None = None,
        active_ingredient: str | None = None,
        strength_value: float | None = None,
        strength_unit: str | None = None,
        ingredient_components: list[IngredientComponent] | None = None,
    ) -> NormalizationResult:
        """Resolve an entry against the approved catalogue without guessing."""
        catalogue = self._medication_repo.list_canonical_medications()
        candidates = self._find_brand_candidates(
            brand_name=brand_name,
            active_ingredient=active_ingredient,
            catalogue=catalogue,
        )

        if not candidates and ingredient_components:
            candidates = [
                m
                for m in catalogue
                if m.ingredient_components
                and _components_match(ingredient_components, m.ingredient_components)
            ]

        if not candidates:
            return NormalizationResult(
                normalization_status=NormalizationStatus.UNVERIFIED,
                needs_confirmation=True,
                uncertainty_reasons=[
                    "Medication name/ingredient not found in approved reference catalogue."
                ],
            )

        # Narrow candidates by combination components or explicit strength/unit.
        narrowed = candidates
        if ingredient_components:
            comp_matches = [
                m
                for m in candidates
                if m.ingredient_components
                and _components_match(ingredient_components, m.ingredient_components)
            ]
            if comp_matches:
                narrowed = comp_matches
        elif strength_value is not None and strength_unit is not None:
            unit_norm = strength_unit.strip().lower()
            strength_matches = [
                m
                for m in candidates
                if m.strength_value is not None
                and m.strength_unit is not None
                and abs(m.strength_value - strength_value) < 1e-6
                and m.strength_unit.strip().lower() == unit_norm
            ]
            if not strength_matches:
                return NormalizationResult(
                    normalization_status=NormalizationStatus.UNVERIFIED,
                    needs_confirmation=True,
                    uncertainty_reasons=[
                        (
                            f"Provided strength ({strength_value} {strength_unit}) does not match "
                            "any approved catalogue entry for this brand/ingredient."
                        )
                    ],
                )
            narrowed = strength_matches

        if len(narrowed) > 1:
            return NormalizationResult(
                normalization_status=NormalizationStatus.AMBIGUOUS,
                needs_confirmation=True,
                uncertainty_reasons=[
                    (
                        f"Ambiguous medication match ({len(narrowed)} approved candidates); "
                        "specify exact strength or formulation for confirmation."
                    )
                ],
            )

        matched = narrowed[0]
        return NormalizationResult(
            medication_id=matched.id,
            display_name=matched.display_name,
            active_ingredient=matched.active_ingredient,
            active_ingredients=list(matched.active_ingredients),
            ingredient_components=list(matched.ingredient_components),
            normalization_source_id=matched.normalization_source_id,
            normalization_status=NormalizationStatus.VERIFIED,
            needs_confirmation=False,
            uncertainty_reasons=[],
        )

    def confirm_and_normalize(
        self,
        prescription_item_id: UUID,
        confirmed_fields: ConfirmedFieldsInput,
        confirmed_by_role: str,
        actor_user_id: UUID,
        confirmation_notes: str | None = None,
    ) -> tuple[PrescriptionItemRecord, MedicationConfirmationEvent]:
        """Append confirmation audit history and normalize without erasing source_text."""
        existing = self._medication_repo.get_item(prescription_item_id)
        if existing is None:
            raise NotFoundError(
                f"Prescription item {prescription_item_id} was not found."
            )

        previous_values: dict[str, object] = {
            "brand_name": existing.brand_name,
            "active_ingredient_extracted": existing.active_ingredient_extracted,
            "strength_value": existing.strength_value,
            "strength_unit": existing.strength_unit,
            "ingredient_components": [
                c.model_dump() for c in (existing.ingredient_components or [])
            ],
            "strength_text": existing.strength_text,
            "dose_text": existing.dose_text,
            "frequency_text": existing.frequency_text,
            "duration_text": existing.duration_text,
            "route_text": existing.route_text,
            "timing_text": existing.timing_text,
            "status": existing.status.value,
            "normalization_status": existing.normalization_status.value,
            "needs_confirmation": existing.needs_confirmation,
        }

        norm = self.normalize(
            brand_name=confirmed_fields.brand_name,
            active_ingredient=confirmed_fields.active_ingredient,
            strength_value=confirmed_fields.strength_value,
            strength_unit=confirmed_fields.strength_unit,
            ingredient_components=confirmed_fields.ingredient_components,
        )

        uncertainty_reasons = list(norm.uncertainty_reasons)
        still_needs_confirmation = norm.needs_confirmation
        if confirmed_fields.status == MedicationStatus.UNCERTAIN:
            still_needs_confirmation = True
            uncertainty_reasons.append("Medication status remains marked uncertain.")

        now = datetime.now(UTC)
        updated = existing.model_copy(
            update={
                "medication_id": norm.medication_id,
                "brand_name": confirmed_fields.brand_name,
                "active_ingredient_extracted": (
                    norm.active_ingredient or confirmed_fields.active_ingredient
                ),
                "strength_value": confirmed_fields.strength_value,
                "strength_unit": confirmed_fields.strength_unit,
                "ingredient_components": (
                    norm.ingredient_components
                    if norm.ingredient_components
                    else confirmed_fields.ingredient_components
                ),
                "strength_text": confirmed_fields.strength_text,
                "dose_text": confirmed_fields.dose_text,
                "frequency_text": confirmed_fields.frequency_text,
                "duration_text": confirmed_fields.duration_text,
                "route_text": confirmed_fields.route_text,
                "timing_text": confirmed_fields.timing_text,
                "status": confirmed_fields.status,
                "normalization_status": norm.normalization_status,
                "normalization_source_id": norm.normalization_source_id,
                "needs_confirmation": still_needs_confirmation,
                "uncertainty_reasons": uncertainty_reasons,
                "confirmed_by_role": confirmed_by_role,
                "confirmed_at": now,
            }
        )
        saved_item = self._medication_repo.save_item(updated)

        audit_event = MedicationConfirmationEvent(
            id=uuid4(),
            prescription_item_id=saved_item.id,
            previous_values=previous_values,
            confirmed_values=confirmed_fields.model_dump(mode="json"),
            confirmed_by_role=confirmed_by_role,
            actor_user_id=actor_user_id,
            confirmation_notes=confirmation_notes,
            confirmed_at=now,
        )
        saved_event = self._medication_repo.append_confirmation_event(audit_event)
        return saved_item, saved_event
