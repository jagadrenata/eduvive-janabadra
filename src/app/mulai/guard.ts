import "server-only";
import { redirect } from "next/navigation";
import { getOrCreateDraft } from "@/lib/data";
import { WIZARD_STEPS } from "@/lib/constants";

/** Pastikan langkah sebelumnya sudah selesai; bila belum, arahkan ke langkah terakhir yang tersedia. */
export async function requireStep(step: number) {
  const cycle = await getOrCreateDraft();
  if (cycle.wizard_step < step) {
    const idx = Math.min(Math.max(0, cycle.wizard_step - 1), WIZARD_STEPS.length - 1);
    redirect(`/mulai/${WIZARD_STEPS[idx].slug}`);
  }
  return cycle;
}
