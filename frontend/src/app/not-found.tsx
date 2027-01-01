import Link from "next/link";
import { ArrowLeft, Compass, KeyRound } from "lucide-react";
import {
  BotanicalDivider,
  BrandEmblem,
  EmbroideryCorners,
} from "@/components/layout/EmbroideryFrame";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[72dvh] max-w-2xl items-center justify-center py-10">
      <div className="ivory-panel-elevated stitch-frame-inner relative w-full overflow-hidden rounded-2xl p-8 text-center sm:p-10">
        <EmbroideryCorners />
        <div className="relative z-10 space-y-5">
          <div className="flex justify-center">
            <BrandEmblem className="h-12 w-12" />
          </div>

          <div className="inline-flex items-center gap-2 rounded-full border border-[#E6C8C5] bg-[#F7EAE8]/80 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-[#6E3B39]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Route Not Found · 404</span>
          </div>

          <h1
            id="main-page-heading"
            tabIndex={-1}
            className="font-display text-3xl font-bold tracking-tight text-[#0F2342] sm:text-4xl focus:outline-none"
          >
            This medication review page does not exist
          </h1>
          <p className="mx-auto max-w-lg text-sm leading-relaxed text-[#434E5E] sm:text-base">
            The link you followed may be outdated or mistyped. Return to the
            consolidated dashboard or open the welcome screen to resume your
            session.
          </p>

          <BotanicalDivider />

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <Button asChild variant="primary" size="lg">
              <Link href="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Return to Dashboard
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/login">
                <KeyRound className="h-4 w-4 text-[#5A7A60]" aria-hidden="true" />
                Open Welcome &amp; Sign In
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
