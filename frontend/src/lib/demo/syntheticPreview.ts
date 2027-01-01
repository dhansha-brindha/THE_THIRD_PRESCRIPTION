import type {
  AnalysisDetailResponse,
  AnalysisListResponse,
  EvidenceDetailResponse,
  PatientContextResponse,
  PatientMedicationsResponse,
  PatientSummaryResponse,
  ReportResponse,
  SourceDetailResponse,
  SourceListResponse,
  StackDetailResponse,
  StackListResponse,
} from "../api/types";

/**
 * Offline Static Preview Fixture (strictly synthetic, non-persistent).
 * Only surfaced when the user explicitly toggles Offline Preview mode because
 * the FastAPI backend is not running. Never disguised as live backend state.
 */
const PATIENT_ID = "7b2a9d10-0000-4000-8000-000000000001";
const SOURCE_A_ID = "7b2a9d10-0000-4000-8000-000000000101";
const SOURCE_B_ID = "7b2a9d10-0000-4000-8000-000000000102";
const SOURCE_C_ID = "7b2a9d10-0000-4000-8000-000000000103";
const SOURCE_D_ID = "7b2a9d10-0000-4000-8000-000000000104";

const ITEM_A_ID = "7b2a9d10-0000-4000-8000-000000000201";
const ITEM_B_ID = "7b2a9d10-0000-4000-8000-000000000202";
const ITEM_C_ID = "7b2a9d10-0000-4000-8000-000000000203";
const ITEM_D_ID = "7b2a9d10-0000-4000-8000-000000000204";

const STACK_AB_ID = "7b2a9d10-0000-4000-8000-000000000301";
const STACK_ABC_ID = "7b2a9d10-0000-4000-8000-000000000302";

const ANALYSIS_AB_ID = "7b2a9d10-0000-4000-8000-000000000401";
const ANALYSIS_ABC_ID = "7b2a9d10-0000-4000-8000-000000000402";

const EVD_1_ID = "7b2a9d10-0000-4000-8000-000000000501";
const EVD_2_ID = "7b2a9d10-0000-4000-8000-000000000502";
const EVD_3_ID = "7b2a9d10-0000-4000-8000-000000000503";
const EVD_4_ID = "7b2a9d10-0000-4000-8000-000000000504";

const DISCLAIMER =
  "Informational prototype only. Not a medical device or clinical decision system. Does not diagnose, prescribe, recommend medication changes, or replace qualified clinical judgment.";

export const OFFLINE_PREVIEW_PATIENT: PatientSummaryResponse = {
  patient_id: PATIENT_ID,
  display_label: "Synthetic Demo Profile-01 (Offline Preview)",
  consent_status: "synthetic_demo",
  consent_recorded_at: "2027-01-01T08:00:00Z",
  consent_withdrawn_at: null,
  created_at: "2027-01-01T08:00:00Z",
  source_count: 4,
  medication_count: 4,
  status_counts: { active: 2, otc: 1, uncertain: 1 },
  needs_confirmation_count: 1,
  latest_stack_id: STACK_ABC_ID,
  latest_analysis_id: ANALYSIS_ABC_ID,
};

export const OFFLINE_PREVIEW_CONTEXT: PatientContextResponse = {
  patient_id: PATIENT_ID,
  age_years: 68,
  renal_status: null,
  hepatic_status: null,
  pregnancy_status: null,
  context_attributes: {},
  updated_at: "2027-01-01T08:05:00Z",
};

export const OFFLINE_PREVIEW_SOURCES: SourceListResponse = {
  patient_id: PATIENT_ID,
  sources: [
    {
      source_id: SOURCE_A_ID,
      patient_id: PATIENT_ID,
      source_type: "typed_text",
      source_label: "Synthetic Clinic A Prescription",
      prescriber_label: "Clinic A (Synthetic)",
      prescription_date: "2027-01-01",
      extraction_status: "extracted",
      extraction_version: 1,
      document_warnings: ["Synthetic demo fixture; not a clinical record."],
      item_count: 1,
      created_at: "2027-01-01T08:10:00Z",
    },
    {
      source_id: SOURCE_B_ID,
      patient_id: PATIENT_ID,
      source_type: "typed_text",
      source_label: "Synthetic Clinic B Prescription",
      prescriber_label: "Clinic B (Synthetic)",
      prescription_date: "2027-01-01",
      extraction_status: "extracted",
      extraction_version: 1,
      document_warnings: ["Synthetic demo fixture; not a clinical record."],
      item_count: 1,
      created_at: "2027-01-01T08:15:00Z",
    },
    {
      source_id: SOURCE_C_ID,
      patient_id: PATIENT_ID,
      source_type: "patient_reported",
      source_label: "Synthetic OTC Relief Package (Third Source)",
      prescriber_label: "OTC Pharmacy Shelf (Synthetic)",
      prescription_date: "2027-01-01",
      extraction_status: "extracted",
      extraction_version: 1,
      document_warnings: ["Synthetic demo fixture; not a clinical record."],
      item_count: 1,
      created_at: "2027-01-01T08:20:00Z",
    },
    {
      source_id: SOURCE_D_ID,
      patient_id: PATIENT_ID,
      source_type: "image",
      source_label: "Synthetic Leftover Bottle Photo",
      prescriber_label: "Home Cabinet (2024)",
      prescription_date: null,
      extraction_status: "needs_confirmation",
      extraction_version: 1,
      document_warnings: [
        "Simulated uncertain OCR extraction; human confirmation required before inclusion in rule totals.",
      ],
      item_count: 1,
      created_at: "2027-01-01T08:25:00Z",
    },
  ],
};

export const OFFLINE_PREVIEW_SOURCE_DETAILS: Record<
  string,
  SourceDetailResponse
> = {
  [SOURCE_A_ID]: {
    source_id: SOURCE_A_ID,
    patient_id: PATIENT_ID,
    source_type: "typed_text",
    source_label: "Synthetic Clinic A Prescription",
    prescriber_label: "Clinic A (Synthetic)",
    prescription_date: "2027-01-01",
    original_text: "SynthBrand Alpha 500 mg 1 tablet once daily",
    file_mime_type: null,
    file_size_bytes: null,
    extraction_status: "extracted",
    extraction_version: 1,
    document_warnings: ["Synthetic demo fixture; not a clinical record."],
    medications: [
      {
        prescription_item_id: ITEM_A_ID,
        source_text: "SynthBrand Alpha 500 mg 1 tablet once daily",
        brand_name: "SynthBrand Alpha",
        active_ingredient: "SYNTH-ING-001",
        strength: { value: 500, unit: "mg" },
        strength_text: "500 mg",
        dose_text: "1 tablet",
        frequency_text: "once daily",
        duration_text: "14 days",
        route: "oral",
        status: "active",
        confidence: 0.96,
        needs_confirmation: false,
        uncertainty_reasons: [],
        normalization_status: "verified",
      },
    ],
    created_at: "2027-01-01T08:10:00Z",
  },
  [SOURCE_B_ID]: {
    source_id: SOURCE_B_ID,
    patient_id: PATIENT_ID,
    source_type: "typed_text",
    source_label: "Synthetic Clinic B Prescription",
    prescriber_label: "Clinic B (Synthetic)",
    prescription_date: "2027-01-01",
    original_text: "SynthBrand Beta 250 mg 1 capsule once daily",
    file_mime_type: null,
    file_size_bytes: null,
    extraction_status: "extracted",
    extraction_version: 1,
    document_warnings: ["Synthetic demo fixture; not a clinical record."],
    medications: [
      {
        prescription_item_id: ITEM_B_ID,
        source_text: "SynthBrand Beta 250 mg 1 capsule once daily",
        brand_name: "SynthBrand Beta",
        active_ingredient: "SYNTH-ING-002",
        strength: { value: 250, unit: "mg" },
        strength_text: "250 mg",
        dose_text: "1 capsule",
        frequency_text: "once daily",
        duration_text: "30 days",
        route: "oral",
        status: "active",
        confidence: 0.98,
        needs_confirmation: false,
        uncertainty_reasons: [],
        normalization_status: "verified",
      },
    ],
    created_at: "2027-01-01T08:15:00Z",
  },
  [SOURCE_C_ID]: {
    source_id: SOURCE_C_ID,
    patient_id: PATIENT_ID,
    source_type: "patient_reported",
    source_label: "Synthetic OTC Relief Package (Third Source)",
    prescriber_label: "OTC Pharmacy Shelf (Synthetic)",
    prescription_date: "2027-01-01",
    original_text: "SynthOTC Relief 500 mg 1 caplet twice daily",
    file_mime_type: null,
    file_size_bytes: null,
    extraction_status: "extracted",
    extraction_version: 1,
    document_warnings: ["Synthetic demo fixture; not a clinical record."],
    medications: [
      {
        prescription_item_id: ITEM_C_ID,
        source_text: "SynthOTC Relief 500 mg 1 caplet twice daily",
        brand_name: "SynthOTC Relief",
        active_ingredient: "SYNTH-ING-001",
        strength: { value: 500, unit: "mg" },
        strength_text: "500 mg",
        dose_text: "1 caplet",
        frequency_text: "twice daily",
        duration_text: null,
        route: "oral",
        status: "otc",
        confidence: 0.91,
        needs_confirmation: false,
        uncertainty_reasons: [],
        normalization_status: "verified",
      },
    ],
    created_at: "2027-01-01T08:20:00Z",
  },
  [SOURCE_D_ID]: {
    source_id: SOURCE_D_ID,
    patient_id: PATIENT_ID,
    source_type: "image",
    source_label: "Synthetic Leftover Bottle Photo",
    prescriber_label: "Home Cabinet (2024)",
    prescription_date: null,
    original_text: null,
    file_mime_type: "image/png",
    file_size_bytes: 28412,
    extraction_status: "needs_confirmation",
    extraction_version: 1,
    document_warnings: [
      "Simulated uncertain OCR extraction; human confirmation required before inclusion in rule totals.",
    ],
    medications: [
      {
        prescription_item_id: ITEM_D_ID,
        source_text: "SynthAmbiguous Plus — frequency smudged on label",
        brand_name: "SynthAmbiguous Plus",
        active_ingredient: null,
        strength: { value: 50, unit: "mg" },
        strength_text: "50 mg",
        dose_text: "1 tablet",
        frequency_text: null,
        duration_text: null,
        route: "oral",
        status: "uncertain",
        confidence: 0.68,
        needs_confirmation: true,
        uncertainty_reasons: [
          "Missing frequency instruction.",
          "Ambiguous formulation match (2 approved synthetic candidates).",
        ],
        normalization_status: "ambiguous",
      },
    ],
    created_at: "2027-01-01T08:25:00Z",
  },
};

export const OFFLINE_PREVIEW_MEDICATIONS: PatientMedicationsResponse = {
  patient_id: PATIENT_ID,
  medications: [
    {
      prescription_item_id: ITEM_A_ID,
      source_id: SOURCE_A_ID,
      source_type: "typed_text",
      source_label: "Synthetic Clinic A Prescription",
      prescriber_label: "Clinic A (Synthetic)",
      prescription_date: "2027-01-01",
      source_text: "SynthBrand Alpha 500 mg 1 tablet once daily",
      brand_name: "SynthBrand Alpha",
      active_ingredient: "SYNTH-ING-001",
      active_ingredients: ["SYNTH-ING-001"],
      ingredient_components: [
        {
          active_ingredient: "SYNTH-ING-001",
          strength_value: 500,
          strength_unit: "mg",
        },
      ],
      medication_id: "7b2a9d10-0000-4000-8000-000000000901",
      normalization_status: "verified",
      normalization_source_id: "SYNTH-CAT-v0.1",
      strength_value: 500,
      strength_unit: "mg",
      strength_text: "500 mg",
      dose_text: "1 tablet",
      frequency_text: "once daily",
      duration_text: "14 days",
      route_text: "oral",
      timing_text: "morning",
      status: "active",
      extraction_confidence: 0.96,
      needs_confirmation: false,
      uncertainty_reasons: [],
      confirmed_by_role: "demo_reviewer",
      confirmed_at: "2027-01-01T08:12:00Z",
    },
    {
      prescription_item_id: ITEM_B_ID,
      source_id: SOURCE_B_ID,
      source_type: "typed_text",
      source_label: "Synthetic Clinic B Prescription",
      prescriber_label: "Clinic B (Synthetic)",
      prescription_date: "2027-01-01",
      source_text: "SynthBrand Beta 250 mg 1 capsule once daily",
      brand_name: "SynthBrand Beta",
      active_ingredient: "SYNTH-ING-002",
      active_ingredients: ["SYNTH-ING-002"],
      ingredient_components: [
        {
          active_ingredient: "SYNTH-ING-002",
          strength_value: 250,
          strength_unit: "mg",
        },
      ],
      medication_id: "7b2a9d10-0000-4000-8000-000000000902",
      normalization_status: "verified",
      normalization_source_id: "SYNTH-CAT-v0.1",
      strength_value: 250,
      strength_unit: "mg",
      strength_text: "250 mg",
      dose_text: "1 capsule",
      frequency_text: "once daily",
      duration_text: "30 days",
      route_text: "oral",
      timing_text: "evening",
      status: "active",
      extraction_confidence: 0.98,
      needs_confirmation: false,
      uncertainty_reasons: [],
      confirmed_by_role: "demo_reviewer",
      confirmed_at: "2027-01-01T08:17:00Z",
    },
    {
      prescription_item_id: ITEM_C_ID,
      source_id: SOURCE_C_ID,
      source_type: "patient_reported",
      source_label: "Synthetic OTC Relief Package (Third Source)",
      prescriber_label: "OTC Pharmacy Shelf (Synthetic)",
      prescription_date: "2027-01-01",
      source_text: "SynthOTC Relief 500 mg 1 caplet twice daily",
      brand_name: "SynthOTC Relief",
      active_ingredient: "SYNTH-ING-001",
      active_ingredients: ["SYNTH-ING-001"],
      ingredient_components: [
        {
          active_ingredient: "SYNTH-ING-001",
          strength_value: 500,
          strength_unit: "mg",
        },
      ],
      medication_id: "7b2a9d10-0000-4000-8000-000000000905",
      normalization_status: "verified",
      normalization_source_id: "SYNTH-CAT-v0.1",
      strength_value: 500,
      strength_unit: "mg",
      strength_text: "500 mg",
      dose_text: "1 caplet",
      frequency_text: "twice daily",
      duration_text: null,
      route_text: "oral",
      timing_text: null,
      status: "otc",
      extraction_confidence: 0.91,
      needs_confirmation: false,
      uncertainty_reasons: [],
      confirmed_by_role: "demo_reviewer",
      confirmed_at: "2027-01-01T08:22:00Z",
    },
    {
      prescription_item_id: ITEM_D_ID,
      source_id: SOURCE_D_ID,
      source_type: "image",
      source_label: "Synthetic Leftover Bottle Photo",
      prescriber_label: "Home Cabinet (2024)",
      prescription_date: null,
      source_text: "SynthAmbiguous Plus — frequency smudged on label",
      brand_name: "SynthAmbiguous Plus",
      active_ingredient: null,
      active_ingredients: [],
      ingredient_components: [],
      medication_id: null,
      normalization_status: "ambiguous",
      normalization_source_id: null,
      strength_value: 50,
      strength_unit: "mg",
      strength_text: "50 mg",
      dose_text: "1 tablet",
      frequency_text: null,
      duration_text: null,
      route_text: "oral",
      timing_text: null,
      status: "uncertain",
      extraction_confidence: 0.68,
      needs_confirmation: true,
      uncertainty_reasons: [
        "Missing frequency instruction.",
        "Ambiguous formulation match (2 approved synthetic candidates).",
      ],
      confirmed_by_role: null,
      confirmed_at: null,
    },
  ],
};

export const OFFLINE_PREVIEW_STACKS: StackListResponse = {
  patient_id: PATIENT_ID,
  stacks: [
    {
      stack_id: STACK_AB_ID,
      patient_id: PATIENT_ID,
      previous_stack_id: null,
      trigger_source_id: SOURCE_B_ID,
      stack_label: "Stack A + B (Baseline)",
      included_items: 2,
      excluded_uncertain_items: 0,
      created_at: "2027-01-01T08:18:00Z",
    },
    {
      stack_id: STACK_ABC_ID,
      patient_id: PATIENT_ID,
      previous_stack_id: STACK_AB_ID,
      trigger_source_id: SOURCE_C_ID,
      stack_label: "Stack A + B + C + Unconfirmed Bottle",
      included_items: 3,
      excluded_uncertain_items: 1,
      created_at: "2027-01-01T08:26:00Z",
    },
  ],
};

const SNAPSHOT_ENTRIES_AB = OFFLINE_PREVIEW_MEDICATIONS.medications
  .slice(0, 2)
  .map((m) => ({
    ...m,
    included_in_evaluation: true,
    exclusion_reason: null,
  }));

const SNAPSHOT_ENTRIES_ABC = OFFLINE_PREVIEW_MEDICATIONS.medications.map(
  (m) => ({
    ...m,
    included_in_evaluation: !m.needs_confirmation,
    exclusion_reason: m.needs_confirmation
      ? "Entry requires confirmation and verified normalization before entering rule totals."
      : null,
  })
);

export const OFFLINE_PREVIEW_STACK_DETAIL: StackDetailResponse = {
  stack_id: STACK_ABC_ID,
  patient_id: PATIENT_ID,
  previous_stack_id: STACK_AB_ID,
  trigger_source_id: SOURCE_C_ID,
  stack_label: "Stack A + B + C + Unconfirmed Bottle",
  included_items: 3,
  excluded_uncertain_items: 1,
  entries: SNAPSHOT_ENTRIES_ABC,
  created_at: "2027-01-01T08:26:00Z",
  updated_at: "2027-01-01T08:26:00Z",
};

export const OFFLINE_PREVIEW_ANALYSES: AnalysisListResponse = {
  patient_id: PATIENT_ID,
  analyses: [
    {
      analysis_id: ANALYSIS_AB_ID,
      patient_id: PATIENT_ID,
      stack_id: STACK_AB_ID,
      previous_analysis_id: null,
      trigger_source_id: SOURCE_B_ID,
      engine_version: "0.1.0",
      rule_mode: "synthetic_demo_only",
      status: "completed",
      finding_count: 1,
      potential_concern_count: 0,
      missing_context: [],
      created_at: "2027-01-01T08:19:00Z",
    },
    {
      analysis_id: ANALYSIS_ABC_ID,
      patient_id: PATIENT_ID,
      stack_id: STACK_ABC_ID,
      previous_analysis_id: ANALYSIS_AB_ID,
      trigger_source_id: SOURCE_C_ID,
      engine_version: "0.1.0",
      rule_mode: "synthetic_demo_only",
      status: "needs_confirmation",
      finding_count: 3,
      potential_concern_count: 2,
      missing_context: ["unconfirmed_or_unverified_medications"],
      created_at: "2027-01-01T08:27:00Z",
    },
  ],
};

export const OFFLINE_PREVIEW_ANALYSIS_DETAILS: Record<
  string,
  AnalysisDetailResponse
> = {
  [ANALYSIS_AB_ID]: {
    analysis_id: ANALYSIS_AB_ID,
    patient_id: PATIENT_ID,
    stack_id: STACK_AB_ID,
    previous_analysis_id: null,
    trigger_source_id: SOURCE_B_ID,
    stack_snapshot: SNAPSHOT_ENTRIES_AB,
    patient_context_snapshot: { age_years: 68 },
    engine_version: "0.1.0",
    rule_mode: "synthetic_demo_only",
    status: "completed",
    findings: [
      {
        id: "7b2a9d10-0000-4000-8000-000000000701",
        analysis_id: ANALYSIS_AB_ID,
        rule_id: null,
        rule_code: null,
        rule_version: null,
        rule_origin: null,
        finding_code: "NO_CONFIGURED_RULE_TRIGGERED",
        category: "summary",
        severity_label: null,
        status: "no_configured_rule_triggered",
        contributing_item_ids: [ITEM_A_ID, ITEM_B_ID],
        calculation_details: {
          inputs: [],
          units: null,
          time_window: null,
          calculated_total: null,
          configured_threshold: null,
          threshold_label: null,
          notes: "No configured synthetic demonstration rule matched Stack A + B.",
        },
        context_requirements: [],
        rule_limitations: null,
        evidence_references: [],
        missing_context: [],
        explanation:
          "No configured synthetic test rule triggered across verified active entries in Stack A + B. Absence of triggered rules is not proof of clinical safety.",
        limitations:
          "Evaluated only configured synthetic_test_only rules against verified stack entries.",
        created_at: "2027-01-01T08:19:00Z",
      },
    ],
    missing_context: [],
    disclaimer: DISCLAIMER,
    created_at: "2027-01-01T08:19:00Z",
  },
  [ANALYSIS_ABC_ID]: {
    analysis_id: ANALYSIS_ABC_ID,
    patient_id: PATIENT_ID,
    stack_id: STACK_ABC_ID,
    previous_analysis_id: ANALYSIS_AB_ID,
    trigger_source_id: SOURCE_C_ID,
    stack_snapshot: SNAPSHOT_ENTRIES_ABC,
    patient_context_snapshot: { age_years: 68 },
    engine_version: "0.1.0",
    rule_mode: "synthetic_demo_only",
    status: "needs_confirmation",
    findings: [
      {
        id: "7b2a9d10-0000-4000-8000-000000000702",
        analysis_id: ANALYSIS_ABC_ID,
        rule_id: "7b2a9d10-0000-4000-8000-000000000801",
        rule_code: "SYNTH-DUP-001",
        rule_version: "1.0.0",
        rule_origin: "synthetic_test_only",
        finding_code: "DUPLICATE_SYNTHETIC_INGREDIENT",
        category: "duplicate_ingredient",
        severity_label: "Synthetic Demo Alert",
        status: "potential_concern",
        contributing_item_ids: [ITEM_A_ID, ITEM_C_ID],
        calculation_details: {
          inputs: [
            {
              source_label: "Synthetic Clinic A Prescription",
              brand_name: "SynthBrand Alpha",
              ingredient: "SYNTH-ING-001",
            },
            {
              source_label: "Synthetic OTC Relief Package (Third Source)",
              brand_name: "SynthOTC Relief",
              ingredient: "SYNTH-ING-001",
            },
          ],
          units: "ingredient_entries",
          time_window: "Current stack",
          calculated_total: 2,
          configured_threshold: 1,
          threshold_label: "Distinct source limit per synthetic ingredient",
          notes: "Triggered after Source C normalization mapped to SYNTH-ING-001.",
        },
        context_requirements: ["verified_normalization", "active_or_otc_status"],
        rule_limitations:
          "Synthetic test-only rule; applies only to verified catalogue entries.",
        evidence_references: [
          {
            evidence_id: EVD_1_ID,
            source_code: "SYNTH-EVD-001",
            evidence_tier: "synthetic_test_only",
            title: "Synthetic Duplicate Ingredient Test Reference",
            organization: "Synthetic Test Fixture",
            supporting_section: "Section 1 (Placeholder duplicate rule)",
            review_status: "synthetic_fixture",
            limitations:
              "Fictional demonstration fixture; not clinical guidance.",
          },
        ],
        missing_context: [],
        explanation:
          "Two confirmed entries from distinct sources (Synthetic Clinic A Prescription and Synthetic OTC Relief Package) normalize to synthetic ingredient SYNTH-ING-001.",
        limitations:
          "Synthetic test-only rule; flagged for review only and does not recommend medication changes.",
        created_at: "2027-01-01T08:27:00Z",
      },
      {
        id: "7b2a9d10-0000-4000-8000-000000000703",
        analysis_id: ANALYSIS_ABC_ID,
        rule_id: "7b2a9d10-0000-4000-8000-000000000802",
        rule_code: "SYNTH-CUM-001",
        rule_version: "1.0.0",
        rule_origin: "synthetic_test_only",
        finding_code: "CUMULATIVE_SYNTHETIC_EXPOSURE",
        category: "cumulative_exposure",
        severity_label: "Synthetic Threshold Exceeded",
        status: "potential_concern",
        contributing_item_ids: [ITEM_A_ID, ITEM_C_ID],
        calculation_details: {
          inputs: [
            {
              source_label: "Synthetic Clinic A Prescription",
              medication: "SynthBrand Alpha",
              calculation: "500 mg × 1 tablet × 1/day = 500 mg/24h",
              daily_mg: 500,
            },
            {
              source_label: "Synthetic OTC Relief Package (Third Source)",
              medication: "SynthOTC Relief",
              calculation: "500 mg × 1 caplet × 2/day = 1000 mg/24h",
              daily_mg: 1000,
            },
          ],
          units: "mg",
          time_window: "24h",
          calculated_total: 1500,
          configured_threshold: 1200,
          threshold_label: "Synthetic placeholder 24h ceiling (SYNTH-ING-001)",
          notes:
            "500 mg/day (Clinic A) + 1000 mg/day (OTC Relief) = 1500 mg/24h vs synthetic placeholder threshold 1200 mg/24h.",
        },
        context_requirements: [
          "verified_normalization",
          "strength_value",
          "strength_unit",
          "dose_text",
          "frequency_text",
        ],
        rule_limitations:
          "Uses fictional placeholder threshold (1200 mg / 24h for SYNTH-ING-001); synthetic test only.",
        evidence_references: [
          {
            evidence_id: EVD_2_ID,
            source_code: "SYNTH-EVD-002",
            evidence_tier: "synthetic_test_only",
            title: "Synthetic Cumulative Exposure Test Reference",
            organization: "Synthetic Test Fixture",
            supporting_section: "Section 2 (Placeholder daily ceiling arithmetic)",
            review_status: "synthetic_fixture",
            limitations:
              "Fictional placeholder threshold (1200 mg/24h for SYNTH-ING-001); not clinical guidance.",
          },
        ],
        missing_context: [],
        explanation:
          "Combined 24-hour exposure for SYNTH-ING-001 across SynthBrand Alpha (500 mg/24h) and SynthOTC Relief (1000 mg/24h) totals 1500 mg/24h, exceeding the synthetic test-only threshold of 1200 mg/24h.",
        limitations:
          "Threshold is a fictional demonstration fixture and must never be interpreted as a real clinical dose limit.",
        created_at: "2027-01-01T08:27:00Z",
      },
      {
        id: "7b2a9d10-0000-4000-8000-000000000704",
        analysis_id: ANALYSIS_ABC_ID,
        rule_id: null,
        rule_code: null,
        rule_version: null,
        rule_origin: null,
        finding_code: "STACK_UNCONFIRMED_ITEMS",
        category: "missing_information",
        severity_label: null,
        status: "needs_confirmation",
        contributing_item_ids: [ITEM_D_ID],
        calculation_details: {
          inputs: [
            {
              prescription_item_id: ITEM_D_ID,
              source_label: "Synthetic Leftover Bottle Photo",
              exclusion_reason: "Ambiguous match & missing frequency",
            },
          ],
          units: null,
          time_window: null,
          calculated_total: null,
          configured_threshold: null,
          threshold_label: null,
          notes:
            "Excluded from definitive rule calculations until confirmed and verified.",
        },
        context_requirements: [],
        rule_limitations: null,
        evidence_references: [],
        missing_context: ["unconfirmed_or_unverified_medications"],
        explanation:
          "1 medication entry (SynthAmbiguous Plus from Synthetic Leftover Bottle Photo) requires confirmation or verified normalization and was excluded from definitive threshold checks.",
        limitations:
          "Unconfirmed entries cannot be treated as safe or included in threshold totals.",
        created_at: "2027-01-01T08:27:00Z",
      },
    ],
    missing_context: ["unconfirmed_or_unverified_medications"],
    disclaimer: DISCLAIMER,
    created_at: "2027-01-01T08:27:00Z",
  },
};

export const OFFLINE_PREVIEW_EVIDENCE: Record<string, EvidenceDetailResponse> = {
  "SYNTH-EVD-001": {
    evidence_id: EVD_1_ID,
    source_code: "SYNTH-EVD-001",
    evidence_tier: "synthetic_test_only",
    title: "Synthetic Duplicate Ingredient Test Reference",
    organization: "Synthetic Test Fixture",
    url_or_identifier: "FIXTURE-DUP-001",
    publication_date: "2027-01-01",
    accessed_at: "2027-01-01T08:00:00Z",
    relevant_section: "Section 1 (Placeholder duplicate rule)",
    limitations: "Fictional demonstration fixture; not clinical guidance.",
    review_status: "synthetic_fixture",
    is_synthetic_demo_only: true,
    linked_rules: [
      {
        rule_id: "7b2a9d10-0000-4000-8000-000000000801",
        rule_code: "SYNTH-DUP-001",
        version: "1.0.0",
        title: "Synthetic Duplicate Active Ingredient Check (Test-Only)",
        category: "duplicate_ingredient",
        rule_origin: "synthetic_test_only",
        context_requirements: ["verified_normalization", "active_or_otc_status"],
        limitations:
          "Synthetic test-only rule; applies only to verified catalogue entries.",
        supporting_section: "Section 1 (Placeholder duplicate rule)",
      },
    ],
  },
  "SYNTH-EVD-002": {
    evidence_id: EVD_2_ID,
    source_code: "SYNTH-EVD-002",
    evidence_tier: "synthetic_test_only",
    title: "Synthetic Cumulative Exposure Test Reference",
    organization: "Synthetic Test Fixture",
    url_or_identifier: "FIXTURE-CUM-001",
    publication_date: "2027-01-01",
    accessed_at: "2027-01-01T08:00:00Z",
    relevant_section: "Section 2 (Placeholder daily ceiling arithmetic)",
    limitations:
      "Fictional placeholder threshold (1200 mg/24h for SYNTH-ING-001); not clinical guidance.",
    review_status: "synthetic_fixture",
    is_synthetic_demo_only: true,
    linked_rules: [
      {
        rule_id: "7b2a9d10-0000-4000-8000-000000000802",
        rule_code: "SYNTH-CUM-001",
        version: "1.0.0",
        title: "Synthetic Cumulative Daily Exposure Check (Test-Only)",
        category: "cumulative_exposure",
        rule_origin: "synthetic_test_only",
        context_requirements: [
          "verified_normalization",
          "strength_value",
          "strength_unit",
          "dose_text",
          "frequency_text",
        ],
        limitations:
          "Uses fictional placeholder threshold (1200 mg / 24h for SYNTH-ING-001); synthetic test only.",
        supporting_section: "Section 2 (Placeholder daily ceiling arithmetic)",
      },
    ],
  },
  "SYNTH-EVD-003": {
    evidence_id: EVD_3_ID,
    source_code: "SYNTH-EVD-003",
    evidence_tier: "synthetic_test_only",
    title: "Synthetic Multi-Agent Context Test Reference",
    organization: "Synthetic Test Fixture",
    url_or_identifier: "FIXTURE-MA-001",
    publication_date: "2027-01-01",
    accessed_at: "2027-01-01T08:00:00Z",
    relevant_section: "Section 3 (Context-prerequisite demonstration)",
    limitations:
      "Fictional context-dependent fixture requiring renal_status; not clinical guidance.",
    review_status: "synthetic_fixture",
    is_synthetic_demo_only: true,
    linked_rules: [
      {
        rule_id: "7b2a9d10-0000-4000-8000-000000000803",
        rule_code: "SYNTH-MA-001",
        version: "1.0.0",
        title: "Synthetic Multi-Agent Context-Dependent Check (Test-Only)",
        category: "multi_agent",
        rule_origin: "synthetic_test_only",
        context_requirements: [
          "verified_normalization",
          "patient_context.renal_status",
        ],
        limitations:
          "Synthetic test-only rule requiring explicit renal_status context.",
        supporting_section: "Section 3 (Context-prerequisite demonstration)",
      },
    ],
  },
  "SYNTH-EVD-004": {
    evidence_id: EVD_4_ID,
    source_code: "SYNTH-EVD-004",
    evidence_tier: "synthetic_test_only",
    title: "Synthetic Timing Conflict Test Reference",
    organization: "Synthetic Test Fixture",
    url_or_identifier: "FIXTURE-TIME-001",
    publication_date: "2027-01-01",
    accessed_at: "2027-01-01T08:00:00Z",
    relevant_section: "Section 4 (Schedule conflict demonstration)",
    limitations:
      "Fictional schedule fixture; never guesses ambiguous timing; not clinical guidance.",
    review_status: "synthetic_fixture",
    is_synthetic_demo_only: true,
    linked_rules: [
      {
        rule_id: "7b2a9d10-0000-4000-8000-000000000804",
        rule_code: "SYNTH-TIME-001",
        version: "1.0.0",
        title: "Synthetic Administration Timing Conflict Check (Test-Only)",
        category: "timing_conflict",
        rule_origin: "synthetic_test_only",
        context_requirements: [
          "verified_normalization",
          "explicit_timing_schedule",
        ],
        limitations:
          "Synthetic test-only rule; refuses to guess ambiguous timing text.",
        supporting_section: "Section 4 (Schedule conflict demonstration)",
      },
    ],
  },
};

export const OFFLINE_PREVIEW_REPORT: ReportResponse = {
  analysis_id: ANALYSIS_ABC_ID,
  patient_id: PATIENT_ID,
  patient_display_label: "Synthetic Demo Profile-01 (Offline Preview)",
  patient_consent_status: "synthetic_demo",
  stack_id: STACK_ABC_ID,
  previous_analysis_id: ANALYSIS_AB_ID,
  trigger_source_id: SOURCE_C_ID,
  engine_version: "0.1.0",
  rule_mode: "synthetic_demo_only",
  analysis_status: "needs_confirmation",
  contains_synthetic_demo_data: true,
  generated_from_created_at: "2027-01-01T08:27:00Z",
  patient_context_snapshot: { age_years: 68 },
  evaluated_entries: SNAPSHOT_ENTRIES_ABC.filter(
    (e) => e.included_in_evaluation
  ),
  excluded_uncertain_items: SNAPSHOT_ENTRIES_ABC.filter(
    (e) => !e.included_in_evaluation
  ),
  findings: OFFLINE_PREVIEW_ANALYSIS_DETAILS[ANALYSIS_ABC_ID]!.findings,
  missing_context: ["unconfirmed_or_unverified_medications"],
  disclaimer: DISCLAIMER,
};
