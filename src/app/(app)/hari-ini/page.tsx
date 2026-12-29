import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Lock } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, loadLogs, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { decryptOpt } from "@/lib/crypto";
import { WEEKDAY_SHORT } from "@/lib/constants";
import { cycleWeek, formatDate, isProgressEditGrantActive, isoWeekday, itemsForDate, progressEditableDates, remainingScheduledOccurrences, todayIn, WEEKS } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { loadRecommendations } from "@/lib/recommendations";
import { actorNameMap, loadPlanDetails } from "@/lib/completion-data";
import { loadAcceptedPartners } from "@/lib/partners";
import { loadUserPackage } from "@/lib/package-data";
import { baseCoinFromPool } from "@/lib/packages";
import { loadEvCoinRewardSummary } from "@/lib/wallet";
import { currentLocalParts, formatClock, localParts } from "@/lib/time";
import { compareTacticKeys, parseStartMinutes, tacticAgendaSortKey } from "@/lib/commitment";
import { RecommendationItem } from "@/components/recommendations";
import { Checklist, type ChecklistItem } from "./checklist";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Hari ini" };

export default async function TodayPage({ searchParams }: PageProps<"/hari-ini">) {
  const cycle = await requirePageCycle();
  const { supabase, userId } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const isPreview = cycle.status !== "active";
  const start = cycle.start_date ?? today;
  const currentWeek = cycleWeek(start, today);

  if (currentWeek < 1) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Hari ini" />
        <EmptyState
          text={`Siklusmu dimulai ${formatDate(start, true)}. Checklist harian muncul mulai hari itu.`}
          action={
            <Button asChild variant="outline">
              <Link href="/rencana/target">Tinjau target</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (currentWeek > WEEKS) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Hari ini" />
        <EmptyState
          text="Dua belas minggu sudah selesai. Ini minggu ke-13: waktunya meninjau hasil dan menyusun siklus berikutnya."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/siklus">Buka laporan akhir siklus</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/skor">Lihat skor 12 minggu</Link>
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const editable = progressEditableDates(start, today, cycle.progress_edit_until);
  const progressGrantActive =
    cycle.status === "active" && isProgressEditGrantActive(cycle.progress_edit_until) && !progressEditableDates(start, today, null).includes(start);
  const { tanggal } = await searchParams;
  const date = typeof tanggal === "string" && editable.includes(tanggal) ? tanggal : today;

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const [{ data: noteRow }, userPackage, rewardSummary] = await Promise.all([
    supabase.from("daily_notes").select("note").eq("cycle_id", cycle.id).eq("note_date", date).maybeSingle(),
    loadUserPackage(supabase, userId),
    loadEvCoinRewardSummary(supabase, userId, cycle.id),
  ]);
  const remainingOccurrences = remainingScheduledOccurrences(plan.tactics, start, today, rewardSummary.rewardedKeys);
  const baseCoin = baseCoinFromPool(Math.max(0, userPackage.accumulatedCoin - rewardSummary.awardedCoin), remainingOccurrences);
  const aiEnabled = userPackage.aiScoring;
  const recs = aiEnabled
    ? await loadRecommendations({ supabase, cycle: { ...cycle, start_date: start }, plan, logs, timezone: profile.timezone, today })
    : null;
  const insights = recs?.insights ?? [];
  const usual = recs?.usual ?? new Map<string, number>();
  const nowMinutes = recs?.now ?? currentLocalParts(profile.timezone).minutes;
  // Di halaman ini hanya saran yang menyangkut hari ini, paling penting saja.
  const todayHint = aiEnabled && date === today ? insights.find((i) => i.id === "overdue" || i.id === "upcoming" || i.id === "vision") : undefined;

  const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
  const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
  const agendaKey = (t: (typeof plan.tactics)[number]) =>
    tacticAgendaSortKey({
      usual: usual.get(t.id) ?? null,
      startTime: t.start_time,
      goalOrder: goalOrder.get(t.goal_id) ?? 0,
      sortOrder: t.sort_order,
      now: date === today ? nowMinutes : null,
    });
  const scheduled = itemsForDate(plan.tactics, logs, start, date).sort((a, b) =>
    compareTacticKeys(agendaKey(a), agendaKey(b)),
  );
  const scheduledIds = scheduled.map((t) => t.id);
  const partners = await loadAcceptedPartners(supabase);
  const details = await loadPlanDetails(supabase, scheduledIds, date, actorNameMap(userId, partners));
  const items: ChecklistItem[] = scheduled.map((t) => ({
    id: t.id,
    title: t.title,
    goal: goalTitle.get(t.goal_id) ?? "Target",
    evidence_type: t.evidence_type,
    count_target: t.count_target,
    due_label: t.schedule_type === "due_week" ? `Tenggat: akhir minggu ke-${t.due_week}` : null,
    usual: usual.get(t.id) ?? null,
    startMinutes: parseStartMinutes(t.start_time),
    completion_method: t.completion_method,
    evidence_question: t.evidence_question,
    approver_id: t.approver_id,
    subtasks: details.subtasksByTactic[t.id] ?? [],
    files: details.filesByTactic[t.id] ?? [],
    activities: details.activitiesByTactic[t.id] ?? [],
    approval: details.approvalsByTactic[t.id] ?? null,
  }));

  const habitTop =
    currentWeek >= 2
      ? plan.tactics
          .filter((t) => usual.has(t.id))
          .map((t) => ({ id: t.id, title: t.title, goal: goalTitle.get(t.goal_id) ?? "Target", minutes: usual.get(t.id)! }))
          .sort((a, b) => a.minutes - b.minutes)
          .slice(0, 3)
      : [];

  const dayLogs = Object.fromEntries(
    logs
      .filter((l) => l.log_date === date)
      .map((l) => [
        l.tactic_id,
        {
          done: l.done,
          count: l.count,
          note: l.note,
          completedMinutes: l.completed_at ? localParts(l.completed_at, profile.timezone).minutes : null,
          workflowStatus: l.workflow_status,
        },
      ]),
  );

  return (
    <div className="grid gap-5">
      <PageHeader
        eyebrow={`Minggu ${currentWeek} dari ${WEEKS}`}
        title={date === today ? "Hari ini" : formatDate(date)}
        description={`${formatDate(date, true)}${isPreview ? " · mode pratinjau" : ""}`}
      />

      {isPreview ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Mode pratinjau: checklist bisa dilihat, tetapi centang, catatan, dan jam selesai dinonaktifkan sampai komitmen ditandatangani, cara main
            dibaca, paket dipilih, dan tanggal mulai ditetapkan. Tidak ada log yang ditulis selama pratinjau.
          </span>
        </p>
      ) : progressGrantActive ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-success/40 bg-success/10 p-3.5 text-sm leading-relaxed">
          <Lock className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span>
            Admin mengonfirmasi permintaan perubahan progresmu tanpa membaca detail isinya. Progres sebelum hari ini bisa diubah sementara sampai{" "}
            {cycle.progress_edit_until
              ? new Date(cycle.progress_edit_until).toLocaleString("id-ID", {
                  timeZone: profile.timezone,
                  dateStyle: "medium",
                  timeStyle: "short",
                })
              : "batas waktu"}
            . Setelah itu progres terkunci kembali.
          </span>
        </p>
      ) : null}

      <div className="grid gap-2">
        <nav aria-label="Pilih tanggal" className="scrollbar-none -mx-4 flex snap-x snap-mandatory gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
          {editable.map((d) => {
            const active = d === date;
            const day = isoWeekday(d);
            return (
              <Link
                key={d}
                href={d === today ? "/hari-ini" : `/hari-ini?tanggal=${d}`}
                aria-current={active ? "date" : undefined}
                className={cn(
                  "flex min-h-16 min-w-[3.35rem] shrink-0 snap-start flex-col items-center justify-center gap-0.5 rounded-xl border px-2 py-2 text-[11px] font-medium uppercase tracking-wide transition-[background-color,border-color,color,transform] duration-150 ease-out-soft active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                  active
                    ? "border-primary bg-primary text-primary-foreground shadow-md shadow-primary/20"
                    : "border-border bg-card text-muted-foreground shadow-xs hover:border-foreground/20 hover:text-foreground",
                  day === 6 || day === 7 ? "bg-muted/50" : "",
                  active && (day === 6 || day === 7) ? "bg-primary" : "",
                )}
              >
                <span className={active ? "opacity-85" : "opacity-75"}>{WEEKDAY_SHORT[day - 1]}</span>
                <span className="text-lg font-bold leading-none tracking-tight tabular">{Number(d.slice(8))}</span>
                {d === today ? (
                  <span className={cn("mt-0.5 size-1 rounded-full", active ? "bg-primary-foreground" : "bg-primary")} aria-hidden />
                ) : (
                  <span className="mt-0.5 size-1" aria-hidden />
                )}
              </Link>
            );
          })}
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs leading-relaxed text-muted-foreground">
          <p className="flex items-center gap-1.5">
            <Lock className="size-3 shrink-0" aria-hidden /> Hari dari minggu yang sudah lewat terkunci agar skor tetap jujur.
          </p>
          {!progressGrantActive ? (
            <Link
              href="/tiket?baru=1&terkait=progress"
              className="inline-flex min-h-9 items-center rounded-lg font-medium text-primary underline-offset-4 hover:underline"
            >
              Ajukan perubahan progres lewat tiket
            </Link>
          ) : null}
        </div>
      </div>

      {todayHint ? (
        <RecommendationItem as="div" insight={{ ...todayHint, href: todayHint.href === "#visi" ? "/dashboard#visi" : todayHint.href === "/hari-ini" ? undefined : todayHint.href }} />
      ) : null}

      {aiEnabled && currentWeek >= 2 ? (
        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pola-kebiasaan">
          <h2 id="pola-kebiasaan" className="flex items-start gap-2 text-sm font-semibold sm:text-base">
            <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Clock className="size-4" aria-hidden />
            </span>
            <span>Pola kebiasaan &amp; jam yang disarankan (mulai minggu ke-2)</span>
          </h2>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Dari rata-rata jam penyelesaian taktikmu 4 minggu terakhir. Statistik deterministik dari log sendiri, bukan AI generatif. Jam pada tiap taktik di bawah adalah hasil pemetaan ini.
          </p>
          {habitTop.length ? (
            <ul className="grid gap-2 sm:grid-cols-3">
              {habitTop.map((h) => (
                <li key={h.id} className="rounded-xl border border-border bg-background/60 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">{h.goal}</p>
                  <p className="font-medium">{h.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Biasanya selesai sekitar <strong className="text-foreground tabular">{formatClock(h.minutes)}</strong>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Pola jam belum terbaca. Isi jam selesai taktik secara konsisten agar saran jam muncul.</p>
          )}
        </section>
      ) : null}

      {items.length ? (
        <Checklist
          key={date}
          date={date}
          items={items}
          initialLogs={dayLogs}
          initialNote={decryptOpt(noteRow?.note)}
          isToday={date === today}
          timezone={profile.timezone}
          nowMinutes={nowMinutes}
          preview={isPreview}
          baseCoin={baseCoin}
          partners={partners.map((partner) => ({ id: partner.id, name: partner.name }))}
          userId={userId}
        />
      ) : (
        <EmptyState text="Tidak ada taktik yang terjadwal di tanggal ini." />
      )}
    </div>
  );
}
