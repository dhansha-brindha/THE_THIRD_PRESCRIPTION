import React from "react";
import { cn } from "@/lib/utils";

/**
 * Editorial embroidery corner ornaments with double-thread running stitch
 * and botanical petal/bud motifs for signature clinical panels.
 */
export function EmbroideryCorners({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden rounded-2xl",
        className
      )}
    >
      {/* Top Left */}
      <svg
        className="absolute left-3 top-3 h-10 w-10 text-[#1B4332]/55"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M2 28V7C2 4.2 4.2 2 7 2H28"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeDasharray="3.5 3"
          strokeLinecap="round"
        />
        <path
          d="M7 20V9C7 7.9 7.9 7 9 7H20"
          stroke="#5A7A60"
          strokeWidth="0.95"
          strokeOpacity="0.7"
        />
        <path
          d="M11 11C8.5 8.5 6 8.5 4.5 11C7 13 9.5 13 11 11Z"
          fill="#CFE0D0"
          stroke="#1B4332"
          strokeWidth="0.85"
        />
        <circle cx="7" cy="7" r="2.3" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1" />
      </svg>

      {/* Top Right */}
      <svg
        className="absolute right-3 top-3 h-10 w-10 text-[#1B4332]/55"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M12 2H33C35.8 2 38 4.2 38 7V28"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeDasharray="3.5 3"
          strokeLinecap="round"
        />
        <path
          d="M20 7H31C32.1 7 33 7.9 33 9V20"
          stroke="#5A7A60"
          strokeWidth="0.95"
          strokeOpacity="0.7"
        />
        <path
          d="M29 11C31.5 8.5 34 8.5 35.5 11C33 13 30.5 13 29 11Z"
          fill="#C5E4E5"
          stroke="#00696D"
          strokeWidth="0.85"
        />
        <circle cx="33" cy="7" r="2.3" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1" />
      </svg>

      {/* Bottom Left */}
      <svg
        className="absolute bottom-3 left-3 h-10 w-10 text-[#1B4332]/55"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M2 12V33C2 35.8 4.2 38 7 38H28"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeDasharray="3.5 3"
          strokeLinecap="round"
        />
        <circle cx="7" cy="33" r="2.1" fill="#E3ECE4" stroke="#5A7A60" strokeWidth="1" />
      </svg>

      {/* Bottom Right */}
      <svg
        className="absolute bottom-3 right-3 h-10 w-10 text-[#1B4332]/55"
        viewBox="0 0 40 40"
        fill="none"
      >
        <path
          d="M12 38H33C35.8 38 38 35.8 38 33V12"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeDasharray="3.5 3"
          strokeLinecap="round"
        />
        <circle cx="33" cy="33" r="2.1" fill="#E3ECE4" stroke="#5A7A60" strokeWidth="1" />
      </svg>
    </div>
  );
}

/**
 * Stitched botanical horizontal divider with centered symmetrical leaf & blossom motif.
 */
export function BotanicalDivider({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex items-center gap-3 my-1", className)}
    >
      <div className="stitch-divider flex-1" />
      <svg viewBox="0 0 64 20" className="h-5 w-16 shrink-0" fill="none">
        <path
          d="M26 10C20 4.5 11 4.5 6 10C11 15.5 20 15.5 26 10Z"
          fill="#DCE7DC"
          stroke="#1B4332"
          strokeWidth="1"
        />
        <path d="M24 10H9" stroke="#5A7A60" strokeWidth="0.75" strokeDasharray="2 2" />
        <path
          d="M38 10C44 4.5 53 4.5 58 10C53 15.5 44 15.5 38 10Z"
          fill="#D4ECEC"
          stroke="#00696D"
          strokeWidth="1"
        />
        <path d="M40 10H55" stroke="#00696D" strokeWidth="0.75" strokeDasharray="2 2" />
        <circle cx="32" cy="10" r="3.4" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.1" />
        <circle cx="32" cy="10" r="1.2" fill="#6E3B39" />
      </svg>
      <div className="stitch-divider flex-1" />
    </div>
  );
}

/**
 * Refined botanical emblem for The Third Prescription identity.
 */
export function BrandEmblem({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#BED0C0] bg-[#1B4332] text-[#FAF7F0] shadow-xs",
        className
      )}
    >
      <svg
        viewBox="0 0 32 32"
        className="h-6 w-6"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M7 22C7 15 11.5 10.5 18 9.5C18 16 13.5 21 7 22Z"
          stroke="#C7D6C8"
          strokeWidth="1.4"
          fill="#5A7A60"
          fillOpacity="0.45"
        />
        <path
          d="M12.5 23.5C12.5 16.5 17 12 23.5 11C23.5 17.5 19 22.5 12.5 23.5Z"
          stroke="#FAF7F0"
          strokeWidth="1.45"
          fill="#00696D"
          fillOpacity="0.6"
        />
        <circle
          cx="23"
          cy="9"
          r="2.4"
          fill="#F6E7E5"
          stroke="#C88D89"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

/**
 * Signature botanical apothecary crest used on /login and Dashboard hero headers.
 */
export function BotanicalCrest({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 44"
      fill="none"
      className={cn("h-11 w-28", className)}
    >
      <path
        d="M8 22H40M80 22H112"
        stroke="#5A7A60"
        strokeWidth="1"
        strokeDasharray="3 3"
      />
      <path
        d="M52 22C44 12 32 10 24 18C32 26 44 28 52 22Z"
        fill="#CFE0D0"
        fillOpacity="0.85"
        stroke="#1B4332"
        strokeWidth="1.2"
      />
      <path
        d="M68 22C76 12 88 10 96 18C88 26 76 28 68 22Z"
        fill="#C5E4E5"
        fillOpacity="0.8"
        stroke="#00696D"
        strokeWidth="1.2"
      />
      <circle cx="60" cy="22" r="8" fill="#F8EAE8" stroke="#C88D89" strokeWidth="1.25" />
      <circle cx="60" cy="22" r="3" fill="#C88D89" />
      <circle cx="60" cy="7" r="2.2" fill="#E3ECE4" stroke="#1B4332" strokeWidth="1" />
      <circle cx="60" cy="37" r="2.2" fill="#E3ECE4" stroke="#1B4332" strokeWidth="1" />
    </svg>
  );
}
