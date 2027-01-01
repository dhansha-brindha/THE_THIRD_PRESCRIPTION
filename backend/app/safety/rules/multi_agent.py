"""Deterministic context-dependent multi-agent test rule (SYNTH-MA-001)."""

from uuid import UUID, uuid4

from app.safety.rules import (
    extract_entry_ingredient_codes,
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

TARGET_PAIR = frozenset({"SYNTH-ING-002", "SYNTH-ING-003"})


def evaluate(
    analysis_id: UUID,
    rule: SafetyRuleRecord,
    entries: list[StackEntrySnapshot],
    patient_context: dict[str, object],
    evidence_refs: list[EvidenceReferenceSummary],
) -> list[RiskFindingRecord]:
    """Evaluate synthetic multi-agent combination requiring renal_status context."""
    active_entries = [e for e in entries if is_active_verified_entry(e)]
    present_ingredients: set[str] = set()
    contributing: list[StackEntrySnapshot] = []

    for entry in active_entries:
        codes = set(extract_entry_ingredient_codes(entry))
        matched = codes & TARGET_PAIR
        if matched:
            present_ingredients |= matched
            contributing.append(entry)

    if not TARGET_PAIR.issubset(present_ingredients):
        return []

    renal_status = patient_context.get("renal_status")
    renal_str = str(renal_status).strip().lower() if renal_status is not None else ""
    if not renal_str or renal_str == "unknown":
        return [
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=rule.id,
                rule_code=rule.rule_code,
                rule_version=rule.version,
                rule_origin=rule.rule_origin,
                finding_code=f"{rule.rule_code}:MISSING_CONTEXT",
                category=rule.category,
                severity_label=None,
                status=FindingStatus.INSUFFICIENT_INFORMATION,
                contributing_item_ids=[e.prescription_item_id for e in contributing],
                calculation_details=CalculationDetails(
                    inputs=[
                        {
                            "prescription_item_id": str(e.prescription_item_id),
                            "source_label": e.source_label,
                            "ingredients": extract_entry_ingredient_codes(e),
                        }
                        for e in contributing
                    ],
                    notes="Context-dependent rule prerequisites are unsatisfied.",
                ),
                context_requirements=list(rule.context_requirements),
                rule_limitations=rule.limitations,
                evidence_references=evidence_refs,
                missing_context=["patient_context.renal_status"],
                explanation=(
                    "Context-dependent synthetic rule requires verified patient_context.renal_status. "
                    "Insufficient information to conclude; cannot classify as safe or unsafe."
                ),
                limitations=rule.limitations,
            )
        ]

    if renal_str != "impaired":
        return []

    return [
        RiskFindingRecord(
            id=uuid4(),
            analysis_id=analysis_id,
            rule_id=rule.id,
            rule_code=rule.rule_code,
            rule_version=rule.version,
            rule_origin=rule.rule_origin,
            finding_code=f"{rule.rule_code}:PAIR_WITH_IMPAIRED_RENAL",
            category=rule.category,
            severity_label="synthetic_test_only",
            status=FindingStatus.POTENTIAL_CONCERN,
            contributing_item_ids=[e.prescription_item_id for e in contributing],
            calculation_details=CalculationDetails(
                inputs=[
                    {
                        "prescription_item_id": str(e.prescription_item_id),
                        "source_label": e.source_label,
                        "ingredients": extract_entry_ingredient_codes(e),
                    }
                    for e in contributing
                ],
                notes=f"Evaluated complete stack with patient_context.renal_status={renal_str}.",
            ),
            context_requirements=list(rule.context_requirements),
            rule_limitations=rule.limitations,
            evidence_references=evidence_refs,
            missing_context=[],
            explanation=(
                f"Synthetic test finding ({rule.rule_origin.value}): combination of "
                "SYNTH-ING-002 and SYNTH-ING-003 with renal_status='impaired' flagged "
                "for clinician review. Informational only."
            ),
            limitations=rule.limitations,
        )
    ]
