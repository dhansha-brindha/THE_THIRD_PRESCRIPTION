import React, { Suspense } from "react";
import type { Metadata } from "next";
import { CompoundAnalysisView } from "@/components/screens/CompoundAnalysisView";
import { LoadingState } from "@/components/clinical/StateFeedback";

export const metadata: Metadata = {
  title: "Compound Risk Analysis",
};

export default function AnalysisPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading analysis view" />}>
      <CompoundAnalysisView />
    </Suspense>
  );
}
