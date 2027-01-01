import type { Metadata } from "next";
import { OnboardingView } from "@/components/screens/OnboardingView";

export const metadata: Metadata = {
  title: "Patient Onboarding",
};

export default function OnboardingPage() {
  return <OnboardingView />;
}
