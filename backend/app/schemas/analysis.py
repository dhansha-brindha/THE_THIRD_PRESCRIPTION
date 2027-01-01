"""Deterministic safety analysis, rule registry, and evidence schemas."""

from datetime import UTC, date, datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    AnalysisStatus,
    FindingStatus,
    RuleMode,
    RuleOrigin,
    StrictBaseModel,
)
from app.schemas.stack import StackEntrySnapshot


class EvidenceSourceRecord(StrictBaseModel):
    """Evidence metadata supporting a deterministic rule."""

    id: UUID
    source_code: str
    evidence_tier: RuleOrigin
    title: str
    organization: str
    url_or_identifier: str
    publication_date: date | None = None
    accessed_at: datetime | None = None
    relevant_section: str
    limitations: str
    review_status: str  # unreviewed | reviewed | rejected | synthetic_fixture


class EvidenceReferenceSummary(StrictBaseModel):
    """Compact evidence reference attached to a risk finding."""

    evidence_id: UUID
    source_code: str
    evidence_tier: RuleOrigin
    title: str
    organization: str
    supporting_section: str
    review_status: str
    limitations: str


class SafetyRuleRecord(StrictBaseModel):
    """Versioned deterministic safety rule definition."""

    id: UUID
    rule_code: str
    version: str
    title: str
    category: str
    rule_origin: RuleOrigin
    logic_reference: str
    context_requirements: list[str] = Field(default_factory=list)
    limitations: str
    status: str  # draft | reviewed | active | retired
    reviewed_at: datetime | None = None
    evidence_ids: list[UUID] = Field(default_factory=list)
    supporting_sections: dict[str, str] = Field(default_factory=dict)


class CalculationDetails(StrictBaseModel):
    """Explicit inputs, units, time window, and arithmetic for a finding."""

    inputs: list[dict[str, object]] = Field(default_factory=list)
    units: str | None = None
    time_window: str | None = None
    calculated_total: float | None = None
    configured_threshold: float | None = None
    threshold_label: str | None = None
    notes: str | None = None


class RiskFindingRecord(StrictBaseModel):
    """Explainable, auditable finding produced by the deterministic engine."""

    id: UUID
    analysis_id: UUID
    rule_id: UUID | None = None
    rule_code: str | None = None
    rule_version: str | None = None
    rule_origin: RuleOrigin | None = None
    finding_code: str
    category: str
    severity_label: str | None = None
    status: FindingStatus
    contributing_item_ids: list[UUID] = Field(default_factory=list)
    calculation_details: CalculationDetails = Field(default_factory=CalculationDetails)
    context_requirements: list[str] = Field(default_factory=list)
    rule_limitations: str | None = None
    evidence_references: list[EvidenceReferenceSummary] = Field(default_factory=list)
    missing_context: list[str] = Field(default_factory=list)
    explanation: str
    limitations: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class AnalysisRunRecord(StrictBaseModel):
    """Immutable snapshot of a full-stack deterministic safety analysis run."""

    id: UUID
    patient_id: UUID
    stack_id: UUID
    previous_analysis_id: UUID | None = None
    trigger_source_id: UUID | None = None
    stack_snapshot: list[StackEntrySnapshot] = Field(default_factory=list)
    patient_context_snapshot: dict[str, object] = Field(default_factory=dict)
    engine_version: str
    rule_mode: RuleMode
    status: AnalysisStatus
    findings: list[RiskFindingRecord] = Field(default_factory=list)
    missing_context: list[str] = Field(default_factory=list)
    disclaimer: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
