import type { Metadata } from "next";
import { MedicationStackView } from "@/components/screens/MedicationStackView";

export const metadata: Metadata = {
  title: "Medication Stack",
};

export default function StackPage() {
  return <MedicationStackView />;
}
