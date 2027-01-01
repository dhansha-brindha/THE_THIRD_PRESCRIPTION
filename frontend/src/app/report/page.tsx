import React, { Suspense } from "react";
import type { Metadata } from "next";
import { ClinicianReportView } from "@/components/screens/ClinicianReportView";
import { LoadingState } from "@/components/clinical/StateFeedback";

export const metadata: Metadata = {
  title: "Clinician Review Report",
};

export default function ReportPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading clinician review report" />}>
      <ClinicianReportView />
    </Suspense>
  );
}
