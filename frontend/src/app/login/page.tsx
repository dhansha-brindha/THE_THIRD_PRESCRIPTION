import type { Metadata } from "next";
import { LoginView } from "@/components/screens/LoginView";

export const metadata: Metadata = {
  title: "Welcome & Sign In",
};

export default function LoginPage() {
  return <LoginView />;
}
