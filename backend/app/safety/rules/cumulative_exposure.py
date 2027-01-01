"""Deterministic cumulative daily exposure test rule (SYNTH-CUM-001)."""

import re
from uuid import UUID, uuid4

from app.safety.rules import (
    extract_entry_ingredient_codes,
    extract_entry_ingredient_components,
    is_active_verified_entry,
)
from app.schemas.analysis import (
    CalculationDetails,
    EvidenceReferenceSummary,
    RiskFindingRecord,
    SafetyRuleRecord,
)
from app.schemas.common import FindingStatus
from app.schemas.stack import StackEntrySnapshot

TARGET_SYNTHETIC_INGREDIENT = "SYNTH-ING-001"
FICTIONAL_DAILY_THRESHOLD_MG = 1200.0

UNIT_TO_MG: dict[str, float] = {
    "mg": 1.0,
    "g": 1000.0,
    "mcg": 0.001,
}

FREQUENCY_PER_24H: dict[str, float] = {
    "once daily": 1.0,
    "1 time daily": 1.0,
    "daily": 1.0,
    "every 24 hours": 1.0,
    "twice daily": 2.0,
    "2 times daily": 2.0,
    "every 12 hours": 2.0,
    "three times daily": 3.0,
    "3 times daily": 3.0,
    "every 8 hours": 3.0,
    "four times daily": 4.0,
    "4 times daily": 4.0,
    "every 6 hours": 4.0,
}

_DOSE_COUNT_RE = re.compile(
    r"^\s*(\d+(?:\.\d+)?)\s*(tablet|tablets|caplet|caplets|capsule|capsules)\s*$",
    re.IGNORECASE,
)


def _parse_dose_units(dose_text: str | None) -> float | None:
    """Parse explicit unit count from dose_text; return None if missing or ambiguous."""
    if not dose_text:
        return None
    match = _DOSE_COUNT_RE.match(dose_text.strip())
    if not match:
        return None
    return float(match.group(1))


def _parse_daily_frequency(frequency_text: str | None) -> float | None:
    """Parse explicit doses per 24h; return None if missing or ambiguous."""
    if not frequency_text:
        return None
    return FREQUENCY_PER_24H.get(frequency_text.strip().lower())


def evaluate(
    analysis_id: UUID,
    rule: SafetyRuleRecord,
    entries: list[StackEntrySnapshot],
    patient_context: dict[str, object],
    evidence_refs: list[EvidenceReferenceSummary],
) -> list[RiskFindingRecord]:
    """Calculate 24h cumulative exposure for SYNTH-ING-001 using test-only thresholds."""
    del patient_context
    relevant_entries: list[StackEntrySnapshot] = [
        entry
        for entry in entries
        if is_active_verified_entry(entry)
        and TARGET_SYNTHETIC_INGREDIENT in extract_entry_ingredient_codes(entry)
    ]
    if not relevant_entries:
        return []

    missing_fields: list[str] = []
    inputs: list[dict[str, object]] = []
    total_mg = 0.0

    for entry in relevant_entries:
        components = [
            c
            for c in extract_entry_ingredient_components(entry)
            if c.active_ingredient == TARGET_SYNTHETIC_INGREDIENT
        ]
        if not components:
            missing_fields.append(f"{entry.prescription_item_id}:strength_value_or_unit")
            continue

        comp = components[0]
        unit_factor = UNIT_TO_MG.get(comp.strength_unit.lower())
        if unit_factor is None:
            missing_fields.append(
                f"{entry.prescription_item_id}:unsupported_unit({comp.strength_unit})"
            )
            continue

        dose_count = _parse_dose_units(entry.dose_text)
        if dose_count is None:
            missing_fields.append(f"{entry.prescription_item_id}:dose_text")
            continue

        daily_freq = _parse_daily_frequency(entry.frequency_text)
        if daily_freq is None:
            missing_fields.append(f"{entry.prescription_item_id}:frequency_text")
            continue

        entry_daily_mg = comp.strength_value * unit_factor * dose_count * daily_freq
        total_mg += entry_daily_mg
        inputs.append(
            {
                "prescription_item_id": str(entry.prescription_item_id),
                "source_label": entry.source_label,
                "brand_name": entry.brand_name,
                "strength_value": comp.strength_value,
                "strength_unit": comp.strength_unit,
                "unit_factor_to_mg": unit_factor,
                "dose_units": dose_count,
                "doses_per_24h": daily_freq,
                "daily_mg": entry_daily_mg,
            }
        )

    if missing_fields:
        return [
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=rule.id,
                rule_code=rule.rule_code,
                rule_version=rule.version,
                rule_origin=rule.rule_origin,
                finding_code=f"{rule.rule_code}:INSUFFICIENT_DATA",
                category=rule.category,
                severity_label=None,
                status=FindingStatus.INSUFFICIENT_INFORMATION,
                contributing_item_ids=[e.prescription_item_id for e in relevant_entries],
                calculation_details=CalculationDetails(
                    inputs=inputs,
                    units="mg",
                    time_window="24h",
                    configured_threshold=FICTIONAL_DAILY_THRESHOLD_MG,
                    threshold_label="FICTIONAL_TEST_ONLY_THRESHOLD",
                    notes="Calculation withheld due to missing or unparseable dose/strength/frequency fields.",
                ),
                context_requirements=list(rule.context_requirements),
                rule_limitations=rule.limitations,
                evidence_references=evidence_refs,
                missing_context=sorted(missing_fields),
                explanation=(
                    "Insufficient verified dose, unit, or schedule information to compute "
                    "cumulative 24h exposure without guessing."
                ),
                limitations=rule.limitations,
            )
        ]

    if total_mg <= FICTIONAL_DAILY_THRESHOLD_MG:
        return []

    return [
        RiskFindingRecord(
            id=uuid4(),
            analysis_id=analysis_id,
            rule_id=rule.id,
            rule_code=rule.rule_code,
            rule_version=rule.version,
            rule_origin=rule.rule_origin,
            finding_code=f"{rule.rule_code}:{TARGET_SYNTHETIC_INGREDIENT}",
            category=rule.category,
            severity_label="synthetic_test_only",
            status=FindingStatus.POTENTIAL_CONCERN,
            contributing_item_ids=[e.prescription_item_id for e in relevant_entries],
            calculation_details=CalculationDetails(
                inputs=inputs,
                units="mg",
                time_window="24h",
                calculated_total=total_mg,
                configured_threshold=FICTIONAL_DAILY_THRESHOLD_MG,
                threshold_label="FICTIONAL_TEST_ONLY_THRESHOLD",
                notes=(
                    f"Combined {TARGET_SYNTHETIC_INGREDIENT} daily total ({total_mg} mg/24h) "
                    f"exceeds fictional test-only threshold ({FICTIONAL_DAILY_THRESHOLD_MG} mg/24h)."
                ),
            ),
            context_requirements=list(rule.context_requirements),
            rule_limitations=rule.limitations,
            evidence_references=evidence_refs,
            missing_context=[],
            explanation=(
                f"Synthetic test finding ({rule.rule_origin.value}): calculated 24h "
                f"exposure for {TARGET_SYNTHETIC_INGREDIENT} is {total_mg} mg/24h against "
                f"the fictional test ceiling of {FICTIONAL_DAILY_THRESHOLD_MG} mg/24h. "
                "Informational only; not clinical guidance."
            ),
            limitations=rule.limitations,
        )
    ]
