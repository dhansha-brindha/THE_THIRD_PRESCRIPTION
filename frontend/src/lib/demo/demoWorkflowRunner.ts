import { apiEndpoints } from "../api/endpoints";

export interface DemoSeedResult {
  patientId: string;
  latestStackId: string;
  latestAnalysisId: string;
  previousAnalysisId: string;
}

/**
 * Populates the live FastAPI in-memory backend with the exact Third Prescription
 * synthetic demonstration progression (Source A + Source B -> Stack A+B -> Analysis A+B
 * -> Source C OTC -> Stack A+B+C + unconfirmed bottle -> Analysis A+B+C).
 */
export async function seedLiveSyntheticDemoWorkflow(
  token: string | null
): Promise<DemoSeedResult> {
  // 1. Create synthetic patient
  const patient = await apiEndpoints.createPatient(token, {
    display_label: "Synthetic Patient Demo-01",
    consent_status: "synthetic_demo",
  });
  const patientId = patient.patient_id;

  // 2. Source A: SynthBrand Alpha 500 mg once daily
  const sourceA = await apiEndpoints.createTextSource(token, {
    patient_id: patientId,
    source_type: "typed_text",
    source_label: "Synthetic Clinic A Prescription",
    prescriber_label: "Clinic A (Synthetic)",
    original_text: "SynthBrand Alpha 500 mg 1 tablet once daily",
  });
  const extA = await apiEndpoints.extractSource(token, {
    source_id: sourceA.source_id,
    force_reextract: false,
  });
  const itemAId = extA.medications[0]!.prescription_item_id;
  await apiEndpoints.confirmMedication(token, {
    prescription_item_id: itemAId,
    confirmed_fields: {
      brand_name: "SynthBrand Alpha",
      strength_value: 500,
      strength_unit: "mg",
      strength_text: "500 mg",
      dose_text: "1 tablet",
      frequency_text: "once daily",
      timing_text: "morning",
      status: "active",
    },
    confirmed_by_role: "demo_reviewer",
    confirmation_notes: "Confirmed synthetic Clinic A baseline entry",
  });

  // 3. Source B: SynthBrand Beta 250 mg once daily
  const sourceB = await apiEndpoints.createTextSource(token, {
    patient_id: patientId,
    source_type: "typed_text",
    source_label: "Synthetic Clinic B Prescription",
    prescriber_label: "Clinic B (Synthetic)",
    original_text: "SynthBrand Beta 250 mg 1 capsule once daily",
  });
  const extB = await apiEndpoints.extractSource(token, {
    source_id: sourceB.source_id,
    force_reextract: false,
  });
  const itemBId = extB.medications[0]!.prescription_item_id;
  await apiEndpoints.confirmMedication(token, {
    prescription_item_id: itemBId,
    confirmed_fields: {
      brand_name: "SynthBrand Beta",
      strength_value: 250,
      strength_unit: "mg",
      strength_text: "250 mg",
      dose_text: "1 capsule",
      frequency_text: "once daily",
      timing_text: "evening",
      status: "active",
    },
    confirmed_by_role: "demo_reviewer",
    confirmation_notes: "Confirmed synthetic Clinic B baseline entry",
  });

  // 4. Baseline Stack A+B and Analysis A+B
  const stackAB = await apiEndpoints.createStack(token, {
    patient_id: patientId,
    stack_label: "Stack A + B (Baseline)",
    trigger_source_id: sourceB.source_id,
    prescription_item_ids: [itemAId, itemBId],
  });
  const analysisAB = await apiEndpoints.runAnalysis(token, {
    stack_id: stackAB.stack_id,
    rule_mode: "synthetic_demo_only",
    trigger_source_id: sourceB.source_id,
  });

  // 5. Third Prescription (Source C OTC sharing SYNTH-ING-001)
  const sourceC = await apiEndpoints.createTextSource(token, {
    patient_id: patientId,
    source_type: "patient_reported",
    source_label: "Synthetic OTC Package (Third Source)",
    prescriber_label: "OTC Pharmacy Shelf (Synthetic)",
    original_text: "SynthOTC Relief 500 mg 1 caplet twice daily",
  });
  const extC = await apiEndpoints.extractSource(token, {
    source_id: sourceC.source_id,
    force_reextract: false,
  });
  const itemCId = extC.medications[0]!.prescription_item_id;
  await apiEndpoints.confirmMedication(token, {
    prescription_item_id: itemCId,
    confirmed_fields: {
      brand_name: "SynthOTC Relief",
      strength_value: 500,
      strength_unit: "mg",
      strength_text: "500 mg",
      dose_text: "1 caplet",
      frequency_text: "twice daily",
      status: "otc",
    },
    confirmed_by_role: "demo_reviewer",
    confirmation_notes: "Confirmed third synthetic OTC source",
  });

  // 6. Unconfirmed leftover item (Scenario 3 uncertainty visibility)
  const sourceD = await apiEndpoints.createTextSource(token, {
    patient_id: patientId,
    source_type: "patient_reported",
    source_label: "Synthetic Leftover Bottle (Uncertain)",
    prescriber_label: "Home Cabinet (Synthetic)",
    original_text: "SynthAmbiguous Plus 50 mg",
  });
  const extD = await apiEndpoints.extractSource(token, {
    source_id: sourceD.source_id,
    force_reextract: false,
  });
  const itemDId = extD.medications[0]!.prescription_item_id;

  // 7. Full-stack re-evaluation after Third Source
  const stackABC = await apiEndpoints.createStack(token, {
    patient_id: patientId,
    stack_label: "Stack A + B + C (+ Unconfirmed Bottle)",
    previous_stack_id: stackAB.stack_id,
    trigger_source_id: sourceC.source_id,
    prescription_item_ids: [itemAId, itemBId, itemCId, itemDId],
  });
  const analysisABC = await apiEndpoints.runAnalysis(token, {
    stack_id: stackABC.stack_id,
    rule_mode: "synthetic_demo_only",
    previous_analysis_id: analysisAB.analysis_id,
    trigger_source_id: sourceC.source_id,
  });

  return {
    patientId,
    latestStackId: stackABC.stack_id,
    latestAnalysisId: analysisABC.analysis_id,
    previousAnalysisId: analysisAB.analysis_id,
  };
}
