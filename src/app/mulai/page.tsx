import { redirect } from "next/navigation";

export default function LegacyOnboardingIndex() {
  redirect("/dashboard");
}
