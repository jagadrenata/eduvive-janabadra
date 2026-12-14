import type { Metadata } from "next";
import { getProfile, loadPlan, requireUser } from "@/lib/data";
import { mondayOf, nearestMonday, todayIn, weeklyLoad } from "@/lib/schedule";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { CommitForm } from "./commit-form";

export const metadata: Metadata = { title: "Komitmen" };

export default async function CommitPage() {
  const cycle = await requireStep(5);
  const { supabase } = await requireUser();
  const [plan, profile] = await Promise.all([loadPlan(supabase, cycle.id), getProfile()]);
  const today = todayIn(profile.timezone);

  return (
    <div className="grid gap-8">
      <StepIntro step={5} title="Pertanggungjawaban dan komitmen">
        <p>
          Komitmen adalah janji untuk menjalankan tindakan, termasuk janji pada diri sendiri. Setelah kamu menandatangani, rencana menjadi aktif dan
          checklist harian dimulai.
        </p>
      </StepIntro>
      <CommitForm
        initialActions={cycle.accountability_actions ?? ""}
        defaultStart={nearestMonday(today)}
        minStart={mondayOf(today)}
        partnerName={cycle.partner_name ?? ""}
        summary={{ goals: plan.goals.length, tactics: plan.tactics.length, perWeek: weeklyLoad(plan.tactics) }}
      />
    </div>
  );
}
