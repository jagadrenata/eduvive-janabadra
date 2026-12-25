import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CalendarDays, Flame, NotebookPen, Target, TrendingUp, Trophy } from "lucide-react";
import { EmptyState, PageHeader, ScoreBadge } from "@/components/common";
import { MetricTrend } from "@/components/metric-trend";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { decryptOpt } from "@/lib/crypto";
import { getLatestStartedCycle, getProfile, loadLogs, loadMetricHistory, loadPlan, requireUser } from "@/lib/data";
import { allWeekScores, average, streak } from "@/lib/progress";
import { addDays, cycleWeek, formatDate, todayIn, WEEKS, type WeekScore } from "@/lib/schedule";
import { CycleActions } from "./cycle-actions";

export const instant = false;

export const metadata: Metadata = { title: "Laporan akhir siklus" };

type ReviewRow = {
  week_no: number;
  planned: number | null;
  completed: number | null;
  score: number | null;
  intentions: string | null;
  successful_techniques: string | null;
  encouragement: string | null;
  submitted_at: string | null;
};

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
      <p className="text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">{label}</p>
      <div className="text-2xl font-bold tracking-[-0.03em] tabular">{children}</div>
      {hint ? <p className="text-xs leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function CycleReportPage() {
  const cycle = await getLatestStartedCycle();
  if (!cycle) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Laporan akhir siklus" />
        <EmptyState
          text="Belum ada siklus yang dimulai. Laporan akhir muncul setelah 12 minggu pertamamu selesai."
          action={
            <Button asChild>
              <Link href="/dashboard">Ke Dashboard</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const start = cycle.start_date;
  const week = cycleWeek(start, today);
  const finished = week > WEEKS;
  const endDay = addDays(start, WEEKS * 7 - 1);
  const reportDay = finished ? endDay : today;

  const plan = await loadPlan(supabase, cycle.id);
  const planLogs = await loadLogs(
    supabase,
    plan.tactics.map((t) => t.id),
  );

  const [metrics, reviewsRes] = await Promise.all([
    loadMetricHistory(supabase, plan.goals.map((g) => g.id)),
    supabase
      .from("weekly_reviews")
      .select("week_no, planned, completed, score, intentions, successful_techniques, encouragement, submitted_at")
      .eq("cycle_id", cycle.id)
      .order("week_no"),
  ]);

  const scores = allWeekScores(plan.tactics, planLogs, start, finished ? endDay : today);
  const counted = scores.filter((s) => s.week <= Math.min(Math.max(week, 1), WEEKS) && s.score !== null);
  const avg = average(counted);
  const best: WeekScore | null = counted.reduce<WeekScore | null>((top, s) => (top === null || (s.score ?? 0) > (top.score ?? 0) ? s : top), null);
  const finalStreak = streak(plan.tactics, planLogs, start, reportDay);
  const totalPlanned = counted.reduce((sum, s) => sum + s.planned, 0);
  const totalCompleted = counted.reduce((sum, s) => sum + s.completed, 0);

  const reflections = ((reviewsRes.data ?? []) as ReviewRow[])
    .map((r) => ({
      ...r,
      intentions: decryptOpt(r.intentions),
      successful_techniques: decryptOpt(r.successful_techniques),
      encouragement: decryptOpt(r.encouragement),
    }))
    .filter((r) => r.submitted_at || r.intentions || r.successful_techniques || r.encouragement);

  const canManage = cycle.status === "active" && finished;

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow={cycle.status === "archived" ? "Arsip siklus" : "Minggu ke-13"}
        title="Laporan akhir siklus"
        description={`${formatDate(start, true)} – ${formatDate(endDay, true)}${finished ? " · 12 minggu selesai" : ` · sedang berjalan, minggu ke-${Math.max(1, week)}`}`}
      >
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button asChild variant="outline" className="max-sm:flex-1">
            <Link href="/skor">
              <ArrowLeft aria-hidden /> Lihat skor lengkap
            </Link>
          </Button>
          <Button asChild variant="outline" className="max-sm:flex-1">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </PageHeader>

      {!finished && cycle.status === "active" ? (
        <p role="status" className="rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          Siklus ini masih berjalan (minggu ke-{Math.max(1, week)} dari {WEEKS}). Angka di bawah adalah laporan sementara; aksi arsip dan siklus baru aktif setelah
          minggu ke-12 selesai.
        </p>
      ) : null}

      {cycle.status === "archived" ? (
        <p role="status" className="rounded-2xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground">
          Siklus ini sudah diarsipkan. Seluruh catatan dan refleksinya tetap tersimpan di akunmu.
        </p>
      ) : null}

      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label="Ringkasan siklus">
        <Stat label="Rata-rata skor" hint={`${counted.length} minggu dihitung`}>
          {avg !== null ? `${avg}%` : "–"}
        </Stat>
        <Stat
          label="Minggu terbaik"
          hint={best?.score !== null && best?.score !== undefined ? `${best.completed} dari ${best.planned} item selesai` : "Belum ada skor"}
        >
          {best && best.score !== null ? (
            <span className="flex items-center gap-2">
              Minggu {best.week}
              <ScoreBadge score={best.score} />
            </span>
          ) : (
            "–"
          )}
        </Stat>
        <Stat label="Streak akhir" hint="Hari berturut-turut skor harian ≥ 85%">
          <span className="inline-flex items-center gap-1.5">
            <Flame className="size-5 text-primary" aria-hidden /> {finalStreak} hari
          </span>
        </Stat>
        <Stat label="Total eksekusi" hint="Taktik selesai ÷ terjadwal sepanjang siklus">
          {totalPlanned ? `${totalCompleted}/${totalPlanned}` : "–"}
        </Stat>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="laporan-target">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="grid gap-1">
            <h2 id="laporan-target" className="section-title flex items-center gap-2 text-lg">
              <Target className="size-4 text-primary" aria-hidden /> Target 12 minggu
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">Capaian indikator dan riwayat perkembangannya di siklus ini.</p>
          </div>
        </div>
        {plan.goals.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {plan.goals.map((g) => {
              const ownCount = plan.tactics.filter((t) => t.goal_id === g.id).length;
              const hasMetric = g.metric_target !== null;
              const span = hasMetric ? (g.metric_target ?? 0) - (g.metric_start ?? 0) : 0;
              const current = g.metric_current ?? g.metric_start ?? 0;
              const progress =
                hasMetric && span !== 0 ? Math.max(0, Math.min(100, ((current - (g.metric_start ?? 0)) / span) * 100)) : null;
              const history = metrics.get(g.id) ?? [];
              const points = [
                ...(g.metric_start !== null ? [{ value: g.metric_start, label: "Nilai awal" }] : []),
                ...history.map((p) => ({
                  value: p.value,
                  label: new Date(p.recorded_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: profile.timezone }),
                })),
              ];
              return (
                <li key={g.id} className="grid content-start gap-2.5 rounded-xl border border-border bg-background/60 p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="grid gap-0.5">
                      <h3 className="text-sm font-semibold leading-snug text-pretty">{g.title}</h3>
                      <p className="text-xs text-muted-foreground">{ownCount} taktik</p>
                    </div>
                    {progress !== null ? (
                      <span className="shrink-0 text-sm font-semibold tabular text-primary">{Math.round(progress)}%</span>
                    ) : null}
                  </div>
                  {hasMetric ? (
                    <>
                      <p className="text-xs text-muted-foreground tabular">
                        {current.toLocaleString("id-ID")} / {g.metric_target?.toLocaleString("id-ID")} {g.metric_unit ?? ""}
                      </p>
                      {progress !== null ? <Progress value={progress} aria-label={`Kemajuan ${g.title}`} /> : null}
                      <MetricTrend points={points} unit={g.metric_unit} target={g.metric_target} title={g.title} />
                    </>
                  ) : (
                    <p className="text-xs leading-relaxed text-muted-foreground">{g.why_important}</p>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Siklus ini tidak memiliki target tercatat.</p>
        )}
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="arsip-refleksi">
        <div className="grid gap-1">
          <h2 id="arsip-refleksi" className="section-title flex items-center gap-2 text-lg">
            <NotebookPen className="size-4 text-primary" aria-hidden /> Arsip refleksi mingguan (PPM)
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {reflections.length ? `${reflections.length} refleksi tersimpan di siklus ini.` : "Belum ada refleksi mingguan yang ditulis di siklus ini."}
          </p>
        </div>
        {reflections.length ? (
          <ol className="grid gap-2.5">
            {reflections.map((r) => (
              <li key={r.week_no}>
                <details className="group rounded-xl border border-border bg-background/60 p-3.5">
                  <summary className="flex min-h-8 cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm font-semibold">
                    <span className="flex items-center gap-2">
                      {r.week_no > WEEKS ? "Refleksi akhir siklus" : `Minggu ${r.week_no}`}
                      {r.score !== null ? <ScoreBadge score={r.score} /> : null}
                    </span>
                    <span className="flex items-center gap-2 text-xs font-normal text-muted-foreground">
                      {r.submitted_at
                        ? new Date(r.submitted_at).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: profile.timezone })
                        : "Draf"}
                      <span className="group-open:hidden">Buka</span>
                      <span className="hidden group-open:inline">Tutup</span>
                    </span>
                  </summary>
                  <dl className="mt-3 grid gap-3 border-t border-border/70 pt-3 text-sm leading-relaxed">
                    {r.intentions ? (
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Niat minggu berikutnya</dt>
                        <dd className="mt-1 whitespace-pre-line">{r.intentions}</dd>
                      </div>
                    ) : null}
                    {r.successful_techniques ? (
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Teknik yang sukses</dt>
                        <dd className="mt-1 whitespace-pre-line">{r.successful_techniques}</dd>
                      </div>
                    ) : null}
                    {r.encouragement ? (
                      <div>
                        <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Penyemangat</dt>
                        <dd className="mt-1 whitespace-pre-line">{r.encouragement}</dd>
                      </div>
                    ) : null}
                  </dl>
                </details>
              </li>
            ))}
          </ol>
        ) : null}
      </section>

      <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="ekspor-laporan">
        <div className="grid gap-1">
          <h2 id="ekspor-laporan" className="section-title flex items-center gap-2 text-lg">
            <CalendarDays className="size-4 text-primary" aria-hidden /> Bawa jadwalmu ke kalender
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Unduh berkas .ics berisi pengingat refleksi mingguan, jadwal PPM, dan jendela penukaran EV Coin hari Minggu.
          </p>
        </div>
        <Button asChild variant="outline" className="justify-self-start max-sm:w-full">
          <a href="/kalender" download>
            <CalendarDays aria-hidden /> Unduh kalender (.ics)
          </a>
        </Button>
      </section>

      {canManage ? (
        <CycleActions />
      ) : finished && cycle.status !== "archived" && cycle.status !== "active" ? (
        <p className="text-sm text-muted-foreground">Status siklus: {cycle.status}.</p>
      ) : null}

      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Trophy className="size-3.5 text-primary" aria-hidden />
        {finished ? (
          <span>
            Siklus selesai dengan rata-rata {avg !== null ? `${avg}%` : "–"}.{" "}
            <Link href="/skor" className="font-medium text-primary underline-offset-4 hover:underline">
              Tinjau skor tiap minggu
            </Link>
            .
          </span>
        ) : (
          <span className="flex items-center gap-1.5">
            <TrendingUp className="size-3.5" aria-hidden /> Laporan lengkap tersedia setelah minggu ke-12 selesai.
          </span>
        )}
      </div>
    </div>
  );
}
