"""Patient, context, and consent domain schemas."""

from datetime import UTC, datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import (
    ClinicianConsentStatus,
    ConsentAction,
    ConsentScope,
    GranteeRole,
    PatientConsentStatus,
    StrictBaseModel,
)


class PatientRecord(StrictBaseModel):
    """Minimal, consent-aware patient record."""

    id: UUID
    owner_user_id: UUID
    display_label: str
    consent_status: PatientConsentStatus = PatientConsentStatus.SYNTHETIC_DEMO
    consent_recorded_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
    consent_withdrawn_at: datetime | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class PatientContextRecord(StrictBaseModel):
    """Minimal structured patient context required by context-dependent rules."""

    id: UUID
    patient_id: UUID
    age_years: int | None = Field(default=None, ge=0, le=130)
    renal_status: str | None = None
    hepatic_status: str | None = None
    pregnancy_status: str | None = None
    context_attributes: dict[str, object] = Field(default_factory=dict)
    updated_at: datetime = Field(default_factory=lambda: datetime.now(UTC))


class ClinicianConsentEvent(StrictBaseModel):
    """Append-only clinician/caregiver consent grant or revocation record."""

    id: UUID
    consent_chain_id: UUID
    supersedes_consent_id: UUID | None = None
    patient_id: UUID
    grantee_user_id: UUID
    granted_by_user_id: UUID
    grantee_role: GranteeRole
    consent_scope: ConsentScope
    event_action: ConsentAction
    status: ClinicianConsentStatus
    expires_at: datetime | None = None
    revoked_at: datetime | None = None
    reason: str | None = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(UTC))
