"""Consent governance service enforcing append-only auditability and isolation."""

from datetime import UTC, datetime
from uuid import UUID, uuid4

from app.core.errors import AuthorizationError, NotFoundError, ValidationAppError
from app.repositories.base import PatientRepositoryProtocol
from app.schemas.common import (
    ClinicianConsentStatus,
    ConsentAction,
    ConsentScope,
    GranteeRole,
    PatientConsentStatus,
)
from app.schemas.patient import (
    ClinicianConsentEvent,
    EffectiveConsentGrant,
    PatientRecord,
)


def _scope_satisfies(granted: ConsentScope, required: ConsentScope) -> bool:
    if required == ConsentScope.READ_ONLY:
        return granted in (ConsentScope.READ_ONLY, ConsentScope.CONFIRM_AND_REVIEW)
    return granted == ConsentScope.CONFIRM_AND_REVIEW


class ConsentService:
    """Manage append-only clinician consents and patient-level access checks."""

    def __init__(self, patient_repo: PatientRepositoryProtocol) -> None:
        self._patient_repo = patient_repo

    def _latest_events_by_chain(
        self, patient_id: UUID
    ) -> dict[UUID, ClinicianConsentEvent]:
        chains: dict[UUID, ClinicianConsentEvent] = {}
        for event in self._patient_repo.list_consent_events(patient_id):
            chains[event.consent_chain_id] = event
        return chains

    def list_effective_grants(self, patient_id: UUID) -> list[EffectiveConsentGrant]:
        """Compute current effective status per consent chain without mutating history."""
        now = datetime.now(UTC)
        patient = self._patient_repo.get_patient(patient_id)
        withdrawn = (
            patient is not None
            and patient.consent_status == PatientConsentStatus.WITHDRAWN
        )

        # Preserve earliest grant timestamp per chain for reporting.
        first_granted_at: dict[UUID, datetime] = {}
        for ev in self._patient_repo.list_consent_events(patient_id):
            if ev.consent_chain_id not in first_granted_at:
                first_granted_at[ev.consent_chain_id] = ev.created_at

        effective: list[EffectiveConsentGrant] = []
        for chain_id, latest in self._latest_events_by_chain(patient_id).items():
            status = latest.status
            if withdrawn or latest.event_action == ConsentAction.REVOKE:
                status = ClinicianConsentStatus.REVOKED
            elif latest.expires_at is not None and latest.expires_at <= now:
                status = ClinicianConsentStatus.EXPIRED

            effective.append(
                EffectiveConsentGrant(
                    consent_chain_id=chain_id,
                    grantee_user_id=latest.grantee_user_id,
                    grantee_role=latest.grantee_role,
                    consent_scope=latest.consent_scope,
                    effective_status=status,
                    expires_at=latest.expires_at,
                    granted_at=first_granted_at.get(chain_id, latest.created_at),
                )
            )
        return effective

    def require_patient_owner(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> PatientRecord:
        """Ensure patient exists and caller is the verified owner."""
        patient = self._patient_repo.get_patient(patient_id)
        if patient is None:
            raise NotFoundError(f"Patient {patient_id} was not found.")
        if patient.owner_user_id != actor_user_id:
            raise AuthorizationError(
                message="Only the patient record owner can perform this action.",
                code="OWNER_REQUIRED",
            )
        return patient

    def require_patient_access(
        self,
        patient_id: UUID,
        actor_user_id: UUID,
        required_scope: ConsentScope = ConsentScope.READ_ONLY,
        allow_withdrawn_read: bool = False,
    ) -> PatientRecord:
        """Verify ownership or active non-revoked/non-expired clinician consent."""
        patient = self._patient_repo.get_patient(patient_id)
        if patient is None:
            raise NotFoundError(f"Patient {patient_id} was not found.")

        is_owner = patient.owner_user_id == actor_user_id
        if patient.consent_status == PatientConsentStatus.WITHDRAWN:
            if is_owner and allow_withdrawn_read:
                return patient
            raise AuthorizationError(
                message=(
                    "Patient consent has been withdrawn; access and processing are blocked."
                ),
                code="CONSENT_WITHDRAWN",
            )

        if is_owner:
            return patient

        now = datetime.now(UTC)
        for latest in self._latest_events_by_chain(patient_id).values():
            if latest.grantee_user_id != actor_user_id:
                continue
            if latest.event_action != ConsentAction.GRANT:
                continue
            if latest.status != ClinicianConsentStatus.GRANTED:
                continue
            if latest.expires_at is not None and latest.expires_at <= now:
                continue
            if _scope_satisfies(latest.consent_scope, required_scope):
                return patient

        raise AuthorizationError(
            message="You are not authorized to access this patient record.",
            code="CONSENT_REQUIRED",
        )

    def has_active_read_access(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> bool:
        """Boolean check used for listing accessible patient records."""
        try:
            self.require_patient_access(
                patient_id=patient_id,
                actor_user_id=actor_user_id,
                required_scope=ConsentScope.READ_ONLY,
                allow_withdrawn_read=True,
            )
            return True
        except (AuthorizationError, NotFoundError):
            return False

    def grant_consent(
        self,
        patient_id: UUID,
        actor_user_id: UUID,
        grantee_user_id: UUID,
        grantee_role: GranteeRole,
        consent_scope: ConsentScope,
        expires_at: datetime | None = None,
        reason: str | None = None,
    ) -> ClinicianConsentEvent:
        """Append a new grant event for a clinician or caregiver."""
        patient = self.require_patient_owner(patient_id, actor_user_id)
        if patient.consent_status == PatientConsentStatus.WITHDRAWN:
            raise AuthorizationError(
                message="Cannot grant consent while patient-level consent is withdrawn.",
                code="CONSENT_WITHDRAWN",
            )
        if grantee_user_id == actor_user_id:
            raise ValidationAppError(
                message="Grantee must be a different user from the patient owner.",
                code="INVALID_GRANTEE",
            )
        now = datetime.now(UTC)
        normalized_expiry: datetime | None = None
        if expires_at is not None:
            if expires_at.tzinfo is None or expires_at.utcoffset() is None:
                raise ValidationAppError(
                    message="expires_at must be timezone-aware.",
                    code="INVALID_EXPIRATION",
                )
            normalized_expiry = expires_at.astimezone(UTC)
            if normalized_expiry <= now:
                raise ValidationAppError(
                    message="Consent expiration timestamp must be in the future.",
                    code="INVALID_EXPIRATION",
                )

        event = ClinicianConsentEvent(
            id=uuid4(),
            consent_chain_id=uuid4(),
            supersedes_consent_id=None,
            patient_id=patient.id,
            grantee_user_id=grantee_user_id,
            granted_by_user_id=actor_user_id,
            grantee_role=grantee_role,
            consent_scope=consent_scope,
            event_action=ConsentAction.GRANT,
            status=ClinicianConsentStatus.GRANTED,
            expires_at=normalized_expiry,
            reason=reason,
            created_at=now,
        )
        return self._patient_repo.append_consent_event(event)

    def revoke_consent(
        self,
        patient_id: UUID,
        consent_chain_id: UUID,
        actor_user_id: UUID,
        reason: str | None = None,
    ) -> ClinicianConsentEvent:
        """Append an immutable revocation event to an existing consent chain."""
        self.require_patient_owner(patient_id, actor_user_id)
        chains = self._latest_events_by_chain(patient_id)
        latest = chains.get(consent_chain_id)
        if latest is None:
            raise NotFoundError(
                f"Consent chain {consent_chain_id} was not found for patient {patient_id}."
            )
        if latest.event_action == ConsentAction.REVOKE:
            raise ValidationAppError(
                message="This consent grant has already been revoked.",
                code="ALREADY_REVOKED",
            )

        now = datetime.now(UTC)
        revocation = ClinicianConsentEvent(
            id=uuid4(),
            consent_chain_id=consent_chain_id,
            supersedes_consent_id=latest.id,
            patient_id=patient_id,
            grantee_user_id=latest.grantee_user_id,
            granted_by_user_id=actor_user_id,
            grantee_role=latest.grantee_role,
            consent_scope=latest.consent_scope,
            event_action=ConsentAction.REVOKE,
            status=ClinicianConsentStatus.REVOKED,
            expires_at=latest.expires_at,
            revoked_at=now,
            reason=reason,
            created_at=now,
        )
        return self._patient_repo.append_consent_event(revocation)

    def list_consent_history(
        self, patient_id: UUID, actor_user_id: UUID
    ) -> tuple[PatientRecord, list[EffectiveConsentGrant], list[ClinicianConsentEvent]]:
        """List append-only consent history for owner or currently active grantee."""
        patient = self.require_patient_access(
            patient_id=patient_id,
            actor_user_id=actor_user_id,
            required_scope=ConsentScope.READ_ONLY,
            allow_withdrawn_read=True,
        )

        history = self._patient_repo.list_consent_events(patient_id)
        is_owner = patient.owner_user_id == actor_user_id
        if not is_owner:
            # Active clinicians see only their own active consent chain without private owner notes.
            active_chain_ids = {
                grant.consent_chain_id
                for grant in self.list_effective_grants(patient_id)
                if grant.grantee_user_id == actor_user_id
                and grant.effective_status == ClinicianConsentStatus.GRANTED
            }
            history = [
                ev.model_copy(update={"reason": None})
                for ev in history
                if ev.consent_chain_id in active_chain_ids
            ]
            effective = [
                grant
                for grant in self.list_effective_grants(patient_id)
                if grant.consent_chain_id in active_chain_ids
            ]
        else:
            effective = self.list_effective_grants(patient_id)

        return patient, effective, history
