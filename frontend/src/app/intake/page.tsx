import React, { Suspense } from "react";
import type { Metadata } from "next";
import { IntakeView } from "@/components/screens/IntakeView";
import { LoadingState } from "@/components/clinical/StateFeedback";

export const metadata: Metadata = {
  title: "Prescription Intake",
};

export default function IntakePage() {
  return (
    <Suspense fallback={<LoadingState title="Loading intake workspace" />}>
      <IntakeView />
    </Suspense>
  );
}
