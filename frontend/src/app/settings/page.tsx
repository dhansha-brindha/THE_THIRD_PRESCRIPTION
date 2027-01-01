import type { Metadata } from "next";
import { SettingsView } from "@/components/screens/SettingsView";

export const metadata: Metadata = {
  title: "Profile & Settings",
};

export default function SettingsPage() {
  return <SettingsView />;
}
