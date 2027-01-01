"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  Printer,
  ShieldAlert,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmbroideryCorners } from "@/components/layout/EmbroideryFrame";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import { usePatientAnalysesQuery, useReportQuery } from "@/lib/api/hooks";
import {
  OFFLINE_PREVIEW_ANALYSES,
  OFFLINE_PREVIEW_ANALYSIS_DETAILS,
  OFFLINE_PREVIEW_PATIENT,
  OFFLINE_PREVIEW_REPORT,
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
import { Label } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AnalysisStatusBadge,
  FindingStatusBadge,
  InformationalDisclaimerBanner,
  MedicationStatusBadge,
  RuleOriginBadge,
} from "@/components/clinical/StatusIndicators";
import {
  EmptyState,
  LoadingState,
  PermissionDeniedState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatStrength, formatUtcTimestamp } from "@/lib/utils";

export function ClinicianReportView() {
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
  const analyses = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_ANALYSES.analyses
        : (analysesQuery.data?.analyses ?? []),
    [offlinePreview, analysesQuery.data?.analyses]
  );

  const [selectedAnalysisId, setSelectedAnalysisId] = useState<string | null>(
    null
  );
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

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

  const reportQuery = useReportQuery(
    token,
    effectiveAnalysisId,
    !offlinePreview && Boolean(effectiveAnalysisId)
  );

  const offlineAnalysisDetail =
    offlinePreview && effectiveAnalysisId
      ? OFFLINE_PREVIEW_ANALYSIS_DETAILS[effectiveAnalysisId]
      : undefined;

  const report = offlinePreview
    ? offlineAnalysisDetail &&
      offlineAnalysisDetail.analysis_id !== OFFLINE_PREVIEW_REPORT.analysis_id
      ? {
          analysis_id: offlineAnalysisDetail.analysis_id,
          patient_id: offlineAnalysisDetail.patient_id,
          patient_display_label: OFFLINE_PREVIEW_PATIENT.display_label,
          patient_consent_status: OFFLINE_PREVIEW_PATIENT.consent_status,
          stack_id: offlineAnalysisDetail.stack_id,
          previous_analysis_id: offlineAnalysisDetail.previous_analysis_id,
          trigger_source_id: offlineAnalysisDetail.trigger_source_id,
          engine_version: offlineAnalysisDetail.engine_version,
          rule_mode: offlineAnalysisDetail.rule_mode,
          analysis_status: offlineAnalysisDetail.status,
          contains_synthetic_demo_data: true,
          generated_from_created_at: offlineAnalysisDetail.created_at,
          patient_context_snapshot:
            offlineAnalysisDetail.patient_context_snapshot,
          evaluated_entries: offlineAnalysisDetail.stack_snapshot.filter(
            (e) => e.included_in_evaluation
          ),
          excluded_uncertain_items: offlineAnalysisDetail.stack_snapshot.filter(
            (e) => !e.included_in_evaluation
          ),
          findings: offlineAnalysisDetail.findings,
          missing_context: offlineAnalysisDetail.missing_context,
          disclaimer: offlineAnalysisDetail.disclaimer,
        }
      : OFFLINE_PREVIEW_REPORT
    : (reportQuery.data ?? null);

  const handlePrint = () => {
    window.print();
  };

  const handleCopySummary = async () => {
    if (!report) return;
    const lines = [
      `THE THIRD PRESCRIPTION — CLINICIAN REVIEW BRIEF`,
      `Profile: ${report.patient_display_label} (${report.patient_consent_status})`,
      `Generated from analysis: ${report.analysis_id}`,
      `Timestamp: ${formatUtcTimestamp(report.generated_from_created_at)}`,
      `Engine: v${report.engine_version} | Rule mode: ${report.rule_mode}`,
      ``,
      `FINDINGS (${report.findings.length}):`,
      ...report.findings.map(
        (f) =>
          `- [${f.status}] ${f.finding_code}${f.rule_code ? ` (${f.rule_code} v${f.rule_version})` : ""}: ${f.explanation}`
      ),
      ``,
      `EVALUATED MEDICATION ENTRIES (${report.evaluated_entries.length}):`,
      ...report.evaluated_entries.map(
        (e) =>
          `- ${e.brand_name || e.source_text} | ${formatStrength(e.strength_value, e.strength_unit, e.strength_text)} | ${e.dose_text ?? ""} ${e.frequency_text ?? ""} | Source: ${e.source_label} (${e.status})`
      ),
      ``,
      `EXCLUDED / UNCERTAIN ENTRIES (${report.excluded_uncertain_items.length}):`,
      ...report.excluded_uncertain_items.map(
        (e) =>
          `- ${e.brand_name || e.source_text} | Source: ${e.source_label} | Reason: ${e.exclusion_reason ?? "Needs confirmation"}`
      ),
      ``,
      `DISCLAIMER: ${report.disclaimer}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopyError(null);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(
        "Clipboard access was blocked by the browser. Use Print report or copy from the summary below."
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 5 · Clinician Consultation Artifact"
        title="Clinician Review Report"
        description="Structured, immutable medication reconciliation summary generated strictly from a stored analysis snapshot for pharmacist or physician review."
        actions={
          report && (
            <>
              <Button
                variant="outline"
                onClick={handleCopySummary}
                className="no-print"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-[#146C2E]" aria-hidden="true" />
                    Copied summary
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" aria-hidden="true" />
                    Copy plain-text brief
                  </>
                )}
              </Button>
              <Button
                variant="secondary"
                onClick={handlePrint}
                className="no-print"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                Print report
              </Button>
            </>
          )
        }
      />

      <InformationalDisclaimerBanner text={report?.disclaimer} />

      {copyError && (
        <p className="text-xs font-semibold text-[#BA1A1A]" role="alert">
          {copyError}
        </p>
      )}

      {!hydrated ? (
        <LoadingState title="Restoring clinician report view" />
      ) : !isAuthenticated ? (
        <SessionRequiredState featureName="the clinician review report" />
      ) : !patient ? (
        <EmptyState
          title="No active profile selected"
          description="Select or seed a synthetic profile to review its structured clinician report."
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
          message={`Patient-level consent for "${patient.display_label}" has been withdrawn. Report generation is blocked.`}
        />
      ) : !offlinePreview && analysesQuery.isLoading ? (
        <LoadingState title="Loading stored analysis snapshots" />
      ) : !offlinePreview && analysesQuery.isError ? (
        <SmartQueryErrorState
          error={analysesQuery.error}
          onRetry={() => void analysesQuery.refetch()}
        />
      ) : !offlinePreview && reportQuery.isLoading ? (
        <LoadingState title="Generating clinician review brief from snapshot" />
      ) : !offlinePreview && reportQuery.isError ? (
        <SmartQueryErrorState
          error={reportQuery.error}
          onRetry={() => void reportQuery.refetch()}
        />
      ) : !report ? (
        <EmptyState
          title="No evaluation report available yet"
          description="Create a medication stack and run an analysis on the Compound Risk screen to generate a clinician review report."
          action={
            <Button asChild variant="primary">
              <Link href="/stack">Go to Medication Stack</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {/* Snapshot Selector */}
          {analyses.length > 1 && (
            <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DAD4C6] bg-[#FFFDF8]/90 px-4 py-3">
              <span className="text-xs font-semibold text-[#434E5E]">
                Select stored immutable analysis snapshot:
              </span>
              <div className="w-full max-w-xs">
                <Label htmlFor="report-snapshot-select" className="visually-hidden">
                  Analysis snapshot
                </Label>
                <Select
                  value={effectiveAnalysisId ?? ""}
                  onValueChange={(val) => setSelectedAnalysisId(val)}
                >
                  <SelectTrigger id="report-snapshot-select">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {analyses.map((a, idx) => (
                      <SelectItem key={a.analysis_id} value={a.analysis_id}>
                        Snapshot #{idx + 1} · {a.status} (
                        {a.potential_concern_count} concerns)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}

          {/* Printable Clinical Reconciliation Document */}
          <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
            <EmbroideryCorners className="no-print" />

            <CardHeader className="border-b border-[#DAD4C6] pb-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <AnalysisStatusBadge status={report.analysis_status} />
                    <RuleOriginBadge mode={report.rule_mode} />
                    {report.contains_synthetic_demo_data && (
                      <Badge variant="blush">Contains Synthetic Demo Data</Badge>
                    )}
                  </div>
                  <CardTitle className="pt-1 text-2xl">
                    Patient Medication Reconciliation Brief
                  </CardTitle>
                  <CardDescription className="tabular-mono text-xs">
                    {report.patient_display_label} · Consent:{" "}
                    {report.patient_consent_status} · Snapshot{" "}
                    {report.analysis_id.slice(0, 8)} ·{" "}
                    {formatUtcTimestamp(report.generated_from_created_at)} ·
                    Engine v{report.engine_version}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-8 pt-6">
              {/* Section 1: Findings */}
              <section aria-labelledby="report-findings-heading" className="space-y-3">
                <h2
                  id="report-findings-heading"
                  className="font-display text-lg font-semibold text-[#0F2342] flex items-center gap-2"
                >
                  <ShieldAlert
                    className="h-4 w-4 text-[#1B4332]"
                    aria-hidden="true"
                  />
                  1. Deterministic Findings ({report.findings.length})
                </h2>

                <div className="divide-y divide-[#E7E1D4] rounded-xl border border-[#DAD4C6] bg-[#FFFDF8]">
                  {report.findings.map((finding) => (
                    <div key={finding.id} className="p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <FindingStatusBadge status={finding.status} />
                          <span className="font-semibold text-sm text-[#0F2342]">
                            {finding.finding_code.replace(/_/g, " ")}
                          </span>
                        </div>
                        {finding.rule_code && (
                          <span className="tabular-mono text-xs text-[#434E5E]">
                            {finding.rule_code} v{finding.rule_version}
                          </span>
                        )}
                      </div>
                      <p className="text-sm leading-relaxed text-[#0F2342]">
                        {finding.explanation}
                      </p>
                      <p className="text-xs text-[#434E5E]">
                        <strong>Limitations:</strong>{" "}
                        {finding.rule_limitations || finding.limitations}
                      </p>
                      {finding.evidence_references.length > 0 && (
                        <p className="text-xs text-[#004F52]">
                          <strong>Supporting Evidence:</strong>{" "}
                          {finding.evidence_references
                            .map(
                              (e) =>
                                `${e.source_code} — ${e.title} (${e.supporting_section})`
                            )
                            .join("; ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Section 2: Evaluated Medication Entries */}
              <section aria-labelledby="report-evaluated-heading" className="space-y-3">
                <h2
                  id="report-evaluated-heading"
                  className="font-display text-lg font-semibold text-[#0F2342]"
                >
                  2. Evaluated Source-Attributed Entries (
                  {report.evaluated_entries.length})
                </h2>

                {report.evaluated_entries.length === 0 ? (
                  <p className="rounded-xl border border-[#E7E1D4] bg-[#F4EFE4]/60 p-4 text-sm text-[#434E5E]">
                    No verified active entries were eligible for rule
                    evaluation in this snapshot.
                  </p>
                ) : (
                  <div
                    tabIndex={0}
                    role="region"
                    aria-label="Evaluated medication entries table"
                    className="table-scroll-region rounded-xl border border-[#DAD4C6] bg-[#FFFDF8]"
                  >
                    <table className="w-full border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#DAD4C6] bg-[#F4EFE4]/70 text-xs font-semibold uppercase tracking-wider text-[#647080]">
                          <th scope="col" className="px-4 py-3">
                            Medication &amp; Ingredient
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Source Attribution
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Regimen
                          </th>
                          <th scope="col" className="px-4 py-3">
                            Status
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E7E1D4]">
                        {report.evaluated_entries.map((entry) => (
                          <tr key={entry.prescription_item_id}>
                            <th scope="row" className="px-4 py-3 font-normal">
                              <div className="font-semibold text-[#0F2342]">
                                {entry.brand_name || entry.source_text}
                              </div>
                              <div className="tabular-mono text-xs text-[#1B4332]">
                                {entry.active_ingredients.length > 0
                                  ? entry.active_ingredients.join(", ")
                                  : entry.active_ingredient || "Unverified"}
                              </div>
                            </th>
                            <td className="px-4 py-3 text-xs text-[#434E5E]">
                              <div className="font-semibold text-[#0F2342]">
                                {entry.source_label}
                              </div>
                              <div>
                                {entry.prescriber_label || entry.source_type}
                              </div>
                            </td>
                            <td className="tabular-mono px-4 py-3 text-xs text-[#0F2342]">
                              {formatStrength(
                                entry.strength_value,
                                entry.strength_unit,
                                entry.strength_text
                              )}{" "}
                              · {entry.dose_text || "—"} ·{" "}
                              {entry.frequency_text || "—"}
                            </td>
                            <td className="px-4 py-3">
                              <MedicationStatusBadge status={entry.status} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Section 3: Excluded or Uncertain Entries & Missing Context */}
              <section aria-labelledby="report-excluded-heading" className="space-y-3">
                <h2
                  id="report-excluded-heading"
                  className="font-display text-lg font-semibold text-[#0F2342] flex items-center gap-2"
                >
                  <AlertTriangle
                    className="h-4 w-4 text-[#9A4D00]"
                    aria-hidden="true"
                  />
                  3. Excluded / Uncertain Entries &amp; Missing Context (
                  {report.excluded_uncertain_items.length})
                </h2>

                {report.excluded_uncertain_items.length === 0 &&
                report.missing_context.length === 0 ? (
                  <p className="rounded-xl border border-[#B7DFBF] bg-[#E6F4EA]/60 p-4 text-xs font-medium text-[#0D4E20]">
                    No excluded uncertain entries or missing patient context
                    flags were recorded for this snapshot.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {report.excluded_uncertain_items.map((item) => (
                      <div
                        key={item.prescription_item_id}
                        className="rounded-xl border border-[#F2CFA4] bg-[#FFE8CC]/45 p-4 text-xs space-y-1"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-sm text-[#0F2342]">
                            {item.brand_name || item.source_text}
                          </span>
                          <Badge variant="moderate">
                            Excluded from rule totals
                          </Badge>
                        </div>
                        <p className="text-[#434E5E]">
                          <strong>Source:</strong> {item.source_label} ·{" "}
                          <strong>Reason:</strong>{" "}
                          {item.exclusion_reason ||
                            item.uncertainty_reasons.join("; ") ||
                            "Requires confirmation"}
                        </p>
                      </div>
                    ))}

                    {report.missing_context.length > 0 && (
                      <div className="rounded-xl border border-[#DAD4C6] bg-[#F4EFE4]/70 p-3.5 text-xs text-[#0F2342]">
                        <strong>Missing Context Fields: </strong>
                        <span className="tabular-mono">
                          {report.missing_context.join(", ")}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* Section 4: Explicit Non-Prescriptive Clinician Notice */}
              <div className="rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/60 p-4 text-xs leading-relaxed text-[#004F52]">
                <p className="font-semibold">
                  Clinical Review Context &amp; Safety Boundary
                </p>
                <p className="mt-1">{report.disclaimer}</p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
