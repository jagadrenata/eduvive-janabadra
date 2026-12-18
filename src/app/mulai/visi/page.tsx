import type { Metadata } from "next";
import { TAGLINE } from "@/lib/constants";
import { loadPlan, requireUser } from "@/lib/data";
import { loadVisionMap } from "@/lib/vision-map-data";
import { VisionWorkspace } from "@/components/vision-workspace";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";

export const metadata: Metadata = { title: "Visi" };

export default async function VisionPage() {
  const cycle = await requireStep(1);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const map = await loadVisionMap(supabase, cycle, plan);

  return (
    <div className="grid gap-8">
      <StepIntro step={1} title={TAGLINE}>
        <p>
          Susun visi 10 tahun hingga 12 minggu dalam mode teks atau mode jaringan interaktif. Kelola node visi beserta relasinya, lalu lanjutkan ke
          langkah kepemilikan.
        </p>
      </StepIntro>

      <VisionWorkspace initialNodes={map.nodes} initialLinks={map.links} seeded={map.seeded} initialMode="text" onboarding />
    </div>
  );
}
