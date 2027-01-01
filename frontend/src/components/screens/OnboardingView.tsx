"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  Leaf,
  Loader2,
  Settings,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import {
  BotanicalDivider,
  EmbroideryCorners,
} from "@/components/layout/EmbroideryFrame";
import { useAppSession } from "@/components/providers/AppSessionProvider";
import {
  useCreatePatientMutation,
  useHealthQuery,
  usePatientsQuery,
} from "@/lib/api/hooks";
import { apiEndpoints } from "@/lib/api/endpoints";
import { formatApiError } from "@/lib/api/client";
import type { PatientResponse } from "@/lib/api/types";
import {
  patientContextSchema,
  patientCreateSchema,
} from "@/lib/api/validation";
import { seedLiveSyntheticDemoWorkflow } from "@/lib/demo/demoWorkflowRunner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { InformationalDisclaimerBanner } from "@/components/clinical/StatusIndicators";
import {
  ErrorState,
  SessionRequiredState,
} from "@/components/clinical/StateFeedback";
import { formatUtcTimestamp } from "@/lib/utils";

type StepIndex = 1 | 2 | 3 | 4;

const STEPS: { step: StepIndex; label: string }[] = [
  { step: 1, label: "Welcome" },
  { step: 2, label: "Profile & Context" },
  { step: 3, label: "Consent" },
  { step: 4, label: "Ready" },
];

export function OnboardingView() {
  const router = useRouter();
  const {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    setActivePatientId,
    setOfflinePreview,
  } = useAppSession();

  const healthQuery = useHealthQuery(true);
  const patientsQuery = usePatientsQuery(token, !offlinePreview && isAuthenticated);
  const createPatientMutation = useCreatePatientMutation(token);

  const [step, setStep] = useState<StepIndex>(1);

  // Step 2 fields (strictly minimal, matching PatientCreateRequest + PatientContextUpdateRequest)
  const [displayLabel, setDisplayLabel] = useState("");
  const [ageYears, setAgeYears] = useState("");
  const [renalStatus, setRenalStatus] = useState("");
  const [hepaticStatus, setHepaticStatus] = useState("");
  const [pregnancyStatus, setPregnancyStatus] = useState("");
  const [profileError, setProfileError] = useState<string | null>(null);

  // Step 3 consent fields
  const [consentStatus, setConsentStatus] = useState<
    "synthetic_demo" | "granted" | "pending"
  >("synthetic_demo");
  const [consentAcknowledged, setConsentAcknowledged] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // One-click demo seeding state
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  // Step 4 completed state
  const [createdPatient, setCreatedPatient] = useState<PatientResponse | null>(
    null
  );
  const [contextSaved, setContextSaved] = useState(false);

  if (!hydrated) {
    return null;
  }

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Patient Onboarding"
          title="Set Up a Synthetic Patient Profile"
          description="Create a minimal, consent-aware profile before registering prescription sources."
        />
        <SessionRequiredState featureName="patient onboarding" />
      </div>
    );
  }

  const handleSeedDemo = async () => {
    setDemoError(null);
    setDemoLoading(true);
    try {
      const res = await seedLiveSyntheticDemoWorkflow(token);
      setOfflinePreview(false);
      setActivePatientId(res.patientId);
      await patientsQuery.refetch();
      router.push("/");
    } catch (err) {
      setDemoError(formatApiError(err));
    } finally {
      setDemoLoading(false);
    }
  };

  const handleValidateStep2AndContinue = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    const labelCheck = patientCreateSchema.safeParse({
      display_label: displayLabel,
      consent_status: consentStatus,
    });
    if (!labelCheck.success) {
      setProfileError(
        labelCheck.error.issues[0]?.message ?? "Enter a valid profile label."
      );
      return;
    }

    const ctxCheck = patientContextSchema.safeParse({
      age_years: ageYears,
      renal_status: renalStatus,
      hepatic_status: hepaticStatus,
      pregnancy_status: pregnancyStatus,
    });
    if (!ctxCheck.success) {
      setProfileError(
        ctxCheck.error.issues[0]?.message ??
          "Review optional clinical context values."
      );
      return;
    }

    setStep(3);
  };

  const handleCompleteOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (offlinePreview) {
      setSubmitError(
        "Offline preview mode is read-only. Connect to the live FastAPI backend in Settings or Login to create a profile."
      );
      return;
    }

    if (!consentAcknowledged) {
      setSubmitError(
        "Please confirm the informational boundary and consent selection before creating the profile."
      );
      return;
    }

    const parsedLabel = patientCreateSchema.safeParse({
      display_label: displayLabel,
      consent_status: consentStatus,
    });
    if (!parsedLabel.success) {
      setSubmitError(
        parsedLabel.error.issues[0]?.message ?? "Invalid profile data."
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await createPatientMutation.mutateAsync(parsedLabel.data);

      const hasContextValues =
        ageYears.trim() !== "" ||
        renalStatus !== "" ||
        hepaticStatus !== "" ||
        pregnancyStatus !== "";

      if (hasContextValues) {
        await apiEndpoints.updatePatientContext(token, created.patient_id, {
          age_years: ageYears.trim() !== "" ? Number(ageYears.trim()) : null,
          renal_status: renalStatus || null,
          hepatic_status: hepaticStatus || null,
          pregnancy_status: pregnancyStatus || null,
        });
        setContextSaved(true);
      } else {
        setContextSaved(false);
      }

      setActivePatientId(created.patient_id);
      setCreatedPatient(created);
      setStep(4);
    } catch (err) {
      setSubmitError(formatApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <PageHeader
        eyebrow="Patient Onboarding"
        title="Create a Consent-Aware Profile"
        description="Minimal data collection by design: only a synthetic label, optional structured clinical context, and explicit consent status are recorded."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link href="/">Return to Dashboard</Link>
          </Button>
        }
      />

      <InformationalDisclaimerBanner />

      {offlinePreview && (
        <div
          role="note"
          className="rounded-xl border border-[#F2CFA4] bg-[#FFE8CC]/70 px-4 py-3 text-xs leading-relaxed text-[#6B3400]"
        >
          <strong>Offline Static Preview Active:</strong> Creating new profiles
          requires a live FastAPI backend connection. You can walk through the
          steps below or switch back to Live Backend Mode in{" "}
          <Link href="/settings" className="font-semibold underline">
            Profile &amp; Settings
          </Link>
          .
        </div>
      )}

      {/* Botanical Stepper */}
      <nav aria-label="Onboarding progress" className="ivory-panel rounded-2xl p-4">
        <ol className="grid gap-2 sm:grid-cols-4">
          {STEPS.map((item) => {
            const isCurrent = step === item.step;
            const isDone = step > item.step;
            return (
              <li
                key={item.step}
                aria-current={isCurrent ? "step" : undefined}
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                  isCurrent
                    ? "border-[#1B4332] bg-[#E3ECE4] text-[#1B4332]"
                    : isDone
                      ? "border-[#B7DFBF] bg-[#E6F4EA]/70 text-[#0D4E20]"
                      : "border-[#E5DEC9] bg-[#FFFDF8]/70 text-[#5F6B7A]"
                }`}
              >
                <span
                  className={`tabular-mono flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                    isCurrent
                      ? "bg-[#1B4332] text-white"
                      : isDone
                        ? "bg-[#146C2E] text-white"
                        : "bg-[#EAE2D2] text-[#434E5E]"
                  }`}
                >
                  {isDone ? "✓" : item.step}
                </span>
                <span>{item.label}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Welcome Introduction */}
      {step === 1 && (
        <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
          <EmbroideryCorners />
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
              <Leaf className="h-4 w-4" aria-hidden="true" />
              <span>Step 1 · Welcome &amp; Preparation</span>
            </div>
            <CardTitle className="text-2xl">
              How The Third Prescription protects privacy &amp; clarity
            </CardTitle>
            <CardDescription>
              Before adding prescriptions, over-the-counter items, or bottle
              photos, review our minimal-data principles or seed the guided
              synthetic demonstration.
            </CardDescription>
          </CardHeader>
          <CardContent className="relative z-10 space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-4 space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-[#1B4332]">
                  What we ask for
                </h3>
                <ul className="list-disc pl-4 text-xs leading-relaxed text-[#434E5E] space-y-1">
                  <li>A non-identifying display label (e.g., Synthetic Demo-02)</li>
                  <li>
                    Optional structured context (age, renal, hepatic, pregnancy
                    status) only when needed by rules
                  </li>
                  <li>An explicit consent status before processing begins</li>
                </ul>
              </div>

              <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-4 space-y-1.5">
                <h3 className="font-display text-sm font-semibold text-[#6E3B39]">
                  What we never ask for
                </h3>
                <ul className="list-disc pl-4 text-xs leading-relaxed text-[#434E5E] space-y-1">
                  <li>No full legal name, street address, phone, or SSN</li>
                  <li>No medical record numbers or insurance identifiers</li>
                  <li>No unverified automatic clinical instructions</li>
                </ul>
              </div>
            </div>

            <BotanicalDivider />

            {/* Guided Demo Quick-Launch Option */}
            <div className="rounded-2xl border border-[#BED0C0] bg-[#E3ECE4]/55 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#1B4332] flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    Fastest Hackathon Walkthrough: Seed Complete Demo Profile
                  </h3>
                  <p className="mt-1 text-xs text-[#434E5E]">
                    Populates a synthetic patient with Sources A → B → C plus an
                    uncertain bottle photo so every dashboard, stack, and report
                    view is immediately rich.
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={demoLoading || offlinePreview || !healthQuery.isSuccess}
                  onClick={handleSeedDemo}
                >
                  {demoLoading ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Seeding workflow...
                    </>
                  ) : (
                    "Load Synthetic Demo Sequence"
                  )}
                </Button>
              </div>
              {demoError && (
                <ErrorState title="Demo seed failed" message={demoError} />
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => setStep(2)}
              >
                Create Custom Synthetic Profile
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Essential Patient Profile & Optional Clinical Context */}
      {step === 2 && (
        <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
          <EmbroideryCorners />
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              <span>Step 2 · Essential Profile &amp; Optional Context</span>
            </div>
            <CardTitle className="text-2xl">
              Identify the synthetic profile
            </CardTitle>
            <CardDescription>
              Use a pseudonym or synthetic label. Structured context fields are
              strictly optional and only used by context-dependent safety checks.
            </CardDescription>
          </CardHeader>

          <CardContent className="relative z-10">
            <form
              onSubmit={handleValidateStep2AndContinue}
              className="space-y-5"
            >
              <div className="space-y-1.5">
                <Label htmlFor="onboard-display-label">
                  Profile Display Label <span aria-hidden="true">*</span>
                </Label>
                <Input
                  id="onboard-display-label"
                  value={displayLabel}
                  onChange={(e) => {
                    setDisplayLabel(e.target.value);
                    if (profileError) setProfileError(null);
                  }}
                  placeholder="e.g., Synthetic Patient Demo-02"
                  maxLength={120}
                  required
                />
                <p className="text-xs text-[#5F6B7A]">
                  1–120 characters. Avoid real patient identifiers.
                </p>
              </div>

              <div className="stitch-divider" aria-hidden="true" />

              <div className="space-y-3">
                <div>
                  <h3 className="font-display text-sm font-semibold text-[#0F2342]">
                    Optional Structured Clinical Context
                  </h3>
                  <p className="text-xs text-[#434E5E]">
                    Leave blank if unknown—missing context will be surfaced
                    honestly rather than assumed normal.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-age">Age (Years, optional)</Label>
                    <Input
                      id="onboard-age"
                      inputMode="numeric"
                      value={ageYears}
                      onChange={(e) => setAgeYears(e.target.value)}
                      placeholder="e.g., 68"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-renal">
                      Renal Status (Optional)
                    </Label>
                    <Select
                      value={renalStatus || "unspecified"}
                      onValueChange={(v) =>
                        setRenalStatus(v === "unspecified" ? "" : v)
                      }
                    >
                      <SelectTrigger id="onboard-renal">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unspecified">Not provided</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="impaired">Impaired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-hepatic">
                      Hepatic Status (Optional)
                    </Label>
                    <Select
                      value={hepaticStatus || "unspecified"}
                      onValueChange={(v) =>
                        setHepaticStatus(v === "unspecified" ? "" : v)
                      }
                    >
                      <SelectTrigger id="onboard-hepatic">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unspecified">Not provided</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="impaired">Impaired</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="onboard-pregnancy">
                      Pregnancy Status (Optional)
                    </Label>
                    <Select
                      value={pregnancyStatus || "unspecified"}
                      onValueChange={(v) =>
                        setPregnancyStatus(v === "unspecified" ? "" : v)
                      }
                    >
                      <SelectTrigger id="onboard-pregnancy">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unspecified">Not provided</SelectItem>
                        <SelectItem value="not_pregnant">
                          Not pregnant
                        </SelectItem>
                        <SelectItem value="pregnant">Pregnant</SelectItem>
                        <SelectItem value="unknown">Unknown</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {profileError && (
                <p
                  role="alert"
                  className="text-xs font-semibold text-[#BA1A1A]"
                >
                  {profileError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep(1)}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button type="submit" variant="primary">
                  Continue to Consent
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 3: Consent Explanation & Explicit Consent Action */}
      {step === 3 && (
        <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
          <EmbroideryCorners />
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00696D]">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>Step 3 · Consent &amp; Rule Mode Governance</span>
            </div>
            <CardTitle className="text-2xl">
              Review and record explicit consent
            </CardTitle>
            <CardDescription>
              The backend enforces consent isolation on every source, stack, and
              analysis request. You may withdraw patient consent at any time in
              Profile &amp; Settings.
            </CardDescription>
          </CardHeader>

          <CardContent className="relative z-10">
            <form onSubmit={handleCompleteOnboarding} className="space-y-5">
              <div className="rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/60 p-4 text-xs leading-relaxed text-[#004F52] space-y-1.5">
                <p className="font-semibold">How consent governs this profile:</p>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Profile owner control:</strong> Only the creating
                    user can withdraw consent or grant/revoke clinician and
                    caregiver sharing via append-only consent logs.
                  </li>
                  <li>
                    <strong>Immediate withdrawal enforcement:</strong>{" "}
                    Withdrawing consent immediately blocks intake, extraction,
                    analysis, and report generation (HTTP 403).
                  </li>
                  <li>
                    <strong>Rule-mode separation:</strong> Only profiles with{" "}
                    <code className="tabular-mono">synthetic_demo</code> consent
                    may run synthetic placeholder rules.
                  </li>
                </ul>
              </div>

              <fieldset className="space-y-2.5">
                <legend className="text-sm font-semibold text-[#0F2342]">
                  Select Initial Consent Status
                </legend>
                <div className="grid gap-3 sm:grid-cols-3">
                  {(
                    [
                      {
                        value: "synthetic_demo",
                        title: "Synthetic Demo",
                        desc: "For hackathon testing with fictional medications and synthetic placeholder rules.",
                      },
                      {
                        value: "granted",
                        title: "Granted (Reviewed)",
                        desc: "Standard consented profile; restricts evaluation to reviewed_clinical_only rules.",
                      },
                      {
                        value: "pending",
                        title: "Pending Review",
                        desc: "Creates profile in pending consent state; uses reviewed_clinical_only rules.",
                      },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex cursor-pointer flex-col gap-1.5 rounded-xl border p-3.5 transition-colors ${
                        consentStatus === opt.value
                          ? "border-[#1B4332] bg-[#E3ECE4]/80 text-[#1B4332]"
                          : "border-[#D5CCB9] bg-[#FFFDF8] text-[#0F2342]"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <input
                          type="radio"
                          name="onboard_consent_status"
                          value={opt.value}
                          checked={consentStatus === opt.value}
                          onChange={() => setConsentStatus(opt.value)}
                          className="accent-[#1B4332]"
                        />
                        <span>{opt.title}</span>
                      </div>
                      <p className="text-xs leading-relaxed text-[#434E5E]">
                        {opt.desc}
                      </p>
                    </label>
                  ))}
                </div>
              </fieldset>

              <label className="flex items-start gap-3 rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-4 text-xs leading-relaxed text-[#0F2342] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAcknowledged}
                  onChange={(e) => {
                    setConsentAcknowledged(e.target.checked);
                    if (submitError) setSubmitError(null);
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[#C8C2B4] accent-[#1B4332]"
                />
                <span>
                  I understand that The Third Prescription is an informational
                  prototype only, does not provide medical advice or diagnosis,
                  and that <strong>{displayLabel.trim()}</strong> will be
                  recorded with{" "}
                  <code className="tabular-mono font-semibold">
                    {consentStatus}
                  </code>{" "}
                  consent status.
                </span>
              </label>

              {offlinePreview && (
                <div
                  role="note"
                  className="rounded-xl border border-[#F2CFA4] bg-[#FFE8CC]/70 p-3 text-xs text-[#6B3400]"
                >
                  Profile creation is disabled in Offline Static Preview mode.
                  Switch to Live Backend Mode in{" "}
                  <Link href="/settings" className="font-semibold underline">
                    Settings
                  </Link>{" "}
                  to create and persist a profile.
                </div>
              )}

              {submitError && (
                <ErrorState
                  title="Could not create patient profile"
                  message={submitError}
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={submitting}
                  onClick={() => setStep(2)}
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  Back
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  disabled={submitting || offlinePreview}
                >
                  {submitting ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Creating consent-aware profile...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      Confirm Consent &amp; Create Profile
                    </>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Step 4: Confirmation & Completion Screen */}
      {step === 4 && createdPatient && (
        <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden border-[#B7DFBF]">
          <EmbroideryCorners />
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#146C2E]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Step 4 · Profile Ready</span>
            </div>
            <CardTitle className="text-2xl">
              Profile created and active
            </CardTitle>
            <CardDescription>
              Your consent-aware profile has been persisted by the FastAPI
              backend and selected as the active workspace profile.
            </CardDescription>
          </CardHeader>

          <CardContent className="relative z-10 space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3.5">
                <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                  Display Label
                </div>
                <div className="mt-1 font-semibold text-sm text-[#0F2342]">
                  {createdPatient.display_label}
                </div>
              </div>
              <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3.5">
                <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                  Consent Status
                </div>
                <div className="mt-1">
                  <Badge variant="forest">
                    {createdPatient.consent_status}
                  </Badge>
                </div>
              </div>
              <div className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3.5">
                <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                  Consent Recorded
                </div>
                <div className="tabular-mono mt-1 text-xs text-[#0F2342]">
                  {formatUtcTimestamp(createdPatient.consent_recorded_at)}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-[#E5DEC9] bg-[#F2ECE0]/70 p-3.5 text-xs text-[#434E5E] flex flex-wrap items-center justify-between gap-2">
              <span>
                Patient ID:{" "}
                <code className="tabular-mono text-[#0F2342]">
                  {createdPatient.patient_id}
                </code>
              </span>
              {contextSaved && (
                <Badge variant="teal">Structured context saved</Badge>
              )}
            </div>

            <BotanicalDivider />

            <div className="flex flex-wrap gap-3">
              <Button asChild variant="primary" size="lg">
                <Link href="/intake">
                  <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                  Continue to Prescription Intake
                </Link>
              </Button>
              <Button asChild variant="secondary" size="lg">
                <Link href="/">
                  <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
                  Go to Dashboard
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link href="/settings">
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  Manage Consent &amp; Sharing
                </Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
