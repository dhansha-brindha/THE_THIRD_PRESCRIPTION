"use client";

import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="min-h-dvh bg-[#F7F2E7] text-[#0F2342] flex items-center justify-center p-6">
        <div
          role="alert"
          className="max-w-lg w-full rounded-2xl border border-[#D5CCB9] bg-[#FFFDF8] p-8 text-center shadow-lg space-y-4"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[#E6C8C5] bg-[#F7EAE8] text-[#6E3B39]">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-[#0F2342]">
            Application Recovery Mode
          </h1>
          <p className="text-sm leading-relaxed text-[#434E5E]">
            {error?.message ||
              "A root-level error occurred while loading The Third Prescription."}
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => reset()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1B4332] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#143326] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Reload view
            </button>
            <a
              href="/login"
              className="inline-flex items-center rounded-lg border border-[#DAD4C6] bg-[#FFFDF8] px-4 py-2.5 text-sm font-semibold text-[#0F2342] hover:bg-[#F4EFE4]"
            >
              Return to Welcome
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
