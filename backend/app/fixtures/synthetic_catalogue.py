"""Approved synthetic medication reference catalogue, evidence, and test-only rules.

All identifiers, brand names, ingredient codes, and thresholds in this module
are strictly fictional placeholders for software verification and hackathon
demonstration. Never treat them as clinical guidance.
"""

from uuid import UUID, uuid5

from app.schemas.analysis import EvidenceSourceRecord, SafetyRuleRecord
from app.schemas.common import NormalizationStatus, RuleOrigin
from app.schemas.medication import CanonicalMedication, IngredientComponent

SYNTHETIC_NAMESPACE = UUID("7b2a9d10-4b88-4c5a-9e01-333000000001")
SYNTHETIC_CATALOGUE_SOURCE_ID = "SYNTH-CAT-v0.1"


def deterministic_synthetic_uuid(code: str) -> UUID:
    """Derive a stable deterministic UUIDv5 from a synthetic code."""
    return uuid5(SYNTHETIC_NAMESPACE, code)


def build_synthetic_catalogue() -> list[CanonicalMedication]:
    """Return the approved synthetic medication reference catalogue."""
    return [
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-ALPHA-500"),
            display_name="SynthBrand Alpha 500 mg Tablet",
            active_ingredient="SYNTH-ING-001",
            active_ingredients=["SYNTH-ING-001"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-001",
                    strength_value=500.0,
                    strength_unit="mg",
                )
            ],
            strength_value=500.0,
            strength_unit="mg",
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-ALPHA-250"),
            display_name="SynthBrand Alpha 250 mg Tablet",
            active_ingredient="SYNTH-ING-001",
            active_ingredients=["SYNTH-ING-001"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-001",
                    strength_value=250.0,
                    strength_unit="mg",
                )
            ],
            strength_value=250.0,
            strength_unit="mg",
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-BETA-250"),
            display_name="SynthBrand Beta 250 mg Capsule",
            active_ingredient="SYNTH-ING-002",
            active_ingredients=["SYNTH-ING-002"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-002",
                    strength_value=250.0,
                    strength_unit="mg",
                )
            ],
            strength_value=250.0,
            strength_unit="mg",
            dosage_form="capsule",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-GAMMA-100"),
            display_name="SynthBrand Gamma 100 mg Tablet",
            active_ingredient="SYNTH-ING-003",
            active_ingredients=["SYNTH-ING-003"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-003",
                    strength_value=100.0,
                    strength_unit="mg",
                )
            ],
            strength_value=100.0,
            strength_unit="mg",
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-OTC-RELIEF-500"),
            display_name="SynthOTC Relief 500 mg Caplet",
            active_ingredient="SYNTH-ING-001",
            active_ingredients=["SYNTH-ING-001"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-001",
                    strength_value=500.0,
                    strength_unit="mg",
                )
            ],
            strength_value=500.0,
            strength_unit="mg",
            dosage_form="caplet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-COMBO-DUAL"),
            display_name="SynthCombo Dual 325 mg / 10 mg Tablet",
            active_ingredient=None,
            active_ingredients=["SYNTH-ING-001", "SYNTH-ING-004"],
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
            strength_value=None,
            strength_unit=None,
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-AMBIGUOUS-A"),
            display_name="SynthAmbiguous Plus Formula A",
            active_ingredient="SYNTH-ING-005",
            active_ingredients=["SYNTH-ING-005"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-005",
                    strength_value=50.0,
                    strength_unit="mg",
                )
            ],
            strength_value=50.0,
            strength_unit="mg",
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
        CanonicalMedication(
            id=deterministic_synthetic_uuid("SYNTH-MED-AMBIGUOUS-B"),
            display_name="SynthAmbiguous Plus Formula B",
            active_ingredient="SYNTH-ING-006",
            active_ingredients=["SYNTH-ING-006"],
            ingredient_components=[
                IngredientComponent(
                    active_ingredient="SYNTH-ING-006",
                    strength_value=50.0,
                    strength_unit="mg",
                )
            ],
            strength_value=50.0,
            strength_unit="mg",
            dosage_form="tablet",
            route="oral",
            normalization_source_id=SYNTHETIC_CATALOGUE_SOURCE_ID,
            normalization_status=NormalizationStatus.VERIFIED,
        ),
    ]


SYNTHETIC_BRAND_ALIASES: dict[str, list[str]] = {
    "synthbrand alpha": ["SYNTH-MED-ALPHA-500", "SYNTH-MED-ALPHA-250"],
    "synthbrand alpha 500": ["SYNTH-MED-ALPHA-500"],
    "synthbrand alpha 250": ["SYNTH-MED-ALPHA-250"],
    "synthbrand beta": ["SYNTH-MED-BETA-250"],
    "synthbrand gamma": ["SYNTH-MED-GAMMA-100"],
    "synthotc relief": ["SYNTH-MED-OTC-RELIEF-500"],
    "synthcombo dual": ["SYNTH-MED-COMBO-DUAL"],
    "synthambiguous plus": ["SYNTH-MED-AMBIGUOUS-A", "SYNTH-MED-AMBIGUOUS-B"],
}


def build_synthetic_evidence() -> list[EvidenceSourceRecord]:
    """Return synthetic demonstration evidence records (test-only fixtures)."""
    return [
        EvidenceSourceRecord(
            id=deterministic_synthetic_uuid("SYNTH-EVD-001"),
            source_code="SYNTH-EVD-001",
            evidence_tier=RuleOrigin.SYNTHETIC_TEST_ONLY,
            title="Synthetic Duplicate Ingredient Test Reference",
            organization="Synthetic Test Fixture",
            url_or_identifier="FIXTURE-DUP-001",
            relevant_section="Section 1 (Placeholder duplicate rule)",
            limitations="Fictional demonstration fixture; not clinical guidance.",
            review_status="synthetic_fixture",
        ),
        EvidenceSourceRecord(
            id=deterministic_synthetic_uuid("SYNTH-EVD-002"),
            source_code="SYNTH-EVD-002",
            evidence_tier=RuleOrigin.SYNTHETIC_TEST_ONLY,
            title="Synthetic Cumulative Exposure Test Reference",
            organization="Synthetic Test Fixture",
            url_or_identifier="FIXTURE-CUM-001",
            relevant_section="Section 2 (Placeholder daily ceiling arithmetic)",
            limitations="Fictional placeholder threshold (1200 mg/24h for SYNTH-ING-001); not clinical guidance.",
            review_status="synthetic_fixture",
        ),
        EvidenceSourceRecord(
            id=deterministic_synthetic_uuid("SYNTH-EVD-003"),
            source_code="SYNTH-EVD-003",
            evidence_tier=RuleOrigin.SYNTHETIC_TEST_ONLY,
            title="Synthetic Multi-Agent Context Test Reference",
            organization="Synthetic Test Fixture",
            url_or_identifier="FIXTURE-MA-001",
            relevant_section="Section 3 (Context-prerequisite demonstration)",
            limitations="Fictional context-dependent fixture requiring renal_status; not clinical guidance.",
            review_status="synthetic_fixture",
        ),
        EvidenceSourceRecord(
            id=deterministic_synthetic_uuid("SYNTH-EVD-004"),
            source_code="SYNTH-EVD-004",
            evidence_tier=RuleOrigin.SYNTHETIC_TEST_ONLY,
            title="Synthetic Timing Conflict Test Reference",
            organization="Synthetic Test Fixture",
            url_or_identifier="FIXTURE-TIME-001",
            relevant_section="Section 4 (Schedule conflict demonstration)",
            limitations="Fictional schedule fixture; never guesses ambiguous timing; not clinical guidance.",
            review_status="synthetic_fixture",
        ),
    ]


def build_synthetic_rules() -> list[SafetyRuleRecord]:
    """Return synthetic_test_only deterministic demonstration rules."""
    evd1 = deterministic_synthetic_uuid("SYNTH-EVD-001")
    evd2 = deterministic_synthetic_uuid("SYNTH-EVD-002")
    evd3 = deterministic_synthetic_uuid("SYNTH-EVD-003")
    evd4 = deterministic_synthetic_uuid("SYNTH-EVD-004")

    return [
        SafetyRuleRecord(
            id=deterministic_synthetic_uuid("SYNTH-DUP-001:1.0.0"),
            rule_code="SYNTH-DUP-001",
            version="1.0.0",
            title="Synthetic Duplicate Active Ingredient Check (Test-Only)",
            category="duplicate_ingredient",
            rule_origin=RuleOrigin.SYNTHETIC_TEST_ONLY,
            logic_reference="safety.rules.duplicate_ingredient.evaluate",
            context_requirements=["verified_normalization", "active_or_otc_status"],
            limitations="Synthetic test-only rule; applies only to verified catalogue entries.",
            status="active",
            reviewed_at=None,
            evidence_ids=[evd1],
            supporting_sections={str(evd1): "Section 1 (Placeholder duplicate rule)"},
        ),
        SafetyRuleRecord(
            id=deterministic_synthetic_uuid("SYNTH-CUM-001:1.0.0"),
            rule_code="SYNTH-CUM-001",
            version="1.0.0",
            title="Synthetic Cumulative Daily Exposure Check (Test-Only)",
            category="cumulative_exposure",
            rule_origin=RuleOrigin.SYNTHETIC_TEST_ONLY,
            logic_reference="safety.rules.cumulative_exposure.evaluate",
            context_requirements=[
                "verified_normalization",
                "strength_value",
                "strength_unit",
                "dose_text",
                "frequency_text",
            ],
            limitations="Uses fictional placeholder threshold (1200 mg / 24h for SYNTH-ING-001); synthetic test only.",
            status="active",
            reviewed_at=None,
            evidence_ids=[evd2],
            supporting_sections={
                str(evd2): "Section 2 (Placeholder daily ceiling arithmetic)"
            },
        ),
        SafetyRuleRecord(
            id=deterministic_synthetic_uuid("SYNTH-MA-001:1.0.0"),
            rule_code="SYNTH-MA-001",
            version="1.0.0",
            title="Synthetic Multi-Agent Context-Dependent Check (Test-Only)",
            category="multi_agent",
            rule_origin=RuleOrigin.SYNTHETIC_TEST_ONLY,
            logic_reference="safety.rules.multi_agent.evaluate",
            context_requirements=["verified_normalization", "patient_context.renal_status"],
            limitations="Synthetic test-only rule requiring explicit renal_status context.",
            status="active",
            reviewed_at=None,
            evidence_ids=[evd3],
            supporting_sections={
                str(evd3): "Section 3 (Context-prerequisite demonstration)"
            },
        ),
        SafetyRuleRecord(
            id=deterministic_synthetic_uuid("SYNTH-TIME-001:1.0.0"),
            rule_code="SYNTH-TIME-001",
            version="1.0.0",
            title="Synthetic Administration Timing Conflict Check (Test-Only)",
            category="timing_conflict",
            rule_origin=RuleOrigin.SYNTHETIC_TEST_ONLY,
            logic_reference="safety.rules.timing_conflict.evaluate",
            context_requirements=["verified_normalization", "explicit_timing_schedule"],
            limitations="Synthetic test-only rule; refuses to guess ambiguous timing text.",
            status="active",
            reviewed_at=None,
            evidence_ids=[evd4],
            supporting_sections={
                str(evd4): "Section 4 (Schedule conflict demonstration)"
            },
        ),
    ]
