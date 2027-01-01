"use client";

import React from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  Leaf,
  Loader2,
  Lock,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { EmbroideryCorners } from "@/components/layout/EmbroideryFrame";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ApiClientError, formatApiError } from "@/lib/api/client";

export function LoadingState({
  title = "Loading medication review data",
  description = "Fetching the latest source-attributed records from the clinical review API.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <Card className="relative overflow-hidden border-[#BED0C0]">
      <EmbroideryCorners />
      <CardContent className="relative z-10 flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#BED0C0] bg-[#E3ECE4] text-[#1B4332]">
          <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
        </div>
        <p className="font-display text-base font-semibold text-[#0F2342]">
          {title}
        </p>
        <p className="mt-1 max-w-md text-sm text-[#434E5E]">{description}</p>
      </CardContent>
    </Card>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="stitch-border stitch-frame-inner relative overflow-hidden bg-[#FFFDF8]/86">
      <EmbroideryCorners />
      <CardContent className="relative z-10 flex flex-col items-center justify-center py-12 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#BED0C0] bg-[#E3ECE4] text-[#1B4332] shadow-2xs">
          <Leaf className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="font-display text-lg font-semibold text-[#0F2342]">
          {title}
        </h3>
        <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-[#434E5E]">
          {description}
        </p>
        {action && (
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            {action}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ErrorState({
  title = "Unable to retrieve clinical review data",
  message,
  onRetry,
  extraAction,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  extraAction?: React.ReactNode;
}) {
  return (
    <Card className="border-[#F3B7B2] bg-[#FFDAD6]/45" role="alert">
      <CardContent className="flex flex-col gap-4 py-6 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertCircle
            className="mt-0.5 h-5 w-5 shrink-0 text-[#BA1A1A]"
            aria-hidden="true"
          />
          <div>
            <h3 className="font-display text-base font-semibold text-[#93000A]">
              {title}
            </h3>
            <p className="mt-1 text-sm leading-relaxed text-[#0F2342]">
              {message}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry request
            </Button>
          )}
          {extraAction}
        </div>
      </CardContent>
    </Card>
  );
}

export function SuccessBanner({
  title,
  message,
  action,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-3 rounded-xl border border-[#B7DFBF] bg-[#E6F4EA]/90 p-4 text-xs text-[#0D4E20] sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2.5">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          {title && <p className="font-semibold text-sm">{title}</p>}
          <p className={title ? "mt-0.5 leading-relaxed" : "font-semibold"}>
            {message}
          </p>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function PermissionDeniedState({
  title,
  message,
  code,
  onRetry,
}: {
  title?: string;
  message: string;
  code?: string;
  onRetry?: () => void;
}) {
  const isUnauthenticated = code === "UNAUTHENTICATED";
  const isConsentWithdrawn = code === "CONSENT_WITHDRAWN";

  const resolvedTitle =
    title ??
    (isUnauthenticated
      ? "Authentication Required"
      : isConsentWithdrawn
        ? "Processing Blocked — Consent Withdrawn"
        : "Access Restricted");

  return (
    <Card
      className="ivory-panel-elevated relative overflow-hidden border-[#E6C8C5] bg-[#F7EAE8]/70"
      role="alert"
    >
      <EmbroideryCorners />
      <CardContent className="relative z-10 flex flex-col gap-4 py-7 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6C8C5] bg-[#FFFDF8] text-[#6E3B39]">
            {isUnauthenticated ? (
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            ) : (
              <ShieldAlert className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <div className="space-y-1">
            <h3 className="font-display text-lg font-semibold text-[#6E3B39]">
              {resolvedTitle}
            </h3>
            <p className="max-w-2xl text-sm leading-relaxed text-[#0F2342]">
              {message}
            </p>
            {code && (
              <p className="tabular-mono text-xs text-[#6E3B39]">
                Policy code: {code}
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isUnauthenticated ? (
            <Button asChild variant="primary" size="sm">
              <Link href="/login">Go to Sign In</Link>
            </Button>
          ) : (
            <Button asChild variant="primary" size="sm">
              <Link href="/settings">Open Profile &amp; Consent Settings</Link>
            </Button>
          )}
          {onRetry && (
            <Button variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export function SmartQueryErrorState({
  error,
  onRetry,
  extraAction,
}: {
  error: unknown;
  onRetry?: () => void;
  extraAction?: React.ReactNode;
}) {
  if (
    error instanceof ApiClientError &&
    (error.status === 401 || error.status === 403)
  ) {
    return (
      <PermissionDeniedState
        code={error.code}
        message={formatApiError(error)}
        onRetry={onRetry}
      />
    );
  }
  return (
    <ErrorState
      message={formatApiError(error)}
      onRetry={onRetry}
      extraAction={extraAction}
    />
  );
}

export function SessionRequiredState({
  featureName = "this clinical review workspace",
}: {
  featureName?: string;
}) {
  return (
    <Card className="ivory-panel-elevated stitch-frame-inner relative overflow-hidden">
      <EmbroideryCorners />
      <CardContent className="relative z-10 flex flex-col items-center justify-center py-14 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#BED0C0] bg-[#E3ECE4] text-[#1B4332] shadow-xs">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="font-display text-2xl font-bold text-[#0F2342]">
          Active Session Required
        </h2>
        <p className="mt-2 max-w-lg text-sm leading-relaxed text-[#434E5E]">
          To access {featureName}, please start a verified demonstration session
          or supply an authorized bearer token from the Welcome &amp; Sign-In
          screen.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button asChild variant="primary" size="lg">
            <Link href="/login">Go to Welcome &amp; Sign In</Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export function ConfirmActionDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "destructive",
  loading = false,
  error,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "primary" | "secondary" | "destructive";
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void | Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {error && (
          <p className="mt-3 text-xs font-semibold text-[#BA1A1A]" role="alert">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={loading}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            variant={variant}
            disabled={loading}
            onClick={() => void onConfirm()}
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Processing...
              </>
            ) : (
              confirmLabel
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
