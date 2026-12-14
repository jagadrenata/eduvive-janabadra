import type { Metadata } from "next";
import { loadPlan, requireUser } from "@/lib/data";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { GoalsForm } from "./goals-form";

export const metadata: Metadata = { title: "Target 12 minggu" };

const str = (n: number | null) => (n === null ? "" : String(n));

export default async function GoalsPage() {
  const cycle = await requireStep(3);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  return (
    <div className="grid gap-8">
      <StepIntro step={3} title="Pecah visi 12 minggu menjadi target">
        <p>Target adalah hasil yang bisa dicek di akhir minggu ke-12. Tulis juga alasannya: alasan inilah yang kamu baca saat semangat turun.</p>
      </StepIntro>
      <GoalsForm
        visions={plan.visions}
        initial={plan.goals.map((g) => ({
          id: g.id,
          vision_id: g.vision_id ?? plan.visions[0]?.id ?? "",
          title: g.title,
          why_important: g.why_important,
          what_changes: g.what_changes,
          metric_start: str(g.metric_start),
          metric_target: str(g.metric_target),
          metric_unit: g.metric_unit ?? "",
        }))}
      />
    </div>
  );
}
