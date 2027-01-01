"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import { EmbroideryCorners } from "@/components/layout/EmbroideryFrame";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[65dvh] max-w-2xl items-center justify-center py-8">
      <div
        role="alert"
        className="ivory-panel-elevated stitch-frame-inner relative w-full overflow-hidden rounded-2xl border-[#E6C8C5] p-8 text-center"
      >
        <EmbroideryCorners />
        <div className="relative z-10 space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E6C8C5] bg-[#F7EAE8] text-[#6E3B39]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#0F2342]">
            Something interrupted this clinical view
          </h1>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#434E5E]">
            {error?.message ||
              "An unexpected application rendering error occurred. Your backend records remain unaffected."}
          </p>
          {error?.digest && (
            <p className="tabular-mono text-xs text-[#5F6B7A]">
              Reference ID: {error.digest}
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="primary" onClick={() => reset()}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Try rendering again
            </Button>
            <Button asChild variant="outline">
              <Link href="/">
                <Home className="h-4 w-4" aria-hidden="true" />
                Return to Dashboard
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
