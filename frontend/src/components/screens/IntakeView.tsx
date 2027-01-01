"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  FileUp,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import {
  useConfirmMedicationMutation,
  useCreateTextSourceMutation,
  useExtractSourceMutation,
  usePatientMedicationsQuery,
  usePatientSourcesQuery,
  useSourceDetailQuery,
  useUploadSourceMutation,
} from "@/lib/api/hooks";
import { ApiClientError, formatApiError } from "@/lib/api/client";
import type {
  ConfirmedByRole,
  ExtractedMedicationResponseItem,
  IngredientComponent,
  MedicationItemWithProvenance,
  MedicationStatus,
} from "@/lib/api/types";
import {
  buildConfirmedFieldsPayload,
  SYNTH_COMBO_DUAL_COMPONENTS,
} from "@/lib/clinical/p0Helpers";
import {
  confirmationSchema,
  fileUploadMetadataSchema,
  textSourceSchema,
  validateUploadFile,
} from "@/lib/api/validation";
import {
  OFFLINE_PREVIEW_MEDICATIONS,
  OFFLINE_PREVIEW_SOURCES,
  OFFLINE_PREVIEW_SOURCE_DETAILS,
} from "@/lib/demo/syntheticPreview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ConfirmationIndicator,
  ExtractionStatusBadge,
  InformationalDisclaimerBanner,
  MedicationStatusBadge,
} from "@/components/clinical/StatusIndicators";
import {
  ConfirmActionDialog,
  EmptyState,
  LoadingState,
  PermissionDeniedState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatConfidence, formatUtcTimestamp } from "@/lib/utils";

interface ComponentDraft {
  active_ingredient: string;
  strength_value: string;
  strength_unit: string;
}

function MedicationConfirmForm({
  item,
  provenanceItem,
  token,
  patientId,
  offlinePreview,
  onConfirmed,
}: {
  item: ExtractedMedicationResponseItem;
  provenanceItem?: MedicationItemWithProvenance;
  token: string | null;
  patientId: string;
  offlinePreview: boolean;
  onConfirmed: (notice: string, needsConfirmation: boolean) => void;
}) {
  const confirmMutation = useConfirmMedicationMutation(token, patientId);

  const initialBrand = provenanceItem?.brand_name ?? item.brand_name ?? "";
  const initialComponents = provenanceItem?.ingredient_components ?? [];
  const isInitialCombo =
    initialComponents.length > 0 ||
    initialBrand.trim().toLowerCase().includes("synthcombo");

  const [brandName, setBrandName] = useState(initialBrand);
  const [activeIngredient, setActiveIngredient] = useState(
    provenanceItem?.active_ingredient ?? item.active_ingredient ?? ""
  );
  const [strengthValue, setStrengthValue] = useState(() => {
    const val = provenanceItem?.strength_value ?? item.strength?.value;
    return val !== null && val !== undefined ? String(val) : "";
  });
  const [strengthUnit, setStrengthUnit] = useState(
    provenanceItem?.strength_unit ?? item.strength?.unit ?? "mg"
  );
  const [useCombinationMode, setUseCombinationMode] = useState(isInitialCombo);
  const [componentDrafts, setComponentDrafts] = useState<ComponentDraft[]>(() => {
    if (initialComponents.length > 0) {
      return initialComponents.map((c) => ({
        active_ingredient: c.active_ingredient,
        strength_value: String(c.strength_value),
        strength_unit: c.strength_unit,
      }));
    }
    if (initialBrand.trim().toLowerCase().includes("synthcombo")) {
      return SYNTH_COMBO_DUAL_COMPONENTS.map((c) => ({
        active_ingredient: c.active_ingredient,
        strength_value: String(c.strength_value),
        strength_unit: c.strength_unit,
      }));
    }
    return [];
  });
  const [doseText, setDoseText] = useState(
    provenanceItem?.dose_text ?? item.dose_text ?? ""
  );
  const [frequencyText, setFrequencyText] = useState(
    provenanceItem?.frequency_text ?? item.frequency_text ?? ""
  );
  const [timingText, setTimingText] = useState(
    provenanceItem?.timing_text ?? ""
  );
  const [durationText, setDurationText] = useState(
    provenanceItem?.duration_text ?? item.duration_text ?? ""
  );
  const [routeText, setRouteText] = useState(
    provenanceItem?.route_text ?? item.route ?? "oral"
  );
  const [status, setStatus] = useState<MedicationStatus>(
    provenanceItem?.status ?? item.status
  );
  const [confirmedByRole, setConfirmedByRole] = useState<ConfirmedByRole>(
    (provenanceItem?.confirmed_by_role as ConfirmedByRole | null) ??
      "demo_reviewer"
  );
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const handleLoadSynthComboDual = () => {
    setUseCombinationMode(true);
    setComponentDrafts(
      SYNTH_COMBO_DUAL_COMPONENTS.map((c) => ({
        active_ingredient: c.active_ingredient,
        strength_value: String(c.strength_value),
        strength_unit: c.strength_unit,
      }))
    );
    setStrengthValue("");
    setActiveIngredient("");
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (offlinePreview) {
      setFormError(
        "Offline preview mode is read-only. Switch to live backend mode to persist confirmation audit events."
      );
      return;
    }

    let parsedComponents: IngredientComponent[] | null = null;
    if (useCombinationMode) {
      if (componentDrafts.length === 0) {
        setFormError(
          "Add at least one active ingredient component or switch off combination product mode."
        );
        return;
      }
      parsedComponents = componentDrafts.map((c) => ({
        active_ingredient: c.active_ingredient.trim(),
        strength_value: Number(c.strength_value),
        strength_unit: c.strength_unit.trim(),
      }));
    }

    const parsed = confirmationSchema.safeParse({
      brand_name: brandName,
      active_ingredient: useCombinationMode ? "" : activeIngredient,
      strength_value: useCombinationMode ? "" : strengthValue,
      strength_unit: useCombinationMode ? "" : strengthUnit,
      ingredient_components: parsedComponents,
      dose_text: doseText,
      frequency_text: frequencyText,
      timing_text: timingText,
      duration_text: durationText,
      route_text: routeText,
      status,
      confirmed_by_role: confirmedByRole,
      confirmation_notes: notes,
    });

    if (!parsed.success) {
      setFormError(
        parsed.error.issues[0]?.message ?? "Check confirmation field values."
      );
      return;
    }

    const val = parsed.data;
    const confirmedFields = buildConfirmedFieldsPayload({
      brand_name: val.brand_name,
      active_ingredient: val.active_ingredient,
      strength_value: val.strength_value,
      strength_unit: val.strength_unit,
      ingredient_components: val.ingredient_components ?? null,
      dose_text: val.dose_text,
      frequency_text: val.frequency_text,
      duration_text: val.duration_text,
      route_text: val.route_text,
      timing_text: val.timing_text,
      status: val.status,
    });

    try {
      const res = await confirmMutation.mutateAsync({
        prescription_item_id: item.prescription_item_id,
        confirmed_fields: confirmedFields,
        confirmed_by_role: val.confirmed_by_role,
        confirmation_notes: val.confirmation_notes || null,
      });
      onConfirmed(
        `Confirmation audit recorded (${res.normalization_status}).`,
        res.needs_confirmation
      );
    } catch (err) {
      setFormError(formatApiError(err));
    }
  };

  const looksLikeSynthCombo = brandName.toLowerCase().includes("synthcombo");

  return (
    <form
      onSubmit={handleConfirm}
      className="space-y-3 border-t border-[#E7E1D4] pt-3"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor={`brand-${item.prescription_item_id}`}>
            Brand / Product Name
          </Label>
          <Input
            id={`brand-${item.prescription_item_id}`}
            value={brandName}
            onChange={(e) => setBrandName(e.target.value)}
            placeholder="e.g., SynthBrand Alpha or SynthCombo Dual"
          />
        </div>

        {!useCombinationMode && (
          <div className="space-y-1">
            <Label htmlFor={`ing-${item.prescription_item_id}`}>
              Active Ingredient Code (Optional)
            </Label>
            <Input
              id={`ing-${item.prescription_item_id}`}
              value={activeIngredient}
              onChange={(e) => setActiveIngredient(e.target.value)}
              placeholder="e.g., SYNTH-ING-001"
            />
          </div>
        )}

        {!useCombinationMode && (
          <>
            <div className="space-y-1">
              <Label htmlFor={`str-val-${item.prescription_item_id}`}>
                Strength Value
              </Label>
              <Input
                id={`str-val-${item.prescription_item_id}`}
                inputMode="decimal"
                value={strengthValue}
                onChange={(e) => setStrengthValue(e.target.value)}
                placeholder="e.g., 500"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor={`str-unit-${item.prescription_item_id}`}>
                Strength Unit
              </Label>
              <Input
                id={`str-unit-${item.prescription_item_id}`}
                value={strengthUnit}
                onChange={(e) => setStrengthUnit(e.target.value)}
                placeholder="mg"
              />
            </div>
          </>
        )}

        <div className="sm:col-span-2 rounded-xl border border-[#D5CCB9] bg-[#F4EFE4]/60 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-[#0F2342] cursor-pointer">
              <input
                type="checkbox"
                checked={useCombinationMode}
                onChange={(e) => {
                  const next = e.target.checked;
                  setUseCombinationMode(next);
                  if (next && componentDrafts.length === 0) {
                    if (looksLikeSynthCombo) {
                      handleLoadSynthComboDual();
                    } else {
                      setComponentDrafts([
                        {
                          active_ingredient: activeIngredient || "",
                          strength_value: strengthValue || "",
                          strength_unit: strengthUnit || "mg",
                        },
                      ]);
                    }
                  }
                }}
                className="h-4 w-4 rounded border-[#C8C2B4] accent-[#1B4332]"
              />
              <span>Combination product (multiple ingredient components)</span>
            </label>

            {looksLikeSynthCombo && (
              <button
                type="button"
                onClick={handleLoadSynthComboDual}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#00696D] hover:underline cursor-pointer"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Load SynthCombo Dual (325 mg / 10 mg)
              </button>
            )}
          </div>

          {useCombinationMode && (
            <div className="space-y-2">
              {componentDrafts.map((comp, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 sm:grid-cols-12 items-end rounded-lg border border-[#E5DEC9] bg-[#FFFDF8] p-2.5"
                >
                  <div className="sm:col-span-5 space-y-1">
                    <Label
                      htmlFor={`comp-ing-${item.prescription_item_id}-${idx}`}
                      className="text-xs"
                    >
                      Ingredient Code
                    </Label>
                    <Input
                      id={`comp-ing-${item.prescription_item_id}-${idx}`}
                      value={comp.active_ingredient}
                      onChange={(e) => {
                        const next = [...componentDrafts];
                        next[idx] = {
                          ...comp,
                          active_ingredient: e.target.value,
                        };
                        setComponentDrafts(next);
                      }}
                      placeholder="SYNTH-ING-001"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <Label
                      htmlFor={`comp-val-${item.prescription_item_id}-${idx}`}
                      className="text-xs"
                    >
                      Strength
                    </Label>
                    <Input
                      id={`comp-val-${item.prescription_item_id}-${idx}`}
                      inputMode="decimal"
                      value={comp.strength_value}
                      onChange={(e) => {
                        const next = [...componentDrafts];
                        next[idx] = { ...comp, strength_value: e.target.value };
                        setComponentDrafts(next);
                      }}
                      placeholder="325"
                    />
                  </div>
                  <div className="sm:col-span-3 space-y-1">
                    <Label
                      htmlFor={`comp-unit-${item.prescription_item_id}-${idx}`}
                      className="text-xs"
                    >
                      Unit
                    </Label>
                    <Input
                      id={`comp-unit-${item.prescription_item_id}-${idx}`}
                      value={comp.strength_unit}
                      onChange={(e) => {
                        const next = [...componentDrafts];
                        next[idx] = { ...comp, strength_unit: e.target.value };
                        setComponentDrafts(next);
                      }}
                      placeholder="mg"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove component ${idx + 1}`}
                      onClick={() =>
                        setComponentDrafts(
                          componentDrafts.filter((_, i) => i !== idx)
                        )
                      }
                    >
                      <Trash2
                        className="h-4 w-4 text-[#BA1A1A]"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setComponentDrafts([
                    ...componentDrafts,
                    {
                      active_ingredient: "",
                      strength_value: "",
                      strength_unit: "mg",
                    },
                  ])
                }
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Add ingredient component
              </Button>
            </div>
          )}
        </div>

        <div className="space-y-1">
          <Label htmlFor={`dose-${item.prescription_item_id}`}>
            Dose Instruction
          </Label>
          <Input
            id={`dose-${item.prescription_item_id}`}
            value={doseText}
            onChange={(e) => setDoseText(e.target.value)}
            placeholder="e.g., 1 tablet"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`freq-${item.prescription_item_id}`}>Frequency</Label>
          <Input
            id={`freq-${item.prescription_item_id}`}
            value={frequencyText}
            onChange={(e) => setFrequencyText(e.target.value)}
            placeholder="e.g., twice daily"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`status-${item.prescription_item_id}`}>
            Medication Status
          </Label>
          <Select
            value={status}
            onValueChange={(v) => setStatus(v as MedicationStatus)}
          >
            <SelectTrigger id={`status-${item.prescription_item_id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="otc">OTC</SelectItem>
              <SelectItem value="leftover">Leftover</SelectItem>
              <SelectItem value="historical">Historical</SelectItem>
              <SelectItem value="discontinued">Discontinued</SelectItem>
              <SelectItem value="uncertain">Uncertain</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor={`role-${item.prescription_item_id}`}>
            Confirmed By Role
          </Label>
          <Select
            value={confirmedByRole}
            onValueChange={(v) => setConfirmedByRole(v as ConfirmedByRole)}
          >
            <SelectTrigger id={`role-${item.prescription_item_id}`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="demo_reviewer">Demo reviewer</SelectItem>
              <SelectItem value="patient">Patient</SelectItem>
              <SelectItem value="caregiver">Caregiver</SelectItem>
              <SelectItem value="clinician">Clinician</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label htmlFor={`dur-${item.prescription_item_id}`}>
            Duration (Optional)
          </Label>
          <Input
            id={`dur-${item.prescription_item_id}`}
            value={durationText}
            onChange={(e) => setDurationText(e.target.value)}
            placeholder="e.g., 7 days"
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`route-${item.prescription_item_id}`}>
            Route (Optional)
          </Label>
          <Input
            id={`route-${item.prescription_item_id}`}
            value={routeText}
            onChange={(e) => setRouteText(e.target.value)}
            placeholder="oral"
          />
        </div>

        <div className="space-y-1 sm:col-span-2">
          <Label htmlFor={`timing-${item.prescription_item_id}`}>
            Timing Schedule (Optional — e.g., morning, evening)
          </Label>
          <Input
            id={`timing-${item.prescription_item_id}`}
            value={timingText}
            onChange={(e) => setTimingText(e.target.value)}
            placeholder="e.g., morning, evening, or leave blank if unscheduled"
          />
        </div>
      </div>

      <div className="space-y-1">
        <Label htmlFor={`notes-${item.prescription_item_id}`}>
          Audit Confirmation Notes (Optional)
        </Label>
        <Input
          id={`notes-${item.prescription_item_id}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Note source label verification or discrepancy"
        />
      </div>

      {formError && (
        <p className="text-xs font-semibold text-[#BA1A1A]" role="alert">
          {formError}
        </p>
      )}

      <div className="flex justify-end gap-2">
        <Button
          type="submit"
          variant="secondary"
          disabled={confirmMutation.isPending}
        >
          {confirmMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Saving confirmation...
            </>
          ) : (
            "Confirm & normalize entry"
          )}
        </Button>
      </div>
    </form>
  );
}

function MedicationReviewItemCard({
  item,
  provenanceItem,
  token,
  patientId,
  offlinePreview,
}: {
  item: ExtractedMedicationResponseItem;
  provenanceItem?: MedicationItemWithProvenance;
  token: string | null;
  patientId: string;
  offlinePreview: boolean;
}) {
  const [editing, setEditing] = useState(item.needs_confirmation);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const serverSignature = JSON.stringify([
    item.prescription_item_id,
    provenanceItem?.brand_name ?? item.brand_name,
    provenanceItem?.active_ingredient ?? item.active_ingredient,
    provenanceItem?.strength_value ?? item.strength?.value ?? null,
    provenanceItem?.strength_unit ?? item.strength?.unit ?? null,
    provenanceItem?.dose_text ?? item.dose_text,
    provenanceItem?.frequency_text ?? item.frequency_text,
    provenanceItem?.timing_text ?? "",
    provenanceItem?.duration_text ?? item.duration_text,
    provenanceItem?.route_text ?? item.route,
    provenanceItem?.status ?? item.status,
    item.needs_confirmation,
    item.normalization_status,
    provenanceItem?.confirmed_at ?? null,
    provenanceItem?.ingredient_components ?? [],
  ]);

  const savedComponents = provenanceItem?.ingredient_components ?? [];
  const savedTiming = provenanceItem?.timing_text;

  return (
    <div className="rounded-xl border border-[#DAD4C6] bg-[#FFFDF8] p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-semibold text-[#0F2342]">
              {provenanceItem?.brand_name ||
                item.brand_name ||
                "Unresolved medication entry"}
            </h3>
            <MedicationStatusBadge status={provenanceItem?.status ?? item.status} />
            <ConfirmationIndicator
              needsConfirmation={item.needs_confirmation}
              normalizationStatus={item.normalization_status}
            />
          </div>
          <p className="tabular-mono text-xs text-[#434E5E] bg-[#F4EFE4] rounded px-2.5 py-1.5 border border-[#E7E1D4]">
            Original wording: &ldquo;{item.source_text}&rdquo;
          </p>
          {(savedComponents.length > 0 || savedTiming) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {savedComponents.map((comp, idx) => (
                <span
                  key={idx}
                  className="tabular-mono rounded border border-[#C7D6C8] bg-[#E5EDE6]/70 px-2 py-0.5 text-[11px] font-medium text-[#1B4332]"
                >
                  {comp.active_ingredient} ({comp.strength_value}{" "}
                  {comp.strength_unit})
                </span>
              ))}
              {savedTiming && (
                <span className="tabular-mono rounded border border-[#B5DFE1] bg-[#E0F4F5]/75 px-2 py-0.5 text-[11px] font-medium text-[#004F52]">
                  Schedule: {savedTiming}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="tabular-mono text-xs font-semibold text-[#5A7A60]">
            Confidence: {formatConfidence(item.confidence)}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setEditing(!editing)}
          >
            {editing ? "Collapse form" : "Edit / Confirm"}
          </Button>
        </div>
      </div>

      {item.uncertainty_reasons.length > 0 && (
        <div className="rounded-lg border border-[#F2CFA4] bg-[#FFE8CC]/65 px-3 py-2 text-xs text-[#6B3400]">
          <p className="font-semibold flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Uncertainty &amp; missing-field notices
          </p>
          <ul className="mt-1 list-disc pl-5 space-y-0.5">
            {item.uncertainty_reasons.map((reason, idx) => (
              <li key={idx}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      {successNotice && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-[#B7DFBF] bg-[#E6F4EA] px-3 py-2 text-xs font-semibold text-[#0D4E20]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{successNotice}</span>
        </div>
      )}

      {editing && (
        <MedicationConfirmForm
          key={serverSignature}
          item={item}
          provenanceItem={provenanceItem}
          token={token}
          patientId={patientId}
          offlinePreview={offlinePreview}
          onConfirmed={(notice, needsConfirmation) => {
            setSuccessNotice(notice);
            if (!needsConfirmation) {
              setEditing(false);
            }
          }}
        />
      )}
    </div>
  );
}

export function IntakeView() {
  const searchParams = useSearchParams();
  const initialSourceId = searchParams.get("sourceId");

  const {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    patientId,
    patient,
  } = useResolvedPatientContext();

  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(
    initialSourceId
  );
  const [reextractDialogOpen, setReextractDialogOpen] = useState(false);
  const [reextractError, setReextractError] = useState<string | null>(null);

  // Typed / patient-reported form state
  const [textSourceType, setTextSourceType] = useState<
    "typed_text" | "patient_reported"
  >("typed_text");
  const [textSourceLabel, setTextSourceLabel] = useState("");
  const [textPrescriber, setTextPrescriber] = useState("");
  const [textDate, setTextDate] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [textError, setTextError] = useState<string | null>(null);
  const [textSuccess, setTextSuccess] = useState<string | null>(null);

  // File upload form state
  const [uploadSourceType, setUploadSourceType] = useState<"image" | "pdf">(
    "image"
  );
  const [uploadSourceLabel, setUploadSourceLabel] = useState("");
  const [uploadPrescriber, setUploadPrescriber] = useState("");
  const [uploadDate, setUploadDate] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const sourcesQuery = usePatientSourcesQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const medsQuery = usePatientMedicationsQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );

  const provenanceByItemId = useMemo(() => {
    const list = offlinePreview
      ? OFFLINE_PREVIEW_MEDICATIONS.medications
      : (medsQuery.data?.medications ?? []);
    const map = new Map<string, MedicationItemWithProvenance>();
    for (const m of list) {
      map.set(m.prescription_item_id, m);
    }
    return map;
  }, [offlinePreview, medsQuery.data?.medications]);
  const sources = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_SOURCES.sources
        : (sourcesQuery.data?.sources ?? []),
    [offlinePreview, sourcesQuery.data?.sources]
  );

  const validSelectedSourceId =
    selectedSourceId && sources.some((s) => s.source_id === selectedSourceId)
      ? selectedSourceId
      : null;

  const effectiveSourceId =
    validSelectedSourceId ?? sources.at(-1)?.source_id ?? null;

  const sourceDetailQuery = useSourceDetailQuery(
    token,
    effectiveSourceId,
    !offlinePreview && Boolean(effectiveSourceId)
  );

  const activeSourceDetail = offlinePreview
    ? (effectiveSourceId
        ? OFFLINE_PREVIEW_SOURCE_DETAILS[effectiveSourceId]
        : undefined) ??
      Object.values(OFFLINE_PREVIEW_SOURCE_DETAILS)[0] ??
      null
    : (sourceDetailQuery.data ?? null);

  const createTextMutation = useCreateTextSourceMutation(token, patientId);
  const uploadMutation = useUploadSourceMutation(token, patientId);
  const extractMutation = useExtractSourceMutation(token, patientId);

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    setTextError(null);
    setTextSuccess(null);

    if (!patientId || offlinePreview) {
      setTextError(
        "Connect to the live FastAPI backend with an active profile to submit new sources."
      );
      return;
    }

    const parsed = textSourceSchema.safeParse({
      source_type: textSourceType,
      source_label: textSourceLabel,
      prescriber_label: textPrescriber,
      prescription_date: textDate,
      original_text: originalText,
    });

    if (!parsed.success) {
      setTextError(
        parsed.error.issues[0]?.message ?? "Please complete required intake fields."
      );
      return;
    }

    try {
      const created = await createTextMutation.mutateAsync({
        patient_id: patientId,
        source_type: parsed.data.source_type,
        source_label: parsed.data.source_label,
        prescriber_label: parsed.data.prescriber_label || null,
        prescription_date: parsed.data.prescription_date || null,
        original_text: parsed.data.original_text,
      });
      setSelectedSourceId(created.source_id);
      await extractMutation.mutateAsync({
        source_id: created.source_id,
        force_reextract: false,
      });
      setTextSuccess(
        `Source "${created.source_label}" registered and extracted for verification.`
      );
      setTextSourceLabel("");
      setTextPrescriber("");
      setOriginalText("");
    } catch (err) {
      setTextError(formatApiError(err));
    }
  };

  const handleSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    setUploadProgress(null);

    if (!patientId || offlinePreview) {
      setUploadError(
        "Connect to the live FastAPI backend with an active profile to upload files."
      );
      return;
    }

    const metaParsed = fileUploadMetadataSchema.safeParse({
      source_type: uploadSourceType,
      source_label: uploadSourceLabel,
      prescriber_label: uploadPrescriber,
      prescription_date: uploadDate,
    });
    if (!metaParsed.success) {
      setUploadError(
        metaParsed.error.issues[0]?.message ?? "Provide a valid document label."
      );
      return;
    }

    const fileCheck = validateUploadFile(selectedFile, uploadSourceType);
    if (fileCheck) {
      setUploadError(fileCheck);
      return;
    }

    try {
      setUploadProgress("Validating signature & storing privately...");
      const uploaded = await uploadMutation.mutateAsync({
        patientId,
        sourceType: uploadSourceType,
        sourceLabel: metaParsed.data.source_label,
        prescriberLabel: metaParsed.data.prescriber_label || undefined,
        prescriptionDate: metaParsed.data.prescription_date || undefined,
        file: selectedFile!,
      });
      setSelectedSourceId(uploaded.source_id);
      setUploadProgress("Running synthetic extraction gate...");
      await extractMutation.mutateAsync({
        source_id: uploaded.source_id,
        force_reextract: false,
      });
      setUploadProgress(
        `Uploaded "${uploaded.source_label}" (${uploaded.file_mime_type}). Ready for manual field confirmation.`
      );
      setUploadSourceLabel("");
      setUploadPrescriber("");
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err) {
      setUploadProgress(null);
      setUploadError(formatApiError(err));
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (file.type === "application/pdf") {
        setUploadSourceType("pdf");
      } else if (file.type.startsWith("image/")) {
        setUploadSourceType("image");
      }
      setUploadError(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 1 · Multi-Source Intake & Verification"
        title="Prescription & Bottle Intake"
        description="Upload prescription PDFs or bottle photos, or type medication label wording. Every extracted item stays marked for confirmation until verified."
        actions={
          <Button asChild variant="outline">
            <Link href="/stack">
              <Layers className="h-4 w-4" aria-hidden="true" />
              View medication stack
            </Link>
          </Button>
        }
      />

      <InformationalDisclaimerBanner />

      {!hydrated ? (
        <LoadingState title="Restoring intake session" />
      ) : !isAuthenticated ? (
        <SessionRequiredState featureName="prescription intake and verification" />
      ) : !patient ? (
        <EmptyState
          title="Select or create a synthetic profile first"
          description="Use the profile menu in the top bar or complete onboarding to create a synthetic patient profile before adding prescription sources."
          action={
            <>
              <Button asChild variant="primary">
                <Link href="/onboarding">Start Patient Onboarding</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/">Return to Dashboard</Link>
              </Button>
            </>
          }
        />
      ) : patient.consent_status === "withdrawn" ? (
        <PermissionDeniedState
          code="CONSENT_WITHDRAWN"
          message={`Patient-level consent for "${patient.display_label}" has been withdrawn. Registering new sources, running extraction, and confirming medications are blocked.`}
        />
      ) : !offlinePreview && sourcesQuery.isLoading ? (
        <LoadingState title="Loading prescription sources" />
      ) : !offlinePreview && sourcesQuery.isError ? (
        <SmartQueryErrorState
          error={sourcesQuery.error}
          onRetry={() => void sourcesQuery.refetch()}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-12 items-start">
          {/* Left Column (7 cols): Intake Forms */}
          <div className="space-y-5 xl:col-span-7">
            <Card className="stitch-frame-inner">
              <CardHeader>
                <CardTitle>Add a Prescription Source</CardTitle>
                <CardDescription>
                  Choose document upload (PNG, JPEG, or PDF up to 5 MB) or typed
                  label entry. After submission, the backend runs extraction
                  without guessing missing fields.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue="typed">
                  <TabsList className="w-full justify-start">
                    <TabsTrigger value="typed">
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      Typed / Patient-Reported
                    </TabsTrigger>
                    <TabsTrigger value="upload">
                      <FileUp className="h-4 w-4" aria-hidden="true" />
                      Upload PDF or Photo
                    </TabsTrigger>
                  </TabsList>

                  {/* Typed / Patient-Reported Entry */}
                  <TabsContent value="typed">
                    <form onSubmit={handleSubmitText} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="typed-source-type">Source Type</Label>
                          <Select
                            value={textSourceType}
                            onValueChange={(v) =>
                              setTextSourceType(
                                v as "typed_text" | "patient_reported"
                              )
                            }
                          >
                            <SelectTrigger id="typed-source-type">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="typed_text">
                                Typed Prescription (typed_text)
                              </SelectItem>
                              <SelectItem value="patient_reported">
                                OTC / Patient-Reported (patient_reported)
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="typed-source-label">
                            Source Label <span aria-hidden="true">*</span>
                          </Label>
                          <Input
                            id="typed-source-label"
                            value={textSourceLabel}
                            onChange={(e) => setTextSourceLabel(e.target.value)}
                            placeholder="e.g., Synthetic Clinic C or OTC Relief"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="typed-prescriber">
                            Prescriber or Pharmacy (Optional)
                          </Label>
                          <Input
                            id="typed-prescriber"
                            value={textPrescriber}
                            onChange={(e) => setTextPrescriber(e.target.value)}
                            placeholder="e.g., Urgent Care Clinic (Synthetic)"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="typed-date">
                            Prescription Date (Optional)
                          </Label>
                          <Input
                            id="typed-date"
                            type="date"
                            value={textDate}
                            onChange={(e) => setTextDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="typed-original-text">
                            Medication Label Text <span aria-hidden="true">*</span>
                          </Label>
                          <button
                            type="button"
                            onClick={() => {
                              setTextSourceType("patient_reported");
                              setTextSourceLabel("Synthetic OTC Relief Package");
                              setTextPrescriber("Pharmacy Shelf (Synthetic)");
                              setOriginalText(
                                "SynthOTC Relief 500 mg 1 caplet twice daily"
                              );
                            }}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#00696D] hover:underline cursor-pointer"
                          >
                            <Sparkles className="h-3 w-3" aria-hidden="true" />
                            Insert synthetic example
                          </button>
                        </div>
                        <Textarea
                          id="typed-original-text"
                          value={originalText}
                          onChange={(e) => setOriginalText(e.target.value)}
                          placeholder="e.g., SynthBrand Alpha 500 mg 1 tablet once daily"
                          required
                        />
                        <p className="text-xs text-[#647080]">
                          Tip: Separate multiple entries with newlines or
                          semicolons. Supported synthetic brands include{" "}
                          <code className="tabular-mono">SynthBrand Alpha</code>,{" "}
                          <code className="tabular-mono">SynthBrand Beta</code>,{" "}
                          <code className="tabular-mono">SynthBrand Gamma</code>,{" "}
                          <code className="tabular-mono">SynthOTC Relief</code>,{" "}
                          and <code className="tabular-mono">SynthCombo Dual</code>.
                        </p>
                      </div>

                      {textError && (
                        <p
                          className="text-xs font-semibold text-[#BA1A1A]"
                          role="alert"
                        >
                          {textError}
                        </p>
                      )}
                      {textSuccess && (
                        <p
                          className="text-xs font-semibold text-[#146C2E]"
                          role="status"
                        >
                          {textSuccess}
                        </p>
                      )}

                      <Button
                        type="submit"
                        variant="primary"
                        disabled={
                          createTextMutation.isPending ||
                          extractMutation.isPending
                        }
                      >
                        {createTextMutation.isPending ||
                        extractMutation.isPending ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                            Extracting medication details...
                          </>
                        ) : (
                          "Save source & run extraction"
                        )}
                      </Button>
                    </form>
                  </TabsContent>

                  {/* File Upload */}
                  <TabsContent value="upload">
                    <form onSubmit={handleSubmitUpload} className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label htmlFor="upload-source-type">
                            Document Format
                          </Label>
                          <Select
                            value={uploadSourceType}
                            onValueChange={(v) =>
                              setUploadSourceType(v as "image" | "pdf")
                            }
                          >
                            <SelectTrigger id="upload-source-type">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="image">
                                Bottle / Label Photo (PNG or JPEG)
                              </SelectItem>
                              <SelectItem value="pdf">
                                Discharge / Rx PDF (PDF)
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="upload-source-label">
                            Source Label <span aria-hidden="true">*</span>
                          </Label>
                          <Input
                            id="upload-source-label"
                            value={uploadSourceLabel}
                            onChange={(e) =>
                              setUploadSourceLabel(e.target.value)
                            }
                            placeholder="e.g., Leftover Home Bottle Photo"
                            required
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="upload-prescriber">
                            Prescriber or Clinic (Optional)
                          </Label>
                          <Input
                            id="upload-prescriber"
                            value={uploadPrescriber}
                            onChange={(e) =>
                              setUploadPrescriber(e.target.value)
                            }
                            placeholder="Optional provenance note"
                          />
                        </div>

                        <div className="space-y-1.5">
                          <Label htmlFor="upload-date">
                            Prescription Date (Optional)
                          </Label>
                          <Input
                            id="upload-date"
                            type="date"
                            value={uploadDate}
                            onChange={(e) => setUploadDate(e.target.value)}
                          />
                        </div>
                      </div>

                      <div
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragActive(true);
                        }}
                        onDragLeave={() => setDragActive(false)}
                        onDrop={handleDrop}
                        className={`stitch-border rounded-xl p-7 text-center transition-colors ${
                          dragActive
                            ? "bg-[#DFEFEF]/65 border-[#00696D]"
                            : "bg-[#F7F2E7]/85"
                        }`}
                      >
                        <UploadCloud
                          className="mx-auto h-8 w-8 text-[#1B4332]"
                          aria-hidden="true"
                        />
                        <p className="mt-2 text-sm font-semibold text-[#0F2342]">
                          Drag and drop prescription PDF or bottle photo
                        </p>
                        <p className="mt-1 text-xs text-[#434E5E]">
                          Accepted: PNG, JPEG, or PDF · Max 5 MB · Stored
                          privately without exposing storage paths
                        </p>

                        <div className="mt-4 flex flex-col items-center gap-2">
                          <Label
                            htmlFor="prescription-file-input"
                            className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-lg border border-[#DAD4C6] bg-[#FFFDF8] px-4 py-2 text-xs font-semibold text-[#0F2342] hover:bg-[#F4EFE4]"
                          >
                            Browse local file
                          </Label>
                          <input
                            ref={fileInputRef}
                            id="prescription-file-input"
                            type="file"
                            accept="image/png,image/jpeg,application/pdf"
                            className="visually-hidden"
                            onChange={(e) => {
                              const file = e.target.files?.[0] ?? null;
                              setSelectedFile(file);
                              setUploadError(null);
                              if (file?.type === "application/pdf") {
                                setUploadSourceType("pdf");
                              } else if (file?.type.startsWith("image/")) {
                                setUploadSourceType("image");
                              }
                            }}
                          />
                          {selectedFile && (
                            <p className="tabular-mono text-xs font-medium text-[#1B4332]">
                              Selected: {selectedFile.name} (
                              {Math.round(selectedFile.size / 1024)} KB)
                            </p>
                          )}
                        </div>
                      </div>

                      {uploadError && (
                        <p
                          className="text-xs font-semibold text-[#BA1A1A]"
                          role="alert"
                        >
                          {uploadError}
                        </p>
                      )}
                      {uploadProgress && (
                        <p
                          className="text-xs font-semibold text-[#004F52]"
                          role="status"
                        >
                          {uploadProgress}
                        </p>
                      )}

                      <Button
                        type="submit"
                        variant="primary"
                        disabled={
                          uploadMutation.isPending || extractMutation.isPending
                        }
                      >
                        {uploadMutation.isPending ||
                        extractMutation.isPending ? (
                          <>
                            <Loader2
                              className="h-4 w-4 animate-spin"
                              aria-hidden="true"
                            />
                            Uploading &amp; staging...
                          </>
                        ) : (
                          "Upload file & stage for review"
                        )}
                      </Button>
                    </form>
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            {/* Next steps explanation */}
            <Card className="bg-[#F4EFE4]/65">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  What happens next in the safety pipeline
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs leading-relaxed text-[#434E5E] space-y-1.5">
                <p>
                  1. <strong>Extraction &amp; Uncertainty Gate:</strong>{" "}
                  Original wording is preserved. Missing strength, dose, or
                  frequency flags the item with{" "}
                  <code className="tabular-mono">needs_confirmation</code>.
                </p>
                <p>
                  2. <strong>Human Confirmation Audit:</strong> Confirming
                  fields records an append-only audit event and runs approved
                  catalogue normalization.
                </p>
                <p>
                  3. <strong>Stack Consolidation:</strong> Proceed to the
                  Medication Stack screen to combine all patient sources into a
                  snapshot for full-stack rule evaluation.
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Right Column (5 cols): Verification Queue */}
          <div className="space-y-4 xl:col-span-5">
            <Card className="ivory-panel-elevated">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Extraction Verification Queue</CardTitle>
                    <CardDescription>
                      Select a registered source to review extracted entries and
                      record human confirmation.
                    </CardDescription>
                  </div>
                  <Badge variant="forest">
                    {sources.length}{" "}
                    {sources.length === 1 ? "source" : "sources"}
                  </Badge>
                </div>

                {sources.length > 0 && (
                  <div className="pt-2">
                    <Label htmlFor="source-queue-select" className="mb-1.5">
                      Inspecting source
                    </Label>
                    <Select
                      value={effectiveSourceId ?? ""}
                      onValueChange={(val) => setSelectedSourceId(val)}
                    >
                      <SelectTrigger id="source-queue-select">
                        <SelectValue placeholder="Choose a prescription source" />
                      </SelectTrigger>
                      <SelectContent>
                        {sources.map((src) => (
                          <SelectItem key={src.source_id} value={src.source_id}>
                            {src.source_label} ({src.extraction_status})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-4">
                {sources.length === 0 ? (
                  <EmptyState
                    title="Verification queue is empty"
                    description="Register a typed medication note or upload a prescription file on the left to inspect extracted fields here."
                  />
                ) : !offlinePreview && sourceDetailQuery.isLoading ? (
                  <LoadingState title="Loading extracted medication entries" />
                ) : !offlinePreview && sourceDetailQuery.isError ? (
                  <SmartQueryErrorState
                    error={sourceDetailQuery.error}
                    onRetry={() => void sourceDetailQuery.refetch()}
                  />
                ) : activeSourceDetail ? (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/70 px-3.5 py-2.5 text-xs">
                      <div className="space-y-0.5">
                        <span className="font-semibold text-[#0F2342]">
                          {activeSourceDetail.source_label}
                        </span>
                        <div className="tabular-mono text-[#434E5E]">
                          Version {activeSourceDetail.extraction_version} ·{" "}
                          {formatUtcTimestamp(activeSourceDetail.created_at)}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <ExtractionStatusBadge
                          status={activeSourceDetail.extraction_status}
                        />
                        {!offlinePreview &&
                          activeSourceDetail.medications.length > 0 && (() => {
                            const hasConfirmedHistory =
                              activeSourceDetail.medications.some((m) =>
                                Boolean(
                                  provenanceByItemId.get(m.prescription_item_id)
                                    ?.confirmed_at
                                )
                              );
                            return (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={hasConfirmedHistory}
                                title={
                                  hasConfirmedHistory
                                    ? "Re-extraction is disabled after confirmation audit history is recorded"
                                    : "Re-run extraction on unconfirmed source"
                                }
                                onClick={() => {
                                  if (hasConfirmedHistory) return;
                                  setReextractError(null);
                                  setReextractDialogOpen(true);
                                }}
                              >
                                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                                Re-extract
                              </Button>
                            );
                          })()}
                      </div>
                    </div>

                    {!offlinePreview &&
                      activeSourceDetail.medications.some((m) =>
                        Boolean(
                          provenanceByItemId.get(m.prescription_item_id)
                            ?.confirmed_at
                        )
                      ) && (
                        <div className="rounded-lg border border-[#D5CCB9] bg-[#F2ECE0]/70 px-3 py-2 text-xs text-[#434E5E]">
                          <strong>Re-extraction locked:</strong> Confirmation
                          audit history has already been recorded for this
                          source. Use <em>Edit / Confirm</em> on an entry below
                          to append a new confirmation audit event.
                        </div>
                      )}

                    {activeSourceDetail.document_warnings.length > 0 && (
                      <div className="rounded-lg border border-[#B5DFE1] bg-[#E0F4F5]/65 p-3 text-xs text-[#004F52]">
                        <p className="font-semibold">Document notices:</p>
                        <ul className="mt-1 list-disc pl-4 space-y-0.5">
                          {activeSourceDetail.document_warnings.map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {activeSourceDetail.medications.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-[#DAD4C6] p-5 text-center space-y-3">
                        <p className="text-sm text-[#434E5E]">
                          No extracted items stored for this source yet.
                        </p>
                        {!offlinePreview && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={extractMutation.isPending}
                            onClick={() =>
                              void extractMutation.mutateAsync({
                                source_id: activeSourceDetail.source_id,
                                force_reextract: false,
                              })
                            }
                          >
                            Run extraction now
                          </Button>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {activeSourceDetail.medications.map((item) => (
                          <MedicationReviewItemCard
                            key={item.prescription_item_id}
                            item={item}
                            provenanceItem={provenanceByItemId.get(
                              item.prescription_item_id
                            )}
                            token={token}
                            patientId={patient.patient_id}
                            offlinePreview={offlinePreview}
                          />
                        ))}
                      </div>
                    )}

                    <div className="flex justify-end pt-2 border-t border-[#E7E1D4]">
                      <Button asChild variant="primary" size="sm">
                        <Link href="/stack">
                          Proceed to Medication Stack
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeSourceDetail && (
        <ConfirmActionDialog
          open={reextractDialogOpen}
          onOpenChange={setReextractDialogOpen}
          title="Re-run source extraction?"
          description="Re-running extraction supersedes prior unconfirmed extracted entries for this source and generates a fresh extraction version."
          confirmLabel="Run re-extraction"
          variant="secondary"
          loading={extractMutation.isPending}
          error={reextractError}
          onConfirm={async () => {
            setReextractError(null);
            const hasConfirmedHistory = activeSourceDetail.medications.some(
              (m) =>
                Boolean(
                  provenanceByItemId.get(m.prescription_item_id)?.confirmed_at
                )
            );
            if (hasConfirmedHistory) {
              setReextractError(
                "Re-extraction cannot run because confirmation audit history is already recorded for this source. Use Edit / Confirm on individual entries instead."
              );
              return;
            }
            try {
              await extractMutation.mutateAsync({
                source_id: activeSourceDetail.source_id,
                force_reextract: true,
              });
              setReextractDialogOpen(false);
            } catch (err) {
              if (
                err instanceof ApiClientError &&
                err.code === "CONFIRMATION_ALREADY_RECORDED"
              ) {
                setReextractError(
                  "Re-extraction is blocked because this source already has confirmed medication audit history. Edit individual entries directly to record an updated confirmation."
                );
              } else {
                setReextractError(formatApiError(err));
              }
            }
          }}
        />
      )}
    </div>
  );
}
