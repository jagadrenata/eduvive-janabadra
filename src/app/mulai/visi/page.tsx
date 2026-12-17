import type { Metadata } from "next";
import { loadPlan, requireUser } from "@/lib/data";
import { LIFE_AREAS, TAGLINE, type HorizonValue } from "@/lib/constants";
import { loadVisionMap } from "@/lib/vision-map-data";
import { VisionMapEditor } from "@/components/vision-map-editor";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { VisionForm } from "./vision-form";

export const metadata: Metadata = { title: "Visi" };

export default async function VisionPage() {
  const cycle = await requireStep(1);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const map = await loadVisionMap(supabase, cycle, plan);
  const areas = Array.from(new Set([...plan.visions.map((v) => v.area), ...LIFE_AREAS]));

  return (
    <div className="grid gap-8">
      <StepIntro step={1} title={TAGLINE}>
        <p>
          Mulai dari gambaran besar: hidup seperti apa yang kamu kejar. Lalu persempit ke apa yang harus terlihat dalam 12 minggu ke depan. Dua belas
          minggu ini adalah &ldquo;tahun&rdquo;-mu.
        </p>
      </StepIntro>

      <VisionForm
        initial={plan.visions.map(({ id, area, long_term_text, twelve_week_text }) => ({ id, area, long_term_text, twelve_week_text }))}
        horizon={cycle.long_term_horizon as HorizonValue}
        until={cycle.long_term_until}
      />

      {plan.visions.length ? (
        <section className="grid gap-3 border-t pt-6" aria-labelledby="peta-visi-heading">
          <div className="grid gap-1">
            <h2 id="peta-visi-heading" className="text-lg font-semibold">
              Peta jaringan visi (10 tahun → 12 minggu)
            </h2>
            <p className="text-sm text-muted-foreground">
              Susun hubungan antarvisi 10, 5, 3, 1 tahun, dan 12 minggu. Pada tampilan daftar bernomor, relasi turunan ditandai awalan seperti{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">↳ 1. Visi 5 tahun</code>.
            </p>
          </div>
          <VisionMapEditor
            initialNodes={map.nodes}
            initialLinks={map.links}
            seeded={map.seeded}
            freeText={cycle.vision_free_text ?? ""}
            areaOptions={areas}
            defaultView="list"
          />
        </section>
      ) : null}
    </div>
  );
}
