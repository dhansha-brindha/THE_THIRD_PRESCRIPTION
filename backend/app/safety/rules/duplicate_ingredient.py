"""Deterministic duplicate active ingredient test rule (SYNTH-DUP-001)."""

from collections import defaultdict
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


def evaluate(
    analysis_id: UUID,
    rule: SafetyRuleRecord,
    entries: list[StackEntrySnapshot],
    patient_context: dict[str, object],
    evidence_refs: list[EvidenceReferenceSummary],
) -> list[RiskFindingRecord]:
    """Detect repeated verified active ingredients across distinct stack entries."""
    del patient_context  # Not context-dependent for duplicate check.
    by_ingredient: dict[str, list[StackEntrySnapshot]] = defaultdict(list)

    for entry in entries:
        if not is_active_verified_entry(entry):
            continue
        for ingredient_code in extract_entry_ingredient_codes(entry):
            by_ingredient[ingredient_code].append(entry)

    findings: list[RiskFindingRecord] = []
    for ingredient_code in sorted(by_ingredient):
        matching = by_ingredient[ingredient_code]
        if len(matching) < 2:
            continue

        findings.append(
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=rule.id,
                rule_code=rule.rule_code,
                rule_version=rule.version,
                rule_origin=rule.rule_origin,
                finding_code=f"{rule.rule_code}:{ingredient_code}",
                category=rule.category,
                severity_label="synthetic_test_only",
                status=FindingStatus.POTENTIAL_CONCERN,
                contributing_item_ids=[e.prescription_item_id for e in matching],
                calculation_details=CalculationDetails(
                    inputs=[
                        {
                            "prescription_item_id": str(e.prescription_item_id),
                            "source_id": str(e.source_id),
                            "source_label": e.source_label,
                            "brand_name": e.brand_name,
                            "status": e.status.value,
                            "normalized_ingredient": ingredient_code,
                        }
                        for e in matching
                    ],
                    notes=f"{len(matching)} verified active/OTC/leftover entries share {ingredient_code}.",
                ),
                context_requirements=list(rule.context_requirements),
                rule_limitations=rule.limitations,
                evidence_references=evidence_refs,
                missing_context=[],
                explanation=(
                    f"Synthetic test finding ({rule.rule_origin.value}): {len(matching)} "
                    f"verified entries map to synthetic ingredient {ingredient_code} across "
                    f"separate stack entries. Informational only; review with a clinician."
                ),
                limitations=rule.limitations,
            )
        )

    return findings
