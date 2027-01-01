"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Calculator,
  FileCheck2,
  FlaskConical,
  Scale,
  Search,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import {
  useAnalysisDetailQuery,
  useEvidenceQuery,
  usePatientAnalysesQuery,
} from "@/lib/api/hooks";
import {
  OFFLINE_PREVIEW_ANALYSES,
  OFFLINE_PREVIEW_ANALYSIS_DETAILS,
  OFFLINE_PREVIEW_EVIDENCE,
} from "@/lib/demo/syntheticPreview";
import { resolveOfflineEvidence } from "@/lib/clinical/p0Helpers";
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
  InformationalDisclaimerBanner,
  RuleOriginBadge,
} from "@/components/clinical/StatusIndicators";
import {
  EmptyState,
  LoadingState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatShortDate, formatUtcTimestamp } from "@/lib/utils";

const REGISTERED_SYNTHETIC_CODES = [
  { code: "SYNTH-EVD-001", label: "SYNTH-EVD-001 · Duplicate Ingredient" },
  { code: "SYNTH-EVD-002", label: "SYNTH-EVD-002 · Cumulative Exposure" },
  { code: "SYNTH-EVD-003", label: "SYNTH-EVD-003 · Multi-Agent Context" },
  { code: "SYNTH-EVD-004", label: "SYNTH-EVD-004 · Timing Conflict" },
];

export function EvidenceExplorerView() {
  const searchParams = useSearchParams();
  const urlEvidenceId = searchParams.get("id");
  const urlAnalysisId = searchParams.get("analysisId");

  const { token, offlinePreview, isAuthenticated, hydrated, patientId } =
    useResolvedPatientContext();

  const analysesQuery = usePatientAnalysesQuery(
    token,
    patientId,
    !offlinePreview && Boolean(patientId)
  );

  const analyses = offlinePreview
    ? OFFLINE_PREVIEW_ANALYSES.analyses
    : (analysesQuery.data?.analyses ?? []);

  const targetAnalysisId =
    urlAnalysisId ?? analyses.at(-1)?.analysis_id ?? null;

  const analysisDetailQuery = useAnalysisDetailQuery(
    token,
    targetAnalysisId,
    !offlinePreview && Boolean(targetAnalysisId)
  );

  const activeAnalysis = offlinePreview
    ? (targetAnalysisId
        ? OFFLINE_PREVIEW_ANALYSIS_DETAILS[targetAnalysisId]
        : undefined) ??
      OFFLINE_PREVIEW_ANALYSIS_DETAILS[
        OFFLINE_PREVIEW_ANALYSES.analyses.at(-1)!.analysis_id
      ] ??
      null
    : (analysisDetailQuery.data ?? null);

  const analysisEvidenceCodes = useMemo(() => {
    const list: { code: string; title: string }[] = [];
    const seen = new Set<string>();
    for (const f of activeAnalysis?.findings ?? []) {
      for (const ref of f.evidence_references) {
        if (!seen.has(ref.source_code)) {
          seen.add(ref.source_code);
          list.push({ code: ref.source_code, title: ref.title });
        }
      }
    }
    return list;
  }, [activeAnalysis]);

  const [selectedEvidenceId, setSelectedEvidenceId] = useState<string | null>(
    null
  );
  const [lookupDraft, setLookupDraft] = useState<string | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const effectiveEvidenceId =
    selectedEvidenceId ??
    urlEvidenceId ??
    analysisEvidenceCodes[0]?.code ??
    "SYNTH-EVD-001";
  const lookupInput = lookupDraft ?? effectiveEvidenceId;

  const evidenceQuery = useEvidenceQuery(
    token,
    effectiveEvidenceId,
    !offlinePreview && Boolean(effectiveEvidenceId)
  );

  const evidence = offlinePreview
    ? resolveOfflineEvidence(OFFLINE_PREVIEW_EVIDENCE, effectiveEvidenceId)
    : (evidenceQuery.data ?? null);

  const matchingFinding = useMemo(() => {
    if (!activeAnalysis || !evidence) return null;
    return (
      activeAnalysis.findings.find((f) =>
        f.evidence_references.some(
          (ref) =>
            ref.evidence_id === evidence.evidence_id ||
            ref.source_code === evidence.source_code
        )
      ) ?? null
    );
  }, [activeAnalysis, evidence]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = lookupInput.trim();
    if (!cleaned) {
      setLookupError("Enter an evidence source code (e.g., SYNTH-EVD-001) or UUID.");
      return;
    }
    setLookupError(null);
    setSelectedEvidenceId(cleaned);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Step 4 · Traceability & Uncertainty"
        title="Evidence & Rule Explorer"
        description="Inspect the exact deterministic rule version, source reference, supporting section, calculation inputs, and limitations behind every finding."
        actions={
          <Button asChild variant="outline">
            <Link href="/analysis">Back to Compound Risk</Link>
          </Button>
        }
      />

      <InformationalDisclaimerBanner />

      {!hydrated ? (
        <LoadingState title="Restoring evidence explorer" />
      ) : !isAuthenticated ? (
        <SessionRequiredState featureName="the evidence and rule explorer" />
      ) : (
        <>
          {/* Reference Selector & Lookup */}
          <Card>
            <CardContent className="grid gap-4 py-5 md:grid-cols-12 md:items-end">
              <div className="space-y-1.5 md:col-span-6">
                <Label htmlFor="evidence-quick-select">
                  Registered Evidence References
                </Label>
                <Select
                  value={
                    REGISTERED_SYNTHETIC_CODES.some(
                      (item) => item.code === effectiveEvidenceId
                    )
                      ? effectiveEvidenceId
                      : ""
                  }
                  onValueChange={(val) => {
                    setLookupError(null);
                    setSelectedEvidenceId(val);
                    setLookupDraft(val);
                  }}
                >
                  <SelectTrigger id="evidence-quick-select">
                    <SelectValue placeholder="Choose an evidence code" />
                  </SelectTrigger>
                  <SelectContent>
                    {REGISTERED_SYNTHETIC_CODES.map((item) => (
                      <SelectItem key={item.code} value={item.code}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <form
                onSubmit={handleLookupSubmit}
                className="flex flex-col gap-2 sm:flex-row sm:items-end md:col-span-6"
              >
                <div className="flex-1 space-y-1.5">
                  <Label htmlFor="evidence-code-input">
                    Lookup by Evidence UUID or Source Code
                  </Label>
                  <Input
                    id="evidence-code-input"
                    value={lookupInput}
                    onChange={(e) => {
                      setLookupDraft(e.target.value);
                      if (lookupError) setLookupError(null);
                    }}
                    placeholder="SYNTH-EVD-001"
                    spellCheck={false}
                  />
                  {lookupError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#BA1A1A]"
                    >
                      {lookupError}
                    </p>
                  )}
                </div>
                <Button type="submit" variant="secondary">
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Inspect
                </Button>
              </form>
            </CardContent>
          </Card>

          {!offlinePreview && evidenceQuery.isLoading ? (
            <LoadingState title="Fetching registered evidence metadata" />
          ) : !offlinePreview && evidenceQuery.isError ? (
            <SmartQueryErrorState
              error={evidenceQuery.error}
              onRetry={() => void evidenceQuery.refetch()}
            />
          ) : !evidence ? (
        <EmptyState
          title={`Evidence reference "${effectiveEvidenceId}" was not found`}
          description={
            offlinePreview
              ? "No matching evidence fixture exists in the offline preview dataset for this code or UUID. Select one of the registered synthetic references (SYNTH-EVD-001 through SYNTH-EVD-004)."
              : "Choose a registered evidence code above or click Inspect Evidence from any finding in Compound Risk Analysis."
          }
          action={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setLookupError(null);
                setSelectedEvidenceId("SYNTH-EVD-001");
                setLookupDraft("SYNTH-EVD-001");
              }}
            >
              View SYNTH-EVD-001
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-12 items-start">
          {/* Primary Evidence Record */}
          <div className="space-y-5 xl:col-span-8">
            <Card className="ivory-panel-elevated stitch-frame-inner">
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-mono rounded border border-[#C7D6C8] bg-[#E5EDE6] px-2.5 py-0.5 text-xs font-semibold text-[#1B4332]">
                        {evidence.source_code}
                      </span>
                      <RuleOriginBadge origin={evidence.evidence_tier} />
                      <Badge variant="neutral">
                        Review status: {evidence.review_status}
                      </Badge>
                    </div>
                    <CardTitle className="pt-1 text-xl">
                      {evidence.title}
                    </CardTitle>
                    <CardDescription>
                      Issued by {evidence.organization} · Identifier:{" "}
                      <span className="tabular-mono">
                        {evidence.url_or_identifier}
                      </span>
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {evidence.is_synthetic_demo_only && (
                  <div className="rounded-xl border border-[#E6C8C5] bg-[#F7EAE8]/80 p-3.5 text-xs leading-relaxed text-[#6E3B39]">
                    <strong>Synthetic Test Fixture Notice:</strong> This
                    evidence record is a fictional hackathon demonstration
                    fixture (<code className="tabular-mono">synthetic_test_only</code>
                    ) and must never be presented as reviewed clinical guidance.
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/60 p-3">
                    <div className="text-[11px] font-semibold uppercase text-[#647080]">
                      Supporting section
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#0F2342]">
                      {evidence.relevant_section}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/60 p-3">
                    <div className="text-[11px] font-semibold uppercase text-[#647080]">
                      Publication date
                    </div>
                    <div className="tabular-mono mt-1 text-xs font-semibold text-[#0F2342]">
                      {formatShortDate(evidence.publication_date)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/60 p-3">
                    <div className="text-[11px] font-semibold uppercase text-[#647080]">
                      Recorded access timestamp
                    </div>
                    <div className="tabular-mono mt-1 text-xs font-semibold text-[#0F2342]">
                      {formatUtcTimestamp(evidence.accessed_at)}
                    </div>
                  </div>
                </div>

                {/* Source Evidence vs Application Interpretation */}
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-[#C7D6C8] bg-[#E5EDE6]/35 p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Source Evidence Scope</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F2342]">
                      Reference section:{" "}
                      <strong>{evidence.relevant_section}</strong> from{" "}
                      {evidence.organization}. Evidence tier:{" "}
                      <code className="tabular-mono">
                        {evidence.evidence_tier}
                      </code>
                      .
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#DAD4C6] bg-[#FFFDF8] p-4 space-y-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#00696D]">
                      <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Application Rule Interpretation</span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F2342]">
                      Deterministic code evaluates only explicit, verified
                      stack entries against versioned rule logic. Missing
                      fields never default to safe.
                    </p>
                  </div>
                </div>

                {/* Linked Rules */}
                <div className="space-y-3">
                  <h2 className="font-display text-base font-semibold text-[#0F2342] flex items-center gap-2">
                    <FlaskConical
                      className="h-4 w-4 text-[#1B4332]"
                      aria-hidden="true"
                    />
                    Linked Deterministic Rules ({evidence.linked_rules.length})
                  </h2>

                  {evidence.linked_rules.map((rule) => (
                    <div
                      key={rule.rule_id}
                      className="rounded-xl border border-[#DAD4C6] bg-[#FAF7F0]/80 p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="tabular-mono text-xs font-semibold text-[#00696D]">
                            {rule.rule_code} · v{rule.version}
                          </span>
                          <h3 className="font-display text-base font-semibold text-[#0F2342]">
                            {rule.title}
                          </h3>
                        </div>
                        <RuleOriginBadge origin={rule.rule_origin} />
                      </div>

                      <div className="text-xs leading-relaxed text-[#434E5E] space-y-1">
                        <p>
                          <strong className="text-[#0F2342]">
                            Context requirements:
                          </strong>{" "}
                          <span className="tabular-mono">
                            {rule.context_requirements.join(", ")}
                          </span>
                        </p>
                        <p>
                          <strong className="text-[#0F2342]">
                            Supporting section:
                          </strong>{" "}
                          {rule.supporting_section}
                        </p>
                        <p>
                          <strong className="text-[#0F2342]">
                            Rule limitations:
                          </strong>{" "}
                          {rule.limitations}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Exact Calculation from Active Analysis if matched */}
                {matchingFinding && (
                  <div className="rounded-xl border border-[#DAD4C6] bg-[#F4EFE4]/70 p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                      <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        Exact Calculation from Analysis Snapshot (
                        {activeAnalysis?.analysis_id.slice(0, 8)})
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-[#0F2342]">
                      {matchingFinding.explanation}
                    </p>
                    {matchingFinding.calculation_details.notes && (
                      <p className="tabular-mono text-xs text-[#434E5E]">
                        {matchingFinding.calculation_details.notes}
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Right Rail: Evidence Limitations & Uncertainty Ledger */}
          <div className="space-y-4 xl:col-span-4">
            <Card className="border-[#F2CFA4] bg-[#FFE8CC]/35">
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9A4D00]">
                  <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  <span>Evidence Limitations</span>
                </div>
                <CardTitle className="text-base">
                  Boundaries &amp; Honest Uncertainty
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-relaxed text-[#0F2342]">
                <p>{evidence.limitations}</p>
                <div className="stitch-divider" aria-hidden="true" />
                <p className="text-[#434E5E]">
                  Every rule calculation strictly separates verified catalogue
                  entries from unconfirmed or ambiguous extractions. Unconfirmed
                  entries are excluded from numeric totals and flagged
                  separately.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
                  <FileCheck2 className="h-4 w-4" aria-hidden="true" />
                  <span>Audit Traceability</span>
                </div>
                <CardTitle className="text-base">
                  Immutable Provenance IDs
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                <div className="rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/60 p-2.5">
                  <div className="text-[11px] font-semibold uppercase text-[#647080]">
                    Evidence UUID
                  </div>
                  <div className="tabular-mono mt-0.5 break-all text-[#0F2342]">
                    {evidence.evidence_id}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E7E1D4] bg-[#F4EFE4]/60 p-2.5">
                  <div className="text-[11px] font-semibold uppercase text-[#647080]">
                    Source Code
                  </div>
                  <div className="tabular-mono mt-0.5 text-[#0F2342]">
                    {evidence.source_code}
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
}
