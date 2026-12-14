import type { Metadata } from "next";
import { loadPlan, requireUser } from "@/lib/data";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { TacticsForm } from "./tactics-form";

export const metadata: Metadata = { title: "Taktik dan batas waktu" };

export default async function TacticsPage() {
  const cycle = await requireStep(4);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  return (
    <div className="grid gap-8">
      <StepIntro step={4} title="Tentukan taktik dan batas waktunya">
        <p>
          Taktik adalah tindakan spesifik yang kamu kendalikan sepenuhnya. Skor mingguanmu dihitung dari taktik ini, bukan dari hasil akhir. Pilih
          batas waktu: setiap hari, hari tertentu setiap minggu, atau sekali sebelum minggu tertentu.
        </p>
      </StepIntro>
      <TacticsForm
        goals={plan.goals.map((g) => ({ id: g.id, title: g.title }))}
        initial={plan.tactics.map((t) => ({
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
