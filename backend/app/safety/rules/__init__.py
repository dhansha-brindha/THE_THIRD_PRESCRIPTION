"""Deterministic safety rules and shared evaluation helpers."""

from app.schemas.common import MedicationStatus, NormalizationStatus
from app.schemas.medication import IngredientComponent
from app.schemas.stack import StackEntrySnapshot

ELIGIBLE_ACTIVE_STATUSES: frozenset[MedicationStatus] = frozenset(
    {
        MedicationStatus.ACTIVE,
        MedicationStatus.OTC,
        MedicationStatus.LEFTOVER,
    }
)


def is_active_verified_entry(entry: StackEntrySnapshot) -> bool:
    """Return True if an entry is eligible, verified, and currently active/OTC/leftover."""
    return (
        entry.included_in_evaluation
        and not entry.needs_confirmation
        and entry.normalization_status == NormalizationStatus.VERIFIED
        and entry.status in ELIGIBLE_ACTIVE_STATUSES
    )


def extract_entry_ingredient_components(
    entry: StackEntrySnapshot,
) -> list[IngredientComponent]:
    """Return per-ingredient components for single or combination entries."""
    if entry.ingredient_components:
        return list(entry.ingredient_components)
    if (
        entry.active_ingredient
        and entry.strength_value is not None
        and entry.strength_unit
    ):
        return [
            IngredientComponent(
                active_ingredient=entry.active_ingredient,
                strength_value=entry.strength_value,
                strength_unit=entry.strength_unit,
            )
        ]
    return []


def extract_entry_ingredient_codes(entry: StackEntrySnapshot) -> list[str]:
    """Return deduplicated verified active ingredient codes for an entry."""
    codes: list[str] = []
    if entry.ingredient_components:
        for comp in entry.ingredient_components:
            if comp.active_ingredient not in codes:
                codes.append(comp.active_ingredient)
    for ing in entry.active_ingredients:
        if ing not in codes:
            codes.append(ing)
    if entry.active_ingredient and entry.active_ingredient not in codes:
        codes.append(entry.active_ingredient)
    return codes
