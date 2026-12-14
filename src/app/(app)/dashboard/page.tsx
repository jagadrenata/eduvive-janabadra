import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CircleCheck, NotebookPen } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { WeekChart } from "@/components/week-chart";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { horizonLabel } from "@/lib/constants";
import { allWeekScores, average, streak } from "@/lib/progress";
import { cycleWeek, formatDate, isoWeekday, itemsForDate, mondayOf, todayIn, weekRange, WEEKS, weekScore } from "@/lib/schedule";
import { MetricEditor, VisionDialog } from "./widgets";
import { loadRecommendations } from "@/lib/recommendations";
import { Recommendations } from "@/components/recommendations";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="grid content-start gap-1.5 rounded-xl border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <div className="text-2xl font-semibold tabular">{children}</div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const start = cycle.start_date;
  const week = cycleWeek(start, today);
  const { mulai } = await searchParams;

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, start, today);
  const inCycle = week >= 1 && week <= WEEKS;
  const thisWeek = inCycle ? scores[week - 1] : null;
  const finishedWeeks = scores.filter((s) => s.week < week);
  const todayItems = inCycle ? itemsForDate(plan.tactics, logs, start, today) : [];
  const todayDone = todayItems.filter((t) => logs.some((l) => l.tactic_id === t.id && l.log_date === today && l.done)).length;
  const daysLeft = 7 - isoWeekday(today);

  const { count: viewsThisWeek } = await supabase
    .from("vision_views")
    .select("id", { count: "exact", head: true })
    .eq("cycle_id", cycle.id)
    .gte("viewed_at", `${mondayOf(today)}T00:00:00`);
  const [{ data: reviews }, recs] = await Promise.all([
    supabase.from("weekly_reviews").select("week_no, submitted_at").eq("cycle_id", cycle.id),
    loadRecommendations({ supabase, cycle, plan, logs, timezone: profile.timezone, today }),
  ]);
  const reviewedWeeks = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const pendingReview = inCycle && (isoWeekday(today) === 7 ? week : week - 1);
  const needsReview = typeof pendingReview === "number" && pendingReview >= 1 && !reviewedWeeks.has(pendingReview);

  const description = inCycle
    ? `${formatDate(weekRange(start, week).start)} – ${formatDate(weekRange(start, week).end, true)} · ${daysLeft ? `${daysLeft} hari lagi minggu ini` : "hari terakhir minggu ini"}`
    : week < 1
      ? `Siklus dimulai ${formatDate(start, true)}`
      : "Dua belas minggu selesai. Ini minggu ke-13: tinjau hasil dan rencanakan siklus berikutnya.";

  return (
    <div className="grid gap-8">
      <PageHeader title={inCycle ? `Minggu ${week} dari ${WEEKS}` : week < 1 ? "Siklus belum dimulai" : "Minggu ke-13"} description={description}>
        <div className="flex flex-wrap gap-2">
          {needsReview ? (
            <Button asChild variant="outline">
              <Link href={`/refleksi/${pendingReview}`}>
                <NotebookPen aria-hidden /> Tulis refleksi minggu {pendingReview}
              </Link>
            </Button>
          ) : null}
          {inCycle ? (
            <Button asChild>
              <Link href="/hari-ini">
                <CalendarCheck aria-hidden /> Isi checklist hari ini
              </Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {mulai ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          Komitmen tersimpan. Siklus 12 minggumu aktif mulai {formatDate(start, true)}.
        </p>
      ) : null}

      <Recommendations insights={recs.insights.slice(0, 3)} caption="Disusun dari pola kebiasaanmu 4 minggu terakhir" />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan">
        <Stat label="Hari ini" hint={todayItems.length ? `${Math.round((todayDone / todayItems.length) * 100)}% selesai` : "Tidak ada taktik hari ini"}>
          {todayDone}/{todayItems.length}
        </Stat>
        <Stat label="Skor minggu ini" hint={thisWeek?.planned ? `${thisWeek.completed} dari ${thisWeek.planned} item sampai hari ini` : undefined}>
          {thisWeek?.score !== null && thisWeek?.score !== undefined ? <ScoreBadge score={thisWeek.score} className="text-sm" /> : "–"}
        </Stat>
        <Stat label="Rata-rata minggu selesai" hint={`${finishedWeeks.length} minggu dihitung`}>
          {average(finishedWeeks) ?? "–"}
          {average(finishedWeeks) !== null ? "%" : ""}
        </Stat>
        <Stat label="Streak ≥ 85%" hint="Hari berturut-turut">
          {inCycle || week > WEEKS ? streak(plan.tactics, logs, start, today < start ? start : today) : 0} hari
        </Stat>
      </section>

      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="grafik">
        <div className="flex items-center justify-between gap-2">
          <h2 id="grafik" className="font-semibold">
            Skor eksekusi mingguan
          </h2>
          <Link href="/skor" className="text-sm text-primary underline-offset-4 hover:underline">
            Detail skor
          </Link>
        </div>
        <WeekChart scores={scores} currentWeek={week} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="grid content-start gap-3" aria-labelledby="target">
          <h2 id="target" className="font-semibold">
            Target 12 minggu
          </h2>
          <ul className="grid gap-3">
            {plan.goals.map((g) => {
              const own = plan.tactics.filter((t) => t.goal_id === g.id);
              const ws = inCycle ? weekScore(own, logs, start, week, today) : null;
              const hasMetric = g.metric_target !== null;
              const span = hasMetric ? (g.metric_target ?? 0) - (g.metric_start ?? 0) : 0;
              const progress = hasMetric && span !== 0 ? Math.max(0, Math.min(100, (((g.metric_current ?? g.metric_start ?? 0) - (g.metric_start ?? 0)) / span) * 100)) : null;
              return (
                <li key={g.id} className="grid gap-3 rounded-xl border bg-card p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-medium">{g.title}</h3>
                      <p className="text-xs text-muted-foreground">{own.length} taktik</p>
                    </div>
                    {ws ? <ScoreBadge score={ws.score} /> : null}
                  </div>
                  {hasMetric ? (
                    <div className="grid gap-3">
                      <div className="grid gap-1">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span className="tabular">
                            {(g.metric_current ?? g.metric_start ?? 0).toLocaleString("id-ID")} / {g.metric_target?.toLocaleString("id-ID")} {g.metric_unit}
                          </span>
                          <span className="tabular">{progress !== null ? `${Math.round(progress)}%` : ""}</span>
                        </div>
                        {progress !== null ? <Progress value={progress} aria-label={`Kemajuan ${g.title}`} /> : null}
                      </div>
                      <MetricEditor goalId={g.id} current={g.metric_current} unit={g.metric_unit ?? ""} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="grid content-start gap-3 rounded-xl border bg-card p-4" aria-labelledby="visi">
          <h2 id="visi" className="font-semibold">
            Visi 12 minggu
          </h2>
          <ul className="grid gap-2 text-sm">
            {plan.visions.map((v) => (
              <li key={v.id}>
                <span className="text-muted-foreground">{v.area}:</span> {v.twelve_week_text}
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Dibuka {viewsThisWeek ?? 0} kali minggu ini · rencanamu {cycle.vision_review_frequency === "weekly" ? "setiap minggu" : "setiap hari"}
          </p>
          <VisionDialog
            horizon={horizonLabel(cycle.long_term_horizon, cycle.long_term_until)}
            visions={plan.visions.map((v) => ({ area: v.area, long: v.long_term_text, short: v.twelve_week_text }))}
          />
        </aside>
      </div>
    </div>
  );
}
