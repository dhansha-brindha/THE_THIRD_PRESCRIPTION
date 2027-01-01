"""Versioned safety rule registry with strict evidence and mode governance."""

from app.core.errors import ValidationAppError
from app.repositories.base import AnalysisRepositoryProtocol
from app.schemas.analysis import (
    EvidenceReferenceSummary,
    EvidenceSourceRecord,
    SafetyRuleRecord,
)
from app.schemas.common import RuleMode, RuleOrigin


class RuleRegistry:
    """Registry governing rule eligibility and evidence linkage."""

    def __init__(self, analysis_repo: AnalysisRepositoryProtocol) -> None:
        self._analysis_repo = analysis_repo

    def validate_rule_record(self, rule: SafetyRuleRecord) -> list[EvidenceSourceRecord]:
        """Validate evidence requirements before a rule may be evaluated."""
        linked_evidence: list[EvidenceSourceRecord] = []
        for ev_id in rule.evidence_ids:
            ev = self._analysis_repo.get_evidence(ev_id)
            if ev is not None:
                linked_evidence.append(ev)

        if not linked_evidence:
            raise ValidationAppError(
                message=f"Rule {rule.rule_code} has no registered evidence metadata.",
                code="MISSING_RULE_EVIDENCE",
            )

        if rule.rule_origin == RuleOrigin.REVIEWED_CLINICAL:
            if rule.status != "active" or rule.reviewed_at is None:
                raise ValidationAppError(
                    message=f"Clinical rule {rule.rule_code} is not reviewed and active.",
                    code="UNREVIEWED_CLINICAL_RULE",
                )
            has_reviewed = any(
                ev.evidence_tier == RuleOrigin.REVIEWED_CLINICAL
                and ev.review_status == "reviewed"
                for ev in linked_evidence
            )
            if not has_reviewed:
                raise ValidationAppError(
                    message=f"Clinical rule {rule.rule_code} lacks reviewed clinical evidence.",
                    code="UNREVIEWED_EVIDENCE",
                )

        if rule.rule_origin == RuleOrigin.SYNTHETIC_TEST_ONLY:
            has_synthetic = any(
                ev.evidence_tier == RuleOrigin.SYNTHETIC_TEST_ONLY
                and ev.review_status == "synthetic_fixture"
                for ev in linked_evidence
            )
            if not has_synthetic:
                raise ValidationAppError(
                    message=f"Synthetic rule {rule.rule_code} lacks synthetic fixture evidence.",
                    code="INVALID_SYNTHETIC_EVIDENCE",
                )

        return linked_evidence

    def get_eligible_rules(self, rule_mode: RuleMode) -> list[SafetyRuleRecord]:
        """Return deterministically ordered active rules permitted for rule_mode."""
        target_origin = (
            RuleOrigin.SYNTHETIC_TEST_ONLY
            if rule_mode == RuleMode.SYNTHETIC_DEMO_ONLY
            else RuleOrigin.REVIEWED_CLINICAL
        )
        eligible: list[SafetyRuleRecord] = []
        for rule in self._analysis_repo.list_rules():
            if rule.status != "active" or rule.rule_origin != target_origin:
                continue
            # Enforce evidence gate; unreviewed clinical rules cannot evaluate.
            self.validate_rule_record(rule)
            eligible.append(rule)
        return sorted(eligible, key=lambda r: (r.rule_code, r.version))

    def build_evidence_references(
        self, rule: SafetyRuleRecord
    ) -> list[EvidenceReferenceSummary]:
        """Build structured evidence references for a validated rule."""
        refs: list[EvidenceReferenceSummary] = []
        for ev_id in rule.evidence_ids:
            ev = self._analysis_repo.get_evidence(ev_id)
            if ev is None:
                continue
            supporting_section = rule.supporting_sections.get(
                str(ev.id), ev.relevant_section
            )
            refs.append(
                EvidenceReferenceSummary(
                    evidence_id=ev.id,
                    source_code=ev.source_code,
                    evidence_tier=ev.evidence_tier,
                    title=ev.title,
                    organization=ev.organization,
                    supporting_section=supporting_section,
                    review_status=ev.review_status,
                    limitations=ev.limitations,
                )
            )
        return refs
