"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Filter,
  HelpCircle,
  Layers,
  Loader2,
  Plus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import {
  useCreateStackMutation,
  usePatientAnalysesQuery,
  usePatientMedicationsQuery,
  usePatientSourcesQuery,
  usePatientStacksQuery,
  useRunAnalysisMutation,
  useStackDetailQuery,
} from "@/lib/api/hooks";
import { formatApiError } from "@/lib/api/client";
import type { MedicationStatus } from "@/lib/api/types";
import {
  OFFLINE_PREVIEW_MEDICATIONS,
  OFFLINE_PREVIEW_SOURCES,
  OFFLINE_PREVIEW_STACKS,
  OFFLINE_PREVIEW_STACK_DETAIL,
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
import { Input, Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ConfirmationIndicator,
  InformationalDisclaimerBanner,
  MedicationStatusBadge,
  SourceBadge,
} from "@/components/clinical/StatusIndicators";
import {
  EmptyState,
  LoadingState,
  PermissionDeniedState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatConfidence, formatStrength, formatUtcTimestamp } from "@/lib/utils";

export function MedicationStackView() {
  const router = useRouter();
  const {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    patientId,
    patient,
  } = useResolvedPatientContext();

  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stackLabel, setStackLabel] = useState("");
  const [buildError, setBuildError] = useState<string | null>(null);
  const [buildSuccess, setBuildSuccess] = useState<string | null>(null);

  const medsQuery = usePatientMedicationsQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const sourcesQuery = usePatientSourcesQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const stacksQuery = usePatientStacksQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const analysesQuery = usePatientAnalysesQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );

  const latestStackSummary = offlinePreview
    ? OFFLINE_PREVIEW_STACKS.stacks.at(-1)
    : stacksQuery.data?.stacks.at(-1);

  const stackDetailQuery = useStackDetailQuery(
    token,
    latestStackSummary?.stack_id ?? null,
    !offlinePreview && Boolean(latestStackSummary?.stack_id)
  );

  const createStackMutation = useCreateStackMutation(token, patientId);
  const runAnalysisMutation = useRunAnalysisMutation(token, patientId);

  const medications = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_MEDICATIONS.medications
        : (medsQuery.data?.medications ?? []),
    [offlinePreview, medsQuery.data?.medications]
  );
  const sources = offlinePreview
    ? OFFLINE_PREVIEW_SOURCES.sources
    : (sourcesQuery.data?.sources ?? []);
  const latestStack = offlinePreview
    ? OFFLINE_PREVIEW_STACK_DETAIL
    : (stackDetailQuery.data ?? null);

  const filteredMedications = useMemo(() => {
    return medications.filter((item) => {
      if (sourceFilter !== "all" && item.source_id !== sourceFilter) {
        return false;
      }
      if (
        statusFilter !== "all" &&
        item.status !== (statusFilter as MedicationStatus)
      ) {
        return false;
      }
      return true;
    });
  }, [medications, sourceFilter, statusFilter]);

  // Detect duplicate active ingredients across distinct sources for clear visibility (never merged!)
  const ingredientCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of medications) {
      const codes =
        item.active_ingredients.length > 0
          ? item.active_ingredients
          : item.active_ingredient
            ? [item.active_ingredient]
            : [];
      for (const code of codes) {
        map.set(code, (map.get(code) ?? 0) + 1);
      }
    }
    return map;
  }, [medications]);

  const handleConsolidateAndAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    setBuildError(null);
    setBuildSuccess(null);

    if (!patient || offlinePreview) {
      setBuildError(
        "Connect to the live FastAPI backend with an active profile to persist a new medication stack snapshot."
      );
      return;
    }
    if (medications.length === 0) {
      setBuildError("Add at least one medication entry in Intake first.");
      return;
    }

    try {
      const newStack = await createStackMutation.mutateAsync({
        patient_id: patient.patient_id,
        stack_label:
          stackLabel.trim() ||
          `Consolidated Stack (${medications.length} entries)`,
        previous_stack_id: latestStackSummary?.stack_id ?? null,
        trigger_source_id: sources.at(-1)?.source_id ?? null,
        prescription_item_ids: medications.map((m) => m.prescription_item_id),
      });

      const ruleMode =
        patient.consent_status === "synthetic_demo"
          ? "synthetic_demo_only"
          : "reviewed_clinical_only";

      const analysis = await runAnalysisMutation.mutateAsync({
        stack_id: newStack.stack_id,
        rule_mode: ruleMode,
        previous_analysis_id:
          analysesQuery.data?.analyses.at(-1)?.analysis_id ?? null,
        trigger_source_id: sources.at(-1)?.source_id ?? null,
      });

      setBuildSuccess(
        `Created stack snapshot (${newStack.included_items} eligible, ${newStack.excluded_uncertain_items} excluded uncertain) and completed evaluation.`
      );
      setStackLabel("");
      router.push(`/analysis?analysisId=${encodeURIComponent(analysis.analysis_id)}`);
    } catch (err) {
      setBuildError(formatApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 2 · Source-Aware Consolidation"
        title="Normalized Medication Stack"
        description="View every medication entry across prescriptions, OTC purchases, and leftover bottles. Entries from distinct sources are never silently merged, and unconfirmed items stay visibly excluded from rule arithmetic."
        actions={
          <>
            <Button asChild variant="outline">
              <Link href="/intake">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add source
              </Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/analysis">
                <Activity className="h-4 w-4" aria-hidden="true" />
                Compound risk analysis
              </Link>
            </Button>
          </>
        }
      />

      <InformationalDisclaimerBanner />

      {!hydrated ? (
        <LoadingState title="Restoring medication stack" />
      ) : !isAuthenticated ? (
        <SessionRequiredState featureName="the consolidated medication stack" />
      ) : !patient ? (
        <EmptyState
          title="No active profile selected"
          description="Select or seed a synthetic profile from the top header to inspect its consolidated medication stack."
          action={
            <>
              <Button asChild variant="primary">
                <Link href="/onboarding">Start Onboarding</Link>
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
          message={`Patient-level consent for "${patient.display_label}" has been withdrawn. Stack building and evaluation are blocked.`}
        />
      ) : !offlinePreview && medsQuery.isLoading ? (
        <LoadingState title="Loading source-attributed medication stack" />
      ) : !offlinePreview && medsQuery.isError ? (
        <SmartQueryErrorState
          error={medsQuery.error}
          onRetry={() => void medsQuery.refetch()}
        />
      ) : medications.length === 0 ? (
        <EmptyState
          title="No medication entries in this profile yet"
          description="Register and extract at least one prescription or patient-reported source in Prescription Intake."
          action={
            <Button asChild variant="primary">
              <Link href="/intake">Go to Prescription Intake</Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Filter Bar & Snapshot Builder */}
          <div className="grid gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
                  <Filter className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Filter Entries by Source &amp; Status</span>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="stack-source-filter">Prescription Source</Label>
                  <Select value={sourceFilter} onValueChange={setSourceFilter}>
                    <SelectTrigger id="stack-source-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        All sources ({sources.length})
                      </SelectItem>
                      {sources.map((src) => (
                        <SelectItem key={src.source_id} value={src.source_id}>
                          {src.source_label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="stack-status-filter">Medication Status</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger id="stack-status-filter">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All statuses</SelectItem>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="otc">OTC</SelectItem>
                      <SelectItem value="leftover">Leftover</SelectItem>
                      <SelectItem value="historical">Historical</SelectItem>
                      <SelectItem value="discontinued">Discontinued</SelectItem>
                      <SelectItem value="uncertain">Uncertain</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-5 border-[#C7D6C8] bg-[#E5EDE6]/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">
                  Create Snapshot &amp; Evaluate Full Stack
                </CardTitle>
                <CardDescription className="text-xs">
                  Persists an immutable stack snapshot ({medications.length}{" "}
                  entries) and runs deterministic rule evaluation.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={handleConsolidateAndAnalyze}
                  className="space-y-2.5"
                >
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="flex-1">
                      <Label htmlFor="new-stack-label" className="visually-hidden">
                        Stack snapshot label
                      </Label>
                      <Input
                        id="new-stack-label"
                        value={stackLabel}
                        onChange={(e) => setStackLabel(e.target.value)}
                        placeholder="Optional label (e.g., Stack after OTC)"
                      />
                    </div>
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={
                        createStackMutation.isPending ||
                        runAnalysisMutation.isPending
                      }
                    >
                      {createStackMutation.isPending ||
                      runAnalysisMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Evaluating...
                        </>
                      ) : (
                        <>
                          Evaluate stack
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </>
                      )}
                    </Button>
                  </div>
                  {buildError && (
                    <p
                      className="text-xs font-semibold text-[#BA1A1A]"
                      role="alert"
                    >
                      {buildError}
                    </p>
                  )}
                  {buildSuccess && (
                    <p
                      className="text-xs font-semibold text-[#146C2E]"
                      role="status"
                    >
                      {buildSuccess}
                    </p>
                  )}
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Latest persisted stack summary */}
          {latestStack && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DAD4C6] bg-[#FFFDF8]/90 px-4 py-3 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Layers className="h-4 w-4 text-[#1B4332]" aria-hidden="true" />
                <span className="font-semibold text-[#0F2342]">
                  Latest Snapshot: {latestStack.stack_label || "Unnamed Stack"}
                </span>
                <span className="tabular-mono text-[#647080]">
                  · {formatUtcTimestamp(latestStack.created_at)}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="verified">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>{latestStack.included_items} eligible for evaluation</span>
                </Badge>
                {latestStack.excluded_uncertain_items > 0 && (
                  <Badge variant="moderate">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {latestStack.excluded_uncertain_items} excluded
                      (unconfirmed)
                    </span>
                  </Badge>
                )}
              </div>
            </div>
          )}

          {/* Responsive Stack Table (Desktop) + Card Stack (Mobile) */}
          <Card className="ivory-panel-elevated stitch-frame-inner">
            <CardHeader>
              <CardTitle>
                Source-Preserved Medication Entries ({filteredMedications.length})
              </CardTitle>
              <CardDescription>
                Each row preserves its original source document, normalization
                state, and combination ingredient breakdown.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {filteredMedications.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-[#434E5E]">
                    No medication entries match the selected filters.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSourceFilter("all");
                      setStatusFilter("all");
                    }}
                  >
                    Reset filters
                  </Button>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Normalized medication stack table"
                    className="table-scroll-region hidden md:block"
                  >
                    <table className="w-full border-collapse text-left text-sm">
                      <caption className="visually-hidden">
                        Consolidated medication stack entries with source
                        attribution, active ingredients, regimen, status, and
                        confirmation state
                      </caption>
                      <thead>
                        <tr className="border-b border-[#DAD4C6] text-xs font-semibold uppercase tracking-wider text-[#647080]">
                          <th scope="col" className="py-3 pr-4">
                            Medication &amp; Ingredient
                          </th>
                          <th scope="col" className="py-3 pr-4">
                            Source Provenance
                          </th>
                          <th scope="col" className="py-3 pr-4">
                            Strength &amp; Regimen
                          </th>
                          <th scope="col" className="py-3 pr-4">
                            Status
                          </th>
                          <th scope="col" className="py-3">
                            Confirmation &amp; Normalization
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E1D4]">
                        {filteredMedications.map((item) => {
                          const codes =
                            item.active_ingredients.length > 0
                              ? item.active_ingredients
                              : item.active_ingredient
                                ? [item.active_ingredient]
                                : [];
                          const hasDuplicateIngredient = codes.some(
                            (c) => (ingredientCounts.get(c) ?? 0) > 1
                          );

                          return (
                            <tr
                              key={item.prescription_item_id}
                              className={
                                item.needs_confirmation
                                  ? "bg-[#FFE8CC]/30"
                                  : hasDuplicateIngredient
                                    ? "bg-[#F7EAE8]/40"
                                    : "bg-transparent"
                              }
                            >
                              <th scope="row" className="py-4 pr-4 align-top font-normal">
                                <div className="font-semibold text-[#0F2342]">
                                  {item.brand_name || "Unresolved wording"}
                                </div>
                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                  {item.ingredient_components.length > 0 ? (
                                    item.ingredient_components.map((comp, idx) => (
                                      <span
                                        key={idx}
                                        className="tabular-mono rounded border border-[#C7D6C8] bg-[#E5EDE6]/70 px-2 py-0.5 text-xs font-medium text-[#1B4332]"
                                      >
                                        {comp.active_ingredient} (
                                        {comp.strength_value} {comp.strength_unit})
                                      </span>
                                    ))
                                  ) : codes.length > 0 ? (
                                    codes.map((code) => (
                                      <span
                                        key={code}
                                        className="tabular-mono rounded border border-[#C7D6C8] bg-[#E5EDE6]/70 px-2 py-0.5 text-xs font-medium text-[#1B4332]"
                                      >
                                        {code}
                                      </span>
                                    ))
                                  ) : (
                                    <span className="text-xs italic text-[#9A4D00]">
                                      Ingredient unverified
                                    </span>
                                  )}
                                  {hasDuplicateIngredient && (
                                    <Badge variant="high">Shared ingredient</Badge>
                                  )}
                                </div>
                                <p className="mt-1 text-xs text-[#647080]">
                                  &ldquo;{item.source_text}&rdquo;
                                </p>
                              </th>

                              <td className="py-4 pr-4 align-top">
                                <SourceBadge
                                  sourceType={item.source_type}
                                  label={item.source_label}
                                />
                                {item.prescriber_label && (
                                  <p className="mt-1 text-xs text-[#434E5E]">
                                    {item.prescriber_label}
                                  </p>
                                )}
                              </td>

                              <td className="py-4 pr-4 align-top">
                                <div className="tabular-mono text-xs font-semibold text-[#0F2342]">
                                  {formatStrength(
                                    item.strength_value,
                                    item.strength_unit,
                                    item.strength_text
                                  )}
                                </div>
                                <div className="mt-1 text-xs text-[#434E5E]">
                                  {[
                                    item.dose_text || "Dose missing",
                                    item.frequency_text || "Frequency missing",
                                    item.timing_text,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </div>
                                {item.route_text && (
                                  <div className="mt-0.5 text-xs text-[#647080]">
                                    Route: {item.route_text}
                                  </div>
                                )}
                              </td>

                              <td className="py-4 pr-4 align-top">
                                <MedicationStatusBadge status={item.status} />
                              </td>

                              <td className="py-4 align-top space-y-1.5">
                                <ConfirmationIndicator
                                  needsConfirmation={item.needs_confirmation}
                                  normalizationStatus={item.normalization_status}
                                />
                                <div className="tabular-mono text-xs text-[#647080]">
                                  Confidence:{" "}
                                  {formatConfidence(item.extraction_confidence)}
                                </div>
                                {item.uncertainty_reasons.length > 0 && (
                                  <p className="text-xs text-[#9A4D00]">
                                    {item.uncertainty_reasons[0]}
                                  </p>
                                )}
                                {item.needs_confirmation && (
                                  <div>
                                    <Button
                                      asChild
                                      variant="outline"
                                      size="sm"
                                      className="mt-1"
                                    >
                                      <Link
                                        href={`/intake?sourceId=${encodeURIComponent(item.source_id)}`}
                                      >
                                        Confirm in intake
                                      </Link>
                                    </Button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card Layout */}
                  <div className="space-y-3 md:hidden">
                    {filteredMedications.map((item) => (
                      <div
                        key={item.prescription_item_id}
                        className="rounded-xl border border-[#DAD4C6] bg-[#FFFDF8] p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="font-display text-base font-semibold text-[#0F2342]">
                              {item.brand_name || "Unresolved medication"}
                            </h3>
                            <p className="text-xs text-[#434E5E]">
                              {item.source_label}
                            </p>
                          </div>
                          <MedicationStatusBadge status={item.status} />
                        </div>

                        <div className="tabular-mono text-xs text-[#0F2342]">
                          {formatStrength(
                            item.strength_value,
                            item.strength_unit,
                            item.strength_text
                          )}{" "}
                          · {item.dose_text || "Dose missing"} ·{" "}
                          {item.frequency_text || "Frequency missing"}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <ConfirmationIndicator
                            needsConfirmation={item.needs_confirmation}
                            normalizationStatus={item.normalization_status}
                          />
                          {item.active_ingredient && (
                            <span className="tabular-mono rounded bg-[#E5EDE6] px-2 py-0.5 text-xs text-[#1B4332]">
                              {item.active_ingredient}
                            </span>
                          )}
                        </div>

                        {item.needs_confirmation && (
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#FFE8CC]/60 px-3 py-2 text-xs text-[#6B3400]">
                            <span className="flex items-center gap-1">
                              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              Excluded until confirmed
                            </span>
                            <Link
                              href={`/intake?sourceId=${encodeURIComponent(item.source_id)}`}
                              className="font-semibold underline"
                            >
                              Verify
                            </Link>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
