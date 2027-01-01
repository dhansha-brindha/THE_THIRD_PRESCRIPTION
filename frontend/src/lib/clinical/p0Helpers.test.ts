import test from "node:test";
import assert from "node:assert/strict";
import {
  buildConfirmedFieldsPayload,
  buildPreservedPatientContextPayload,
  resolveDashboardComparison,
  resolveOfflineEvidence,
  SYNTH_COMBO_DUAL_COMPONENTS,
} from "./p0Helpers";
import { OFFLINE_PREVIEW_EVIDENCE } from "../demo/syntheticPreview";
import { confirmationSchema } from "../api/validation";
import type { AnalysisSummaryResponse, PatientContextResponse } from "../api/types";

test("buildPreservedPatientContextPayload preserves pregnancy_status and context_attributes", () => {
  const existing: PatientContextResponse = {
    patient_id: "7b2a9d10-0000-4000-8000-000000000001",
    age_years: 34,
    renal_status: null,
    hepatic_status: "normal",
    pregnancy_status: "pregnant",
    context_attributes: { custom_flag: true },
    updated_at: "2027-01-01T08:00:00Z",
  };

  // Simulating CompoundAnalysisView saving renal_status without touching pregnancy_status
  const payload = buildPreservedPatientContextPayload(existing, {
    age_years: "34",
    renal_status: "impaired",
    hepatic_status: "normal",
    pregnancy_status: existing.pregnancy_status,
  });

  assert.equal(payload.age_years, 34);
  assert.equal(payload.renal_status, "impaired");
  assert.equal(payload.hepatic_status, "normal");
  assert.equal(payload.pregnancy_status, "pregnant");
  assert.deepEqual(payload.context_attributes, { custom_flag: true });

  // Omitting pregnancy_status in draft also falls back to existing
  const omittedDraftPayload = buildPreservedPatientContextPayload(existing, {
    renal_status: "normal",
  });
  assert.equal(omittedDraftPayload.pregnancy_status, "pregnant");
});

test("buildConfirmedFieldsPayload supports SynthCombo Dual ingredient_components and preserves timing_text", () => {
  const comboPayload = buildConfirmedFieldsPayload({
    brand_name: "SynthCombo Dual",
    active_ingredient: "SHOULD_BE_CLEARED_WHEN_COMBO",
    strength_value: "325",
    strength_unit: "mg",
    ingredient_components: SYNTH_COMBO_DUAL_COMPONENTS,
    dose_text: "1 tablet",
    frequency_text: "twice daily",
    timing_text: "morning",
    status: "otc",
  });

  assert.equal(comboPayload.brand_name, "SynthCombo Dual");
  assert.equal(comboPayload.active_ingredient, null);
  assert.equal(comboPayload.strength_value, null);
  assert.equal(comboPayload.strength_unit, null);
  assert.equal(comboPayload.strength_text, "325 mg / 10 mg");
  assert.equal(comboPayload.timing_text, "morning");
  assert.deepEqual(comboPayload.ingredient_components, SYNTH_COMBO_DUAL_COMPONENTS);

  const schemaResult = confirmationSchema.safeParse({
    brand_name: "SynthCombo Dual",
    active_ingredient: "",
    strength_value: "",
    strength_unit: "",
    ingredient_components: SYNTH_COMBO_DUAL_COMPONENTS,
    dose_text: "1 tablet",
    frequency_text: "twice daily",
    duration_text: "",
    route_text: "oral",
    timing_text: "morning",
    status: "otc",
    confirmed_by_role: "demo_reviewer",
    confirmation_notes: "",
  });
  assert.equal(schemaResult.success, true);
});

test("resolveOfflineEvidence resolves SYNTH-EVD-001..004 and returns null for unknown IDs", () => {
  const ev3 = resolveOfflineEvidence(OFFLINE_PREVIEW_EVIDENCE, "SYNTH-EVD-003");
  assert.ok(ev3);
  assert.equal(ev3.source_code, "SYNTH-EVD-003");
  assert.equal(ev3.linked_rules[0]?.rule_code, "SYNTH-MA-001");

  const ev4 = resolveOfflineEvidence(OFFLINE_PREVIEW_EVIDENCE, "SYNTH-EVD-004");
  assert.ok(ev4);
  assert.equal(ev4.source_code, "SYNTH-EVD-004");
  assert.equal(ev4.linked_rules[0]?.rule_code, "SYNTH-TIME-001");

  const missing = resolveOfflineEvidence(OFFLINE_PREVIEW_EVIDENCE, "UNKNOWN-999");
  assert.equal(missing, null);
});

test("resolveDashboardComparison anchors to original Run #1 baseline even after 3+ runs", () => {
  const mkRun = (id: string, prev: string | null, concerns: number): AnalysisSummaryResponse => ({
    analysis_id: id,
    patient_id: "p1",
    stack_id: `s-${id}`,
    previous_analysis_id: prev,
    trigger_source_id: null,
    engine_version: "0.1.0",
    rule_mode: "synthetic_demo_only",
    status: "completed",
    finding_count: 1,
    potential_concern_count: concerns,
    missing_context: [],
    created_at: "2027-01-01T08:00:00Z",
  });

  const runs = [
    mkRun("run-1", null, 0),
    mkRun("run-2", "run-1", 2),
    mkRun("run-3", "run-2", 3),
  ];

  const defaultComp = resolveDashboardComparison(runs);
  assert.equal(defaultComp.latest?.analysis_id, "run-3");
  assert.equal(defaultComp.baseline?.analysis_id, "run-1");
  assert.deepEqual(
    defaultComp.priorRuns.map((r) => r.analysis_id),
    ["run-1", "run-2"]
  );

  const customComp = resolveDashboardComparison(runs, "run-2");
  assert.equal(customComp.baseline?.analysis_id, "run-2");
});
