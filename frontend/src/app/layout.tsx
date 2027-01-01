import type { Metadata } from "next";
import {
  Instrument_Sans,
  Spline_Sans_Mono,
  Wix_Madefor_Display,
} from "next/font/google";
import "./globals.css";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { AppSessionProvider } from "@/components/providers/AppSessionProvider";
import { TooltipProvider } from "@/components/ui/overlay";
import { BotanicalBackdrop } from "@/components/layout/BotanicalBackdrop";
import { AppShell } from "@/components/layout/AppShell";

const wixMadeforDisplay = Wix_Madefor_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-wix-madefor",
});

const instrumentSans = Instrument_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-instrument-sans",
});

const splineSansMono = Spline_Sans_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-spline-mono",
});

export const metadata: Metadata = {
  title: {
    default: "The Third Prescription — Medication Stack Intelligence",
    template: "%s | The Third Prescription",
  },
  description:
    "Informational prototype consolidating fragmented medication sources into a transparent, evidence-linked stack for clinician review.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${wixMadeforDisplay.variable} ${instrumentSans.variable} ${splineSansMono.variable}`}
    >
      <body className="min-h-dvh antialiased">
        <QueryProvider>
          <AppSessionProvider>
            <TooltipProvider delayDuration={200}>
              <BotanicalBackdrop />
              <div className="relative z-10 min-h-dvh">
                <AppShell>{children}</AppShell>
              </div>
            </TooltipProvider>
          </AppSessionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
