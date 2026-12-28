import Link from "next/link";
import { Info } from "lucide-react";
import { VisionWorkspace } from "@/components/vision-workspace";
import { PackagePurchase } from "@/components/package-purchase";
import { TAGLINE, WIZARD_STEPS } from "@/lib/constants";
import { getProfile, loadPlan, requireUser, type Cycle } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import type { PendingPackagePayment } from "@/lib/packages";
import { loadAcceptedPartners } from "@/lib/partners";
import { loadSubtasksByTactic } from "@/lib/completion-data";
import { serializePlanText } from "@/lib/plan-text";
import { isValidStartDate, recommendedStartDate, startDateRange, tacticPeriodWeeks, todayIn, weeklyLoad } from "@/lib/schedule";
import { loadVisionMap } from "@/lib/vision-map-data";
import { GoalsForm, type GoalDraft, type TacticDraft } from "./goals-form";
import { OwnershipForm, type OwnershipInitial } from "./ownership-form";
import { CommitForm } from "./commit-form";
import { RulesForm } from "./rules-form";
import { StartForm } from "./start-form";
import { FreePackageCard, PackageContinueButton } from "./package-step";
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
      "Tulis tindakan yang memperbesar pertanggungjawabanmu lalu tanda tangani surat komitmen. Tanggal mulai siklus belum ditentukan di sini; kamu akan membaca cara main dan memilih paket terlebih dahulu.",
  },
  "cara-main": {
    title: "Baca cara main dan pahami aturannya",
    description:
      "Sebelum memilih paket dan tanggal mulai, pahami siklus 12 minggu, paket layanan, EV Coin, penukaran hari Minggu, serta etika partnership di Eduvive.",
  },
  paket: {
    title: "Pilih paket layananmu",
    description:
      "Mulai gratis dengan paket Free, atau pilih Junior/Senior untuk membuka accumulated coin EV Coin, partnership, tampilan lebih banyak, mentoring, dan fitur cerdas. Selama siklus belum aktif, kamu bisa kembali ke langkah ini dan memilih ulang paket.",
  },
  mulai: {
    title: "Tentukan hari pertama minggu ke-1",
    description:
      "Semua langkah sudah selesai. Pilih tanggal mulai dalam rentang satu minggu ke depan; tanggal ini mengunci siklus 12 minggu dan tidak bisa diubah setelah aktif.",
  },
};

/**
 * Alur onboarding 7 langkah yang dirender di /dashboard.
 * Semua langkah tetap berada di /dashboard?langkah=...; rute /mulai/* hanya mengalihkan ke sini.
 */
export async function OnboardingFlow({ cycle, langkah }: { cycle: Cycle; langkah?: string }) {
  const { supabase, userId } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const reached = Math.min(7, Math.max(1, cycle.wizard_step));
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
    const [subtasksByTactic, partners] = await Promise.all([
      loadSubtasksByTactic(supabase, plan.tactics.map((t) => t.id)),
      loadAcceptedPartners(supabase),
    ]);
    const initialTactics: TacticDraft[] = plan.tactics.map((t) => {
      const period = tacticPeriodWeeks(t, cycle.start_date);
      return {
        id: t.id,
        goal_id: t.goal_id,
        title: t.title,
        schedule_type: t.schedule_type,
        weekdays: t.weekdays ?? [],
        due_week: t.due_week,
        period_start_week: period.startWeek,
        period_end_week: period.endWeek,
        start_time: t.start_time ? t.start_time.slice(0, 5) : "",
        evidence_type: t.evidence_type,
        count_target: t.count_target,
        completion_method: t.completion_method,
        evidence_question: t.evidence_question ?? "",
        subtasks: (subtasksByTactic[t.id] ?? []).join("\n"),
        approver_id: t.approver_id ?? "",
      };
    });
    const partnerNames = Object.fromEntries(partners.map((partner) => [partner.id, partner.name]));
    const initialPlanText =
      plan.goals.length || plan.tactics.length
        ? serializePlanText({
            visions: plan.visions,
            goals: plan.goals,
            tactics: plan.tactics.map((tactic) => ({
              ...tactic,
              subtasks: (subtasksByTactic[tactic.id] ?? []).map((title) => ({ title })),
            })),
            partnerNames,
          })
        : "";
    content = (
      <>
        <StepIntro step={3} title={STEP_COPY.target.title}>
          <p>{STEP_COPY.target.description}</p>
        </StepIntro>
        {plan.visions.length ? (
          <GoalsForm
            initial={initialGoals}
            initialTactics={initialTactics}
            visions={plan.visions}
            partners={partners.map((partner: { id: string; name: string }) => ({ id: partner.id, name: partner.name }))}
            initialPlanText={initialPlanText}
          />
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Tambahkan minimal satu visi 12 minggu di langkah <Link href="/dashboard?langkah=visi" className="text-primary underline-offset-4 hover:underline">Visi</Link> sebelum menyusun target.
          </p>
        )}
      </>
    );
  } else if (step.slug === "komitmen") {
    content = (
      <>
        <StepIntro step={4} title={STEP_COPY.komitmen.title}>
          <p>{STEP_COPY.komitmen.description}</p>
        </StepIntro>
        <CommitForm
          initialActions={cycle.accountability_actions ?? ""}
          partnerName={cycle.partner_name ?? ""}
          summary={{ goals: plan.goals.length, tactics: plan.tactics.length, perWeek: weeklyLoad(plan.tactics) }}
        />
      </>
    );
  } else if (step.slug === "cara-main") {
    content = (
      <>
        <StepIntro step={5} title={STEP_COPY["cara-main"].title}>
          <p>{STEP_COPY["cara-main"].description}</p>
        </StepIntro>
        <RulesForm />
      </>
    );
  } else if (step.slug === "paket") {
    const [userPackage, pendingRes] = await Promise.all([
      loadUserPackage(supabase, userId),
      supabase
        .from("package_payments")
        .select("id, package_code, amount, midtrans_order_id, redirect_url, payment_method, proof_path, proof_name, qris_submitted_at, created_at")
        .eq("user_id", userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle<PendingPackagePayment>(),
    ]);
    const pendingPayment = pendingRes.error ? null : pendingRes.data;
    content = (
      <>
        <StepIntro step={6} title={STEP_COPY.paket.title}>
          <p>{STEP_COPY.paket.description}</p>
        </StepIntro>
        <PackagePurchase
          userId={userId}
          currentCode={userPackage.code}
          pendingPayment={pendingPayment}
          source="onboarding"
          reselect
          freeCard={<FreePackageCard currentCode={userPackage.code} />}
        />
        {cycle.wizard_step >= 7 ? (
          <div className="flex justify-end">
            <PackageContinueButton />
          </div>
        ) : null}
      </>
    );
  } else {
    const range = startDateRange(today);
    const recommended = recommendedStartDate(today);
    const existingStart = cycle.start_date && isValidStartDate(cycle.start_date, today) ? cycle.start_date : null;
    content = (
      <>
        <StepIntro step={7} title={STEP_COPY.mulai.title}>
          <p>{STEP_COPY.mulai.description}</p>
        </StepIntro>
        <StartForm
          defaultStart={existingStart ?? recommended}
          recommendedStart={recommended}
          minStart={range.min}
          maxStart={range.max}
          today={today}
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
            Semua langkah penyusunan rencana ada di halaman Dashboard. Selama siklus belum aktif, kamu tetap bisa membuka halaman Visi, Target, Skor, dan lainnya
            sebagai pratinjau; pencatatan eksekusi baru terbuka setelah cara main dibaca, paket dipilih, dan tanggal mulai ditetapkan.
          </span>
        </p>
      </div>
      {content}
    </div>
  );
}
