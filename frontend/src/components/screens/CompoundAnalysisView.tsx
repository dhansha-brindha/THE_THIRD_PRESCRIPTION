"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ClipboardCheck,
  Loader2,
  Play,
  SlidersHorizontal,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import {
  useAnalysisDetailQuery,
  usePatientAnalysesQuery,
  usePatientContextQuery,
  usePatientStacksQuery,
  useRunAnalysisMutation,
  useUpdatePatientContextMutation,
} from "@/lib/api/hooks";
import { formatApiError } from "@/lib/api/client";
import type { RuleMode, StackEntrySnapshot } from "@/lib/api/types";
import { buildPreservedPatientContextPayload } from "@/lib/clinical/p0Helpers";
import { patientContextSchema } from "@/lib/api/validation";
import {
  OFFLINE_PREVIEW_ANALYSES,
  OFFLINE_PREVIEW_ANALYSIS_DETAILS,
  OFFLINE_PREVIEW_CONTEXT,
  OFFLINE_PREVIEW_STACKS,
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
import { FindingCard } from "@/components/clinical/FindingCard";
import {
  AnalysisStatusBadge,
  InformationalDisclaimerBanner,
  RuleOriginBadge,
} from "@/components/clinical/StatusIndicators";
import {
  EmptyState,
  LoadingState,
  PermissionDeniedState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatUtcTimestamp } from "@/lib/utils";

export function CompoundAnalysisView() {
  const searchParams = useSearchParams();
  const requestedAnalysisId = searchParams.get("analysisId");

  const {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    patientId,
    patient,
  } = useResolvedPatientContext();

  const analysesQuery = usePatientAnalysesQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const stacksQuery = usePatientStacksQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );
  const contextQuery = usePatientContextQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );

  const analyses = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_ANALYSES.analyses
        : (analysesQuery.data?.analyses ?? []),
    [offlinePreview, analysesQuery.data?.analyses]
  );
  const stacks = offlinePreview
    ? OFFLINE_PREVIEW_STACKS.stacks
    : (stacksQuery.data?.stacks ?? []);
  const patientContext = offlinePreview
    ? OFFLINE_PREVIEW_CONTEXT
    : (contextQuery.data ?? null);

  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(
    null
  );

  const validSelectedId =
    selectedAnalysisId &&
    analyses.some((a) => a.analysis_id === selectedAnalysisId)
      ? selectedAnalysisId
      : null;
  const validRequestedId =
    requestedAnalysisId &&
    analyses.some((a) => a.analysis_id === requestedAnalysisId)
      ? requestedAnalysisId
      : null;

  const effectiveAnalysisId =
    validSelectedId ??
    validRequestedId ??
    analyses.at(-1)?.analysis_id ??
    null;

  const detailQuery = useAnalysisDetailQuery(
    token,
    effectiveAnalysisId,
    !offlinePreview && Boolean(effectiveAnalysisId)
  );

  const analysis = offlinePreview
    ? (effectiveAnalysisId
        ? OFFLINE_PREVIEW_ANALYSIS_DETAILS[effectiveAnalysisId]
        : undefined) ??
      OFFLINE_PREVIEW_ANALYSIS_DETAILS[
        OFFLINE_PREVIEW_ANALYSES.analyses.at(-1)!.analysis_id
      ] ??
      null
    : (detailQuery.data ?? null);

  // Patient context & re-run controls (override drafts scoped by patientId)
  const [ageDraft, setAgeDraft] = useState<{
    pid: string | null;
    val: string;
  } | null>(null);
  const [renalDraft, setRenalDraft] = useState<{
    pid: string | null;
    val: string;
  } | null>(null);
  const [hepaticDraft, setHepaticDraft] = useState<{
    pid: string | null;
    val: string;
  } | null>(null);
  const [pregnancyDraft, setPregnancyDraft] = useState<{
    pid: string | null;
    val: string;
  } | null>(null);
  const [ruleModeDraft, setRuleModeDraft] = useState<{
    pid: string | null;
    val: RuleMode;
  } | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);

  const ageYears =
    (ageDraft?.pid === patientId ? ageDraft.val : null) ??
    (patientContext?.age_years !== null &&
    patientContext?.age_years !== undefined
      ? String(patientContext.age_years)
      : "");
  const renalStatus =
    (renalDraft?.pid === patientId ? renalDraft.val : null) ??
    patientContext?.renal_status ??
    "";
  const hepaticStatus =
    (hepaticDraft?.pid === patientId ? hepaticDraft.val : null) ??
    patientContext?.hepatic_status ??
    "";
  const pregnancyStatus =
    (pregnancyDraft?.pid === patientId ? pregnancyDraft.val : null) ??
    patientContext?.pregnancy_status ??
    "";
  const ruleMode: RuleMode =
    (ruleModeDraft?.pid === patientId ? ruleModeDraft.val : null) ??
    (patient?.consent_status && patient.consent_status !== "synthetic_demo"
      ? "reviewed_clinical_only"
      : "synthetic_demo_only");

  const updateContextMutation = useUpdatePatientContextMutation(
    token,
    patientId
  );
  const runAnalysisMutation = useRunAnalysisMutation(token, patientId);

  const entriesById = useMemo(() => {
    const map = new Map<string, StackEntrySnapshot>();
    for (const entry of analysis?.stack_snapshot ?? []) {
      map.set(entry.prescription_item_id, entry);
    }
    return map;
  }, [analysis]);

  // Build Recharts data only when a numeric cumulative exposure calculation exists
  const cumulativeChartData = useMemo(() => {
    if (!analysis) return null;
    const cumFinding = analysis.findings.find(
      (f) =>
        f.category === "cumulative_exposure" &&
        f.calculation_details.calculated_total !== null &&
        f.calculation_details.configured_threshold !== null
    );
    if (!cumFinding) return null;

    const threshold = cumFinding.calculation_details.configured_threshold!;
    const units = cumFinding.calculation_details.units ?? "mg";
    const rows = cumFinding.contributing_item_ids.map((itemId, index) => {
      const entry = entriesById.get(itemId);
      const matchedInput = cumFinding.calculation_details.inputs.find(
        (inp) =>
          (inp as Record<string, unknown>).prescription_item_id === itemId
      ) as Record<string, unknown> | undefined;
      const inputMeta =
        matchedInput ??
        (cumFinding.calculation_details.inputs[index] as
          | Record<string, unknown>
          | undefined);
      const numericContrib =
        typeof inputMeta?.daily_mg === "number"
          ? inputMeta.daily_mg
          : typeof inputMeta?.daily_amount === "number"
            ? inputMeta.daily_amount
            : Math.round(
                cumFinding.calculation_details.calculated_total! /
                  Math.max(1, cumFinding.contributing_item_ids.length)
              );
      const rawName = entry?.brand_name ?? `Entry ${index + 1}`;
      const shortLabel =
        rawName.length > 16 ? `${rawName.slice(0, 14)}…` : rawName;
      return {
        label: shortLabel,
        fullName: rawName,
        source: entry?.source_label ?? "Source",
        amount: numericContrib,
        fill: index === 0 ? "#1B4332" : "#00696D",
      };
    });

    rows.push({
      label: "Combined Total",
      fullName: "Combined Total",
      source: "Across stack",
      amount: cumFinding.calculation_details.calculated_total!,
      fill:
        cumFinding.calculation_details.calculated_total! > threshold
          ? "#BA1A1A"
          : "#1B4332",
    });

    return {
      rows,
      threshold,
      units,
      thresholdLabel:
        cumFinding.calculation_details.threshold_label ??
        "Synthetic test-only threshold",
    };
  }, [analysis, entriesById]);

  const handleSaveContextAndRerun = async (e: React.FormEvent) => {
    e.preventDefault();
    setContextError(null);
    setRunError(null);

    if (!patientId || offlinePreview) {
      setRunError(
        "Connect to the live FastAPI backend to update context and execute a deterministic re-analysis."
      );
      return;
    }

    const parsed = patientContextSchema.safeParse({
      age_years: ageYears,
      renal_status: renalStatus,
      hepatic_status: hepaticStatus,
      pregnancy_status: pregnancyStatus,
    });
    if (!parsed.success) {
      setContextError(
        parsed.error.issues[0]?.message ?? "Check patient context values."
      );
      return;
    }

    const latestStackId = stacks.at(-1)?.stack_id ?? analysis?.stack_id;
    if (!latestStackId) {
      setRunError(
        "No medication stack snapshot exists yet. Build a stack on the Medication Stack screen first."
      );
      return;
    }

    try {
      const ctxPayload = buildPreservedPatientContextPayload(patientContext, {
        age_years: parsed.data.age_years,
        renal_status: parsed.data.renal_status,
        hepatic_status: parsed.data.hepatic_status,
        pregnancy_status: parsed.data.pregnancy_status,
      });
      await updateContextMutation.mutateAsync(ctxPayload);
      const nextRun = await runAnalysisMutation.mutateAsync({
        stack_id: latestStackId,
        rule_mode: ruleMode,
        previous_analysis_id: analysis?.analysis_id ?? null,
        trigger_source_id: analysis?.trigger_source_id ?? null,
        patient_context: ctxPayload,
      });
      setSelectedAnalysisId(nextRun.analysis_id);
    } catch (err) {
      setRunError(formatApiError(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 3 · Deterministic Rule Evaluation"
        title="Compound Risk Analysis"
        description="Versioned, deterministic checks evaluate duplicate active ingredients, cumulative exposure, multi-agent context prerequisites, timing conflicts, and missing confirmation fields across the full stack."
        actions={
          analysis && (
            <Button asChild variant="secondary">
              <Link
                href={`/report?analysisId=${encodeURIComponent(analysis.analysis_id)}`}
              >
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Open clinician report
              </Link>
            </Button>
          )
        }
      />

      <InformationalDisclaimerBanner />

      {!hydrated ? (
        <LoadingState title="Restoring compound analysis view" />
      ) : !isAuthenticated ? (
        <SessionRequiredState featureName="compound risk analysis" />
      ) : !patient ? (
        <EmptyState
          title="No active profile selected"
          description="Select or seed a synthetic patient profile to inspect compound stack evaluations."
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
          message={`Patient-level consent for "${patient.display_label}" has been withdrawn. Safety evaluations are blocked.`}
        />
      ) : !offlinePreview && analysesQuery.isLoading ? (
        <LoadingState title="Loading deterministic analysis runs" />
      ) : !offlinePreview && analysesQuery.isError ? (
        <SmartQueryErrorState
          error={analysesQuery.error}
          onRetry={() => void analysesQuery.refetch()}
        />
      ) : analyses.length === 0 ? (
        <EmptyState
          title="No analysis runs recorded yet"
          description="Consolidate your confirmed medication entries on the Medication Stack page to trigger a deterministic full-stack evaluation."
          action={
            <Button asChild variant="primary">
              <Link href="/stack">Go to Medication Stack</Link>
            </Button>
          }
        />
      ) : (
        <>
          {/* Analysis Snapshot Metadata & Run Selector */}
          <Card>
            <CardContent className="flex flex-col gap-4 py-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  {analysis && <AnalysisStatusBadge status={analysis.status} />}
                  {analysis && <RuleOriginBadge mode={analysis.rule_mode} />}
                  {analysis && (
                    <Badge variant="neutral" className="tabular-mono">
                      Engine v{analysis.engine_version}
                    </Badge>
                  )}
                </div>
                {analysis && (
                  <p className="tabular-mono text-xs text-[#434E5E]">
                    Snapshot {analysis.analysis_id.slice(0, 8)} ·{" "}
                    {formatUtcTimestamp(analysis.created_at)} ·{" "}
                    {analysis.stack_snapshot.length} stack entries
                  </p>
                )}
              </div>

              <div className="w-full max-w-xs space-y-1">
                <Label htmlFor="analysis-run-select" className="text-xs">
                  Analysis History Snapshot
                </Label>
                <Select
                  value={effectiveAnalysisId ?? ""}
                  onValueChange={(val) => setSelectedAnalysisId(val)}
                >
                  <SelectTrigger id="analysis-run-select">
                    <SelectValue placeholder="Choose analysis run" />
                  </SelectTrigger>
                  <SelectContent>
                    {analyses.map((a, idx) => (
                      <SelectItem key={a.analysis_id} value={a.analysis_id}>
                        Run #{idx + 1} · {a.status} ({a.potential_concern_count}{" "}
                        concerns)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>

          {analysis?.rule_mode === "synthetic_demo_only" && (
            <div
              role="note"
              className="rounded-xl border border-[#E6C8C5] bg-[#F7EAE8]/75 px-4 py-3 text-xs leading-relaxed text-[#6E3B39]"
            >
              <strong>Synthetic Demo Rules Active:</strong> Findings labeled{" "}
              <code className="tabular-mono">synthetic_test_only</code> use
              fictional placeholder thresholds (such as 1,200 mg / 24h for{" "}
              <code className="tabular-mono">SYNTH-ING-001</code>) strictly to
              demonstrate deterministic arithmetic and provenance. They are not
              clinically validated limits.
            </div>
          )}

          {/* Missing Context Banner */}
          {analysis && analysis.missing_context.length > 0 && (
            <div className="rounded-xl border border-[#F2CFA4] bg-[#FFE8CC]/70 px-4 py-3 text-xs leading-relaxed text-[#6B3400]">
              <p className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                Missing or unconfirmed context prevented full evaluation:
              </p>
              <p className="mt-1 tabular-mono">
                {analysis.missing_context.join(" · ")}
              </p>
            </div>
          )}

          <div className="grid gap-6 xl:grid-cols-12 items-start">
            {/* Findings List (2-column grid for rules, full-span for missing/summary) */}
            <div className="xl:col-span-8">
              {!offlinePreview && detailQuery.isLoading ? (
                <LoadingState title="Loading analysis snapshot details" />
              ) : !offlinePreview && detailQuery.isError ? (
                <SmartQueryErrorState
                  error={detailQuery.error}
                  onRetry={() => void detailQuery.refetch()}
                />
              ) : analysis ? (
                <div className="grid gap-4 lg:grid-cols-2 items-stretch">
                  {analysis.findings.map((finding) => {
                    const isFullSpan =
                      finding.category === "missing_information" ||
                      finding.category === "summary" ||
                      analysis.findings.length === 1;
                    return (
                      <FindingCard
                        key={finding.id}
                        finding={finding}
                        entriesById={entriesById}
                        analysisId={analysis.analysis_id}
                        className={isFullSpan ? "lg:col-span-2" : undefined}
                      />
                    );
                  })}
                </div>
              ) : null}
            </div>

            {/* Right Rail: Visualization + Context Controls */}
            <div className="space-y-5 xl:col-span-4">
              {cumulativeChartData && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">
                      Cumulative Load vs. Configured Threshold
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {cumulativeChartData.thresholdLabel} (
                      <span className="tabular-mono">
                        {cumulativeChartData.threshold}{" "}
                        {cumulativeChartData.units}
                      </span>
                      ) — synthetic placeholder value only.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div
                      className="h-60 w-full"
                      role="img"
                      aria-label={`Cumulative exposure chart comparing source contributions against synthetic threshold of ${cumulativeChartData.threshold} ${cumulativeChartData.units}`}
                    >
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={cumulativeChartData.rows}
                          margin={{ top: 14, right: 10, left: 4, bottom: 8 }}
                        >
                          <CartesianGrid
                            strokeDasharray="3 3"
                            stroke="#DAD4C6"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="label"
                            interval={0}
                            tick={{ fill: "#434E5E", fontSize: 11 }}
                            axisLine={{ stroke: "#DAD4C6" }}
                            tickLine={false}
                          />
                          <YAxis
                            width={58}
                            tick={{ fill: "#434E5E", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                            unit={` ${cumulativeChartData.units}`}
                          />
                          <RechartsTooltip
                            contentStyle={{
                              backgroundColor: "#FFFDF8",
                              borderColor: "#DAD4C6",
                              borderRadius: "8px",
                              fontSize: "12px",
                            }}
                          />
                          <ReferenceLine
                            y={cumulativeChartData.threshold}
                            stroke="#BA1A1A"
                            strokeDasharray="4 4"
                            label={{
                              value: `Threshold (${cumulativeChartData.threshold})`,
                              position: "insideTopRight",
                              fill: "#93000A",
                              fontSize: 10,
                            }}
                          />
                          <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                            {cumulativeChartData.rows.map((row, idx) => (
                              <Cell key={idx} fill={row.fill} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Context Prerequisites & Re-run Panel */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Patient Context &amp; Re-Evaluation</span>
                  </div>
                  <CardTitle className="text-base">
                    Structured Context Prerequisites
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Context-dependent rules require explicit values (e.g.,{" "}
                    <code className="tabular-mono">renal_status</code>) instead
                    of assuming normal organ function.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={handleSaveContextAndRerun}
                    className="space-y-3"
                  >
                    <div className="space-y-1">
                      <Label htmlFor="ctx-age">Age (Years, optional)</Label>
                      <Input
                        id="ctx-age"
                        inputMode="numeric"
                        value={ageYears}
                        onChange={(e) =>
                          setAgeDraft({ pid: patientId, val: e.target.value })
                        }
                        placeholder="e.g., 68"
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="ctx-renal">Renal Status (Optional)</Label>
                      <Select
                        value={renalStatus || "unspecified"}
                        onValueChange={(v) =>
                          setRenalDraft({
                            pid: patientId,
                            val: v === "unspecified" ? "" : v,
                          })
                        }
                      >
                        <SelectTrigger id="ctx-renal">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unspecified">
                            Not provided (triggers missing_context)
                          </SelectItem>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="impaired">Impaired</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="ctx-hepatic">
                        Hepatic Status (Optional)
                      </Label>
                      <Select
                        value={hepaticStatus || "unspecified"}
                        onValueChange={(v) =>
                          setHepaticDraft({
                            pid: patientId,
                            val: v === "unspecified" ? "" : v,
                          })
                        }
                      >
                        <SelectTrigger id="ctx-hepatic">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unspecified">
                            Not provided
                          </SelectItem>
                          <SelectItem value="normal">Normal</SelectItem>
                          <SelectItem value="impaired">Impaired</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="ctx-pregnancy">
                        Pregnancy Status (Optional)
                      </Label>
                      <Select
                        value={pregnancyStatus || "unspecified"}
                        onValueChange={(v) =>
                          setPregnancyDraft({
                            pid: patientId,
                            val: v === "unspecified" ? "" : v,
                          })
                        }
                      >
                        <SelectTrigger id="ctx-pregnancy">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="unspecified">
                            Not provided
                          </SelectItem>
                          <SelectItem value="not_pregnant">
                            Not pregnant
                          </SelectItem>
                          <SelectItem value="pregnant">Pregnant</SelectItem>
                          <SelectItem value="unknown">Unknown</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="ctx-rule-mode">Rule Mode</Label>
                      <Select
                        value={ruleMode}
                        onValueChange={(v) =>
                          setRuleModeDraft({
                            pid: patientId,
                            val: v as RuleMode,
                          })
                        }
                      >
                        <SelectTrigger id="ctx-rule-mode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="synthetic_demo_only">
                            synthetic_demo_only (Demo profiles)
                          </SelectItem>
                          <SelectItem value="reviewed_clinical_only">
                            reviewed_clinical_only
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {contextError && (
                      <p
                        className="text-xs font-semibold text-[#BA1A1A]"
                        role="alert"
                      >
                        {contextError}
                      </p>
                    )}
                    {runError && (
                      <p
                        className="text-xs font-semibold text-[#BA1A1A]"
                        role="alert"
                      >
                        {runError}
                      </p>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      className="w-full"
                      disabled={
                        updateContextMutation.isPending ||
                        runAnalysisMutation.isPending
                      }
                    >
                      {updateContextMutation.isPending ||
                      runAnalysisMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Re-evaluating stack...
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4" aria-hidden="true" />
                          Save context &amp; re-run analysis
                        </>
                      )}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
