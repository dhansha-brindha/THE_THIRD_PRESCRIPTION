"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  History,
  KeyRound,
  Loader2,
  LogOut,
  Plus,
  Server,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { PageHeader } from "@/components/layout/PageHeader";
import { EmbroideryCorners } from "@/components/layout/EmbroideryFrame";
import { useResolvedPatientContext } from "@/components/layout/AppShell";
import {
  maskTokenForDisplay,
  useAppSession,
} from "@/components/providers/AppSessionProvider";
import {
  useGrantClinicianConsentMutation,
  useHealthQuery,
  usePatientConsentsQuery,
  usePatientContextQuery,
  useRevokeClinicianConsentMutation,
  useUpdatePatientContextMutation,
  useV1StatusQuery,
  useWithdrawPatientConsentMutation,
} from "@/lib/api/hooks";
import { formatApiError, getBackendBaseUrl } from "@/lib/api/client";
import type { ConsentScope, GranteeRole } from "@/lib/api/types";
import {
  consentGrantSchema,
  patientContextSchema,
} from "@/lib/api/validation";
import { OFFLINE_PREVIEW_CONTEXT } from "@/lib/demo/syntheticPreview";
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
  ConfirmActionDialog,
  EmptyState,
  LoadingState,
  SessionRequiredState,
  SmartQueryErrorState,
  SuccessBanner,
} from "@/components/clinical/StateFeedback";
import { formatUtcTimestamp } from "@/lib/utils";

function computeExpiryIso(windowKey: "none" | "24h" | "7d" | "30d"): string | null {
  if (windowKey === "none") return null;
  const now = Date.now();
  const hours =
    windowKey === "24h" ? 24 : windowKey === "7d" ? 24 * 7 : 24 * 30;
  return new Date(now + hours * 3600 * 1000).toISOString();
}

export function SettingsView() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    sessionMode,
    sessionLabel,
    rememberMe,
    hydrated,
    isAuthenticated,
    setActivePatientId,
    setOfflinePreview,
    clearSession,
  } = useAppSession();

  const { token, offlinePreview, patientId, patient, patientsQuery } =
    useResolvedPatientContext();

  const healthQuery = useHealthQuery(true);
  const v1StatusQuery = useV1StatusQuery(true);

  const consentsQuery = usePatientConsentsQuery(
    token,
    patientId,
    !offlinePreview && isAuthenticated && Boolean(patientId)
  );
  const contextQuery = usePatientContextQuery(
    token,
    patientId,
    !offlinePreview && isAuthenticated && Boolean(patientId)
  );

  const updateContextMutation = useUpdatePatientContextMutation(
    token,
    patientId
  );
  const withdrawConsentMutation = useWithdrawPatientConsentMutation(
    token,
    patientId
  );
  const grantConsentMutation = useGrantClinicianConsentMutation(
    token,
    patientId
  );
  const revokeConsentMutation = useRevokeClinicianConsentMutation(
    token,
    patientId
  );

  const patients = patientsQuery.data?.patients ?? (patient ? [patient] : []);
  const patientContext = offlinePreview
    ? OFFLINE_PREVIEW_CONTEXT
    : (contextQuery.data ?? null);

  // Scoped context draft state
  const [ageDraft, setAgeDraft] = useState<{ pid: string | null; val: string } | null>(null);
  const [renalDraft, setRenalDraft] = useState<{ pid: string | null; val: string } | null>(null);
  const [hepaticDraft, setHepaticDraft] = useState<{ pid: string | null; val: string } | null>(null);
  const [pregDraft, setPregDraft] = useState<{ pid: string | null; val: string } | null>(null);
  const [contextError, setContextError] = useState<string | null>(null);
  const [contextSuccess, setContextSuccess] = useState<string | null>(null);

  const ageYears =
    (ageDraft?.pid === patientId ? ageDraft.val : null) ??
    (patientContext?.age_years !== null && patientContext?.age_years !== undefined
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
    (pregDraft?.pid === patientId ? pregDraft.val : null) ??
    patientContext?.pregnancy_status ??
    "";

  // Grant clinician consent form
  const [granteeUserId, setGranteeUserId] = useState("");
  const [granteeRole, setGranteeRole] = useState<GranteeRole>("clinician");
  const [consentScope, setConsentScope] =
    useState<ConsentScope>("read_only");
  const [expiryWindow, setExpiryWindow] = useState<"none" | "24h" | "7d" | "30d">("7d");
  const [grantReason, setGrantReason] = useState("");
  const [grantError, setGrantError] = useState<string | null>(null);
  const [grantSuccess, setGrantSuccess] = useState<string | null>(null);

  // Confirmation dialogs
  const [withdrawDialogOpen, setWithdrawDialogOpen] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = useState<string | null>(null);

  const [revokeTargetChainId, setRevokeTargetChainId] = useState<string | null>(
    null
  );
  const [revokeError, setRevokeError] = useState<string | null>(null);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  if (!hydrated) {
    return null;
  }

  if (!isAuthenticated) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Profile & Settings"
          title="Profile, Consent & Session Settings"
          description="Manage active synthetic profiles, append-only consent sharing, privacy boundaries, and active session credentials."
        />
        <SessionRequiredState featureName="profile and consent settings" />
      </div>
    );
  }

  const isWithdrawn = patient?.consent_status === "withdrawn";

  const handleSaveContext = async (e: React.FormEvent) => {
    e.preventDefault();
    setContextError(null);
    setContextSuccess(null);

    if (!patientId || offlinePreview) {
      setContextError(
        "Connect to the live FastAPI backend to update structured patient context."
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
        parsed.error.issues[0]?.message ?? "Check context field values."
      );
      return;
    }

    try {
      await updateContextMutation.mutateAsync({
        age_years: parsed.data.age_years ? Number(parsed.data.age_years) : null,
        renal_status: parsed.data.renal_status || null,
        hepatic_status: parsed.data.hepatic_status || null,
        pregnancy_status: parsed.data.pregnancy_status || null,
      });
      setContextSuccess("Structured patient context saved to backend.");
    } catch (err) {
      setContextError(formatApiError(err));
    }
  };

  const handleGrantConsent = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrantError(null);
    setGrantSuccess(null);

    if (!patientId || offlinePreview) {
      setGrantError(
        "Connect to the live FastAPI backend to record append-only consent grants."
      );
      return;
    }

    const parsed = consentGrantSchema.safeParse({
      grantee_user_id: granteeUserId,
      grantee_role: granteeRole,
      consent_scope: consentScope,
      expiry_window: expiryWindow,
      reason: grantReason,
    });
    if (!parsed.success) {
      setGrantError(
        parsed.error.issues[0]?.message ?? "Review consent grant fields."
      );
      return;
    }

    try {
      const ev = await grantConsentMutation.mutateAsync({
        grantee_user_id: parsed.data.grantee_user_id,
        grantee_role: parsed.data.grantee_role,
        consent_scope: parsed.data.consent_scope,
        expires_at: computeExpiryIso(parsed.data.expiry_window),
        reason: parsed.data.reason || null,
      });
      setGrantSuccess(
        `Consent grant recorded for ${ev.grantee_role} (${ev.consent_scope}).`
      );
      setGranteeUserId("");
      setGrantReason("");
    } catch (err) {
      setGrantError(formatApiError(err));
    }
  };

  const handleConfirmWithdraw = async () => {
    setWithdrawError(null);
    try {
      await withdrawConsentMutation.mutateAsync();
      setWithdrawDialogOpen(false);
      setWithdrawSuccess(
        "Patient-level consent withdrawn immediately. Further clinical processing for this profile is now blocked."
      );
    } catch (err) {
      setWithdrawError(formatApiError(err));
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTargetChainId) return;
    setRevokeError(null);
    try {
      await revokeConsentMutation.mutateAsync({
        consentChainId: revokeTargetChainId,
        payload: { reason: "Revoked by profile owner in Settings" },
      });
      setRevokeTargetChainId(null);
    } catch (err) {
      setRevokeError(formatApiError(err));
    }
  };

  const handleConfirmLogout = () => {
    clearSession();
    queryClient.clear();
    setLogoutDialogOpen(false);
    router.push("/login");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance & Account"
        title="Profile, Consent & Session Settings"
        description="Switch active synthetic profiles, manage minimal structured context, inspect append-only clinician sharing logs, and control your active session."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/onboarding">
                <UserPlus className="h-4 w-4 text-[#1B4332]" aria-hidden="true" />
                New profile
              </Link>
            </Button>
            <Button
              type="button"
              variant="blush"
              size="sm"
              onClick={() => setLogoutDialogOpen(true)}
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out / Clear session
            </Button>
          </>
        }
      />

      <InformationalDisclaimerBanner />

      <div className="grid gap-6 xl:grid-cols-12 items-start">
        {/* Left 7 Cols: Active Profile, Context, Consent Management */}
        <div className="space-y-6 xl:col-span-7">
          {/* Active Profile Switcher & Details */}
          <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
            <EmbroideryCorners />
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle>Active Patient Profile</CardTitle>
                  <CardDescription>
                    Select which accessible synthetic profile drives the
                    workspace views.
                  </CardDescription>
                </div>
                {patient && (
                  <Badge
                    variant={
                      isWithdrawn
                        ? "high"
                        : patient.consent_status === "synthetic_demo"
                          ? "forest"
                          : "teal"
                    }
                  >
                    {patient.consent_status}
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="relative z-10 space-y-4">
              {!offlinePreview && patientsQuery.isLoading ? (
                <LoadingState title="Loading accessible profiles" />
              ) : !offlinePreview && patientsQuery.isError ? (
                <SmartQueryErrorState
                  error={patientsQuery.error}
                  onRetry={() => void patientsQuery.refetch()}
                />
              ) : patients.length === 0 ? (
                <EmptyState
                  title="No profiles in current session"
                  description="Create a consent-aware synthetic profile in Patient Onboarding."
                  action={
                    <Button asChild variant="primary" size="sm">
                      <Link href="/onboarding">Start Onboarding</Link>
                    </Button>
                  }
                />
              ) : (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-profile-select">
                      Active Profile
                    </Label>
                    <Select
                      value={patient?.patient_id ?? ""}
                      onValueChange={(val) => setActivePatientId(val)}
                    >
                      <SelectTrigger id="settings-profile-select">
                        <SelectValue placeholder="Choose a profile" />
                      </SelectTrigger>
                      <SelectContent>
                        {patients.map((p) => (
                          <SelectItem key={p.patient_id} value={p.patient_id}>
                            {p.display_label} ({p.consent_status})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {patient && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl border border-[#E5DEC9] bg-[#F2ECE0]/65 p-3 text-xs">
                        <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                          Patient UUID
                        </div>
                        <div className="tabular-mono mt-1 break-all text-[#0F2342]">
                          {patient.patient_id}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#E5DEC9] bg-[#F2ECE0]/65 p-3 text-xs">
                        <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                          Consent Recorded
                        </div>
                        <div className="tabular-mono mt-1 text-[#0F2342]">
                          {formatUtcTimestamp(patient.consent_recorded_at)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#E5DEC9] bg-[#F2ECE0]/65 p-3 text-xs">
                        <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                          Sources / Medications
                        </div>
                        <div className="tabular-mono mt-1 text-[#0F2342]">
                          {patient.source_count} sources ·{" "}
                          {patient.medication_count} entries
                        </div>
                      </div>
                      <div className="rounded-xl border border-[#E5DEC9] bg-[#F2ECE0]/65 p-3 text-xs">
                        <div className="text-[11px] font-semibold uppercase text-[#5F6B7A]">
                          Created
                        </div>
                        <div className="tabular-mono mt-1 text-[#0F2342]">
                          {formatUtcTimestamp(patient.created_at)}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {/* Structured Context Editor */}
          {patient && (
            <Card>
              <CardHeader>
                <CardTitle>Minimal Structured Patient Context</CardTitle>
                <CardDescription>
                  Updates <code className="tabular-mono">PUT /patients/&#123;id&#125;/context</code>.
                  Context fields are optional and explicitly tracked.
                </CardDescription>
              </CardHeader>
              <CardContent>
                {isWithdrawn ? (
                  <div className="rounded-xl border border-[#E6C8C5] bg-[#F7EAE8]/75 p-3.5 text-xs text-[#6E3B39]">
                    Context updates are blocked because patient-level consent
                    for this profile has been withdrawn.
                  </div>
                ) : (
                  <form onSubmit={handleSaveContext} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="settings-ctx-age">Age (Years)</Label>
                        <Input
                          id="settings-ctx-age"
                          inputMode="numeric"
                          value={ageYears}
                          onChange={(e) =>
                            setAgeDraft({ pid: patientId, val: e.target.value })
                          }
                          placeholder="e.g., 68"
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="settings-ctx-renal">Renal Status</Label>
                        <Select
                          value={renalStatus || "unspecified"}
                          onValueChange={(v) =>
                            setRenalDraft({
                              pid: patientId,
                              val: v === "unspecified" ? "" : v,
                            })
                          }
                        >
                          <SelectTrigger id="settings-ctx-renal">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unspecified">Not provided</SelectItem>
                            <SelectItem value="normal">Normal</SelectItem>
                            <SelectItem value="impaired">Impaired</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="settings-ctx-hepatic">
                          Hepatic Status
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
                          <SelectTrigger id="settings-ctx-hepatic">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unspecified">Not provided</SelectItem>
                            <SelectItem value="normal">Normal</SelectItem>
                            <SelectItem value="impaired">Impaired</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="settings-ctx-preg">
                          Pregnancy Status
                        </Label>
                        <Select
                          value={pregnancyStatus || "unspecified"}
                          onValueChange={(v) =>
                            setPregDraft({
                              pid: patientId,
                              val: v === "unspecified" ? "" : v,
                            })
                          }
                        >
                          <SelectTrigger id="settings-ctx-preg">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="unspecified">Not provided</SelectItem>
                            <SelectItem value="not_pregnant">Not pregnant</SelectItem>
                            <SelectItem value="pregnant">Pregnant</SelectItem>
                            <SelectItem value="unknown">Unknown</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>

                    {contextError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-[#BA1A1A]"
                      >
                        {contextError}
                      </p>
                    )}
                    {contextSuccess && (
                      <SuccessBanner message={contextSuccess} />
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      disabled={
                        updateContextMutation.isPending || offlinePreview
                      }
                    >
                      {updateContextMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                          Saving context...
                        </>
                      ) : (
                        "Save patient context"
                      )}
                    </Button>
                  </form>
                )}
              </CardContent>
            </Card>
          )}

          {/* Consent Governance & Clinician Sharing */}
          {patient && (
            <Card className="ivory-panel-elevated">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <ShieldCheck
                        className="h-5 w-5 text-[#1B4332]"
                        aria-hidden="true"
                      />
                      Consent Governance &amp; Sharing Audit
                    </CardTitle>
                    <CardDescription>
                      Append-only clinician/caregiver sharing grants and immediate
                      patient-level consent withdrawal.
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-5">
                {withdrawSuccess && <SuccessBanner message={withdrawSuccess} />}

                {/* Patient-Level Consent Status & Withdrawal */}
                <div
                  className={`rounded-xl border p-4 space-y-3 ${
                    isWithdrawn
                      ? "border-[#F3B7B2] bg-[#FFDAD6]/45"
                      : "border-[#BED0C0] bg-[#E3ECE4]/45"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#0F2342]">
                        Patient-Level Consent Status:{" "}
                        <span className="tabular-mono">
                          {patient.consent_status}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#434E5E]">
                        {isWithdrawn
                          ? `Withdrawn at ${formatUtcTimestamp(patient.consent_withdrawn_at)}. All processing endpoints return 403 CONSENT_WITHDRAWN.`
                          : "Withdrawing patient consent immediately blocks intake, extraction, stack building, analysis, and report access."}
                      </p>
                    </div>
                    {!isWithdrawn && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="sm"
                        disabled={offlinePreview || withdrawConsentMutation.isPending}
                        onClick={() => {
                          setWithdrawError(null);
                          setWithdrawDialogOpen(true);
                        }}
                      >
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        Withdraw consent
                      </Button>
                    )}
                  </div>
                </div>

                {/* Append-Only Grant Form */}
                {!offlinePreview && !isWithdrawn && (
                  <form
                    onSubmit={handleGrantConsent}
                    className="rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-4 space-y-3"
                  >
                    <h3 className="font-display text-sm font-semibold text-[#0F2342] flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-[#00696D]" aria-hidden="true" />
                      Grant Clinician or Caregiver Access
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="consent-grantee-uuid">
                          Grantee User UUID <span aria-hidden="true">*</span>
                        </Label>
                        <Input
                          id="consent-grantee-uuid"
                          value={granteeUserId}
                          onChange={(e) => setGranteeUserId(e.target.value)}
                          placeholder="00000000-0000-0000-0000-000000000002"
                          spellCheck={false}
                        />
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="consent-role">Role</Label>
                        <Select
                          value={granteeRole}
                          onValueChange={(v) =>
                            setGranteeRole(v as GranteeRole)
                          }
                        >
                          <SelectTrigger id="consent-role">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="clinician">Clinician</SelectItem>
                            <SelectItem value="caregiver">Caregiver</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="consent-scope">Access Scope</Label>
                        <Select
                          value={consentScope}
                          onValueChange={(v) =>
                            setConsentScope(v as ConsentScope)
                          }
                        >
                          <SelectTrigger id="consent-scope">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="read_only">
                              Read-only (view stack &amp; report)
                            </SelectItem>
                            <SelectItem value="confirm_and_review">
                              Confirm &amp; review
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="consent-expiry">Expiration</Label>
                        <Select
                          value={expiryWindow}
                          onValueChange={(v) =>
                            setExpiryWindow(
                              v as "none" | "24h" | "7d" | "30d"
                            )
                          }
                        >
                          <SelectTrigger id="consent-expiry">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="24h">24 hours</SelectItem>
                            <SelectItem value="7d">7 days</SelectItem>
                            <SelectItem value="30d">30 days</SelectItem>
                            <SelectItem value="none">No expiry</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="space-y-1">
                        <Label htmlFor="consent-reason">
                          Reason (Optional)
                        </Label>
                        <Input
                          id="consent-reason"
                          value={grantReason}
                          onChange={(e) => setGrantReason(e.target.value)}
                          placeholder="e.g., Scheduled pharmacist review"
                          maxLength={300}
                        />
                      </div>
                    </div>

                    {grantError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold text-[#BA1A1A]"
                      >
                        {grantError}
                      </p>
                    )}
                    {grantSuccess && <SuccessBanner message={grantSuccess} />}

                    <Button
                      type="submit"
                      variant="secondary"
                      size="sm"
                      disabled={grantConsentMutation.isPending}
                    >
                      {grantConsentMutation.isPending ? (
                        <>
                          <Loader2
                            className="h-3.5 w-3.5 animate-spin"
                            aria-hidden="true"
                          />
                          Recording grant...
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Append consent grant
                        </>
                      )}
                    </Button>
                  </form>
                )}

                {/* Effective Grants & Append-Only Audit History */}
                {offlinePreview ? (
                  <p className="text-xs text-[#434E5E]">
                    Consent audit history is available only when connected to
                    the live FastAPI backend.
                  </p>
                ) : consentsQuery.isLoading ? (
                  <LoadingState title="Loading consent audit log" />
                ) : consentsQuery.isError ? (
                  <SmartQueryErrorState
                    error={consentsQuery.error}
                    onRetry={() => void consentsQuery.refetch()}
                  />
                ) : consentsQuery.data ? (
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A7A60]">
                        Effective Sharing Grants (
                        {consentsQuery.data.effective_grants.length})
                      </h3>
                      {consentsQuery.data.effective_grants.length === 0 ? (
                        <p className="rounded-xl border border-dashed border-[#D5CCB9] p-3.5 text-xs text-[#434E5E]">
                          No clinician or caregiver grants recorded for this
                          profile. Only the profile owner currently has access.
                        </p>
                      ) : (
                        <ul className="space-y-2">
                          {consentsQuery.data.effective_grants.map((grant) => (
                            <li
                              key={grant.consent_chain_id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D5CCB9] bg-[#FFFDF8] p-3 text-xs"
                            >
                              <div className="space-y-0.5 min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-semibold text-[#0F2342] capitalize">
                                    {grant.grantee_role}
                                  </span>
                                  <Badge
                                    variant={
                                      grant.effective_status === "granted"
                                        ? "verified"
                                        : "blush"
                                    }
                                  >
                                    {grant.effective_status}
                                  </Badge>
                                  <Badge variant="neutral">
                                    {grant.consent_scope}
                                  </Badge>
                                </div>
                                <p className="tabular-mono text-[11px] text-[#434E5E] truncate">
                                  Grantee: {grant.grantee_user_id}
                                </p>
                              </div>

                              {grant.effective_status === "granted" && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => {
                                    setRevokeError(null);
                                    setRevokeTargetChainId(
                                      grant.consent_chain_id
                                    );
                                  }}
                                >
                                  Revoke access
                                </Button>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {consentsQuery.data.history.length > 0 && (
                      <div className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A7A60] flex items-center gap-1.5">
                          <History className="h-3.5 w-3.5" aria-hidden="true" />
                          Append-Only Consent Audit Trail (
                          {consentsQuery.data.history.length})
                        </h3>
                        <ul className="space-y-1.5">
                          {consentsQuery.data.history.map((ev) => (
                            <li
                              key={ev.consent_id}
                              className="rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/55 px-3 py-2 text-xs text-[#434E5E]"
                            >
                              <span className="font-semibold text-[#0F2342] uppercase">
                                {ev.event_action}
                              </span>{" "}
                              · {ev.grantee_role} ({ev.consent_scope}) ·{" "}
                              <span className="tabular-mono">
                                {formatUtcTimestamp(ev.created_at)}
                              </span>
                              {ev.reason ? ` — ${ev.reason}` : ""}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ) : null}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right 5 Cols: Session Details, Backend Diagnostics & Privacy */}
        <div className="space-y-6 xl:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <KeyRound
                  className="h-4 w-4 text-[#00696D]"
                  aria-hidden="true"
                />
                Active Session Information
              </CardTitle>
              <CardDescription>
                Authentication mode and browser session persistence details.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/60 px-3 py-2.5">
                <span className="font-semibold text-[#434E5E]">Mode</span>
                <Badge
                  variant={
                    sessionMode === "offline_preview"
                      ? "moderate"
                      : sessionMode === "demo"
                        ? "forest"
                        : "teal"
                  }
                >
                  {sessionMode.replace("_", " ")}
                </Badge>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/60 px-3 py-2.5">
                <span className="font-semibold text-[#434E5E]">
                  Session Label
                </span>
                <span className="font-semibold text-[#0F2342]">
                  {sessionLabel || "Active Session"}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/60 px-3 py-2.5">
                <span className="font-semibold text-[#434E5E]">
                  Token Preview
                </span>
                <span className="tabular-mono text-[#0F2342]">
                  {maskTokenForDisplay(token)}
                </span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/60 px-3 py-2.5">
                <span className="font-semibold text-[#434E5E]">
                  Browser Storage
                </span>
                <span className="text-[#0F2342]">
                  {sessionMode === "demo" && rememberMe
                    ? "Remembered demo token (localStorage)"
                    : "Tab session only (sessionStorage)"}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                {offlinePreview ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setOfflinePreview(false)}
                  >
                    Switch to Live Backend Mode
                  </Button>
                ) : (
                  <Button asChild variant="outline" size="sm">
                    <Link href="/login">Change sign-in token</Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Server
                  className="h-4 w-4 text-[#1B4332]"
                  aria-hidden="true"
                />
                Backend API Diagnostics
              </CardTitle>
              <CardDescription className="tabular-mono text-xs">
                {getBackendBaseUrl()}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              {healthQuery.isSuccess ? (
                <>
                  <div className="flex items-center gap-2 font-semibold text-[#146C2E]">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      Connected · {healthQuery.data.app_name} v
                      {healthQuery.data.app_version} (Engine v
                      {healthQuery.data.engine_version})
                    </span>
                  </div>
                  <p className="text-[#434E5E]">
                    Environment:{" "}
                    <code className="tabular-mono">
                      {healthQuery.data.environment}
                    </code>
                  </p>
                  {v1StatusQuery.isSuccess && (
                    <div className="rounded-lg border border-[#E5DEC9] bg-[#F2ECE0]/55 p-2.5">
                      <span className="font-semibold text-[#0F2342]">
                        Mounted API v1 routers:
                      </span>{" "}
                      <span className="tabular-mono text-[#434E5E]">
                        {v1StatusQuery.data.mounted_routers.join(", ")}
                      </span>
                    </div>
                  )}
                </>
              ) : (
                <div className="flex items-start gap-2 text-[#9A4D00]">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Backend server is currently unreachable. Start FastAPI on{" "}
                    <code className="tabular-mono">{getBackendBaseUrl()}</code>{" "}
                    or use Offline Static Preview.
                  </span>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="border-[#B5DFE1] bg-[#E0F4F5]/45">
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-[#004F52]">
                Privacy &amp; Data Handling Summary
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs leading-relaxed text-[#004F52]">
              <p>
                <strong>In-Memory Prototype Store:</strong> In development mode,
                profiles, sources, and stack snapshots reside in backend memory
                and reset when the FastAPI server restarts.
              </p>
              <p>
                <strong>No Credential Persistence for JWTs:</strong> Passwords
                are never stored in browser storage. Authenticated Bearer JWT
                credentials are kept strictly in tab{" "}
                <code className="tabular-mono">sessionStorage</code> (never{" "}
                <code className="tabular-mono">localStorage</code>, even when
                Remember Me is checked) and cleared on sign-out or tab close.
                Only non-secret development demo tokens may persist via Remember
                Me.
              </p>
              <p>
                <strong>Private Artifact Handling:</strong> Uploaded images and
                PDFs are hashed and held privately on the server without
                exposing raw storage paths to the UI.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Withdraw Patient Consent Confirmation Dialog */}
      <ConfirmActionDialog
        open={withdrawDialogOpen}
        onOpenChange={setWithdrawDialogOpen}
        title="Withdraw patient-level consent?"
        description="Withdrawing consent immediately blocks all source uploads, extraction, stack building, safety analysis, and report access for this patient profile. In this backend milestone, withdrawal cannot be undone via API."
        confirmLabel="Withdraw consent immediately"
        variant="destructive"
        loading={withdrawConsentMutation.isPending}
        error={withdrawError}
        onConfirm={handleConfirmWithdraw}
      />

      {/* Revoke Clinician/Caregiver Grant Confirmation Dialog */}
      <ConfirmActionDialog
        open={Boolean(revokeTargetChainId)}
        onOpenChange={(open) => {
          if (!open) setRevokeTargetChainId(null);
        }}
        title="Revoke clinician / caregiver sharing access?"
        description="This appends an immutable revocation event to the consent audit trail and immediately ends access for the selected grantee."
        confirmLabel="Revoke access"
        variant="destructive"
        loading={revokeConsentMutation.isPending}
        error={revokeError}
        onConfirm={handleConfirmRevoke}
      />

      {/* Sign Out Confirmation Dialog */}
      <ConfirmActionDialog
        open={logoutDialogOpen}
        onOpenChange={setLogoutDialogOpen}
        title="Sign out and clear local session?"
        description="This clears your active bearer/demo token, active patient selection, and cached query data from this browser."
        confirmLabel="Sign out"
        variant="primary"
        onConfirm={handleConfirmLogout}
      />
    </div>
  );
}
