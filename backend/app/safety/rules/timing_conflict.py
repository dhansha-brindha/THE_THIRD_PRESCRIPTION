"""Deterministic administration timing conflict test rule (SYNTH-TIME-001)."""

from collections import defaultdict
from uuid import UUID, uuid4

from app.safety.rules import is_active_verified_entry
from app.schemas.analysis import (
    CalculationDetails,
    EvidenceReferenceSummary,
    RiskFindingRecord,
    SafetyRuleRecord,
)
from app.schemas.common import FindingStatus
from app.schemas.stack import StackEntrySnapshot

EXPLICIT_TIME_SLOTS: dict[str, str] = {
    "08:00": "08:00",
    "morning (08:00)": "08:00",
    "morning": "08:00",
    "12:00": "12:00",
    "noon": "12:00",
    "20:00": "20:00",
    "evening (20:00)": "20:00",
    "evening": "20:00",
    "bedtime": "22:00",
    "22:00": "22:00",
}

AMBIGUOUS_TIMING_TOKENS = (
    "around meals",
    "morning or evening",
    "as needed",
    "as directed",
    "whenever",
    "flexible",
)


def _classify_timing(timing_text: str | None) -> tuple[str | None, bool]:
    """Return (canonical_slot, is_ambiguous) without guessing."""
    if not timing_text:
        return None, False
    lowered = timing_text.strip().lower()
    if any(token in lowered for token in AMBIGUOUS_TIMING_TOKENS):
        return None, True
    slot = EXPLICIT_TIME_SLOTS.get(lowered)
    if slot is None:
        return None, True
    return slot, False


def evaluate(
    analysis_id: UUID,
    rule: SafetyRuleRecord,
    entries: list[StackEntrySnapshot],
    patient_context: dict[str, object],
    evidence_refs: list[EvidenceReferenceSummary],
) -> list[RiskFindingRecord]:
    """Flag ambiguous timing for confirmation or detect explicit schedule overlap."""
    del patient_context
    active_entries = [e for e in entries if is_active_verified_entry(e)]
    ambiguous_entries: list[StackEntrySnapshot] = []
    by_slot: dict[str, list[StackEntrySnapshot]] = defaultdict(list)

    for entry in active_entries:
        slot, is_ambiguous = _classify_timing(entry.timing_text)
        if is_ambiguous:
            ambiguous_entries.append(entry)
        elif slot is not None:
            by_slot[slot].append(entry)

    findings: list[RiskFindingRecord] = []

    if ambiguous_entries:
        findings.append(
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=rule.id,
                rule_code=rule.rule_code,
                rule_version=rule.version,
                rule_origin=rule.rule_origin,
                finding_code=f"{rule.rule_code}:AMBIGUOUS_TIMING",
                category=rule.category,
                severity_label=None,
                status=FindingStatus.NEEDS_CONFIRMATION,
                contributing_item_ids=[
                    e.prescription_item_id for e in ambiguous_entries
                ],
                calculation_details=CalculationDetails(
                    inputs=[
                        {
                            "prescription_item_id": str(e.prescription_item_id),
                            "source_label": e.source_label,
                            "original_timing_text": e.timing_text,
                        }
                        for e in ambiguous_entries
                    ],
                    notes="Ambiguous administration timing preserved verbatim; exact times not guessed.",
                ),
                context_requirements=list(rule.context_requirements),
                rule_limitations=rule.limitations,
                evidence_references=evidence_refs,
                missing_context=["explicit_timing_schedule"],
                explanation=(
                    "Administration timing wording is ambiguous. Original wording is preserved "
                    "and marked for confirmation without guessing exact dosing times."
                ),
                limitations=rule.limitations,
            )
        )

    for slot in sorted(by_slot):
        slot_entries = by_slot[slot]
        if len(slot_entries) < 2:
            continue
        findings.append(
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=rule.id,
                rule_code=rule.rule_code,
                rule_version=rule.version,
                rule_origin=rule.rule_origin,
                finding_code=f"{rule.rule_code}:SLOT_{slot}",
                category=rule.category,
                severity_label="synthetic_test_only",
                status=FindingStatus.POTENTIAL_CONCERN,
                contributing_item_ids=[e.prescription_item_id for e in slot_entries],
                calculation_details=CalculationDetails(
                    inputs=[
                        {
                            "prescription_item_id": str(e.prescription_item_id),
                            "source_label": e.source_label,
                            "timing_text": e.timing_text,
                            "canonical_slot": slot,
                        }
                        for e in slot_entries
                    ],
                    time_window=f"Co-scheduled at {slot}",
                    notes="Verified explicit timing schedules overlap under synthetic test rule.",
                ),
                context_requirements=list(rule.context_requirements),
                rule_limitations=rule.limitations,
                evidence_references=evidence_refs,
                missing_context=[],
                explanation=(
                    f"Synthetic test finding ({rule.rule_origin.value}): multiple verified "
                    f"entries share explicit administration slot {slot}. Informational only."
                ),
                limitations=rule.limitations,
            )
        )

    return findings
