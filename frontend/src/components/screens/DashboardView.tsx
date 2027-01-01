"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  FileText,
  FlaskConical,
  Layers,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  BotanicalCrest,
  BotanicalDivider,
  EmbroideryCorners,
} from "@/components/layout/EmbroideryFrame";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import { useAppSession } from "@/components/providers/AppSessionProvider";
import {
  useAnalysisDetailQuery,
  useHealthQuery,
  usePatientAnalysesQuery,
  usePatientMedicationsQuery,
  usePatientSourcesQuery,
  usePatientStacksQuery,
} from "@/lib/api/hooks";
import { formatApiError } from "@/lib/api/client";
import { resolveDashboardComparison } from "@/lib/clinical/p0Helpers";
import { seedLiveSyntheticDemoWorkflow } from "@/lib/demo/demoWorkflowRunner";
import {
  OFFLINE_PREVIEW_ANALYSES,
  OFFLINE_PREVIEW_ANALYSIS_DETAILS,
  OFFLINE_PREVIEW_MEDICATIONS,
  OFFLINE_PREVIEW_PATIENT,
  OFFLINE_PREVIEW_SOURCES,
  OFFLINE_PREVIEW_STACKS,
} from "@/lib/demo/syntheticPreview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AnalysisStatusBadge,
  ExtractionStatusBadge,
  FindingStatusBadge,
  InformationalDisclaimerBanner,
  MedicationStatusBadge,
  RuleOriginBadge,
} from "@/components/clinical/StatusIndicators";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PermissionDeniedState,
  SessionRequiredState,
  SmartQueryErrorState,
} from "@/components/clinical/StateFeedback";
import { formatShortDate, formatUtcTimestamp } from "@/lib/utils";

export function DashboardView() {
  const { setActivePatientId, setOfflinePreview } = useAppSession();
  const {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    patientId,
    patient,
    patientsQuery,
  } = useResolvedPatientContext();

  const [timelineView, setTimelineView] = useState<"baseline" | "latest">(
    "latest"
  );
  const [selectedBaselineId, setSelectedBaselineId] = useState<string | null>(
    null
  );
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);

  const healthQuery = useHealthQuery(true);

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

  const sources = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_SOURCES.sources
        : (sourcesQuery.data?.sources ?? []),
    [offlinePreview, sourcesQuery.data?.sources]
  );
  const medications = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_MEDICATIONS.medications
        : (medsQuery.data?.medications ?? []),
    [offlinePreview, medsQuery.data?.medications]
  );
  const stacks = offlinePreview
    ? OFFLINE_PREVIEW_STACKS.stacks
    : (stacksQuery.data?.stacks ?? []);
  const analyses = useMemo(
    () =>
      offlinePreview
        ? OFFLINE_PREVIEW_ANALYSES.analyses
        : (analysesQuery.data?.analyses ?? []),
    [offlinePreview, analysesQuery.data?.analyses]
  );

  const {
    latest: latestAnalysisSummary,
    baseline: baselineAnalysisSummary,
    priorRuns,
  } = useMemo(
    () => resolveDashboardComparison(analyses, selectedBaselineId),
    [analyses, selectedBaselineId]
  );

  const activeAnalysisId =
    timelineView === "baseline" && baselineAnalysisSummary
      ? baselineAnalysisSummary.analysis_id
      : (latestAnalysisSummary?.analysis_id ?? null);

  const activeAnalysisQuery = useAnalysisDetailQuery(
    token,
    activeAnalysisId,
    !offlinePreview && Boolean(activeAnalysisId)
  );
  const latestDetailQuery = useAnalysisDetailQuery(
    token,
    latestAnalysisSummary?.analysis_id ?? null,
    !offlinePreview && Boolean(latestAnalysisSummary?.analysis_id)
  );

  const activeAnalysis = offlinePreview
    ? (activeAnalysisId
        ? OFFLINE_PREVIEW_ANALYSIS_DETAILS[activeAnalysisId]
        : undefined) ?? null
    : (activeAnalysisQuery.data ?? null);

  const latestAnalysis = offlinePreview
    ? (latestAnalysisSummary?.analysis_id
        ? OFFLINE_PREVIEW_ANALYSIS_DETAILS[latestAnalysisSummary.analysis_id]
        : undefined) ?? null
    : (latestDetailQuery.data ?? null);

  const confirmedCount = useMemo(
    () => medications.filter((m) => !m.needs_confirmation).length,
    [medications]
  );
  const needsConfirmationMeds = useMemo(
    () => medications.filter((m) => m.needs_confirmation),
    [medications]
  );
  const statusBreakdown = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of medications) {
      counts[m.status] = (counts[m.status] ?? 0) + 1;
    }
    return counts;
  }, [medications]);

  const potentialConcerns = useMemo(
    () =>
      (latestAnalysis?.findings ?? []).filter(
        (f) => f.status === "potential_concern"
      ),
    [latestAnalysis]
  );

  const activeCumulativeFinding = useMemo(
    () =>
      (activeAnalysis?.findings ?? []).find(
        (f) =>
          f.category === "cumulative_exposure" &&
          f.calculation_details.calculated_total !== null &&
          f.calculation_details.configured_threshold !== null
      ) ?? null,
    [activeAnalysis]
  );

  const triggerSource = useMemo(
    () =>
      sources.find((s) => s.source_id === latestAnalysis?.trigger_source_id) ??
      null,
    [sources, latestAnalysis]
  );

  const handleSeedDemo = async () => {
    setSeedError(null);
    setSeeding(true);
    try {
      const result = await seedLiveSyntheticDemoWorkflow(token);
      setOfflinePreview(false);
      setActivePatientId(result.patientId);
      await patientsQuery.refetch();
    } catch (err) {
      setSeedError(formatApiError(err));
    } finally {
      setSeeding(false);
    }
  };

  if (!hydrated) {
    return (
      <div>
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description="Hydrating patient profiles, prescription sources, and stack evaluations."
        />
        <LoadingState />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div>
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description="Cross-source synthesis across prescriptions, OTC purchases, and patient-reported medicines."
        />
        <SessionRequiredState featureName="the consolidated medication dashboard" />
      </div>
    );
  }

  if (!offlinePreview && patientsQuery.isLoading) {
    return (
      <div>
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description="Hydrating patient profiles, prescription sources, and stack evaluations."
        />
        <LoadingState />
      </div>
    );
  }

  if (!offlinePreview && patientsQuery.isError) {
    return (
      <div>
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description="Cross-source synthesis across prescriptions, OTC purchases, and patient-reported medicines."
        />
        <SmartQueryErrorState
          error={patientsQuery.error}
          onRetry={() => void patientsQuery.refetch()}
          extraAction={
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setOfflinePreview(true);
                setActivePatientId(OFFLINE_PREVIEW_PATIENT.patient_id);
              }}
            >
              <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
              Explore offline synthetic preview
            </Button>
          }
        />
      </div>
    );
  }

  if (!patient) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description="Bring scattered prescriptions, over-the-counter items, and leftover labels into one transparent, source-attributed review."
        />
        <InformationalDisclaimerBanner />

        {seedError && (
          <ErrorState
            title="Unable to seed live synthetic workflow"
            message={seedError}
          />
        )}

        <EmptyState
          title="No synthetic patient profile in the current session"
          description="The FastAPI backend starts with a clean in-memory store. Launch the guided synthetic Three-Prescription demonstration to inspect a complete multi-source workflow, or complete patient onboarding."
          action={
            <>
              <Button
                variant="primary"
                disabled={seeding || !healthQuery.isSuccess}
                onClick={handleSeedDemo}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                {seeding
                  ? "Creating synthetic workflow..."
                  : "Load Live Synthetic Demo (Sources A → B → C)"}
              </Button>
              <Button asChild variant="sage">
                <Link href="/onboarding">
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Patient Onboarding
                </Link>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setOfflinePreview(true);
                  setActivePatientId(OFFLINE_PREVIEW_PATIENT.patient_id);
                }}
              >
                View Static Offline Preview
              </Button>
            </>
          }
        />
      </div>
    );
  }

  if (patient.consent_status === "withdrawn") {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description={`Active profile: ${patient.display_label}`}
        />
        <PermissionDeniedState
          code="CONSENT_WITHDRAWN"
          message={`Patient-level consent for "${patient.display_label}" was withdrawn at ${formatUtcTimestamp(patient.consent_withdrawn_at)}. All source reading, medication synthesis, and analysis are blocked. Switch to another profile or review governance details in Settings.`}
        />
      </div>
    );
  }

  const subQueryError =
    sourcesQuery.error ??
    medsQuery.error ??
    stacksQuery.error ??
    analysesQuery.error;

  if (!offlinePreview && subQueryError) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Medication Review Workspace"
          title="Consolidated Medication Overview"
          description={`Active profile: ${patient.display_label}`}
        />
        <SmartQueryErrorState
          error={subQueryError}
          onRetry={() => {
            void sourcesQuery.refetch();
            void medsQuery.refetch();
            void stacksQuery.refetch();
            void analysesQuery.refetch();
          }}
        />
      </div>
    );
  }

  const cumulativeRatioPct = activeCumulativeFinding
    ? Math.min(
        100,
        Math.round(
          ((activeCumulativeFinding.calculation_details.calculated_total ?? 0) /
            Math.max(
              1,
              activeCumulativeFinding.calculation_details
                .configured_threshold ?? 1
            )) *
            100
        )
      )
    : 0;

  return (
    <div className="space-y-8">
      {/* Open-Canvas Botanical Editorial Hero Composition */}
      <motion.section
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22 }}
        className="relative space-y-5 pt-1"
      >
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#5A7A60]/45 bg-[#FFFDF8]/75 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1B4332] backdrop-blur-xs">
                <span
                  className="h-1.5 w-1.5 rounded-full bg-[#C88D89]"
                  aria-hidden="true"
                />
                {offlinePreview
                  ? "Offline Static Preview · Synthetic Fixture"
                  : `Active Profile · ${patient.consent_status === "synthetic_demo" ? "Synthetic Demo" : patient.consent_status}`}
              </span>
              <span className="tabular-mono rounded-full border border-[#D5CCB9] bg-[#FFFDF8]/80 px-3 py-1 text-[11px] font-semibold text-[#0F2342] backdrop-blur-xs">
                {patient.display_label}
              </span>
            </div>

            <h1
              id="main-page-heading"
              tabIndex={-1}
              className="font-display text-3xl font-bold tracking-tight text-[#0F2342] sm:text-4xl lg:text-[42px] lg:leading-[1.1] focus:outline-none"
            >
              Consolidated Medication{" "}
              <span className="text-[#1B4332]">Overview</span>
            </h1>
            <p className="text-sm leading-relaxed text-[#364457] sm:text-base">
              Uniting fragmented prescriptions, over-the-counter purchases, and
              patient-reported bottles into one calm, traceable safety record for
              clinician review.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button asChild variant="outline" className="bg-[#FFFDF8]/88">
              <Link href="/intake">
                <FilePlus2
                  className="h-4 w-4 text-[#1B4332]"
                  aria-hidden="true"
                />
                Add prescription source
              </Link>
            </Button>
            <Button asChild variant="primary">
              <Link href="/report">
                <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                Prepare clinician brief
              </Link>
            </Button>
          </div>
        </div>

        {/* Stitched Botanical Journey Ribbon */}
        <nav
          aria-label="Clinical workflow stages"
          className="flex flex-wrap items-center gap-2 border-y border-dashed border-[#5A7A60]/40 py-2.5 text-xs font-semibold text-[#364457]"
        >
          <Link
            href="/intake"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/72 px-3 py-1 border border-[#D5CCB9] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors"
          >
            <span className="tabular-mono text-[#1B4332]">01</span>
            <span>Intake ({sources.length})</span>
          </Link>
          <span aria-hidden="true" className="text-[#5A7A60]">→</span>
          <Link
            href="/stack"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/72 px-3 py-1 border border-[#D5CCB9] hover:border-[#00696D] hover:text-[#00696D] transition-colors"
          >
            <span className="tabular-mono text-[#00696D]">02</span>
            <span>Stack ({medications.length})</span>
          </Link>
          <span aria-hidden="true" className="text-[#5A7A60]">→</span>
          <Link
            href="/analysis"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/72 px-3 py-1 border border-[#D5CCB9] hover:border-[#1B4332] hover:text-[#1B4332] transition-colors"
          >
            <span className="tabular-mono text-[#1B4332]">03</span>
            <span>Compound Risk ({analyses.length})</span>
          </Link>
          <span aria-hidden="true" className="text-[#5A7A60]">→</span>
          <Link
            href="/evidence"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/72 px-3 py-1 border border-[#D5CCB9] hover:border-[#00696D] hover:text-[#00696D] transition-colors"
          >
            <span className="tabular-mono text-[#00696D]">04</span>
            <span>Evidence</span>
          </Link>
          <span aria-hidden="true" className="text-[#5A7A60]">→</span>
          <Link
            href="/report"
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF8]/72 px-3 py-1 border border-[#D5CCB9] hover:border-[#6E3B39] hover:text-[#6E3B39] transition-colors"
          >
            <span className="tabular-mono text-[#6E3B39]">05</span>
            <span>Clinician Report</span>
          </Link>
        </nav>
      </motion.section>

      <InformationalDisclaimerBanner />

      {/* Confirmation Alert Strip when any extracted items remain unconfirmed */}
      {needsConfirmationMeds.length > 0 && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          aria-label="Items requiring confirmation"
          className="rounded-xl border border-[#E5B87A] bg-[#FFE8CC]/82 p-4 text-[#6B3400] shadow-xs"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle
                className="mt-0.5 h-5 w-5 shrink-0 text-[#9A4D00]"
                aria-hidden="true"
              />
              <div>
                <h2 className="font-display text-sm font-semibold text-[#6B3400]">
                  {needsConfirmationMeds.length} medication{" "}
                  {needsConfirmationMeds.length === 1 ? "entry" : "entries"}{" "}
                  require human confirmation
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[#6B3400]">
                  Unconfirmed or ambiguous extractions are preserved for review
                  and excluded from definitive rule totals rather than assumed
                  safe.
                </p>
              </div>
            </div>
            <Button
              asChild
              variant="outline"
              size="sm"
              className="shrink-0 bg-[#FFFDF8]"
            >
              <Link href="/intake">Verify source entries</Link>
            </Button>
          </div>
        </motion.section>
      )}

      {/* 4 Summary Metric Cards with subtle botanical accent threads */}
      <section
        aria-label="Medication stack summary metrics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <Card className="relative overflow-hidden border-t-4 border-t-[#1B4332]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
                Prescription sources
              </span>
              <FileText className="h-4 w-4 text-[#1B4332]" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="tabular-mono font-display text-3xl font-bold text-[#0F2342]">
              {sources.length}
            </div>
            <p className="mt-1.5 text-xs text-[#434E5E]">
              Typed prescriptions, OTC purchases, and uploaded labels
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-t-4 border-t-[#00696D]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#00696D]">
                Medication entries
              </span>
              <Layers className="h-4 w-4 text-[#00696D]" aria-hidden="true" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="tabular-mono font-display text-3xl font-bold text-[#0F2342]">
              {medications.length}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {Object.entries(statusBreakdown).map(([st, count]) => (
                <span
                  key={st}
                  className="tabular-mono rounded-md border border-[#D5CCB9] bg-[#F2ECE0] px-2 py-0.5 text-[11px] font-medium text-[#434E5E]"
                >
                  {count} {st}
                </span>
              ))}
              {medications.length === 0 && (
                <span className="text-xs text-[#5F6B7A]">No entries yet</span>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-t-4 border-t-[#146C2E]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#146C2E]">
                Confirmation status
              </span>
              <CheckCircle2
                className="h-4 w-4 text-[#146C2E]"
                aria-hidden="true"
              />
            </div>
          </CardHeader>
          <CardContent>
            <div className="tabular-mono font-display text-3xl font-bold text-[#0F2342]">
              {confirmedCount} / {medications.length}
            </div>
            <p className="mt-1.5 text-xs text-[#434E5E]">
              {needsConfirmationMeds.length > 0
                ? `${needsConfirmationMeds.length} pending human confirmation`
                : medications.length > 0
                  ? "All listed items confirmed"
                  : "Awaiting first source intake"}
            </p>
          </CardContent>
        </Card>

        <Card className="relative overflow-hidden border-t-4 border-t-[#C88D89]">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#6E3B39]">
                Latest analysis status
              </span>
              <ShieldAlert
                className="h-4 w-4 text-[#C88D89]"
                aria-hidden="true"
              />
            </div>
          </CardHeader>
          <CardContent>
            {latestAnalysisSummary ? (
              <div className="space-y-1.5">
                <AnalysisStatusBadge status={latestAnalysisSummary.status} />
                <p className="text-xs text-[#434E5E]">
                  {latestAnalysisSummary.potential_concern_count} potential{" "}
                  {latestAnalysisSummary.potential_concern_count === 1
                    ? "concern"
                    : "concerns"}{" "}
                  · Engine v{latestAnalysisSummary.engine_version}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-sm font-semibold text-[#434E5E]">
                  Not yet evaluated
                </p>
                <p className="mt-1 text-xs text-[#5F6B7A]">
                  Build a stack to run deterministic checks
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </section>

      {/* Signature Feature: The Third Prescription Alert & Stack Progression */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        aria-labelledby="third-prescription-alert-heading"
        className="botanical-folio relative overflow-hidden rounded-[26px] p-6 sm:p-8"
      >
        <EmbroideryCorners />

        <div className="relative z-10 space-y-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2.5">
                <BotanicalCrest className="h-7 w-16" />
                <Badge variant="blush">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>Signature Feature · Full-Stack Re-Evaluation</span>
                </Badge>
                {latestAnalysis && (
                  <RuleOriginBadge mode={latestAnalysis.rule_mode} />
                )}
              </div>
              <h2
                id="third-prescription-alert-heading"
                className="font-display text-2xl font-bold text-[#0F2342] sm:text-[28px]"
              >
                The Third Prescription Alert
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-[#364457]">
                Toggle between the earlier baseline and the full combined stack
                after a subsequent source is introduced. Every addition triggers
                a complete stack evaluation rather than isolated pairwise checks.
              </p>
            </div>

            {baselineAnalysisSummary && latestAnalysisSummary && (
              <div className="flex flex-wrap items-center gap-2 self-start">
                <div
                  role="group"
                  aria-label="Toggle stack comparison snapshot"
                  className="inline-flex rounded-xl border border-[#BED0C0] bg-[#EFE9DA] p-1 shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => setTimelineView("baseline")}
                    aria-pressed={timelineView === "baseline"}
                    className={`min-h-10 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      timelineView === "baseline"
                        ? "bg-[#0F2342] text-white shadow-xs"
                        : "text-[#434E5E] hover:text-[#0F2342]"
                    }`}
                  >
                    {(() => {
                      const idx = priorRuns.findIndex(
                        (r) => r.analysis_id === baselineAnalysisSummary.analysis_id
                      );
                      return idx > 0
                        ? `Earlier Run (#${idx + 1})`
                        : "Original Baseline (Run #1)";
                    })()}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTimelineView("latest")}
                    aria-pressed={timelineView === "latest"}
                    className={`min-h-10 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      timelineView === "latest"
                        ? "bg-[#1B4332] text-white shadow-xs"
                        : "text-[#434E5E] hover:text-[#0F2342]"
                    }`}
                  >
                    Latest Stack (Run #{analyses.length})
                  </button>
                </div>

                {priorRuns.length > 1 && timelineView === "baseline" && (
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#434E5E]">
                    <span>Compare:</span>
                    <select
                      aria-label="Select earlier baseline analysis run"
                      value={baselineAnalysisSummary.analysis_id}
                      onChange={(e) => setSelectedBaselineId(e.target.value)}
                      className="min-h-10 rounded-lg border border-[#BED0C0] bg-[#FFFDF8] px-2.5 py-1 text-xs font-semibold text-[#0F2342]"
                    >
                      {priorRuns.map((run, idx) => (
                        <option key={run.analysis_id} value={run.analysis_id}>
                          Run #{idx + 1} · {run.potential_concern_count}{" "}
                          concerns
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            )}
          </div>

          <BotanicalDivider />

          {!activeAnalysis ? (
            <div className="stitch-border rounded-xl bg-[#FAF7F0]/80 p-6 text-center">
              <p className="text-sm font-semibold text-[#0F2342]">
                No stack evaluation snapshot exists for this profile yet.
              </p>
              <p className="mt-1 text-xs text-[#434E5E]">
                Add and confirm medication sources in Intake, then run a full
                stack evaluation on the Compound Risk screen.
              </p>
              <div className="mt-4 flex justify-center gap-2">
                <Button asChild variant="primary" size="sm">
                  <Link href="/intake">Start in Intake</Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/analysis">Open Compound Risk</Link>
                </Button>
              </div>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-12 items-start">
              {/* Left 7 Cols: Visual Stack Progression Tracks */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5F6B7A]">
                  <span className="font-semibold uppercase tracking-wider text-[#1B4332]">
                    Source &amp; Exposure Progression (
                    {activeAnalysis.stack_snapshot.length} entries)
                  </span>
                  <span className="tabular-mono">
                    {formatUtcTimestamp(activeAnalysis.created_at)}
                  </span>
                </div>

                <ul className="space-y-3">
                  {activeAnalysis.stack_snapshot.map((entry) => {
                    const isTriggerSource =
                      triggerSource &&
                      entry.source_id === triggerSource.source_id &&
                      timelineView === "latest";
                    const isExcluded = !entry.included_in_evaluation;
                    const isOtc = entry.status === "otc";

                    return (
                      <li
                        key={entry.prescription_item_id}
                        className={`rounded-xl border p-4 transition-all ${
                          isTriggerSource
                            ? "border-[#BA1A1A]/55 bg-[#F6E7E5]/85 shadow-xs"
                            : isExcluded
                              ? "border-dashed border-[#D69B4E] bg-[#FFE8CC]/45"
                              : "border-[#D5CCB9] bg-[#FFFDF8]/95"
                        }`}
                      >
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-base font-semibold text-[#0F2342]">
                                {entry.brand_name || entry.source_text}
                              </span>
                              {isTriggerSource && (
                                <Badge variant="high">
                                  Trigger Source Added
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-[#434E5E]">
                              {entry.source_label}
                              {entry.prescriber_label
                                ? ` · ${entry.prescriber_label}`
                                : ""}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <MedicationStatusBadge status={entry.status} />
                            {isExcluded && (
                              <Badge variant="moderate">
                                Excluded (Unconfirmed)
                              </Badge>
                            )}
                          </div>
                        </div>

                        {/* Visual Exposure / Provenance Bar */}
                        <div className="mt-3 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
                          <div
                            className={`flex-1 rounded-lg border px-3 py-1.5 text-xs tabular-mono ${
                              isTriggerSource
                                ? "border-[#BA1A1A]/40 bg-[#BA1A1A] text-white font-semibold"
                                : isExcluded
                                  ? "border-dashed border-[#9A4D00]/45 bg-[#FFE8CC]/70 text-[#6B3400]"
                                  : isOtc
                                    ? "border-[#00696D]/35 bg-[#DFEFEF] text-[#004F52]"
                                    : "border-[#BED0C0] bg-[#E3ECE4]/80 text-[#1B4332]"
                            }`}
                          >
                            {entry.active_ingredients.length > 0
                              ? entry.active_ingredients.join(", ")
                              : entry.active_ingredient || "Unverified"}
                            {" · "}
                            {[
                              entry.strength_text ||
                                (entry.strength_value
                                  ? `${entry.strength_value} ${entry.strength_unit ?? ""}`
                                  : null),
                              entry.dose_text,
                              entry.frequency_text,
                            ]
                              .filter(Boolean)
                              .join(" · ") || "Incomplete fields"}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Right 5 Cols: Combined Safety Assessment Panel */}
              <div className="lg:col-span-5">
                <div className="flex flex-col justify-between rounded-2xl border border-[#BED0C0] bg-[#F2ECE0]/85 p-5 space-y-4 shadow-xs">
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                        {timelineView === "baseline"
                          ? "Baseline Evaluation"
                          : "Combined Safety Assessment"}
                      </span>
                      <AnalysisStatusBadge status={activeAnalysis.status} />
                    </div>

                    {activeCumulativeFinding && (
                      <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3.5 space-y-2">
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#434E5E]">
                            Combined load vs. threshold
                          </span>
                          <span className="tabular-mono font-bold text-[#BA1A1A]">
                            {
                              activeCumulativeFinding.calculation_details
                                .calculated_total
                            }{" "}
                            /{" "}
                            {
                              activeCumulativeFinding.calculation_details
                                .configured_threshold
                            }{" "}
                            {activeCumulativeFinding.calculation_details.units}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EAE2D2]">
                          <div
                            className="h-full rounded-full bg-[#BA1A1A] transition-all duration-300"
                            style={{ width: `${cumulativeRatioPct}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[#5F6B7A]">
                          Synthetic demonstration ceiling (
                          {activeCumulativeFinding.rule_code} v
                          {activeCumulativeFinding.rule_version}).
                        </p>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {activeAnalysis.findings.map((finding) => (
                        <div
                          key={finding.id}
                          className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3.5 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <FindingStatusBadge status={finding.status} />
                            {finding.rule_code && (
                              <span className="tabular-mono text-[11px] font-semibold text-[#434E5E]">
                                {finding.rule_code} v{finding.rule_version}
                              </span>
                            )}
                          </div>
                          <p className="text-xs leading-relaxed text-[#0F2342]">
                            {finding.explanation}
                          </p>
                        </div>
                      ))}
                    </div>

                    {timelineView === "latest" &&
                      baselineAnalysisSummary &&
                      potentialConcerns.length > 0 && (
                        <p className="rounded-lg border border-[#E6C8C5] bg-[#F6E7E5]/80 px-3 py-2 text-xs leading-relaxed text-[#6E3B39]">
                          Introducing{" "}
                          <strong>
                            {triggerSource?.source_label ?? "the new source"}
                          </strong>{" "}
                          shifted the full stack from{" "}
                          <span className="tabular-mono font-semibold">
                            {baselineAnalysisSummary.potential_concern_count}
                          </span>{" "}
                          to{" "}
                          <span className="tabular-mono font-semibold text-[#BA1A1A]">
                            {potentialConcerns.length}
                          </span>{" "}
                          rule-based potential concerns for clinician review.
                        </p>
                      )}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-3 border-t border-[#D5CCB9]">
                    <Button asChild variant="primary" size="sm" className="flex-1">
                      <Link href="/analysis">
                        Inspect compound analysis
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="bg-[#FFFDF8]"
                    >
                      <Link href="/evidence">
                        <FlaskConical
                          className="h-3.5 w-3.5 text-[#00696D]"
                          aria-hidden="true"
                        />
                        Evidence
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.section>

      {/* Bottom Row: Prescription Sources & Recent Activity */}
      <section aria-labelledby="sources-overview-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="sources-overview-heading"
              className="font-display text-xl font-semibold text-[#0F2342]"
            >
              Prescription Sources &amp; Extraction Status
            </h2>
            <p className="text-xs text-[#434E5E]">
              Every source preserves its original provenance and extraction
              confidence.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/stack">
              View consolidated stack ({stacks.length}{" "}
              {stacks.length === 1 ? "snapshot" : "snapshots"})
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </div>

        {sources.length === 0 ? (
          <EmptyState
            title="No prescription sources registered yet"
            description="Upload a prescription image/PDF or enter medication text in Prescription Intake."
            action={
              <Button asChild variant="primary" size="sm">
                <Link href="/intake">Add first source</Link>
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {sources.map((src) => (
              <Card
                key={src.source_id}
                className="flex flex-col justify-between hover:border-[#5A7A60]/70 transition-colors"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="tabular-mono rounded bg-[#E3ECE4] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#1B4332]">
                      {src.source_type.replace("_", " ")} · v
                      {src.extraction_version}
                    </span>
                    <ExtractionStatusBadge status={src.extraction_status} />
                  </div>
                  <CardTitle className="pt-1 text-base">
                    {src.source_label}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {src.prescriber_label || "Prescriber not specified"} ·{" "}
                    {formatShortDate(src.prescription_date ?? src.created_at)}
                  </CardDescription>
                </CardHeader>
                <CardFooter className="justify-between text-xs text-[#434E5E] bg-[#F2ECE0]/45">
                  <span className="tabular-mono">
                    {src.item_count} extracted{" "}
                    {src.item_count === 1 ? "entry" : "entries"}
                  </span>
                  <Button asChild variant="ghost" size="sm">
                    <Link
                      href={`/intake?sourceId=${encodeURIComponent(src.source_id)}`}
                    >
                      Review items
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
