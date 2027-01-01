"""FastAPI dependency providers for authentication, stores, and services."""

from typing import Annotated

from fastapi import Depends, Header, Request

from app.core.config import Settings
from app.core.security import (
    AuthenticatedUser,
    parse_bearer_token,
    resolve_user_from_bearer_token,
)
from app.repositories.memory_store import InMemoryStore
from app.safety.rule_registry import RuleRegistry
from app.services.analysis_service import AnalysisService
from app.services.consent_service import ConsentService
from app.services.evidence_service import EvidenceService
from app.services.extraction_service import ExtractionService
from app.services.normalization_service import NormalizationService
from app.services.patient_service import PatientService
from app.services.report_service import ReportService
from app.services.stack_service import StackService


def get_app_settings(request: Request) -> Settings:
    return request.app.state.settings


def get_store(request: Request) -> InMemoryStore:
    return request.app.state.store


def get_current_user(
    settings: Annotated[Settings, Depends(get_app_settings)],
    authorization: Annotated[str | None, Header()] = None,
) -> AuthenticatedUser:
    """Derive verified user identity strictly from Authorization Bearer token."""
    token = parse_bearer_token(authorization)
    jwt_secret = (
        settings.SUPABASE_JWT_SECRET.get_secret_value()
        if settings.SUPABASE_JWT_SECRET
        else None
    )
    allow_dev_tokens = (
        settings.USE_IN_MEMORY_STORE and settings.APP_ENV in ("development", "test")
    )
    return resolve_user_from_bearer_token(
        token=token,
        jwt_secret=jwt_secret,
        allow_dev_tokens=allow_dev_tokens,
        expected_issuer=settings.resolved_jwt_issuer(),
        expected_audience=settings.SUPABASE_JWT_AUDIENCE,
    )


def get_consent_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> ConsentService:
    return ConsentService(store.patients)


def get_patient_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
) -> PatientService:
    return PatientService(
        patient_repo=store.patients,
        source_repo=store.sources,
        medication_repo=store.medications,
        stack_repo=store.stacks,
        analysis_repo=store.analyses,
        consent_service=consent_service,
    )


def get_extraction_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
) -> ExtractionService:
    return ExtractionService(
        source_repo=store.sources,
        medication_repo=store.medications,
        consent_service=consent_service,
    )


def get_normalization_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> NormalizationService:
    return NormalizationService(store.medications)


def get_stack_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> StackService:
    return StackService(
        source_repo=store.sources,
        medication_repo=store.medications,
        stack_repo=store.stacks,
    )


def get_analysis_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
    settings: Annotated[Settings, Depends(get_app_settings)],
) -> AnalysisService:
    return AnalysisService(
        patient_repo=store.patients,
        stack_repo=store.stacks,
        analysis_repo=store.analyses,
        rule_registry=RuleRegistry(store.analyses),
        settings=settings,
    )


def get_evidence_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
) -> EvidenceService:
    return EvidenceService(store.analyses)


def get_report_service(
    store: Annotated[InMemoryStore, Depends(get_store)],
    consent_service: Annotated[ConsentService, Depends(get_consent_service)],
) -> ReportService:
    return ReportService(
        patient_repo=store.patients,
        analysis_repo=store.analyses,
        consent_service=consent_service,
    )
