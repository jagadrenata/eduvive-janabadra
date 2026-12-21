import Link from "next/link";
import { Info } from "lucide-react";
import { VisionWorkspace } from "@/components/vision-workspace";
import { TAGLINE, WIZARD_STEPS } from "@/lib/constants";
import { getProfile, loadPlan, requireUser, type Cycle } from "@/lib/data";
import { isValidStartDate, recommendedStartDate, startDateRange, todayIn, weeklyLoad } from "@/lib/schedule";
import { loadVisionMap } from "@/lib/vision-map-data";
import { GoalsForm, type GoalDraft, type TacticDraft } from "./goals-form";
import { OwnershipForm, type OwnershipInitial } from "./ownership-form";
import { CommitForm } from "./commit-form";
import { StepIntro } from "./wizard-form";
import { WizardSteps } from "./wizard-steps";

function stripPrefix(value: string, prefixes: string[]) {
  for (const p of prefixes) {
    if (value === p) return "";
    if (value.startsWith(`${p}. `)) return value.slice(p.length + 2);
  }
  return value;
}

const str = (n: number | null) => (n === null ? "" : String(n));

const STEP_COPY: Record<string, { title: string; description: string }> = {
  visi: {
    title: TAGLINE,
    description:
      "Susun visi 10 tahun hingga 12 minggu dalam mode teks atau mode jaringan interaktif. Kelola node visi beserta relasinya, lalu lanjutkan ke langkah kepemilikan.",
  },
  kepemilikan: {
    title: "Seberapa milikmu visi ini?",
    description:
      "Pertanyaan dari buku The 12 Week Year ini menguji apakah visimu benar-benar kamu inginkan. Visi yang dimiliki membuat taktik harian lebih mudah dijalankan saat motivasi turun.",
  },
  target: {
    title: "Susun target 12 minggu dan taktiknya",
    description:
      "Pecah visi 12 minggumu menjadi target terukur, lalu tentukan taktik harian atau mingguan beserta jadwal pelaksanaannya di halaman ini.",
  },
  komitmen: {
    title: "Pertanggungjawaban dan komitmen",
    description:
      "Komitmen adalah janji untuk menjalankan tindakan, termasuk janji pada diri sendiri. Pilih hari mulai minggu ke-1 dalam batas 1 minggu, lalu tanda tangani surat komitmen. Setelah itu kamu memilih nominal taruhan untuk mengaktifkan siklus 12 minggu.",
  },
};

/**
 * Alur onboarding 4 langkah yang dirender di /dashboard.
 * Semua langkah tetap berada di /dashboard?langkah=...; rute /mulai/* hanya mengalihkan ke sini.
 */
export async function OnboardingFlow({ cycle, langkah }: { cycle: Cycle; langkah?: string }) {
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const reached = Math.min(4, Math.max(1, cycle.wizard_step));
  const requested = WIZARD_STEPS.findIndex((s) => s.slug === langkah);
  const stepIndex = requested >= 0 && requested + 1 <= reached ? requested : reached - 1;
  const step = WIZARD_STEPS[stepIndex];

  const plan = await loadPlan(supabase, cycle.id);

  let content: React.ReactNode;
  if (step.slug === "visi") {
    const map = await loadVisionMap(supabase, cycle, plan);
    content = (
      <>
        <StepIntro step={1} title={STEP_COPY.visi.title}>
          <p>{STEP_COPY.visi.description}</p>
        </StepIntro>
        <VisionWorkspace initialNodes={map.nodes} initialLinks={map.links} seeded={map.seeded} initialMode="text" onboarding />
      </>
    );
  } else if (step.slug === "kepemilikan") {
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
    content = (
      <>
        <StepIntro step={2} title={STEP_COPY.kepemilikan.title}>
          <p>{STEP_COPY.kepemilikan.description}</p>
        </StepIntro>
        <OwnershipForm initial={initial} visionSummary={plan.visions.map((v) => `${v.area}: ${v.twelve_week_text}`)} />
      </>
    );
  } else if (step.slug === "target") {
    const initialGoals: GoalDraft[] = plan.goals.map((g) => ({
      id: g.id,
      vision_id: g.vision_id ?? plan.visions[0]?.id ?? "",
      title: g.title,
      why_important: g.why_important,
      what_changes: g.what_changes,
      metric_start: str(g.metric_start),
      metric_target: str(g.metric_target),
      metric_unit: g.metric_unit ?? "",
    }));
    const initialTactics: TacticDraft[] = plan.tactics.map((t) => ({
      id: t.id,
      goal_id: t.goal_id,
      title: t.title,
      schedule_type: t.schedule_type,
      weekdays: t.weekdays ?? [],
      due_week: t.due_week,
      evidence_type: t.evidence_type,
      count_target: t.count_target,
    }));
    content = (
      <>
        <StepIntro step={3} title={STEP_COPY.target.title}>
          <p>{STEP_COPY.target.description}</p>
        </StepIntro>
        {plan.visions.length ? (
          <GoalsForm initial={initialGoals} initialTactics={initialTactics} visions={plan.visions} />
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Tambahkan minimal satu visi 12 minggu di langkah <Link href="/dashboard?langkah=visi" className="text-primary underline-offset-4 hover:underline">Visi</Link> sebelum menyusun target.
          </p>
        )}
      </>
    );
  } else {
    const range = startDateRange(today);
    const recommended = recommendedStartDate(today);
    const existingStart = cycle.start_date && isValidStartDate(cycle.start_date, today) ? cycle.start_date : null;
    content = (
      <>
        <StepIntro step={4} title={STEP_COPY.komitmen.title}>
          <p>{STEP_COPY.komitmen.description}</p>
        </StepIntro>
        <CommitForm
          stakeRequired={cycle.stake_required !== false}
          initialActions={cycle.accountability_actions ?? ""}
          defaultStart={existingStart ?? recommended}
          recommendedStart={recommended}
          minStart={range.min}
          maxStart={range.max}
          partnerName={cycle.partner_name ?? ""}
          summary={{ goals: plan.goals.length, tactics: plan.tactics.length, perWeek: weeklyLoad(plan.tactics) }}
        />
      </>
    );
  }

  return (
    <div className="grid gap-8">
      <div className="grid gap-3">
        <WizardSteps reached={reached} current={step.slug} />
        <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/40 p-3.5 text-xs leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
          <span>
            Semua langkah penyusunan rencana ada di halaman Dashboard. Selama siklus belum aktif, kamu tetap bisa membuka halaman Visi, Target, Skor,
            Cetak, dan lainnya sebagai pratinjau; pencatatan eksekusi baru terbuka setelah taruhan aktif.
          </span>
        </p>
      </div>
      {content}
    </div>
  );
}
