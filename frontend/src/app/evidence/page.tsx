import React, { Suspense } from "react";
import type { Metadata } from "next";
import { EvidenceExplorerView } from "@/components/screens/EvidenceExplorerView";
import { LoadingState } from "@/components/clinical/StateFeedback";

export const metadata: Metadata = {
  title: "Evidence Explorer",
};

export default function EvidencePage() {
  return (
    <Suspense fallback={<LoadingState title="Loading evidence explorer" />}>
      <EvidenceExplorerView />
    </Suspense>
  );
}
