"""Deterministic safety evaluation engine."""

from collections.abc import Callable
from uuid import UUID, uuid4

from app.safety.rule_registry import RuleRegistry
from app.safety.rules import (
    cumulative_exposure,
    duplicate_ingredient,
    is_active_verified_entry,
    multi_agent,
    timing_conflict,
)
from app.schemas.analysis import (
    AnalysisRunRecord,
    CalculationDetails,
    EvidenceReferenceSummary,
    RiskFindingRecord,
    SafetyRuleRecord,
)
from app.schemas.common import (
    INFORMATIONAL_DISCLAIMER,
    AnalysisStatus,
    FindingStatus,
    RuleMode,
)
from app.schemas.stack import MedicationStackRecord, StackEntrySnapshot

RuleEvaluator = Callable[
    [
        UUID,
        SafetyRuleRecord,
        list[StackEntrySnapshot],
        dict[str, object],
        list[EvidenceReferenceSummary],
    ],
    list[RiskFindingRecord],
]

LOGIC_DISPATCH: dict[str, RuleEvaluator] = {
    "safety.rules.duplicate_ingredient.evaluate": duplicate_ingredient.evaluate,
    "safety.rules.cumulative_exposure.evaluate": cumulative_exposure.evaluate,
    "safety.rules.multi_agent.evaluate": multi_agent.evaluate,
    "safety.rules.timing_conflict.evaluate": timing_conflict.evaluate,
}


def analyze_stack(
    stack: MedicationStackRecord,
    patient_context: dict[str, object],
    rule_registry: RuleRegistry,
    rule_mode: RuleMode,
    engine_version: str,
    previous_analysis_id: UUID | None = None,
    trigger_source_id: UUID | None = None,
) -> AnalysisRunRecord:
    """Evaluate a complete medication stack deterministically without AI inference."""
    analysis_id = uuid4()
    findings: list[RiskFindingRecord] = []
    missing_context: list[str] = []

    excluded_entries = [e for e in stack.entries if not e.included_in_evaluation]
    if excluded_entries:
        missing_context.append("unconfirmed_or_unverified_medications")
        findings.append(
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=None,
                rule_code=None,
                rule_version=None,
                rule_origin=None,
                finding_code="STACK_UNCONFIRMED_ITEMS",
                category="missing_information",
                severity_label=None,
                status=FindingStatus.NEEDS_CONFIRMATION,
                contributing_item_ids=[
                    e.prescription_item_id for e in excluded_entries
                ],
                calculation_details=CalculationDetails(
                    inputs=[
                        {
                            "prescription_item_id": str(e.prescription_item_id),
                            "source_label": e.source_label,
                            "exclusion_reason": e.exclusion_reason,
                            "uncertainty_reasons": e.uncertainty_reasons,
                        }
                        for e in excluded_entries
                    ],
                    notes="Excluded from definitive rule calculations until confirmed and verified.",
                ),
                missing_context=["unconfirmed_or_unverified_medications"],
                explanation=(
                    f"{len(excluded_entries)} medication entry/entries require confirmation "
                    "or verified normalization and were excluded from definitive threshold checks."
                ),
                limitations="Unconfirmed entries cannot be treated as safe or included in threshold totals.",
            )
        )

    eligible_active_entries = [e for e in stack.entries if is_active_verified_entry(e)]
    active_rules = rule_registry.get_eligible_rules(rule_mode)

    if not eligible_active_entries:
        missing_context.append("eligible_verified_active_medications")
        findings.append(
            RiskFindingRecord(
                id=uuid4(),
                analysis_id=analysis_id,
                rule_id=None,
                rule_code=None,
                rule_version=None,
                rule_origin=None,
                finding_code="STACK_INSUFFICIENT_ELIGIBLE_ITEMS",
                category="missing_information",
                severity_label=None,
                status=FindingStatus.INSUFFICIENT_INFORMATION,
                contributing_item_ids=[],
                calculation_details=CalculationDetails(
                    notes="No confirmed, verified active/OTC/leftover entries are eligible for evaluation."
                ),
                missing_context=["eligible_verified_active_medications"],
                explanation=(
                    "Insufficient verified active medication information to evaluate configured rules. "
                    "Absence of rule matches does not indicate safety."
                ),
                limitations="Only confirmed, verified active/OTC/leftover entries can be evaluated.",
            )
        )
    else:
        rule_findings: list[RiskFindingRecord] = []
        for rule in active_rules:
            evaluator = LOGIC_DISPATCH.get(rule.logic_reference)
            if evaluator is None:
                continue
            evidence_refs = rule_registry.build_evidence_references(rule)
            produced = evaluator(
                analysis_id,
                rule,
                stack.entries,
                patient_context,
                evidence_refs,
            )
            for item in produced:
                for mc in item.missing_context:
                    if mc not in missing_context:
                        missing_context.append(mc)
            rule_findings.extend(produced)

        if not rule_findings and not excluded_entries:
            findings.append(
                RiskFindingRecord(
                    id=uuid4(),
                    analysis_id=analysis_id,
                    rule_id=None,
                    rule_code=None,
                    rule_version=None,
                    rule_origin=None,
                    finding_code="NO_CONFIGURED_RULE_TRIGGERED",
                    category="summary",
                    severity_label=None,
                    status=FindingStatus.NO_CONFIGURED_RULE_TRIGGERED,
                    contributing_item_ids=[
                        e.prescription_item_id for e in eligible_active_entries
                    ],
                    calculation_details=CalculationDetails(
                        notes=(
                            f"Evaluated {len(eligible_active_entries)} verified entries against "
                            f"{len(active_rules)} active rule(s) in {rule_mode.value} mode."
                        )
                    ),
                    missing_context=[],
                    explanation=(
                        "No configured rule triggered on the evaluated entries. "
                        "This reflects only configured rule coverage and does not prove clinical safety."
                    ),
                    limitations=(
                        "Only explicitly configured, active rules in the selected rule_mode were evaluated."
                    ),
                )
            )
        else:
            findings.extend(rule_findings)

    has_concern = any(f.status == FindingStatus.POTENTIAL_CONCERN for f in findings)
    has_insufficient = any(
        f.status == FindingStatus.INSUFFICIENT_INFORMATION for f in findings
    )
    has_needs_confirmation = any(
        f.status == FindingStatus.NEEDS_CONFIRMATION for f in findings
    )

    if has_insufficient and not has_concern:
        overall_status = AnalysisStatus.INSUFFICIENT_INFORMATION
    elif has_needs_confirmation and not has_concern and not eligible_active_entries:
        overall_status = AnalysisStatus.NEEDS_CONFIRMATION
    else:
        overall_status = AnalysisStatus.COMPLETED

    return AnalysisRunRecord(
        id=analysis_id,
        patient_id=stack.patient_id,
        stack_id=stack.id,
        previous_analysis_id=previous_analysis_id,
        trigger_source_id=trigger_source_id,
        stack_snapshot=[entry.model_copy(deep=True) for entry in stack.entries],
        patient_context_snapshot=dict(patient_context),
        engine_version=engine_version,
        rule_mode=rule_mode,
        status=overall_status,
        findings=findings,
        missing_context=missing_context,
        disclaimer=INFORMATIONAL_DISCLAIMER,
    )
