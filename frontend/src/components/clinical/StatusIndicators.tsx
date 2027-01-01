import React from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  HelpCircle,
  Info,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  AnalysisStatus,
  ExtractionStatus,
  FindingStatus,
  MedicationStatus,
  NormalizationStatus,
  RuleMode,
  RuleOrigin,
  SourceType,
} from "@/lib/api/types";

export function SourceBadge({
  sourceType,
  label,
}: {
  sourceType: SourceType;
  label: string;
}) {
  const typeLabel: Record<SourceType, string> = {
    typed_text: "Typed Rx",
    patient_reported: "Patient / OTC",
    image: "Bottle Photo",
    pdf: "PDF Document",
  };
  const variant =
    sourceType === "patient_reported"
      ? "teal"
      : sourceType === "image" || sourceType === "pdf"
        ? "blush"
        : "forest";

  return (
    <Badge variant={variant} title={label}>
      <FileText className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span className="truncate max-w-[180px]">
        {typeLabel[sourceType]}: {label}
      </span>
    </Badge>
  );
}

export function MedicationStatusBadge({ status }: { status: MedicationStatus }) {
  const map: Record<
    MedicationStatus,
    { label: string; variant: "verified" | "teal" | "moderate" | "neutral" | "blush" }
  > = {
    active: { label: "Active", variant: "verified" },
    otc: { label: "OTC", variant: "teal" },
    leftover: { label: "Leftover", variant: "moderate" },
    historical: { label: "Historical", variant: "neutral" },
    discontinued: { label: "Discontinued", variant: "blush" },
    uncertain: { label: "Uncertain", variant: "moderate" },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant}>
      {status === "active" && (
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      )}
      {status === "uncertain" && (
        <HelpCircle className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function ConfirmationIndicator({
  needsConfirmation,
  normalizationStatus,
}: {
  needsConfirmation: boolean;
  normalizationStatus: NormalizationStatus;
}) {
  if (!needsConfirmation && normalizationStatus === "verified") {
    return (
      <Badge variant="verified">
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
        <span>Confirmed &amp; Verified</span>
      </Badge>
    );
  }
  if (normalizationStatus === "ambiguous") {
    return (
      <Badge variant="moderate">
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
        <span>Ambiguous Match — Needs Confirmation</span>
      </Badge>
    );
  }
  return (
    <Badge variant="moderate">
      <HelpCircle className="h-3 w-3" aria-hidden="true" />
      <span>Needs Confirmation</span>
    </Badge>
  );
}

export function ExtractionStatusBadge({
  status,
}: {
  status: ExtractionStatus;
}) {
  const map: Record<
    ExtractionStatus,
    { label: string; variant: "verified" | "moderate" | "high" | "neutral" }
  > = {
    extracted: { label: "Extracted", variant: "verified" },
    needs_confirmation: { label: "Needs confirmation", variant: "moderate" },
    pending: { label: "Pending extraction", variant: "neutral" },
    unreadable: { label: "Unreadable", variant: "high" },
    failed: { label: "Extraction failed", variant: "high" },
  };
  const cfg = map[status];
  return <Badge variant={cfg.variant}>{cfg.label}</Badge>;
}

export function AnalysisStatusBadge({ status }: { status: AnalysisStatus }) {
  const map: Record<
    AnalysisStatus,
    { label: string; variant: "forest" | "moderate" | "high" }
  > = {
    completed: { label: "Evaluation complete", variant: "forest" },
    insufficient_information: {
      label: "Insufficient information",
      variant: "moderate",
    },
    needs_confirmation: { label: "Needs confirmation", variant: "moderate" },
    failed: { label: "Evaluation failed", variant: "high" },
  };
  const cfg = map[status];
  return (
    <Badge variant={cfg.variant}>
      {status === "completed" ? (
        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      ) : (
        <AlertTriangle className="h-3 w-3" aria-hidden="true" />
      )}
      <span>{cfg.label}</span>
    </Badge>
  );
}

export function FindingStatusBadge({ status }: { status: FindingStatus }) {
  const map: Record<
    FindingStatus,
    {
      label: string;
      variant: "high" | "teal" | "moderate";
      Icon: typeof AlertCircle;
    }
  > = {
    potential_concern: {
      label: "Potential concern detected",
      variant: "high",
      Icon: ShieldAlert,
    },
    no_configured_rule_triggered: {
      label: "No configured rule triggered",
      variant: "teal",
      Icon: Info,
    },
    insufficient_information: {
      label: "Insufficient information",
      variant: "moderate",
      Icon: HelpCircle,
    },
    needs_confirmation: {
      label: "Needs confirmation",
      variant: "moderate",
      Icon: AlertTriangle,
    },
  };
  const { label, variant, Icon } = map[status];
  return (
    <Badge variant={variant}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  );
}

export function RuleOriginBadge({
  origin,
  mode,
}: {
  origin?: RuleOrigin | null;
  mode?: RuleMode;
}) {
  const isSynthetic =
    origin === "synthetic_test_only" || mode === "synthetic_demo_only";
  if (isSynthetic) {
    return (
      <Badge variant="blush">
        <Sparkles className="h-3 w-3" aria-hidden="true" />
        <span>Synthetic Demo Rule (Test-Only)</span>
      </Badge>
    );
  }
  return (
    <Badge variant="forest">
      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
      <span>Reviewed Clinical Rule</span>
    </Badge>
  );
}

export function InformationalDisclaimerBanner({
  text,
  compact = false,
}: {
  text?: string;
  compact?: boolean;
}) {
  const copy =
    text ??
    "Informational prototype only. Not a medical device or clinical decision system. Does not diagnose, prescribe, recommend medication changes, or replace qualified clinical judgment.";

  return (
    <aside
      aria-label="Informational safety boundary"
      className={
        compact
          ? "rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/75 p-3.5 text-xs leading-relaxed text-[#004F52]"
          : "rounded-xl border border-[#B5DFE1] bg-[#E0F4F5]/70 px-4 py-3 text-sm leading-relaxed text-[#004F52]"
      }
    >
      <div className="flex items-start gap-2.5">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#00696D]" aria-hidden="true" />
        <div>
          <span className="font-semibold">Informational Only: </span>
          <span>{copy}</span>
        </div>
      </div>
    </aside>
  );
}
