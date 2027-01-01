"""Unit and scenario tests for the deterministic safety engine and governance."""

from uuid import uuid4

import pytest

from app.core.config import Settings
from app.core.errors import AuthorizationError, ValidationAppError
from app.fixtures.synthetic_catalogue import deterministic_synthetic_uuid
from app.fixtures.synthetic_scenarios import (
    DEMO_ACTOR_UUID,
    create_synthetic_context,
    create_synthetic_patient,
    create_synthetic_source,
)
from app.repositories.analysis_repository import InMemoryAnalysisRepository
from app.repositories.medication_repository import InMemoryMedicationRepository
from app.repositories.patient_repository import InMemoryPatientRepository
from app.repositories.source_repository import InMemorySourceRepository
from app.repositories.stack_repository import InMemoryStackRepository
from app.safety.engine import analyze_stack
from app.safety.rule_registry import RuleRegistry
from app.schemas.analysis import EvidenceSourceRecord, SafetyRuleRecord
from app.schemas.common import (
    AnalysisStatus,
    FindingStatus,
    MedicationStatus,
    NormalizationStatus,
    PatientConsentStatus,
    RuleMode,
    RuleOrigin,
    SourceType,
)
from app.schemas.medication import (
    ConfirmedFieldsInput,
    IngredientComponent,
    PrescriptionItemRecord,
)
from app.services.analysis_service import AnalysisService
from app.services.normalization_service import NormalizationService
from app.services.stack_service import StackService


def _build_harness(settings: Settings | None = None):
    patient_repo = InMemoryPatientRepository()
    source_repo = InMemorySourceRepository()
    med_repo = InMemoryMedicationRepository()
    stack_repo = InMemoryStackRepository()
    analysis_repo = InMemoryAnalysisRepository()
    registry = RuleRegistry(analysis_repo)
    norm_svc = NormalizationService(med_repo)
    stack_svc = StackService(source_repo, med_repo, stack_repo)
    analysis_svc = AnalysisService(
        patient_repo=patient_repo,
        stack_repo=stack_repo,
        analysis_repo=analysis_repo,
        rule_registry=registry,
        settings=settings or Settings(_env_file=None),
    )
    return (
        patient_repo,
        source_repo,
        med_repo,
        stack_repo,
        analysis_repo,
        registry,
        norm_svc,
        stack_svc,
        analysis_svc,
    )


def _add_confirmed_item(
    source_repo,
    med_repo,
    norm_svc,
    patient_id,
    code: str,
    source_type: SourceType,
    source_label: str,
    source_text: str,
    confirmed: ConfirmedFieldsInput,
):
    src = source_repo.save_source(
        create_synthetic_source(
            patient_id=patient_id,
            code=code,
            source_type=source_type,
            source_label=source_label,
            original_text=source_text,
        )
    )
    item = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src.id,
            patient_id=patient_id,
            source_text=source_text,
        )
    )
    saved_item, _ = norm_svc.confirm_and_normalize(
        prescription_item_id=item.id,
        confirmed_fields=confirmed,
        confirmed_by_role="demo_reviewer",
        actor_user_id=DEMO_ACTOR_UUID,
    )
    return src, saved_item


def test_scenario_1_third_prescription_alert_creates_immutable_snapshot() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        _,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("SCEN-1"))

    _src_a, item_a = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S1-A",
        SourceType.TYPED_TEXT,
        "Clinic A (Synthetic)",
        "SynthBrand Alpha 500 mg 1 tablet once daily",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=500.0,
            strength_unit="mg",
            strength_text="500 mg",
            dose_text="1 tablet",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )
    src_b, item_b = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S1-B",
        SourceType.TYPED_TEXT,
        "Clinic B (Synthetic)",
        "SynthBrand Beta 250 mg 1 capsule once daily",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Beta",
            strength_value=250.0,
            strength_unit="mg",
            strength_text="250 mg",
            dose_text="1 capsule",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )

    stack_ab = stack_svc.create_stack(
        patient_id=patient.id,
        prescription_item_ids=[item_a.id, item_b.id],
        stack_label="Stack A+B",
        trigger_source_id=src_b.id,
    )
    run_ab = analysis_svc.run_analysis(
        stack_id=stack_ab.id,
        rule_mode=RuleMode.SYNTHETIC_DEMO_ONLY,
        trigger_source_id=src_b.id,
    )
    assert run_ab.status == AnalysisStatus.COMPLETED
    assert len(run_ab.findings) == 1
    assert run_ab.findings[0].status == FindingStatus.NO_CONFIGURED_RULE_TRIGGERED
    assert "does not prove clinical safety" in run_ab.findings[0].explanation.lower()

    # Add Source C (OTC sharing SYNTH-ING-001) -> full-stack re-evaluation.
    src_c, item_c = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S1-C",
        SourceType.PATIENT_REPORTED,
        "OTC Label (Synthetic)",
        "SynthOTC Relief 500 mg 1 caplet twice daily",
        ConfirmedFieldsInput(
            brand_name="SynthOTC Relief",
            strength_value=500.0,
            strength_unit="mg",
            strength_text="500 mg",
            dose_text="1 caplet",
            frequency_text="twice daily",
            status=MedicationStatus.OTC,
        ),
    )
    stack_abc = stack_svc.create_stack(
        patient_id=patient.id,
        prescription_item_ids=[item_a.id, item_b.id, item_c.id],
        stack_label="Stack A+B+C",
        previous_stack_id=stack_ab.id,
        trigger_source_id=src_c.id,
    )
    run_abc = analysis_svc.run_analysis(
        stack_id=stack_abc.id,
        rule_mode=RuleMode.SYNTHETIC_DEMO_ONLY,
        previous_analysis_id=run_ab.id,
        trigger_source_id=src_c.id,
    )

    assert run_abc.id != run_ab.id
    assert run_abc.previous_analysis_id == run_ab.id
    # Prior snapshot must remain completely unchanged.
    persisted_ab = analysis_svc.get_analysis(run_ab.id)
    assert len(persisted_ab.stack_snapshot) == 2
    assert persisted_ab.findings[0].status == FindingStatus.NO_CONFIGURED_RULE_TRIGGERED

    dup_findings = [
        f for f in run_abc.findings if f.rule_code == "SYNTH-DUP-001"
    ]
    assert len(dup_findings) == 1
    assert dup_findings[0].status == FindingStatus.POTENTIAL_CONCERN
    assert dup_findings[0].rule_origin == RuleOrigin.SYNTHETIC_TEST_ONLY
    assert set(dup_findings[0].contributing_item_ids) == {item_a.id, item_c.id}
    assert dup_findings[0].evidence_references[0].source_code == "SYNTH-EVD-001"


def test_scenario_2_cumulative_exposure_with_combo_and_unit_conversion() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        _,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("SCEN-2"))

    # Entry 1: 0.5 g (500 mg) twice daily = 1000 mg/24h
    src1 = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "S2-1",
            SourceType.TYPED_TEXT,
            "Clinic A (Synthetic)",
            "SYNTH-ING-001 0.5 g twice daily",
        )
    )
    item1 = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src1.id,
            patient_id=patient.id,
            medication_id=deterministic_synthetic_uuid("SYNTH-MED-ALPHA-500"),
            source_text="SYNTH-ING-001 0.5 g twice daily",
            brand_name="SynthBrand Alpha",
            active_ingredient_extracted="SYNTH-ING-001",
            strength_value=0.5,
            strength_unit="g",
            dose_text="1 tablet",
            frequency_text="twice daily",
            status=MedicationStatus.ACTIVE,
            normalization_status=NormalizationStatus.VERIFIED,
            needs_confirmation=False,
        )
    )

    # Entry 2: Combination product contributing 325 mg SYNTH-ING-001 once daily = 325 mg/24h
    _, item2 = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S2-2",
        SourceType.PATIENT_REPORTED,
        "OTC Combo (Synthetic)",
        "SynthCombo Dual 1 tablet once daily",
        ConfirmedFieldsInput(
            brand_name="SynthCombo Dual",
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-001",
                    strength_value=325.0,
                    strength_unit="mg",
                ),
                IngredientComponent(
                    active_ingredient="SYNTH-ING-004",
                    strength_value=10.0,
                    strength_unit="mg",
                ),
            ],
            dose_text="1 tablet",
            frequency_text="once daily",
            status=MedicationStatus.OTC,
        ),
    )

    # Entry 3: Historical entry sharing SYNTH-ING-001 must NOT be counted as active exposure!
    _, item_hist = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S2-HIST",
        SourceType.TYPED_TEXT,
        "Prior Clinic (Synthetic)",
        "SynthBrand Alpha 500 mg discontinued",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=500.0,
            strength_unit="mg",
            dose_text="1 tablet",
            frequency_text="twice daily",
            status=MedicationStatus.DISCONTINUED,
        ),
    )

    stack = stack_svc.create_stack(
        patient.id, [item1.id, item2.id, item_hist.id]
    )
    run = analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)

    # Entry 1 preserves explicit 0.5 g (converted via unit_factor_to_mg=1000.0 -> 500 mg * 2 = 1000 mg)
    # Entry 2 contributes 325 mg * 1 = 325 mg -> total = 1325 mg/24h (> 1200 mg fictional ceiling)
    cum_findings = [f for f in run.findings if f.rule_code == "SYNTH-CUM-001"]
    assert len(cum_findings) == 1
    cum = cum_findings[0]
    assert cum.status == FindingStatus.POTENTIAL_CONCERN
    assert cum.calculation_details.inputs[0]["unit_factor_to_mg"] == 1000.0
    assert cum.calculation_details.calculated_total == 1325.0
    assert cum.calculation_details.configured_threshold == 1200.0
    assert cum.calculation_details.threshold_label == "FICTIONAL_TEST_ONLY_THRESHOLD"
    assert item_hist.id not in cum.contributing_item_ids


def test_scenario_3_missing_frequency_produces_insufficient_information() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        _,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("SCEN-3"))
    _, item = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S3-1",
        SourceType.TYPED_TEXT,
        "Clinic A (Synthetic)",
        "SynthBrand Alpha 500 mg take 1 tablet",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Alpha",
            strength_value=500.0,
            strength_unit="mg",
            dose_text="1 tablet",
            frequency_text=None,  # Missing frequency
            status=MedicationStatus.ACTIVE,
        ),
    )

    stack = stack_svc.create_stack(patient.id, [item.id])
    run = analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)

    assert run.status == AnalysisStatus.INSUFFICIENT_INFORMATION
    cum = [f for f in run.findings if f.rule_code == "SYNTH-CUM-001"]
    assert len(cum) == 1
    assert cum[0].status == FindingStatus.INSUFFICIENT_INFORMATION
    assert any("frequency_text" in m for m in cum[0].missing_context)


def test_scenario_4_multi_agent_rule_checks_patient_context_prerequisites() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        _,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("SCEN-4"))
    _, item_beta = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S4-B",
        SourceType.TYPED_TEXT,
        "Clinic A",
        "SynthBrand Beta 250 mg",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Beta",
            strength_value=250.0,
            strength_unit="mg",
            dose_text="1 capsule",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )
    _, item_gamma = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S4-G",
        SourceType.TYPED_TEXT,
        "Clinic B",
        "SynthBrand Gamma 100 mg",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Gamma",
            strength_value=100.0,
            strength_unit="mg",
            dose_text="1 tablet",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )
    stack = stack_svc.create_stack(patient.id, [item_beta.id, item_gamma.id])

    # Missing renal_status -> insufficient_information (never claims safe/unsafe)
    run_missing = analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)
    assert run_missing.status == AnalysisStatus.INSUFFICIENT_INFORMATION
    ma_missing = [f for f in run_missing.findings if f.rule_code == "SYNTH-MA-001"]
    assert len(ma_missing) == 1
    assert ma_missing[0].status == FindingStatus.INSUFFICIENT_INFORMATION
    assert ma_missing[0].missing_context == ["patient_context.renal_status"]

    # Provide renal_status="impaired" -> triggers potential_concern
    patient_repo.save_context(
        create_synthetic_context(patient.id, renal_status="impaired")
    )
    run_impaired = analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)
    ma_impaired = [f for f in run_impaired.findings if f.rule_code == "SYNTH-MA-001"]
    assert len(ma_impaired) == 1
    assert ma_impaired[0].status == FindingStatus.POTENTIAL_CONCERN


def test_scenario_5_ambiguous_timing_is_never_guessed() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        _,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("SCEN-5"))
    _, item = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        patient.id,
        "S5-1",
        SourceType.TYPED_TEXT,
        "Clinic A",
        "SynthBrand Beta 250 mg take around meals",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Beta",
            strength_value=250.0,
            strength_unit="mg",
            dose_text="1 capsule",
            frequency_text="once daily",
            timing_text="around meals",
            status=MedicationStatus.ACTIVE,
        ),
    )
    stack = stack_svc.create_stack(patient.id, [item.id])
    run = analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)

    time_findings = [f for f in run.findings if f.rule_code == "SYNTH-TIME-001"]
    assert len(time_findings) == 1
    assert time_findings[0].status == FindingStatus.NEEDS_CONFIRMATION
    assert time_findings[0].calculation_details.inputs[0]["original_timing_text"] == "around meals"


def test_unverified_duplicate_cannot_trigger_and_rules_are_deterministic() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        _,
        registry,
        _,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    patient = patient_repo.save_patient(create_synthetic_patient("DET-01"))
    src1 = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "D-1",
            SourceType.TYPED_TEXT,
            "Clinic A",
            "SynthAmbiguous Plus",
        )
    )
    src2 = source_repo.save_source(
        create_synthetic_source(
            patient.id,
            "D-2",
            SourceType.TYPED_TEXT,
            "Clinic B",
            "SynthAmbiguous Plus",
        )
    )
    i1 = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src1.id,
            patient_id=patient.id,
            source_text="SynthAmbiguous Plus",
            brand_name="SynthAmbiguous Plus",
            status=MedicationStatus.ACTIVE,
            normalization_status=NormalizationStatus.AMBIGUOUS,
            needs_confirmation=True,
        )
    )
    i2 = med_repo.save_item(
        PrescriptionItemRecord(
            id=uuid4(),
            source_id=src2.id,
            patient_id=patient.id,
            source_text="SynthAmbiguous Plus",
            brand_name="SynthAmbiguous Plus",
            status=MedicationStatus.ACTIVE,
            normalization_status=NormalizationStatus.AMBIGUOUS,
            needs_confirmation=True,
        )
    )
    stack = stack_svc.create_stack(patient.id, [i1.id, i2.id])
    run1 = analyze_stack(
        stack, {}, registry, RuleMode.SYNTHETIC_DEMO_ONLY, "0.1.0"
    )
    run2 = analyze_stack(
        stack, {}, registry, RuleMode.SYNTHETIC_DEMO_ONLY, "0.1.0"
    )

    assert run1.status == run2.status == AnalysisStatus.INSUFFICIENT_INFORMATION
    assert [f.finding_code for f in run1.findings] == [
        f.finding_code for f in run2.findings
    ]
    assert not any(f.rule_code == "SYNTH-DUP-001" for f in run1.findings)
    # Never recommend starting, stopping, or changing medication.
    for f in run1.findings:
        lower = f.explanation.lower()
        assert "stop taking" not in lower
        assert "start taking" not in lower
        assert "increase dose" not in lower

    # Unused analysis_svc still works deterministically too
    assert analysis_svc.list_analyses(patient.id) == []


def test_governance_blocks_synthetic_mode_on_real_patients_and_unreviewed_clinical_rules() -> None:
    (
        patient_repo,
        source_repo,
        med_repo,
        _,
        analysis_repo,
        registry,
        norm_svc,
        stack_svc,
        analysis_svc,
    ) = _build_harness()

    real_patient = patient_repo.save_patient(
        create_synthetic_patient("REAL-CONSENT", consent_status=PatientConsentStatus.GRANTED)
    )
    _, item = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        real_patient.id,
        "R-1",
        SourceType.TYPED_TEXT,
        "Clinic A",
        "SynthBrand Beta 250 mg",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Beta",
            strength_value=250.0,
            strength_unit="mg",
            dose_text="1 capsule",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )
    stack = stack_svc.create_stack(real_patient.id, [item.id])

    with pytest.raises(AuthorizationError) as exc_info:
        analysis_svc.run_analysis(stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)
    assert exc_info.value.code == "SYNTHETIC_MODE_DISALLOWED"

    # Also verify production settings block synthetic_demo_only even on synthetic patient
    prod_settings = Settings(
        _env_file=None,
        APP_ENV="production",
        ALLOW_SYNTHETIC_DEMO_RULES=False,
    )
    prod_analysis_svc = AnalysisService(
        patient_repo=patient_repo,
        stack_repo=stack_svc._stack_repo,
        analysis_repo=analysis_repo,
        rule_registry=registry,
        settings=prod_settings,
    )
    synth_patient = patient_repo.save_patient(create_synthetic_patient("SYNTH-PROD"))
    _, synth_item = _add_confirmed_item(
        source_repo,
        med_repo,
        norm_svc,
        synth_patient.id,
        "SP-1",
        SourceType.TYPED_TEXT,
        "Clinic A",
        "SynthBrand Beta 250 mg",
        ConfirmedFieldsInput(
            brand_name="SynthBrand Beta",
            strength_value=250.0,
            strength_unit="mg",
            dose_text="1 capsule",
            frequency_text="once daily",
            status=MedicationStatus.ACTIVE,
        ),
    )
    synth_stack = stack_svc.create_stack(synth_patient.id, [synth_item.id])
    with pytest.raises(AuthorizationError):
        prod_analysis_svc.run_analysis(synth_stack.id, RuleMode.SYNTHETIC_DEMO_ONLY)

    # Verify unreviewed clinical rule is rejected by RuleRegistry
    unreviewed_evd = EvidenceSourceRecord(
        id=uuid4(),
        source_code="EVD-001",
        evidence_tier=RuleOrigin.REVIEWED_CLINICAL,
        title="Unreviewed clinical draft",
        organization="Draft",
        url_or_identifier="DRAFT-001",
        relevant_section="N/A",
        limitations="Unreviewed",
        review_status="unreviewed",
    )
    analysis_repo.save_evidence(unreviewed_evd)
    unreviewed_rule = SafetyRuleRecord(
        id=uuid4(),
        rule_code="CLIN-DRAFT-001",
        version="0.1.0",
        title="Unreviewed Clinical Rule",
        category="duplicate_ingredient",
        rule_origin=RuleOrigin.REVIEWED_CLINICAL,
        logic_reference="safety.rules.duplicate_ingredient.evaluate",
        limitations="Unreviewed",
        status="active",
        reviewed_at=None,
        evidence_ids=[unreviewed_evd.id],
    )
    analysis_repo.save_rule(unreviewed_rule)
    with pytest.raises(ValidationAppError):
        registry.get_eligible_rules(RuleMode.REVIEWED_CLINICAL_ONLY)
