"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  ChevronDown,
  ClipboardCheck,
  FilePlus2,
  FlaskConical,
  KeyRound,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Settings,
  Sparkles,
  UserPlus,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { BrandEmblem } from "./EmbroideryFrame";
import { useAppSession } from "@/components/providers/AppSessionProvider";
import {
  useCreatePatientMutation,
  useHealthQuery,
  usePatientAnalysesQuery,
  usePatientsQuery,
} from "@/lib/api/hooks";
import { formatApiError } from "@/lib/api/client";
import { patientCreateSchema } from "@/lib/api/validation";
import { seedLiveSyntheticDemoWorkflow } from "@/lib/demo/demoWorkflowRunner";
import { OFFLINE_PREVIEW_PATIENT } from "@/lib/demo/syntheticPreview";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input, Label } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/overlay";
import { ConfirmActionDialog } from "@/components/clinical/StateFeedback";
import { cn, isValidUuid } from "@/lib/utils";

const CLINICAL_NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/intake", label: "Prescription intake", icon: FilePlus2 },
  { href: "/stack", label: "Medication stack", icon: Layers },
  { href: "/analysis", label: "Compound risk", icon: Activity },
  { href: "/evidence", label: "Evidence explorer", icon: FlaskConical },
  { href: "/report", label: "Clinician report", icon: ClipboardCheck },
];

const ACCOUNT_NAV_ITEMS = [
  { href: "/onboarding", label: "Patient onboarding", icon: UserPlus },
  { href: "/settings", label: "Profile & settings", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    token,
    setToken,
    activePatientId,
    setActivePatientId,
    offlinePreview,
    setOfflinePreview,
    hydrated,
    isAuthenticated,
    clearSession,
  } = useAppSession();

  const isLoginRoute = pathname === "/login";

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [newPatientDialogOpen, setNewPatientDialogOpen] = useState(false);
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);

  const [tokenDraft, setTokenDraft] = useState(token ?? "");
  const [newPatientLabel, setNewPatientLabel] = useState("");
  const [newPatientConsent, setNewPatientConsent] = useState<
    "synthetic_demo" | "granted" | "pending"
  >("synthetic_demo");
  const [patientFormError, setPatientFormError] = useState<string | null>(null);
  const [demoSeedLoading, setDemoSeedLoading] = useState(false);
  const [demoSeedError, setDemoSeedError] = useState<string | null>(null);

  const healthQuery = useHealthQuery(true);
  const patientsQuery = usePatientsQuery(
    token,
    !isLoginRoute && isAuthenticated && !offlinePreview
  );
  const createPatientMutation = useCreatePatientMutation(token);

  const patients = offlinePreview
    ? [OFFLINE_PREVIEW_PATIENT]
    : (patientsQuery.data?.patients ?? []);

  // Redirect unauthenticated root visitors directly to /login
  useEffect(() => {
    if (hydrated && !isAuthenticated && pathname === "/") {
      router.replace("/login");
    }
  }, [hydrated, isAuthenticated, pathname, router]);

  // Auto-select first patient when live list loads and no valid active patient is chosen
  useEffect(() => {
    if (!isAuthenticated) return;
    if (offlinePreview) {
      if (activePatientId !== OFFLINE_PREVIEW_PATIENT.patient_id) {
        setActivePatientId(OFFLINE_PREVIEW_PATIENT.patient_id);
      }
      return;
    }
    const list = patientsQuery.data?.patients;
    if (!list || list.length === 0) return;
    const exists = list.some((p) => p.patient_id === activePatientId);
    if (!exists) {
      setActivePatientId(list[0]!.patient_id);
    }
  }, [
    isAuthenticated,
    offlinePreview,
    patientsQuery.data,
    activePatientId,
    setActivePatientId,
  ]);

  const activePatient =
    patients.find((p) => p.patient_id === activePatientId) ?? patients[0] ?? null;

  const analysesQuery = usePatientAnalysesQuery(
    token,
    activePatient?.patient_id ?? null,
    !isLoginRoute &&
      isAuthenticated &&
      !offlinePreview &&
      Boolean(activePatient?.patient_id)
  );
  const latestAnalysisSummary = analysesQuery.data?.analyses.at(-1);
  const concernBadgeCount = offlinePreview
    ? 2
    : (latestAnalysisSummary?.potential_concern_count ?? 0);

  const backendReachable = healthQuery.isSuccess;

  // Dedicated full-canvas welcome/login experience without dashboard chrome
  if (isLoginRoute) {
    return (
      <div className="min-h-dvh">
        <a
          href="#main-page-heading"
          className="visually-hidden fixed left-3 top-3 z-50 rounded-lg bg-[#0F2342] px-4 py-2 text-sm font-semibold text-white shadow-lg"
        >
          Skip to main content
        </a>
        <main>{children}</main>
      </div>
    );
  }

  const handleSeedDemo = async () => {
    setDemoSeedError(null);
    setDemoSeedLoading(true);
    try {
      const result = await seedLiveSyntheticDemoWorkflow(token);
      setOfflinePreview(false);
      setActivePatientId(result.patientId);
      await patientsQuery.refetch();
      setNewPatientDialogOpen(false);
    } catch (err) {
      setDemoSeedError(formatApiError(err));
    } finally {
      setDemoSeedLoading(false);
    }
  };

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setPatientFormError(null);
    const parsed = patientCreateSchema.safeParse({
      display_label: newPatientLabel,
      consent_status: newPatientConsent,
    });
    if (!parsed.success) {
      setPatientFormError(
        parsed.error.issues[0]?.message ?? "Please review profile fields."
      );
      return;
    }
    try {
      const created = await createPatientMutation.mutateAsync(parsed.data);
      setOfflinePreview(false);
      setActivePatientId(created.patient_id);
      setNewPatientLabel("");
      setNewPatientDialogOpen(false);
    } catch (err) {
      setPatientFormError(formatApiError(err));
    }
  };

  const handleSaveToken = (e: React.FormEvent) => {
    e.preventDefault();
    if (tokenDraft.trim() !== (token ?? "")) {
      queryClient.clear();
      setActivePatientId(null);
    }
    setToken(tokenDraft);
    setAuthDialogOpen(false);
  };

  const handleConfirmLogout = () => {
    clearSession();
    queryClient.clear();
    setLogoutDialogOpen(false);
    setAuthDialogOpen(false);
    router.push("/login");
  };

  const renderNavGroup = (
    items: typeof CLINICAL_NAV_ITEMS,
    onNavigate?: () => void
  ) => (
    <ul className="space-y-1">
      {items.map((item) => {
        const Icon = item.icon;
        const active =
          item.href === "/"
            ? pathname === "/"
            : pathname.startsWith(item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center justify-between gap-3 rounded-xl px-3.5 py-2 text-sm font-semibold transition-all duration-150",
                active
                  ? "border border-[#BED0C0] border-l-4 border-l-[#1B4332] bg-[#E3ECE4]/85 text-[#1B4332] shadow-2xs"
                  : "text-[#434E5E] border border-transparent hover:bg-[#EAE2D2]/65 hover:text-[#0F2342]"
              )}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active ? "text-[#1B4332]" : "text-[#5A7A60]"
                  )}
                  aria-hidden="true"
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.href === "/analysis" && concernBadgeCount > 0 && (
                <span
                  aria-label={`${concernBadgeCount} potential concerns`}
                  className="tabular-mono inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#BA1A1A] px-1.5 text-[11px] font-bold text-white"
                >
                  {concernBadgeCount}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  const renderNavLinks = (onNavigate?: () => void) => (
    <div className="space-y-4">
      {renderNavGroup(CLINICAL_NAV_ITEMS, onNavigate)}
      <div className="stitch-divider" aria-hidden="true" />
      <div className="space-y-1">
        <p className="px-3.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[#5F6B7A]">
          Profile &amp; Governance
        </p>
        {renderNavGroup(ACCOUNT_NAV_ITEMS, onNavigate)}
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      <a
        href="#main-page-heading"
        className="visually-hidden fixed left-3 top-3 z-50 rounded-lg bg-[#0F2342] px-4 py-2 text-sm font-semibold text-white shadow-lg"
      >
        Skip to main content
      </a>

      {/* Persistent Desktop Sidebar */}
      <aside
        aria-label="Application navigation"
        className="no-print relative hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between overflow-hidden border-r border-dashed border-[#5A7A60]/40 bg-[#FAF5E8]/68 backdrop-blur-md"
      >
        {/* Vertical embroidered botanical sprig in sidebar footer gutter */}
        <svg
          aria-hidden="true"
          viewBox="0 0 200 220"
          fill="none"
          className="pointer-events-none absolute -bottom-2 -right-3 h-52 w-48 opacity-65"
        >
          <path
            d="M180 210C138 164 108 114 86 52"
            stroke="#1B4332"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <path
            d="M172 212C130 166 100 116 78 54"
            stroke="#5A7A60"
            strokeWidth="1"
            strokeDasharray="3.5 3.5"
          />
          <path
            d="M126 144C88 134 62 146 50 172C84 182 110 170 126 144Z"
            fill="#C7DBC8"
            fillOpacity="0.72"
            stroke="#1B4332"
            strokeWidth="1.15"
          />
          <path
            d="M120 146L60 168"
            stroke="#1B4332"
            strokeWidth="0.85"
            strokeDasharray="2.5 2.5"
          />
          <path
            d="M104 92C134 76 164 82 182 104C154 120 124 114 104 92Z"
            fill="#C2E3E4"
            fillOpacity="0.65"
            stroke="#00696D"
            strokeWidth="1.15"
          />
          <path
            d="M110 94L172 102"
            stroke="#00696D"
            strokeWidth="0.85"
            strokeDasharray="2.5 2.5"
          />
          <g transform="translate(86 52)">
            <circle cx="0" cy="-6" r="3.8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1" />
            <circle cx="5.5" cy="2" r="3.8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1" />
            <circle cx="-5.5" cy="2" r="3.8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1" />
            <circle cx="0" cy="0" r="2.2" fill="#C88D89" />
          </g>
        </svg>

        <div className="relative z-10 p-5">
          <Link href="/" className="flex items-center gap-3 group">
            <BrandEmblem />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold tracking-tight text-[#0F2342] leading-tight">
                THE THIRD
                <br />
                PRESCRIPTION
              </div>
              <div className="text-[11px] font-medium text-[#5A7A60]">
                Medication Stack Intelligence
              </div>
            </div>
          </Link>

          <div className="stitch-divider my-5" aria-hidden="true" />

          <nav aria-label="Primary">{renderNavLinks()}</nav>
        </div>

        <div className="relative z-10 space-y-3 p-4">
          <div className="rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/82 p-3.5 text-xs leading-relaxed text-[#004F52] shadow-2xs">
            <p className="font-semibold flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Informational Prototype
            </p>
            <p className="mt-1">
              Consolidates fragmented prescriptions for clinician review. Does not
              diagnose, prescribe, or recommend dose changes.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Context Bar */}
        <header className="no-print sticky top-0 z-30 border-b border-dashed border-[#5A7A60]/38 bg-[#FAF5E8]/72 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2.5 min-w-0">
              <Button
                variant="outline"
                size="icon"
                className="lg:hidden shrink-0"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav-drawer"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>

              <Link
                href="/"
                className="flex items-center gap-2 lg:hidden shrink-0"
              >
                <BrandEmblem className="h-8 w-8" />
                <span className="font-display text-sm font-bold text-[#0F2342] hidden sm:inline">
                  The Third Prescription
                </span>
              </Link>

              {/* Active Patient / Profile Switcher */}
              {isAuthenticated ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="outline"
                      size="sm"
                      className="max-w-[260px] sm:max-w-[340px] justify-between bg-[#FFFDF8]"
                    >
                      <span className="truncate font-semibold text-[#0F2342]">
                        {activePatient
                          ? activePatient.display_label
                          : "Select or create synthetic profile"}
                      </span>
                      <ChevronDown
                        className="h-3.5 w-3.5 shrink-0 text-[#5A7A60]"
                        aria-hidden="true"
                      />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-72">
                    <DropdownMenuLabel>Synthetic Patient Profiles</DropdownMenuLabel>
                    {patients.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-[#434E5E]">
                        No live profiles in session yet. Seed the synthetic demo
                        or complete onboarding.
                      </div>
                    ) : (
                      patients.map((p) => (
                        <DropdownMenuItem
                          key={p.patient_id}
                          onSelect={() => setActivePatientId(p.patient_id)}
                          className="justify-between"
                        >
                          <span className="truncate font-medium">
                            {p.display_label}
                          </span>
                          <Badge
                            variant={
                              p.consent_status === "withdrawn"
                                ? "high"
                                : p.patient_id === activePatient?.patient_id
                                  ? "forest"
                                  : "neutral"
                            }
                          >
                            {p.consent_status === "synthetic_demo"
                              ? "Demo"
                              : p.consent_status}
                          </Badge>
                        </DropdownMenuItem>
                      ))
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      onSelect={() => router.push("/onboarding")}
                    >
                      <UserPlus
                        className="h-4 w-4 text-[#1B4332]"
                        aria-hidden="true"
                      />
                      <span>Guided Patient Onboarding</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => setNewPatientDialogOpen(true)}
                    >
                      <Sparkles
                        className="h-4 w-4 text-[#00696D]"
                        aria-hidden="true"
                      />
                      <span>Quick Profile / Seed Demo</span>
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={() => router.push("/settings")}
                    >
                      <Settings
                        className="h-4 w-4 text-[#5A7A60]"
                        aria-hidden="true"
                      />
                      <span>Manage Consent &amp; Settings</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <Badge variant="moderate">Session Not Active</Badge>
              )}
            </div>

            {/* Right Utility Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {offlinePreview ? (
                <Badge variant="moderate" className="hidden sm:inline-flex">
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  <span>Offline Preview Fixture</span>
                </Badge>
              ) : backendReachable ? (
                <Badge variant="forest" className="hidden sm:inline-flex">
                  <Wifi className="h-3 w-3" aria-hidden="true" />
                  <span>API Connected</span>
                </Badge>
              ) : (
                <button
                  type="button"
                  onClick={() => void healthQuery.refetch()}
                  title="Click to re-check FastAPI backend connection"
                  className="hidden sm:inline-flex cursor-pointer"
                >
                  <Badge variant="blush">
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    <span>
                      {healthQuery.isFetching
                        ? "Checking API..."
                        : "Backend Unreachable (Retry)"}
                    </span>
                  </Badge>
                </button>
              )}

              {isAuthenticated ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTokenDraft(token ?? "");
                      setAuthDialogOpen(true);
                    }}
                    aria-label="Configure session authentication and data mode"
                  >
                    <KeyRound
                      className="h-3.5 w-3.5 text-[#5A7A60]"
                      aria-hidden="true"
                    />
                    <span className="hidden md:inline">Session</span>
                  </Button>

                  <Button asChild variant="primary" size="sm">
                    <Link href="/intake">
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Add prescription</span>
                    </Link>
                  </Button>
                </>
              ) : (
                <Button asChild variant="primary" size="sm">
                  <Link href="/login">
                    <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign in</span>
                  </Link>
                </Button>
              )}
            </div>
          </div>
        </header>

        {/* Fluid Page Canvas */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="fixed inset-0 bg-[#0F2342]/45"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between overflow-y-auto border-r border-[#DAD4C6] bg-[#FAF7F0] p-5 shadow-xl">
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <BrandEmblem className="h-9 w-9" />
                  <span className="font-display text-sm font-bold text-[#0F2342]">
                    The Third Prescription
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="stitch-divider my-4" aria-hidden="true" />
              <nav aria-label="Mobile Primary">
                {renderNavLinks(() => setMobileMenuOpen(false))}
              </nav>
            </div>

            <div className="mt-4 space-y-3">
              {isAuthenticated && (
                <Button
                  type="button"
                  variant="blush"
                  size="sm"
                  className="w-full"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setLogoutDialogOpen(true);
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </Button>
              )}
              <div className="rounded-xl border border-[#B5DFE1] bg-[#E0F4F5] p-3 text-xs text-[#004F52]">
                <p className="font-semibold">Informational Only</p>
                <p className="mt-1">
                  Synthetic hackathon prototype. Never provides autonomous
                  treatment changes.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Session & Auth Configuration Dialog */}
      <Dialog open={authDialogOpen} onOpenChange={setAuthDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Session &amp; Backend Mode</DialogTitle>
            <DialogDescription>
              Configure your bearer token for the FastAPI backend, toggle an
              explicit offline synthetic preview, or sign out.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveToken} className="mt-4 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="session-bearer-token">
                Bearer Token (dev_bearer or JWT)
              </Label>
              <Input
                id="session-bearer-token"
                value={tokenDraft}
                onChange={(e) => setTokenDraft(e.target.value)}
                placeholder="demo:00000000-0000-0000-0000-000000000001"
                spellCheck={false}
                autoComplete="off"
              />
              <p className="text-xs text-[#434E5E]">
                In development mode with{" "}
                <code className="tabular-mono">USE_IN_MEMORY_STORE=true</code>,
                the backend accepts{" "}
                <code className="tabular-mono">demo:&lt;uuid&gt;</code>.
              </p>
            </div>

            <div className="rounded-xl border border-[#DAD4C6] bg-[#F4EFE4]/60 p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0F2342]">
                  Backend API Status
                </span>
                <Badge variant={backendReachable ? "forest" : "blush"}>
                  {backendReachable
                    ? `Online (${healthQuery.data.environment})`
                    : "Unreachable"}
                </Badge>
              </div>
              <p className="text-[#434E5E]">
                Note: The backend currently uses an in-memory store. Profiles and
                stacks reset when the FastAPI process restarts.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={offlinePreview ? "secondary" : "outline"}
                  size="sm"
                  onClick={() => {
                    setOfflinePreview(!offlinePreview);
                    setAuthDialogOpen(false);
                  }}
                >
                  {offlinePreview
                    ? "Return to Live Backend Mode"
                    : "View Static Offline Preview"}
                </Button>
                <Button
                  type="button"
                  variant="blush"
                  size="sm"
                  onClick={() => setLogoutDialogOpen(true)}
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  Sign out
                </Button>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setAuthDialogOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary">
                  Save session token
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New Profile & Synthetic Demo Seeder Dialog */}
      <Dialog
        open={newPatientDialogOpen}
        onOpenChange={setNewPatientDialogOpen}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Synthetic Patient Profile</DialogTitle>
            <DialogDescription>
              Create a new consent-aware synthetic profile in the live backend, or
              populate the full Third Prescription demonstration sequence.
            </DialogDescription>
          </DialogHeader>

          <div className="mt-4 rounded-xl border border-[#C7D6C8] bg-[#E5EDE6]/55 p-4 space-y-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-[#1B4332]">
                One-Click Live Demo Sequence (Sources A → B → C)
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#434E5E]">
                Executes real{" "}
                <code className="tabular-mono">POST /patients</code>,{" "}
                <code className="tabular-mono">POST /sources</code>,{" "}
                <code className="tabular-mono">POST /extract</code>,{" "}
                <code className="tabular-mono">POST /medications/confirm</code>,{" "}
                <code className="tabular-mono">POST /stacks</code>, and{" "}
                <code className="tabular-mono">POST /analyze</code> calls on
                your running FastAPI backend.
              </p>
            </div>
            {demoSeedError && (
              <p className="text-xs font-semibold text-[#BA1A1A]" role="alert">
                {demoSeedError}
              </p>
            )}
            <Button
              type="button"
              variant="secondary"
              disabled={demoSeedLoading || !backendReachable}
              onClick={handleSeedDemo}
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              {demoSeedLoading
                ? "Seeding live synthetic workflow..."
                : "Seed Live Third Prescription Demo"}
            </Button>
          </div>

          <div className="stitch-divider my-4" aria-hidden="true" />

          <form onSubmit={handleCreatePatient} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="new-patient-label">Profile Display Label</Label>
              <Input
                id="new-patient-label"
                value={newPatientLabel}
                onChange={(e) => setNewPatientLabel(e.target.value)}
                placeholder="e.g., Synthetic Patient Demo-02"
                required
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-semibold text-[#0F2342]">
                Consent Status
              </legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {(
                  [
                    { value: "synthetic_demo", label: "Synthetic Demo" },
                    { value: "granted", label: "Granted (Reviewed)" },
                    { value: "pending", label: "Pending" },
                  ] as const
                ).map((opt) => (
                  <label
                    key={opt.value}
                    className={cn(
                      "flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold",
                      newPatientConsent === opt.value
                        ? "border-[#1B4332] bg-[#E5EDE6] text-[#1B4332]"
                        : "border-[#DAD4C6] bg-[#FFFDF8] text-[#434E5E]"
                    )}
                  >
                    <input
                      type="radio"
                      name="consent_status"
                      value={opt.value}
                      checked={newPatientConsent === opt.value}
                      onChange={() => setNewPatientConsent(opt.value)}
                      className="accent-[#1B4332]"
                    />
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
              <p className="text-xs text-[#647080]">
                Note: The backend permits{" "}
                <code className="tabular-mono">synthetic_demo_only</code> rules
                only on profiles marked{" "}
                <code className="tabular-mono">synthetic_demo</code>.
              </p>
            </fieldset>

            {patientFormError && (
              <p className="text-xs font-semibold text-[#BA1A1A]" role="alert">
                {patientFormError}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setNewPatientDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={createPatientMutation.isPending}
              >
                {createPatientMutation.isPending
                  ? "Creating profile..."
                  : "Create profile"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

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

export function useResolvedPatientContext() {
  const {
    token,
    activePatientId,
    offlinePreview,
    isAuthenticated,
    hydrated,
  } = useAppSession();
  const patientsQuery = usePatientsQuery(
    token,
    isAuthenticated && !offlinePreview
  );
  const patients = offlinePreview
    ? [OFFLINE_PREVIEW_PATIENT]
    : (patientsQuery.data?.patients ?? []);
  const activePatient =
    patients.find((p) => p.patient_id === activePatientId) ??
    patients[0] ??
    null;

  return {
    token,
    offlinePreview,
    isAuthenticated,
    hydrated,
    patientId:
      activePatient?.patient_id ??
      (activePatientId && isValidUuid(activePatientId) ? activePatientId : null),
    patient: activePatient,
    patientsQuery,
  };
}
