import React from "react";
import { BotanicalDivider } from "./EmbroideryFrame";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("mb-7 space-y-4", className)}>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-2.5">
          {eyebrow && (
            <div className="inline-flex items-center gap-2 rounded-full border border-[#5A7A60]/40 bg-[#FFFDF8]/72 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1B4332] backdrop-blur-xs">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[#C88D89]"
              />
              <span>{eyebrow}</span>
            </div>
          )}
          <h1
            id="main-page-heading"
            tabIndex={-1}
            className="font-display text-2xl font-bold tracking-tight text-[#0F2342] sm:text-3xl lg:text-[36px] lg:leading-[44px] focus:outline-none"
          >
            {title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-[#364457] sm:text-base">
            {description}
          </p>
        </div>
        {actions && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {actions}
          </div>
        )}
      </div>
      <BotanicalDivider />
    </header>
  );
}
