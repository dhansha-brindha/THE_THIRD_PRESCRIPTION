"""Shared Pydantic v2 base models, canonical enums, and response envelopes."""

from datetime import datetime
from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field

INFORMATIONAL_DISCLAIMER = (
    "Informational prototype only. Not a medical device or clinical decision system. "
    "Does not diagnose, prescribe, recommend medication changes, or replace "
    "qualified clinical judgment."
)


class StrictBaseModel(BaseModel):
    """Base schema rejecting unexpected fields across API and extraction contracts."""

    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class SourceType(StrEnum):
    IMAGE = "image"
    PDF = "pdf"
    TYPED_TEXT = "typed_text"
    PATIENT_REPORTED = "patient_reported"


class ExtractionStatus(StrEnum):
    PENDING = "pending"
    EXTRACTED = "extracted"
    NEEDS_CONFIRMATION = "needs_confirmation"
    UNREADABLE = "unreadable"
    FAILED = "failed"


class MedicationStatus(StrEnum):
    ACTIVE = "active"
    DISCONTINUED = "discontinued"
    HISTORICAL = "historical"
    LEFTOVER = "leftover"
    OTC = "otc"
    UNCERTAIN = "uncertain"


class NormalizationStatus(StrEnum):
    VERIFIED = "verified"
    UNVERIFIED = "unverified"
    AMBIGUOUS = "ambiguous"


class PatientConsentStatus(StrEnum):
    SYNTHETIC_DEMO = "synthetic_demo"
    PENDING = "pending"
    GRANTED = "granted"
    WITHDRAWN = "withdrawn"


class ConsentAction(StrEnum):
    GRANT = "grant"
    REVOKE = "revoke"


class ClinicianConsentStatus(StrEnum):
    PENDING = "pending"
    GRANTED = "granted"
    REVOKED = "revoked"
    EXPIRED = "expired"


class GranteeRole(StrEnum):
    CLINICIAN = "clinician"
    CAREGIVER = "caregiver"


class ConsentScope(StrEnum):
    READ_ONLY = "read_only"
    CONFIRM_AND_REVIEW = "confirm_and_review"


class ConfirmedByRole(StrEnum):
    PATIENT = "patient"
    CAREGIVER = "caregiver"
    CLINICIAN = "clinician"
    DEMO_REVIEWER = "demo_reviewer"


class RuleOrigin(StrEnum):
    REVIEWED_CLINICAL = "reviewed_clinical"
    SYNTHETIC_TEST_ONLY = "synthetic_test_only"


class RuleMode(StrEnum):
    REVIEWED_CLINICAL_ONLY = "reviewed_clinical_only"
    SYNTHETIC_DEMO_ONLY = "synthetic_demo_only"


class AnalysisStatus(StrEnum):
    COMPLETED = "completed"
    INSUFFICIENT_INFORMATION = "insufficient_information"
    NEEDS_CONFIRMATION = "needs_confirmation"
    FAILED = "failed"


class FindingStatus(StrEnum):
    POTENTIAL_CONCERN = "potential_concern"
    NO_CONFIGURED_RULE_TRIGGERED = "no_configured_rule_triggered"
    INSUFFICIENT_INFORMATION = "insufficient_information"
    NEEDS_CONFIRMATION = "needs_confirmation"


class ErrorDetail(StrictBaseModel):
    field: str | None = None
    issue: str
    error_type: str = "validation_error"


class ErrorBody(StrictBaseModel):
    code: str
    message: str
    details: list[ErrorDetail] = Field(default_factory=list)


class ErrorResponse(StrictBaseModel):
    error: ErrorBody


class HealthResponse(StrictBaseModel):
    status: str
    app_name: str
    app_version: str
    engine_version: str
    environment: str
    informational_only: bool = True
    disclaimer: str
    timestamp: datetime


class ApiV1StatusResponse(StrictBaseModel):
    api_version: str = "v1"
    status: str = "ready"
    mounted_routers: list[str]
    informational_only: bool = True
