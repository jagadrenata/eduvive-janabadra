import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CircleCheck, Clock, Coins, ExternalLink, Flame, Handshake, Lock, Network, NotebookPen, Package, Quote, Trophy } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { MetricTrend } from "@/components/metric-trend";
import { WeekChart } from "@/components/week-chart";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getPreferencesOptional } from "@/lib/preferences";
import { getOrCreateDraft, getProfile, loadLogs, loadMetricHistory, loadPlan, requireUser } from "@/lib/data";
import { WEEKDAY_LABELS, dailyQuote, horizonLabel } from "@/lib/constants";
import { allWeekScores, average, streak } from "@/lib/progress";
import { addDays, cycleWeek, daysLeftInWeek, formatDate, itemsForDate, pendingReviewWeek, reflectionWeekday, remainingScheduledOccurrences, shouldShowReviewReminder, todayIn, weekRange, weekStartDate, WEEKS, weekScore } from "@/lib/schedule";
import { compareTacticKeys, parseStartMinutes, tacticAgendaSortKey } from "@/lib/commitment";
import { loadCheckins, EV_COIN_ENTRY_LABEL, loadEvCoinRewardSummary, loadEvCoinWallet } from "@/lib/wallet";
import { loadUserPackage } from "@/lib/package-data";
import { baseCoinFromPool, formatEvCoin } from "@/lib/packages";
import { currentLocalParts, formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";
import { MetricEditor, VisionDialog } from "./widgets";
import { MeetingNoteForm, TodayTopTactics, type TodayTactic } from "./commitment-widgets";
import { loadRecommendations } from "@/lib/recommendations";
import { Recommendations } from "@/components/recommendations";
import { OnboardingFlow } from "./onboarding/onboarding";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Dashboard" };

function Stat({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
      <p className="text-[11px] font-semibold tracking-[0.07em] text-muted-foreground uppercase">{label}</p>
      <div className="text-2xl font-bold tracking-[-0.03em] tabular">{children}</div>
      {hint ? <p className="text-xs leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  const { mulai, langkah } = await searchParams;
  const cycle = await getOrCreateDraft();

  // Selama siklus belum aktif, seluruh langkah onboarding (termasuk cara main, paket, dan tanggal mulai) tampil di /dashboard.
  if (cycle.status !== "active") {
    return <OnboardingFlow cycle={cycle} langkah={typeof langkah === "string" ? langkah : undefined} />;
  }

  const { supabase, userId } = await requireUser();
  const [profile, plan] = await Promise.all([getProfile(), loadPlan(supabase, cycle.id)]);
  const today = todayIn(profile.timezone);
  const start = cycle.start_date ?? today;
  const week = cycleWeek(start, today);

  const [{ count: viewsThisWeek }, { data: reviews }, evWallet, preferences, checkins, userPackage, logs, metricHistory, rewardSummary] = await Promise.all([
    supabase
      .from("vision_views")
      .select("id", { count: "exact", head: true })
      .eq("cycle_id", cycle.id)
      .gte("viewed_at", `${weekStartDate(start, today < start ? start : today)}T00:00:00`),
    supabase.from("weekly_reviews").select("week_no, submitted_at").eq("cycle_id", cycle.id),
    loadEvCoinWallet(supabase, userId, 20),
    getPreferencesOptional(),
    loadCheckins(supabase, userId, start, addDays(start, WEEKS * 7 - 1)),
    loadUserPackage(supabase, userId),
    loadLogs(supabase, plan.tactics.map((t) => t.id)),
    loadMetricHistory(supabase, plan.goals.map((g) => g.id)),
    loadEvCoinRewardSummary(supabase, userId, cycle.id),
  ]);
  const scores = allWeekScores(plan.tactics, logs, start, today);
  const inCycle = week >= 1 && week <= WEEKS;
  const thisWeek = inCycle ? scores[week - 1] : null;
  const finishedWeeks = scores.filter((s) => s.week < week);
  const todayItems = inCycle ? itemsForDate(plan.tactics, logs, start, today) : [];
  const todayDone = todayItems.filter((t) => logs.some((l) => l.tactic_id === t.id && l.log_date === today && l.done)).length;
  const daysLeft = daysLeftInWeek(start, today);

  const aiEnabled = userPackage.aiScoring;
  const recs = aiEnabled
    ? await loadRecommendations({ supabase, cycle: { ...cycle, start_date: start }, plan, logs, timezone: profile.timezone, today })
    : { insights: [], usual: new Map<string, number>(), now: currentLocalParts(profile.timezone).minutes };
  const remainingOccurrences = remainingScheduledOccurrences(plan.tactics, start, today, rewardSummary.rewardedKeys);
  const remainingPool = Math.max(0, userPackage.accumulatedCoin - rewardSummary.awardedCoin);
  const baseCoin = baseCoinFromPool(remainingPool, remainingOccurrences);
  const reviewedWeeks = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const pendingReview = inCycle ? pendingReviewWeek(start, today) : null;
  const needsReview = typeof pendingReview === "number" && pendingReview >= 1 && !reviewedWeeks.has(pendingReview);
  // Pengingat evaluasi mingguan muncul 3 hari sebelum hari refleksi pilihan pengguna (PRD F16.7).
  const showReviewReminder = needsReview && shouldShowReviewReminder(start, today);
  const reflectionDayLabel = WEEKDAY_LABELS[reflectionWeekday(start) - 1];

  const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
  const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
  const sortedToday: TodayTactic[] = todayItems
    .map((t) => ({
      t,
      key: tacticAgendaSortKey({
        usual: recs.usual.get(t.id) ?? null,
        startTime: t.start_time ?? null,
        goalOrder: goalOrder.get(t.goal_id) ?? 0,
        sortOrder: t.sort_order,
        now: recs.now,
      }),
    }))
    .sort((a, b) => compareTacticKeys(a.key, b.key))
    .map(({ t }) => {
      const usual = recs.usual.get(t.id) ?? null;
      const startMinutes = parseStartMinutes(t.start_time);
      return {
        id: t.id,
        title: t.title,
        goal: goalTitle.get(t.goal_id) ?? "Target",
        done: logs.some((l) => l.tactic_id === t.id && l.log_date === today && l.done),
        timeLabel: usual !== null ? `Biasanya selesai sekitar pukul ${formatClock(usual)}` : startMinutes !== null ? `Waktu acuan pukul ${formatClock(startMinutes)}` : null,
      };
    });

  // Pemetaan kebiasaan mulai minggu ke-2 (PRD F16.4): 3 taktik dengan jam penyelesaian paling terbaca.
  const habitTop =
    inCycle && week >= 2
      ? plan.tactics
          .filter((t) => recs.usual.has(t.id))
          .map((t) => ({ id: t.id, title: t.title, goal: goalTitle.get(t.goal_id) ?? "Target", minutes: recs.usual.get(t.id)! }))
          .sort((a, b) => a.minutes - b.minutes)
          .slice(0, 3)
      : [];

  const greenWeeks = Array.from({ length: WEEKS }, (_, wi) => ({
    week: wi + 1,
    cells: Array.from({ length: 7 }, (_, di) => {
      const date = addDays(start, wi * 7 + di);
      const level = Math.min(3, Math.max(0, checkins.get(date) ?? 0));
      return { date, level, future: date > today };
    }),
  }));

  const quote = preferences.daily_quote ? dailyQuote(today) : null;

  const description = inCycle
    ? `${formatDate(weekRange(start, week).start)} – ${formatDate(weekRange(start, week).end, true)} · ${daysLeft ? `${daysLeft} hari lagi minggu ini` : "hari terakhir minggu ini"}`
    : week < 1
      ? `Siklus dimulai ${formatDate(start, true)}`
      : "Dua belas minggu selesai. Ini minggu ke-13: tinjau hasil dan rencanakan siklus berikutnya.";

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Dashboard"
        title={inCycle ? `Minggu ${week} dari ${WEEKS}` : week < 1 ? "Siklus belum dimulai" : "Minggu ke-13"}
        description={description}
      >
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {needsReview ? (
            <Button asChild variant="outline" className="max-sm:flex-1">
              <Link href={`/skor?minggu=${pendingReview}#refleksi`}>
                <NotebookPen aria-hidden /> Tulis refleksi minggu {pendingReview}
              </Link>
            </Button>
          ) : null}
          {inCycle ? (
            <Button asChild className="max-sm:flex-1">
              <Link href="/hari-ini">
                <CalendarCheck aria-hidden /> Isi checklist hari ini
              </Link>
            </Button>
          ) : week > WEEKS ? (
            <Button asChild className="max-sm:flex-1">
              <Link href="/siklus">
                <Trophy aria-hidden /> Laporan akhir siklus
              </Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {mulai ? (
        <p role="status" className="flex items-start gap-2.5 rounded-2xl border border-success/40 bg-success/10 p-3.5 text-sm leading-relaxed">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span>Komitmen tersimpan. Siklus 12 minggumu aktif mulai {formatDate(start, true)}.</span>
        </p>
      ) : null}

      {showReviewReminder ? (
        <section role="status" className="flex flex-col items-start gap-3 rounded-2xl border border-warning/50 bg-warning/10 p-4 sm:flex-row sm:items-center sm:justify-between" aria-label="Pengingat evaluasi mingguan">
          <div className="flex items-start gap-2.5">
            <NotebookPen className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <div className="grid gap-0.5 text-sm">
              <p className="font-semibold">Pengingat evaluasi mingguan (format PPM)</p>
              <p className="leading-relaxed text-muted-foreground">
                Tenggat hari {reflectionDayLabel}. Refleksi minggu {pendingReview} belum terisi; luangkan beberapa menit untuk menulis laporan individual, niat, dan teknik yang sukses.
              </p>
            </div>
          </div>
          <Button asChild size="sm" className="max-sm:w-full">
            <Link href={`/skor?minggu=${pendingReview}#refleksi`}>Tulis refleksi</Link>
          </Button>
        </section>
      ) : null}

      {/* Taktik hari ini: aksi utama, ditempatkan paling atas agar mudah dijangkau satu tangan. */}
      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="taktik-hari-ini">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <h2 id="taktik-hari-ini" className="section-title text-lg">
              Taktik yang harus diselesaikan hari ini
            </h2>
            <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">
              Diurutkan dari jam penyelesaian yang dipelajari, lalu jam mulai taktik, lalu prioritas target. {todayDone}/{todayItems.length} selesai.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {inCycle ? (
              <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-semibold tabular">
                {todayDone}/{todayItems.length}
              </span>
            ) : null}
            {inCycle ? (
              <Button asChild variant="outline" size="sm" className="max-sm:h-10">
                <Link href="/hari-ini">
                  <CalendarCheck aria-hidden /> Buka checklist
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
        {inCycle ? (
          sortedToday.length ? (
            <TodayTopTactics items={sortedToday} />
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-muted/25 p-4 text-sm text-muted-foreground">Tidak ada taktik terjadwal hari ini.</p>
          )
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-muted/25 p-4 text-sm text-muted-foreground">
            {week < 1 ? `Siklus dimulai ${formatDate(start, true)}.` : "Dua belas minggu selesai. Tidak ada taktik terjadwal."}
          </p>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4" aria-label="Ringkasan">
        <Stat label="Hari ini" hint={todayItems.length ? `${Math.round((todayDone / todayItems.length) * 100)}% selesai` : "Tidak ada taktik hari ini"}>
          {todayDone}/{todayItems.length}
        </Stat>
        <Stat label="Skor minggu ini" hint={thisWeek?.planned ? `${thisWeek.completed} dari ${thisWeek.planned} item sampai hari ini` : undefined}>
          {thisWeek?.score !== null && thisWeek?.score !== undefined ? <ScoreBadge score={thisWeek.score} className="text-sm" /> : "–"}
        </Stat>
        <Stat label="Rata-rata" hint={`${finishedWeeks.length} minggu selesai dihitung`}>
          {average(finishedWeeks) ?? "–"}
          {average(finishedWeeks) !== null ? "%" : ""}
        </Stat>
        <Stat label="Streak ≥ 85%" hint="Hari berturut-turut">
          {inCycle || week > WEEKS ? streak(plan.tactics, logs, start, today < start ? start : today) : 0} hari
        </Stat>
      </section>

      {/* Visi 12 minggu dalam bentuk list. */}
      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="visi-ringkas">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="visi-ringkas" className="section-title text-lg">
            Visi 12 minggu
          </h2>
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full">
            <Button asChild variant="outline" size="sm" className="max-sm:h-10 max-sm:flex-1">
              <Link href="/rencana/visi">
                <Network aria-hidden /> Peta visi
              </Link>
            </Button>
            <VisionDialog
              horizon={horizonLabel(cycle.long_term_horizon, cycle.long_term_until)}
              visions={plan.visions.map((v) => ({ area: v.area, long: v.long_term_text, short: v.twelve_week_text }))}
            />
          </div>
        </div>
        <ul className="grid gap-2">
          {plan.visions.map((v) => (
            <li key={v.id} className="rounded-xl border border-border bg-background/60 p-3.5 text-sm leading-relaxed">
              <span className="mb-0.5 block text-[11px] font-semibold tracking-[0.07em] text-primary uppercase">{v.area}</span>
              <span className="text-pretty">{v.twelve_week_text}</span>
            </li>
          ))}
        </ul>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
          <span>Dibuka {viewsThisWeek ?? 0} kali minggu ini</span>
          <span aria-hidden>·</span>
          <span>rencanamu {cycle.vision_review_frequency === "weekly" ? "setiap minggu" : "setiap hari"}</span>
        </p>
      </section>

      {/* (c) Kata motivasi harian dari daftar kurasi internal. */}
      {quote ? (
        <section className="surface flex items-start gap-3 rounded-2xl p-4 sm:items-center sm:p-5" aria-label="Kata motivasi harian">
          <Quote className="mt-0.5 size-5 shrink-0 text-primary sm:mt-0" aria-hidden />
          <div className="grid gap-1">
            <p className="text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">Kata motivasi hari ini</p>
            <p className="text-[0.9375rem] font-medium leading-relaxed text-pretty">{quote}</p>
            <Link href="/pengaturan/tampilan" className="w-fit text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
              Bisa dimatikan di Pengaturan tampilan
            </Link>
          </div>
        </section>
      ) : null}

      {/* (e) Kotak hijau gaya GitHub commit, 12 minggu × 7 hari. */}
      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="kotak-hijau">
        <div className="grid gap-1">
          <h2 id="kotak-hijau" className="section-title text-lg">
            Kotak hijau 12 minggu
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Kotak suatu hari terisi saat kamu menekan tombol OK pada modal harian. Warna mengikuti waktu menekan: 02.00–09.00 hijau banget, 09.00–12.00 hijau, 12.00–02.00 hari berikutnya hijau muda. Tanpa menekan OK, kotak hari tersebut tetap abu-abu pudar.
          </p>
        </div>
        <div className="scrollbar-subtle overflow-x-auto pb-1">
          <ol className="flex min-w-max gap-1.5" aria-label="Kalender kotak hijau 12 minggu">
            {greenWeeks.map((w) => (
              <li key={w.week} className="grid gap-1">
                <span className="sr-only">Minggu {w.week}</span>
                <ol className="grid grid-rows-7 gap-1">
                  {w.cells.map((cell) => {
                    const levelLabel = cell.level === 3 ? "hijau banget" : cell.level === 2 ? "hijau" : cell.level === 1 ? "hijau muda" : "tidak terisi";
                    const label = `${formatDate(cell.date, true)}: ${cell.future ? "belum tiba" : cell.level > 0 ? `kotak ${levelLabel}` : "tidak terisi (belum menekan OK)"}`;
                    return (
                      <li
                        key={cell.date}
                        title={label}
                        aria-label={label}
                        className={cn(
                          "size-4 rounded-[5px] border sm:size-[1.15rem]",
                          cell.future
                            ? "border-dashed border-border/80 bg-transparent"
                            : cell.level === 0
                              ? "border-border bg-muted/60"
                              : cell.level === 1
                                ? "border-success/40 bg-success/30"
                                : cell.level === 2
                                  ? "border-success/60 bg-success/60"
                                  : "border-success bg-success",
                        )}
                      />
                    );
                  })}
                </ol>
              </li>
            ))}
          </ol>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-[4px] border border-border bg-muted/60" /> Abu-abu (belum diisi)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-[4px] border border-success/40 bg-success/30" /> Hijau muda (12.00–02.00)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-[4px] border border-success/60 bg-success/60" /> Hijau (09.00–12.00)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-[4px] border border-success bg-success" /> Hijau banget (02.00–09.00)
          </span>
        </div>

        {habitTop.length ? (
          <div className="grid gap-2.5 border-t border-border pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Flame className="size-4 text-primary" aria-hidden /> Pola kebiasaanmu (mulai minggu ke-2)
            </h3>
            <p className="text-xs leading-relaxed text-muted-foreground">
              Rata-rata jam penyelesaian per taktik dari log 4 minggu terakhir. Analisis statistik deterministik dari datamu sendiri, bukan AI generatif.
            </p>
            <ul className="grid gap-2 sm:grid-cols-3">
              {habitTop.map((h, i) => (
                <li key={h.id} className="rounded-xl border border-border bg-background/60 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">
                    #{i + 1} · {h.goal}
                  </p>
                  <p className="font-medium leading-snug">{h.title}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3 shrink-0" aria-hidden /> Biasanya selesai sekitar <strong className="text-foreground tabular">{formatClock(h.minutes)}</strong>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : inCycle && week < 2 ? (
          <p className="border-t border-border pt-4 text-xs text-muted-foreground">
            Pemetaan kebiasaan mulai muncul di minggu ke-2 setelah ada data jam penyelesaian taktik.
          </p>
        ) : null}
      </section>

      <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="grafik">
        <div className="flex items-center justify-between gap-2">
          <h2 id="grafik" className="section-title text-lg">
            Skor eksekusi mingguan
          </h2>
          <Link href="/skor" className="inline-flex min-h-9 items-center text-sm font-semibold text-primary underline-offset-4 hover:underline">
            Detail skor
          </Link>
        </div>
        <WeekChart scores={scores} currentWeek={week} titleId="dashboard-week-chart" />
      </section>

      <section className="grid content-start gap-3" aria-labelledby="target">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="target" className="section-title text-lg">
            Target 12 minggu
          </h2>
          <Button asChild variant="outline" size="sm" className="max-sm:h-10">
            <Link href="/cetak">
              <CalendarCheck aria-hidden /> Cetak lembar eksekusi
            </Link>
          </Button>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {plan.goals.map((g) => {
            const own = plan.tactics.filter((t) => t.goal_id === g.id);
            const ws = inCycle ? weekScore(own, logs, start, week, today) : null;
            const hasMetric = g.metric_target !== null;
            const span = hasMetric ? (g.metric_target ?? 0) - (g.metric_start ?? 0) : 0;
            const progress = hasMetric && span !== 0 ? Math.max(0, Math.min(100, (((g.metric_current ?? g.metric_start ?? 0) - (g.metric_start ?? 0)) / span) * 100)) : null;
            const history = (metricHistory.get(g.id) ?? []).slice(-20);
            const trendPoints = [
              ...(g.metric_start !== null ? [{ value: g.metric_start, label: "Nilai awal" }] : []),
              ...history.map((p) => ({
                value: p.value,
                label: new Date(p.recorded_at).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: profile.timezone }),
              })),
            ];
            return (
              <li key={g.id} className="surface grid content-start gap-3 rounded-2xl p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-0.5">
                    <h3 className="font-semibold leading-snug text-pretty">{g.title}</h3>
                    <p className="text-xs text-muted-foreground">{own.length} taktik</p>
                  </div>
                  {ws ? <ScoreBadge score={ws.score} /> : null}
                </div>
                {hasMetric ? (
                  <div className="grid gap-3 border-t border-border/70 pt-3">
                    <div className="grid gap-1.5">
                      <div className="flex justify-between gap-2 text-xs text-muted-foreground">
                        <span className="tabular">
                          {(g.metric_current ?? g.metric_start ?? 0).toLocaleString("id-ID")} / {g.metric_target?.toLocaleString("id-ID")} {g.metric_unit}
                        </span>
                        <span className="font-semibold text-foreground tabular">{progress !== null ? `${Math.round(progress)}%` : ""}</span>
                      </div>
                      {progress !== null ? <Progress value={progress} aria-label={`Kemajuan ${g.title}`} /> : null}
                    </div>
                    <MetricTrend points={trendPoints} unit={g.metric_unit} target={g.metric_target} title={g.title} />
                    <MetricEditor goalId={g.id} current={g.metric_current} unit={g.metric_unit ?? ""} preview={false} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {/* Pertemuan pertanggungjawaban mingguan opsional (PRD F16.8). */}
      {cycle.partner_name ? (
        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pertemuan">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <Handshake className="size-4" aria-hidden />
            </span>
            <div className="grid gap-1">
              <h2 id="pertemuan" className="section-title text-lg">
                Pertemuan pertanggungjawaban mingguan
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Partner: {cycle.partner_name}. Opsional: atur pertemuan santai untuk sharing, saling menguatkan, dan mengingatkan target 12 minggu.
              </p>
            </div>
          </div>
          {cycle.meeting_schedule ? <p className="whitespace-pre-line rounded-xl border border-border bg-muted/30 p-3 text-sm leading-relaxed">{cycle.meeting_schedule}</p> : null}
          {cycle.meeting_link ? (
            <Button asChild variant="outline" size="sm" className="justify-self-start max-sm:h-10">
              <a href={cycle.meeting_link} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Buka tautan pertemuan
              </a>
            </Button>
          ) : null}
          <MeetingNoteForm initialSchedule={cycle.meeting_schedule ?? ""} initialLink={cycle.meeting_link ?? ""} />
        </section>
      ) : null}

      {aiEnabled ? (
        <Recommendations insights={recs.insights.slice(0, 3)} caption="Disusun dari pola kebiasaanmu 4 minggu terakhir" />
      ) : (
        <section className="surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5" aria-labelledby="ai-senior">
          <div className="grid gap-1">
            <h2 id="ai-senior" className="section-title flex items-center gap-2 text-lg">
              <Lock className="size-4 text-muted-foreground" aria-hidden /> Rekomendasi AI
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Rekomendasi cerdas dan pengingat AI tersedia di paket Senior. Paketmu saat ini {userPackage.name}.
            </p>
          </div>
          <Button asChild variant="outline" className="max-sm:w-full">
            <Link href="/paket">Lihat paket Senior</Link>
          </Button>
        </section>
      )}

      {/* Paket layanan dan dompet EV Coin. */}
      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="saldo">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <p className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.06em] text-muted-foreground uppercase">
              <Coins className="size-3.5" aria-hidden /> Saldo EV Coin
            </p>
            <p className="text-3xl font-bold tracking-[-0.035em] tabular">{formatEvCoin(evWallet.balance)}</p>
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1"><Package className="size-3.5" aria-hidden /> Paket {userPackage.name}</span>
              <span aria-hidden>·</span>
              <span>Accumulated {userPackage.accumulatedCoin.toLocaleString("id-ID")} EV Coin</span>
              <span aria-hidden>·</span>
              <span>Base coin {baseCoin.toLocaleString("id-ID")} per taktik ({remainingOccurrences} kemunculan tersisa di siklus)</span>
            </p>
          </div>
          <div className="flex w-full flex-wrap gap-2 sm:w-auto">
            <Button asChild variant="outline" size="sm" className="max-sm:h-10 max-sm:flex-1">
              <Link href="/dompet">Dompet EV Coin</Link>
            </Button>
            <Button asChild variant="outline" size="sm" className="max-sm:h-10 max-sm:flex-1">
              <Link href="/paket">Paket layanan</Link>
            </Button>
          </div>
        </div>
        {evWallet.entries.length ? (
          <details className="group rounded-xl border border-border bg-background/60 p-3.5 text-sm">
            <summary className="flex min-h-7 cursor-pointer list-none items-center justify-between gap-2 font-medium">
              Lihat mutasi EV Coin terbaru
              <span className="text-xs font-normal text-muted-foreground group-open:hidden">Buka</span>
              <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">Tutup</span>
            </summary>
            <ul className="mt-3 grid gap-2.5 border-t border-border/70 pt-3">
              {evWallet.entries.slice(0, 3).map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {EV_COIN_ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}{" "}
                    <span className="block text-xs text-muted-foreground sm:inline">
                      {new Date(entry.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    </span>
                  </span>
                  <span className={cn("font-semibold tabular", entry.amount > 0 ? "text-success" : "text-destructive")}>
                    {entry.amount > 0 ? "+" : "−"}
                    {Math.abs(entry.amount).toLocaleString("id-ID")} EV Coin
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/dompet#mutasi" className="mt-3 inline-flex min-h-9 items-center text-xs font-semibold text-primary underline-offset-4 hover:underline">
              Lihat semua mutasi dan detailnya
            </Link>
          </details>
        ) : (
          <p className="rounded-xl border border-dashed border-border bg-muted/25 p-3.5 text-sm leading-relaxed text-muted-foreground">
            Belum ada mutasi EV Coin. Selesaikan taktik untuk mendapatkan base coin sesuai paketmu. Penukaran EV Coin tersedia setiap Minggu pukul 08.00–24.00.
          </p>
        )}
      </section>
    </div>
  );
}
