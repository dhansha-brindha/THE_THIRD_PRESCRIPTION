"""Evidence lookup and provenance service."""

from uuid import UUID

from app.core.errors import NotFoundError
from app.repositories.base import AnalysisRepositoryProtocol
from app.schemas.analysis import EvidenceDetailResponse, LinkedRuleMetadata
from app.schemas.common import RuleOrigin


class EvidenceService:
    """Resolve registered evidence metadata and linked deterministic rule context."""

    def __init__(self, analysis_repo: AnalysisRepositoryProtocol) -> None:
        self._analysis_repo = analysis_repo

    def get_evidence(self, identifier: str) -> EvidenceDetailResponse:
        """Retrieve evidence by deterministic UUID or stable source_code."""
        evidence = None
        try:
            ev_uuid = UUID(identifier)
            evidence = self._analysis_repo.get_evidence(ev_uuid)
        except ValueError:
            evidence = self._analysis_repo.get_evidence_by_code(identifier)

        if evidence is None:
            raise NotFoundError(f"Evidence source '{identifier}' was not found.")

        linked_rules: list[LinkedRuleMetadata] = []
        for rule in self._analysis_repo.list_rules():
            if evidence.id in rule.evidence_ids:
                supporting_section = rule.supporting_sections.get(
                    str(evidence.id), evidence.relevant_section
                )
                linked_rules.append(
                    LinkedRuleMetadata(
                        rule_id=rule.id,
                        rule_code=rule.rule_code,
                        version=rule.version,
                        title=rule.title,
                        category=rule.category,
                        rule_origin=rule.rule_origin,
                        context_requirements=list(rule.context_requirements),
                        limitations=rule.limitations,
                        supporting_section=supporting_section,
                    )
                )

        return EvidenceDetailResponse(
            evidence_id=evidence.id,
            source_code=evidence.source_code,
            evidence_tier=evidence.evidence_tier,
            title=evidence.title,
            organization=evidence.organization,
            url_or_identifier=evidence.url_or_identifier,
            publication_date=evidence.publication_date,
            accessed_at=evidence.accessed_at,
            relevant_section=evidence.relevant_section,
            limitations=evidence.limitations,
            review_status=evidence.review_status,
            is_synthetic_demo_only=(
                evidence.evidence_tier == RuleOrigin.SYNTHETIC_TEST_ONLY
            ),
            linked_rules=linked_rules,
        )
