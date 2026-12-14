import type { Metadata } from "next";
import { loadPlan, requireUser } from "@/lib/data";
import { requireStep } from "../guard";
import { StepIntro } from "../wizard-form";
import { OwnershipForm, type OwnershipInitial } from "./ownership-form";

export const metadata: Metadata = { title: "Derajat kepemilikan" };

function stripPrefix(value: string, prefixes: string[]) {
  for (const p of prefixes) {
    if (value === p) return "";
    if (value.startsWith(`${p}. `)) return value.slice(p.length + 2);
  }
  return value;
}

export default async function OwnershipPage() {
  const cycle = await requireStep(2);
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);

  const raw = plan.answers;
  const q4 = raw[4] ?? "";
  const initial: OwnershipInitial = {
    answers: {
      ...raw,
      4: stripPrefix(q4, ["Ya", "Belum yakin"]),
      5: stripPrefix(raw[5] ?? "", cycle.partner_name ? [cycle.partner_name] : []),
      6: stripPrefix(raw[6] ?? "", ["Setiap hari", "Setiap minggu"]),
    },
    commit_choice: q4.startsWith("Ya") ? "ya" : q4.startsWith("Belum") ? "belum" : null,
    partner_name: cycle.partner_name ?? "",
    partner_email: cycle.partner_email ?? "",
    frequency: cycle.vision_review_frequency ?? "daily",
  };

  return (
    <div className="grid gap-8">
      <StepIntro step={2} title="Seberapa milikmu visi ini?">
        <p>
          Pertanyaan dari buku <cite>The 12 Week Year</cite> ini menguji apakah visimu benar-benar kamu inginkan. Visi yang dimiliki
          membuat taktik harian lebih mudah dijalankan saat motivasi turun.
        </p>
      </StepIntro>
      <OwnershipForm initial={initial} visionSummary={plan.visions.map((v) => `${v.area}: ${v.twelve_week_text}`)} />
    </div>
  );
}
