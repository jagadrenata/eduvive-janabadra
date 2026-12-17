import type { Metadata } from "next";
import { loadPlan, requireUser } from "@/lib/data";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { GoalsForm } from "./goals-form";

export const metadata: Metadata = { title: "Target 12 minggu dan taktik" };

const str = (n: number | null) => (n === null ? "" : String(n));

export default async function GoalsPage() {
  const cycle = await requireStep(3);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  return (
    <div className="grid gap-8">
      <StepIntro step={3} title="Susun target 12 minggu dan taktiknya">
        <p>
          Pecah visi 12 minggumu menjadi target terukur, lalu tentukan taktik harian atau mingguan beserta jadwal pelaksanaannya di halaman ini.
        </p>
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
        initialTactics={plan.tactics.map((t) => ({
          id: t.id,
          goal_id: t.goal_id,
          title: t.title,
          schedule_type: t.schedule_type,
          weekdays: t.weekdays ?? [],
          due_week: t.due_week,
          evidence_type: t.evidence_type,
          count_target: t.count_target,
        }))}
      />
    </div>
  );
}
