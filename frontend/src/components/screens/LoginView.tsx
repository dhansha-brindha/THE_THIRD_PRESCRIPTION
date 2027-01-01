"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  BotanicalCrest,
  BotanicalDivider,
  BrandEmblem,
  EmbroideryCorners,
} from "@/components/layout/EmbroideryFrame";
import {
  getConfiguredDemoToken,
  getConfiguredDemoUserId,
  useAppSession,
} from "@/components/providers/AppSessionProvider";
import { apiEndpoints } from "@/lib/api/endpoints";
import { formatApiError, getBackendBaseUrl } from "@/lib/api/client";
import { useHealthQuery } from "@/lib/api/hooks";
import { loginCredentialsSchema } from "@/lib/api/validation";
import { OFFLINE_PREVIEW_PATIENT } from "@/lib/demo/syntheticPreview";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { InformationalDisclaimerBanner } from "@/components/clinical/StatusIndicators";

export function LoginView() {
  const router = useRouter();
  const {
    isAuthenticated,
    sessionMode,
    activateDemoSession,
    activateJwtSession,
    activateOfflinePreview,
    setActivePatientId,
  } = useAppSession();

  const healthQuery = useHealthQuery(true);
  const backendReachable = healthQuery.isSuccess;

  // Email / password state (never persisted to storage)
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  // Bearer JWT verification tab state
  const [jwtTokenInput, setJwtTokenInput] = useState("");
  const [jwtError, setJwtError] = useState<string | null>(null);
  const [jwtLoading, setJwtLoading] = useState(false);

  // Demo access state
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  // Forgot password dialog state
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStatus, setForgotStatus] = useState<string | null>(null);

  const demoUserId = getConfiguredDemoUserId();
  const demoToken = getConfiguredDemoToken();

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailError(null);
    setPasswordError(null);
    setAuthNotice(null);

    const parsed = loginCredentialsSchema.safeParse({ email, password });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "email") setEmailError(issue.message);
        if (issue.path[0] === "password") setPasswordError(issue.message);
      }
      return;
    }

    setSigningIn(true);
    try {
      // Clear password from component state immediately; never log or store it.
      setPassword("");

      await apiEndpoints.getHealth();
      setAuthNotice(
        "Email & password sign-in is not configured on this prototype backend. The FastAPI service verifies externally issued Supabase HS256 JWTs or local development demo tokens (demo:<uuid>). Use Demonstration Mode above or switch to Bearer JWT."
      );
    } catch (err) {
      setAuthNotice(
        `Email & password authentication is unavailable in this local prototype, and the FastAPI backend could not be reached (${formatApiError(err)}).`
      );
    } finally {
      setSigningIn(false);
    }
  };

  const handleJwtSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setJwtError(null);
    const cleaned = jwtTokenInput.trim();
    if (!cleaned) {
      setJwtError("Paste a valid Bearer JWT or development token.");
      return;
    }

    setJwtLoading(true);
    try {
      const patients = await apiEndpoints.listPatients(cleaned);
      activateJwtSession(cleaned, {
        label: email.trim() || "Bearer Token Session",
      });
      if (patients.patients.length > 0) {
        setActivePatientId(patients.patients[0]!.patient_id);
        router.push("/");
      } else {
        router.push("/onboarding");
      }
    } catch (err) {
      setJwtError(formatApiError(err));
    } finally {
      setJwtLoading(false);
    }
  };

  const handleEnterDemoMode = async () => {
    setDemoError(null);
    setDemoLoading(true);
    try {
      const patients = await apiEndpoints.listPatients(demoToken);
      activateDemoSession(demoToken, {
        rememberMe,
        label: email.trim() || "Synthetic Demo Reviewer",
      });
      if (patients.patients.length > 0) {
        setActivePatientId(patients.patients[0]!.patient_id);
        router.push("/");
      } else {
        router.push("/onboarding");
      }
    } catch (err) {
      setDemoError(formatApiError(err));
    } finally {
      setDemoLoading(false);
    }
  };

  const handleOfflinePreview = () => {
    activateOfflinePreview();
    setActivePatientId(OFFLINE_PREVIEW_PATIENT.patient_id);
    router.push("/");
  };

  const handleForgotSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setForgotStatus(
      "No password reset email provider is configured in this local prototype. Password credentials are never stored—close this dialog to enter Demonstration Mode or sign in with a valid Bearer JWT."
    );
  };

  return (
    <div className="relative mx-auto flex min-h-dvh max-w-[1280px] flex-col justify-center px-5 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-8">
      {/* Top Editorial Masthead (directly over botanical canvas) */}
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 lg:mb-8">
        <div className="flex items-center gap-3.5">
          <BrandEmblem className="h-11 w-11 shadow-sm" />
          <div>
            <div className="font-display text-base font-bold tracking-tight text-[#0F2342] sm:text-lg">
              THE THIRD PRESCRIPTION
            </div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#5A7A60]">
              Medication Stack Intelligence
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {backendReachable ? (
            <Badge variant="forest" className="bg-[#E3ECE4]/90 backdrop-blur-xs">
              <Wifi className="h-3 w-3" aria-hidden="true" />
              <span>API Connected ({healthQuery.data.environment})</span>
            </Badge>
          ) : (
            <div className="flex items-center gap-2">
              <Badge variant="blush" className="bg-[#F7EAE8]/92 backdrop-blur-xs">
                <WifiOff className="h-3 w-3" aria-hidden="true" />
                <span>
                  {healthQuery.isFetching
                    ? "Checking API..."
                    : "Backend Unreachable"}
                </span>
              </Badge>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2.5 text-[11px] bg-[#FFFDF8]/85"
                disabled={healthQuery.isFetching}
                onClick={() => void healthQuery.refetch()}
              >
                <RefreshCw
                  className={`h-3 w-3 ${healthQuery.isFetching ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                <span>Retry</span>
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Main Asymmetric Editorial Composition */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center lg:gap-10">
        {/* Left Open-Canvas Botanical Storytelling */}
        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          aria-label="Welcome narrative"
          className="space-y-6 lg:col-span-7 lg:pr-4"
        >
          <div className="inline-flex items-center gap-2.5 rounded-full border border-[#5A7A60]/45 bg-[#FFFDF8]/72 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1B4332] backdrop-blur-xs">
            <span
              className="h-2 w-2 rounded-full bg-[#C88D89]"
              aria-hidden="true"
            />
            <span>Botanical Clinical Reconciliation</span>
          </div>

          <div className="space-y-3.5">
            <h1
              id="main-page-heading"
              tabIndex={-1}
              className="font-display text-3xl font-bold tracking-tight text-[#0F2342] sm:text-4xl lg:text-[46px] lg:leading-[1.1] focus:outline-none"
            >
              Every prescription,{" "}
              <span className="text-[#1B4332]">woven into one</span>{" "}
              <span className="text-[#00696D]">calm view.</span>
            </h1>

            <p className="max-w-xl text-sm leading-relaxed text-[#243247] sm:text-base">
              Separate clinics, over-the-counter remedies, and older cabinet
              bottles rarely sit in one chart. The Third Prescription gathers
              every medication source into a transparent, evidence-linked stack
              so clinicians and patients never miss cumulative exposure.
            </p>
          </div>

          {/* Translucent Stitched Clinical Narrative Strip */}
          <div className="rounded-2xl border border-dashed border-[#5A7A60]/45 bg-[#FFFDF8]/58 p-4 sm:p-5 backdrop-blur-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold uppercase tracking-wider text-[#1B4332]">
                Why &ldquo;The Third Prescription&rdquo;?
              </span>
              <span className="tabular-mono rounded-full border border-[#BED0C0] bg-[#E3ECE4]/80 px-2.5 py-0.5 text-[11px] font-semibold text-[#1B4332]">
                Source A + Source B + Source C → Full Stack
              </span>
            </div>

            <div className="grid gap-4 border-t border-dashed border-[#5A7A60]/35 pt-3.5 sm:grid-cols-3">
              <div className="space-y-1 border-l-2 border-[#1B4332] pl-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#1B4332]">
                  01 · Provenance
                </div>
                <p className="text-xs leading-relaxed text-[#364457]">
                  Each clinic Rx, OTC purchase, and bottle keeps its own
                  source record.
                </p>
              </div>

              <div className="space-y-1 border-l-2 border-[#00696D] pl-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#00696D]">
                  02 · Verification
                </div>
                <p className="text-xs leading-relaxed text-[#364457]">
                  Uncertain extractions remain flagged and excluded until
                  confirmed.
                </p>
              </div>

              <div className="space-y-1 border-l-2 border-[#C88D89] pl-3">
                <div className="text-xs font-bold uppercase tracking-wider text-[#6E3B39]">
                  03 · Traceability
                </div>
                <p className="text-xs leading-relaxed text-[#364457]">
                  Deterministic checks show exact math, rule versions, and
                  limits.
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {/* Right Sculpted Translucent Apothecary Sign-In Folio */}
        <motion.section
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32 }}
          aria-label="Workspace sign in and demonstration access"
          className="botanical-folio relative overflow-hidden rounded-[26px] p-5 sm:p-7 lg:col-span-5"
        >
          <EmbroideryCorners />

          <div className="relative z-10 space-y-4">
            {/* Ornamental Botanical Crest Header */}
            <div className="flex flex-col items-center text-center space-y-2">
              <BotanicalCrest className="h-9 w-24" />
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F2342]">
                Enter the Review Atelier
              </h2>
              <p className="max-w-xs text-xs leading-relaxed text-[#434E5E]">
                Launch verified demonstration mode for synthetic profiles or
                authenticate with a signed bearer token.
              </p>
            </div>

            {isAuthenticated && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#B7DFBF] bg-[#E6F4EA]/90 px-3.5 py-2.5 text-xs text-[#0D4E20]"
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                  Session active ({sessionMode.replace("_", " ")})
                </span>
                <Button asChild variant="sage" size="sm">
                  <Link href="/">
                    Open Dashboard
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </Button>
              </div>
            )}

            {/* Primary Demonstration Access Seal */}
            <div className="rounded-2xl border border-[#5A7A60]/40 bg-[#E3ECE4]/65 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#1B4332]">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Demonstration Access</span>
                </span>
                <Badge variant="forest">dev_bearer</Badge>
              </div>

              <p className="text-xs leading-relaxed text-[#364457]">
                Connects to the FastAPI backend using synthetic reviewer{" "}
                <code className="tabular-mono font-semibold text-[#0F2342]">
                  {demoUserId.slice(0, 8)}…
                </code>
                .
              </p>

              {!backendReachable && (
                <div className="rounded-xl border border-[#E6C8C5] bg-[#F7EAE8]/85 p-2.5 text-[11px] leading-relaxed text-[#6E3B39]">
                  FastAPI server not detected at{" "}
                  <code className="tabular-mono">{getBackendBaseUrl()}</code>.
                  Start it with{" "}
                  <code className="tabular-mono">
                    uvicorn app.main:app --port 8000
                  </code>{" "}
                  for live demo persistence, or explore the offline static
                  fixture below.
                </div>
              )}

              {demoError && (
                <div
                  role="alert"
                  className="rounded-xl border border-[#F3B7B2] bg-[#FFDAD6]/80 p-2.5 text-xs text-[#93000A]"
                >
                  <p className="font-semibold flex items-start gap-1.5">
                    <AlertCircle
                      className="h-3.5 w-3.5 mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{demoError}</span>
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  className="w-full shadow-sm"
                  disabled={demoLoading}
                  onClick={handleEnterDemoMode}
                >
                  {demoLoading ? (
                    <>
                      <Loader2
                        className="h-4 w-4 animate-spin"
                        aria-hidden="true"
                      />
                      Verifying backend session...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" aria-hidden="true" />
                      Enter Demonstration Mode
                    </>
                  )}
                </Button>

                {!backendReachable && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="w-full bg-[#FFFDF8]/90"
                    onClick={handleOfflinePreview}
                  >
                    <WifiOff
                      className="h-3.5 w-3.5 text-[#9A4D00]"
                      aria-hidden="true"
                    />
                    Explore Static Offline Preview
                  </Button>
                )}
              </div>
            </div>

            <BotanicalDivider />

            {/* Sign-in Tabs */}
            <Tabs defaultValue="credentials">
              <TabsList className="w-full grid grid-cols-2 bg-[#EFE8D8]/85">
                <TabsTrigger value="credentials">Email &amp; Password</TabsTrigger>
                <TabsTrigger value="bearer">Bearer JWT</TabsTrigger>
              </TabsList>

              <TabsContent value="credentials">
                <form
                  onSubmit={handlePasswordSignIn}
                  noValidate
                  className="space-y-3"
                >
                  <div className="space-y-1">
                    <Label htmlFor="login-email">Email address</Label>
                    <Input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (emailError) setEmailError(null);
                      }}
                      placeholder="reviewer@clinic-demo.org"
                      className="bg-[#FFFDF8]/90"
                      aria-invalid={Boolean(emailError)}
                      aria-describedby={
                        emailError ? "login-email-error" : undefined
                      }
                    />
                    {emailError && (
                      <p
                        id="login-email-error"
                        role="alert"
                        className="text-xs font-semibold text-[#BA1A1A]"
                      >
                        {emailError}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor="login-password">Password</Label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotEmail(email);
                          setForgotStatus(null);
                          setForgotOpen(true);
                        }}
                        className="text-xs font-semibold text-[#00696D] hover:underline cursor-pointer"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Input
                        id="login-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          if (passwordError) setPasswordError(null);
                        }}
                        placeholder="Enter password"
                        className="bg-[#FFFDF8]/90 pr-11"
                        aria-invalid={Boolean(passwordError)}
                        aria-describedby={
                          passwordError ? "login-password-error" : undefined
                        }
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                        aria-pressed={showPassword}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex h-8 w-8 items-center justify-center rounded-md text-[#434E5E] hover:bg-[#EDE6D8] hover:text-[#0F2342] cursor-pointer"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {passwordError && (
                      <p
                        id="login-password-error"
                        role="alert"
                        className="text-xs font-semibold text-[#BA1A1A]"
                      >
                        {passwordError}
                      </p>
                    )}
                  </div>

                  <label className="flex items-start gap-2.5 pt-0.5 text-xs text-[#434E5E] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-[#C8C2B4] accent-[#1B4332]"
                    />
                    <span>
                      Remember demonstration session on this browser{" "}
                      <span className="text-[#5F6B7A]">
                        (applies only to dev demo tokens; Bearer JWTs are
                        tab-session-only and passwords are never stored)
                      </span>
                    </span>
                  </label>

                  {authNotice && (
                    <div
                      role="status"
                      className="rounded-xl border border-[#F2CFA4] bg-[#FFE8CC]/75 p-3 text-xs leading-relaxed text-[#6B3400]"
                    >
                      {authNotice}
                    </div>
                  )}

                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    disabled={signingIn}
                  >
                    {signingIn ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Checking authentication...
                      </>
                    ) : (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        Sign in
                      </>
                    )}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="bearer">
                <form onSubmit={handleJwtSignIn} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="login-jwt-input">
                      Bearer Token (HS256 JWT or dev token)
                    </Label>
                    <Input
                      id="login-jwt-input"
                      type="password"
                      value={jwtTokenInput}
                      onChange={(e) => {
                        setJwtTokenInput(e.target.value);
                        if (jwtError) setJwtError(null);
                      }}
                      placeholder="eyJ... or demo:<uuid>"
                      spellCheck={false}
                      autoComplete="off"
                      className="bg-[#FFFDF8]/90"
                    />
                    <p className="text-[11px] text-[#5F6B7A]">
                      Verified live against{" "}
                      <code className="tabular-mono">GET /api/v1/patients</code>.
                      Authenticated Bearer JWT sessions are stored in tab{" "}
                      <code className="tabular-mono">sessionStorage</code> only
                      and are never persisted to{" "}
                      <code className="tabular-mono">localStorage</code>.
                    </p>
                  </div>

                  {jwtError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#BA1A1A]"
                    >
                      {jwtError}
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    disabled={jwtLoading}
                  >
                    {jwtLoading ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        Verifying token...
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        Verify &amp; continue
                      </>
                    )}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>

            <div className="stitch-divider" aria-hidden="true" />

            <p className="text-center text-[11px] leading-relaxed text-[#5F6B7A]">
              <strong>Privacy Notice:</strong> Use synthetic demonstration
              profiles only. Never submit real patient identifiers.
            </p>
          </div>
        </motion.section>
      </div>

      {/* Footer Informational Disclaimer */}
      <footer className="mt-6 lg:mt-8">
        <InformationalDisclaimerBanner compact />
      </footer>

      {/* Forgot Password Dialog */}
      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password Recovery &amp; Access Options</DialogTitle>
            <DialogDescription>
              Inspect authentication capabilities in this prototype environment.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleForgotSubmit} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email-input">Account email</Label>
              <Input
                id="forgot-email-input"
                type="email"
                autoComplete="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="reviewer@clinic-demo.org"
                required
              />
            </div>

            {forgotStatus && (
              <div
                role="status"
                className="rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/80 p-3.5 text-xs leading-relaxed text-[#004F52]"
              >
                {forgotStatus}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setForgotOpen(false)}
              >
                Close
              </Button>
              <Button type="submit" variant="secondary">
                Check recovery availability
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
