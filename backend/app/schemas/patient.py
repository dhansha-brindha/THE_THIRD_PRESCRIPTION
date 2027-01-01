"""Patient, context, and consent domain and API schemas."""

from datetime import UTC, datetime
from uuid import UUID

from pydantic import Field, field_validator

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


class PatientCreateRequest(StrictBaseModel):
    """Request body for creating a minimal patient record."""

    display_label: str = Field(min_length=1, max_length=120)
    consent_status: PatientConsentStatus = PatientConsentStatus.SYNTHETIC_DEMO


class PatientResponse(StrictBaseModel):
    """Response body for newly created or listed patient records."""

    patient_id: UUID
    display_label: str
    consent_status: PatientConsentStatus
    consent_recorded_at: datetime
    consent_withdrawn_at: datetime | None = None
    created_at: datetime


class PatientSummaryResponse(PatientResponse):
    """Hydration summary for Dashboard reload and patient overview."""

    source_count: int = 0
    medication_count: int = 0
    status_counts: dict[str, int] = Field(default_factory=dict)
    needs_confirmation_count: int = 0
    latest_stack_id: UUID | None = None
    latest_analysis_id: UUID | None = None


class PatientListResponse(StrictBaseModel):
    patients: list[PatientSummaryResponse]


class PatientContextUpdateRequest(StrictBaseModel):
    """Request body to set or update minimal structured patient context."""

    age_years: int | None = Field(default=None, ge=0, le=130)
    renal_status: str | None = Field(default=None, max_length=64)
    hepatic_status: str | None = Field(default=None, max_length=64)
    pregnancy_status: str | None = Field(default=None, max_length=64)
    context_attributes: dict[str, object] = Field(default_factory=dict)


class PatientContextResponse(StrictBaseModel):
    patient_id: UUID
    age_years: int | None = None
    renal_status: str | None = None
    hepatic_status: str | None = None
    pregnancy_status: str | None = None
    context_attributes: dict[str, object] = Field(default_factory=dict)
    updated_at: datetime | None = None


class ConsentGrantRequest(StrictBaseModel):
    grantee_user_id: UUID
    grantee_role: GranteeRole
    consent_scope: ConsentScope
    expires_at: datetime | None = None
    reason: str | None = Field(default=None, max_length=300)

    @field_validator("expires_at")
    @classmethod
    def validate_timezone_aware_expiry(cls, value: datetime | None) -> datetime | None:
        """Require explicit timezone awareness and normalize expiry to UTC."""
        if value is None:
            return None
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError(
                "expires_at must be timezone-aware (include 'Z' or UTC offset)."
            )
        return value.astimezone(UTC)


class ConsentRevokeRequest(StrictBaseModel):
    reason: str | None = Field(default=None, max_length=300)


class ConsentEventResponse(StrictBaseModel):
    consent_id: UUID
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
    created_at: datetime


class EffectiveConsentGrant(StrictBaseModel):
    consent_chain_id: UUID
    grantee_user_id: UUID
    grantee_role: GranteeRole
    consent_scope: ConsentScope
    effective_status: ClinicianConsentStatus
    expires_at: datetime | None = None
    granted_at: datetime


class ConsentListResponse(StrictBaseModel):
    patient_id: UUID
    patient_consent_status: PatientConsentStatus
    effective_grants: list[EffectiveConsentGrant]
    history: list[ConsentEventResponse]
