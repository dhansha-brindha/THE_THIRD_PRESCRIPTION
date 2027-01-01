"""Helper builders for the 5 synthetic demonstration scenarios."""

from uuid import UUID

from app.fixtures.synthetic_catalogue import deterministic_synthetic_uuid
from app.schemas.common import MedicationStatus, PatientConsentStatus, SourceType
from app.schemas.patient import PatientContextRecord, PatientRecord
from app.schemas.source import PrescriptionSourceRecord

DEMO_OWNER_UUID = deterministic_synthetic_uuid("SYNTH-OWNER-001")
DEMO_ACTOR_UUID = deterministic_synthetic_uuid("SYNTH-ACTOR-001")


def create_synthetic_patient(
    suffix: str = "01",
    consent_status: PatientConsentStatus = PatientConsentStatus.SYNTHETIC_DEMO,
) -> PatientRecord:
    """Create a synthetic demo patient record."""
    return PatientRecord(
        id=deterministic_synthetic_uuid(f"SYNTH-PATIENT-{suffix}"),
        owner_user_id=DEMO_OWNER_UUID,
        display_label=f"Synthetic Patient Demo-{suffix}",
        consent_status=consent_status,
    )


def create_synthetic_context(
    patient_id: UUID,
    renal_status: str | None = None,
    age_years: int | None = None,
) -> PatientContextRecord:
    """Create minimal synthetic patient context."""
    return PatientContextRecord(
        id=deterministic_synthetic_uuid(f"SYNTH-CTX-{patient_id}"),
        patient_id=patient_id,
        age_years=age_years,
        renal_status=renal_status,
    )


def create_synthetic_source(
    patient_id: UUID,
    code: str,
    source_type: SourceType,
    source_label: str,
    original_text: str,
    prescriber_label: str | None = None,
) -> PrescriptionSourceRecord:
    """Create a synthetic prescription source record."""
    return PrescriptionSourceRecord(
        id=deterministic_synthetic_uuid(f"SYNTH-SOURCE-{code}"),
        patient_id=patient_id,
        source_type=source_type,
        source_label=source_label,
        prescriber_label=prescriber_label,
        original_text=original_text,
    )


SCENARIO_DEFAULTS = {
    "source_a_brand": "SynthBrand Alpha",
    "source_b_brand": "SynthBrand Beta",
    "source_c_brand": "SynthOTC Relief",
    "combo_brand": "SynthCombo Dual",
    "ambiguous_brand": "SynthAmbiguous Plus",
    "default_status": MedicationStatus.ACTIVE,
}
