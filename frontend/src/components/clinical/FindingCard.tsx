import React from "react";
import Link from "next/link";
import { ArrowUpRight, Calculator, AlertTriangle } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  FindingStatusBadge,
  RuleOriginBadge,
} from "./StatusIndicators";
import type { RiskFindingRecord, StackEntrySnapshot } from "@/lib/api/types";

const CATEGORY_LABELS: Record<string, string> = {
  duplicate_ingredient: "Duplicate ingredient",
  cumulative_exposure: "Cumulative exposure",
  multi_agent: "Multi-agent interaction",
  timing_conflict: "Timing conflict",
  missing_information: "Missing / unconfirmed information",
  summary: "Evaluation summary",
};

export function FindingCard({
  finding,
  entriesById,
  analysisId,
  className,
}: {
  finding: RiskFindingRecord;
  entriesById: Map<string, StackEntrySnapshot>;
  analysisId?: string;
  className?: string;
}) {
  const categoryLabel =
    CATEGORY_LABELS[finding.category] ?? finding.category.replace(/_/g, " ");
  const calc = finding.calculation_details;
  const hasNumericCalc =
    calc.calculated_total !== null || calc.configured_threshold !== null;

  const topAccentClass =
    finding.status === "potential_concern"
      ? "border-t-4 border-t-[#BA1A1A]"
      : finding.status === "needs_confirmation" ||
          finding.status === "insufficient_information"
        ? "border-t-4 border-t-[#9A4D00]"
        : "border-t-4 border-t-[#00696D]";

  return (
    <Card className={`flex flex-col justify-between overflow-hidden ${topAccentClass} ${className ?? ""}`}>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#5A7A60]">
              <span>{categoryLabel}</span>
              {finding.rule_code && (
                <span className="tabular-mono rounded bg-[#F4EFE4] px-1.5 py-0.5 text-[#0F2342]">
                  {finding.rule_code} v{finding.rule_version ?? "1.0.0"}
                </span>
              )}
            </div>
            <CardTitle className="text-lg">
              {finding.finding_code.replace(/_/g, " ")}
            </CardTitle>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <FindingStatusBadge status={finding.status} />
            {finding.rule_origin && (
              <RuleOriginBadge origin={finding.rule_origin} />
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <p className="text-sm leading-relaxed text-[#0F2342]">
          {finding.explanation}
        </p>

        {/* Contributing entries with preserved source attribution */}
        {finding.contributing_item_ids.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#647080]">
              Contributing source entries
            </p>
            <div className="flex flex-wrap gap-2">
              {finding.contributing_item_ids.map((id) => {
                const entry = entriesById.get(id);
                if (!entry) {
                  return (
                    <Badge key={id} variant="neutral" className="tabular-mono">
                      Item {id.slice(0, 8)}
                    </Badge>
                  );
                }
                return (
                  <div
                    key={id}
                    className="rounded-lg border border-[#DAD4C6] bg-[#F4EFE4]/75 px-3 py-1.5 text-xs"
                  >
                    <span className="font-semibold text-[#0F2342]">
                      {entry.brand_name || entry.source_text}
                    </span>
                    <span className="text-[#434E5E]">
                      {" "}
                      · {entry.source_label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Explicit Calculation Panel */}
        {(hasNumericCalc || calc.inputs.length > 0 || calc.notes) && (
          <div className="rounded-xl border border-[#DAD4C6] bg-[#F4EFE4]/60 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#1B4332]">
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Calculation &amp; inputs</span>
              </div>
              {calc.time_window && (
                <span className="tabular-mono text-xs text-[#434E5E]">
                  Window: {calc.time_window}
                </span>
              )}
            </div>

            {hasNumericCalc && (
              <div className="mb-2.5 grid gap-2 sm:grid-cols-2">
                <div className="rounded-lg border border-[#E7E1D4] bg-[#FFFDF8] px-3 py-2">
                  <div className="text-[11px] font-semibold uppercase text-[#647080]">
                    Calculated total
                  </div>
                  <div className="tabular-mono mt-0.5 text-base font-semibold text-[#0F2342]">
                    {calc.calculated_total ?? "—"} {calc.units ?? ""}
                  </div>
                </div>
                <div className="rounded-lg border border-[#E7E1D4] bg-[#FFFDF8] px-3 py-2">
                  <div className="text-[11px] font-semibold uppercase text-[#647080]">
                    {calc.threshold_label ?? "Configured threshold"}
                  </div>
                  <div className="tabular-mono mt-0.5 text-base font-semibold text-[#0F2342]">
                    {calc.configured_threshold ?? "—"} {calc.units ?? ""}
                  </div>
                </div>
              </div>
            )}

            {calc.inputs.length > 0 && (
              <ul className="space-y-1 text-xs text-[#434E5E]">
                {calc.inputs.map((inp, idx) => (
                  <li
                    key={idx}
                    className="tabular-mono rounded border border-[#E7E1D4] bg-[#FFFDF8]/80 px-2.5 py-1.5"
                  >
                    {Object.entries(inp)
                      .map(([k, v]) => `${k}: ${String(v ?? "—")}`)
                      .join(" · ")}
                  </li>
                ))}
              </ul>
            )}

            {calc.notes && (
              <p className="mt-2 text-xs leading-relaxed text-[#434E5E]">
                {calc.notes}
              </p>
            )}
          </div>
        )}

        {/* Missing context & rule limitations */}
        {(finding.missing_context.length > 0 ||
          finding.context_requirements.length > 0 ||
          finding.limitations ||
          finding.rule_limitations) && (
          <div className="rounded-xl border border-[#E7E1D4] bg-[#FFFDF8] p-3 text-xs leading-relaxed text-[#434E5E]">
            {finding.missing_context.length > 0 && (
              <p className="mb-1.5 flex items-center gap-1.5 font-semibold text-[#9A4D00]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Missing context: {finding.missing_context.join(", ")}
                </span>
              </p>
            )}
            {finding.context_requirements.length > 0 && (
              <p className="mb-1">
                <span className="font-semibold text-[#0F2342]">
                  Context prerequisites:{" "}
                </span>
                {finding.context_requirements.join(", ")}
              </p>
            )}
            <p>
              <span className="font-semibold text-[#0F2342]">
                Limitations:{" "}
              </span>
              {finding.rule_limitations || finding.limitations}
            </p>
          </div>
        )}
      </CardContent>

      {finding.evidence_references.length > 0 && (
        <CardFooter className="justify-between bg-[#FAF7F0]/70">
          <div className="text-xs text-[#434E5E]">
            <span className="font-semibold text-[#0F2342]">Evidence: </span>
            {finding.evidence_references
              .map((ev) => `${ev.source_code} (${ev.title})`)
              .join("; ")}
          </div>
          <Button asChild variant="outline" size="sm">
            <Link
              href={`/evidence?id=${encodeURIComponent(
                finding.evidence_references[0]!.source_code
              )}${analysisId ? `&analysisId=${encodeURIComponent(analysisId)}` : ""}`}
            >
              Inspect evidence
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </Button>
        </CardFooter>
      )}
    </Card>
  );
}
