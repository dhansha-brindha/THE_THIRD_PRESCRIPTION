import type {
  AnalysisSummaryResponse,
  ConfirmedFieldsInput,
  EvidenceDetailResponse,
  IngredientComponent,
  MedicationStatus,
  PatientContextResponse,
  PatientContextUpdateRequest,
} from "../api/types";

/**
 * Approved synthetic combination preset matching backend synthetic_catalogue.py
 * (SYNTH-MED-COMBO-DUAL: SynthCombo Dual 325 mg / 10 mg Tablet).
 */
export const SYNTH_COMBO_DUAL_COMPONENTS: IngredientComponent[] = [
  { active_ingredient: "SYNTH-ING-001", strength_value: 325, strength_unit: "mg" },
  { active_ingredient: "SYNTH-ING-004", strength_value: 10, strength_unit: "mg" },
];

export function buildPreservedPatientContextPayload(
  existing: PatientContextResponse | null | undefined,
  draft: {
    age_years?: string | null;
    renal_status?: string | null;
    hepatic_status?: string | null;
    pregnancy_status?: string | null;
  }
): PatientContextUpdateRequest {
  const resolveString = (
    draftVal: string | null | undefined,
    existingVal: string | null | undefined
  ): string | null => {
    if (draftVal !== undefined) {
      const trimmed = draftVal?.trim() ?? "";
      return trimmed.length > 0 ? trimmed : null;
    }
    return existingVal ?? null;
  };

  let ageYears: number | null = existing?.age_years ?? null;
  if (draft.age_years !== undefined) {
    const trimmed = draft.age_years?.trim() ?? "";
    ageYears = trimmed.length > 0 ? Number(trimmed) : null;
  }

  return {
    age_years: ageYears,
    renal_status: resolveString(draft.renal_status, existing?.renal_status),
    hepatic_status: resolveString(draft.hepatic_status, existing?.hepatic_status),
    pregnancy_status: resolveString(
      draft.pregnancy_status,
      existing?.pregnancy_status
    ),
    context_attributes: existing?.context_attributes
      ? { ...existing.context_attributes }
      : {},
  };
}

export function formatComponentsStrengthText(
  components: IngredientComponent[]
): string | null {
  if (components.length === 0) return null;
  return components
    .map((c) => `${c.strength_value} ${c.strength_unit}`)
    .join(" / ");
}

export function buildConfirmedFieldsPayload(input: {
  brand_name?: string;
  active_ingredient?: string;
  strength_value?: string;
  strength_unit?: string;
  ingredient_components?: IngredientComponent[] | null;
  dose_text?: string;
  frequency_text?: string;
  duration_text?: string;
  route_text?: string;
  timing_text?: string;
  status: MedicationStatus;
}): ConfirmedFieldsInput {
  const components = (input.ingredient_components ?? []).filter(
    (c) =>
      c.active_ingredient.trim().length > 0 &&
      Number.isFinite(c.strength_value) &&
      c.strength_value > 0 &&
      c.strength_unit.trim().length > 0
  );

  const hasComponents = components.length > 0;
  const numericStrength =
    !hasComponents && input.strength_value && input.strength_value.trim() !== ""
      ? Number(input.strength_value.trim())
      : null;
  const unit =
    !hasComponents && input.strength_unit?.trim()
      ? input.strength_unit.trim()
      : null;

  const strengthText = hasComponents
    ? formatComponentsStrengthText(components)
    : numericStrength && unit
      ? `${numericStrength} ${unit}`
      : null;

  return {
    brand_name: input.brand_name?.trim() || null,
    active_ingredient: hasComponents
      ? null
      : input.active_ingredient?.trim() || null,
    strength_value: numericStrength,
    strength_unit: unit,
    ingredient_components: hasComponents ? components : null,
    strength_text: strengthText,
    dose_text: input.dose_text?.trim() || null,
    frequency_text: input.frequency_text?.trim() || null,
    duration_text: input.duration_text?.trim() || null,
    route_text: input.route_text?.trim() || null,
    timing_text: input.timing_text?.trim() || null,
    status: input.status,
  };
}

export function resolveOfflineEvidence(
  registry: Record<string, EvidenceDetailResponse>,
  query: string | null | undefined
): EvidenceDetailResponse | null {
  const cleaned = query?.trim();
  if (!cleaned) return null;
  const direct = registry[cleaned];
  if (direct) return direct;
  const lowered = cleaned.toLowerCase();
  return (
    Object.values(registry).find(
      (ev) =>
        ev.source_code.toLowerCase() === lowered ||
        ev.evidence_id.toLowerCase() === lowered
    ) ?? null
  );
}

export function resolveDashboardComparison(
  analyses: AnalysisSummaryResponse[],
  selectedBaselineId?: string | null
): {
  latest: AnalysisSummaryResponse | null;
  baseline: AnalysisSummaryResponse | null;
  priorRuns: AnalysisSummaryResponse[];
} {
  if (analyses.length === 0) {
    return { latest: null, baseline: null, priorRuns: [] };
  }
  const latest = analyses[analyses.length - 1] ?? null;
  if (analyses.length === 1 || !latest) {
    return { latest, baseline: null, priorRuns: [] };
  }
  const priorRuns = analyses.slice(0, -1);
  const validSelected = selectedBaselineId
    ? priorRuns.find((a) => a.analysis_id === selectedBaselineId) ?? null
    : null;

  // Always default to the original chronological baseline (first run) so
  // subsequent re-runs still compare against the pre-third-source baseline.
  const baseline = validSelected ?? priorRuns[0] ?? null;
  return { latest, baseline, priorRuns };
}
