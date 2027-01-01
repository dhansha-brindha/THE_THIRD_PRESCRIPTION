"""In-memory repository for immutable analysis runs, rules, and evidence."""

from uuid import UUID

from app.core.errors import AppError
from app.fixtures.synthetic_catalogue import (
    build_synthetic_evidence,
    build_synthetic_rules,
)
from app.schemas.analysis import (
    AnalysisRunRecord,
    EvidenceSourceRecord,
    SafetyRuleRecord,
)


class InMemoryAnalysisRepository:
    """In-memory implementation of AnalysisRepositoryProtocol."""

    def __init__(self, preload_synthetic_rules: bool = True) -> None:
        self._analyses: dict[UUID, AnalysisRunRecord] = {}
        self._rules: dict[UUID, SafetyRuleRecord] = {}
        self._evidence: dict[UUID, EvidenceSourceRecord] = {}
        if preload_synthetic_rules:
            for ev in build_synthetic_evidence():
                self._evidence[ev.id] = ev.model_copy(deep=True)
            for rule in build_synthetic_rules():
                self._rules[rule.id] = rule.model_copy(deep=True)

    def save_analysis(self, run: AnalysisRunRecord) -> AnalysisRunRecord:
        if run.id in self._analyses:
            raise AppError(
                code="IMMUTABLE_SNAPSHOT",
                message="Analysis snapshots are immutable and cannot be overwritten.",
                status_code=409,
            )
        stored = run.model_copy(deep=True)
        self._analyses[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_analysis(self, analysis_id: UUID) -> AnalysisRunRecord | None:
        found = self._analyses.get(analysis_id)
        return found.model_copy(deep=True) if found else None

    def list_analyses_for_patient(
        self, patient_id: UUID
    ) -> list[AnalysisRunRecord]:
        runs = [
            run.model_copy(deep=True)
            for run in self._analyses.values()
            if run.patient_id == patient_id
        ]
        return sorted(runs, key=lambda r: r.created_at)

    def save_rule(self, rule: SafetyRuleRecord) -> SafetyRuleRecord:
        stored = rule.model_copy(deep=True)
        self._rules[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_rule(self, rule_id: UUID) -> SafetyRuleRecord | None:
        found = self._rules.get(rule_id)
        return found.model_copy(deep=True) if found else None

    def list_rules(self) -> list[SafetyRuleRecord]:
        return sorted(
            [rule.model_copy(deep=True) for rule in self._rules.values()],
            key=lambda r: (r.rule_code, r.version),
        )

    def save_evidence(
        self, evidence: EvidenceSourceRecord
    ) -> EvidenceSourceRecord:
        stored = evidence.model_copy(deep=True)
        self._evidence[stored.id] = stored
        return stored.model_copy(deep=True)

    def get_evidence(self, evidence_id: UUID) -> EvidenceSourceRecord | None:
        found = self._evidence.get(evidence_id)
        return found.model_copy(deep=True) if found else None

    def get_evidence_by_code(
        self, source_code: str
    ) -> EvidenceSourceRecord | None:
        for ev in self._evidence.values():
            if ev.source_code == source_code:
                return ev.model_copy(deep=True)
        return None

    def list_evidence(self) -> list[EvidenceSourceRecord]:
        return [ev.model_copy(deep=True) for ev in self._evidence.values()]
