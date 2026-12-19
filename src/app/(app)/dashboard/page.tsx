import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CircleCheck, Clock, ExternalLink, Flame, Handshake, Lock, Network, NotebookPen, Quote, Users, Wallet } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { WeekChart } from "@/components/week-chart";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { getPreferencesOptional } from "@/lib/preferences";
import { getOrCreateDraft, getProfile, loadLogs, loadPlan, requireUser } from "@/lib/data";
import { WEEKDAY_LABELS, dailyQuote, horizonLabel } from "@/lib/constants";
import { allWeekScores, average, streak } from "@/lib/progress";
import { addDays, cycleWeek, daysLeftInWeek, formatDate, itemsForDate, pendingReviewWeek, reflectionWeekday, shouldShowReviewReminder, todayIn, weekRange, weekStartDate, WEEKS, weekScore } from "@/lib/schedule";
import { compareTacticKeys, parseStartMinutes, tacticSortKey } from "@/lib/commitment";
import { ENTRY_LABEL, loadCheckins, loadParticipants, loadWallet, rupiah } from "@/lib/wallet";
import { stakeTopupEffectiveWeek } from "@/lib/commitment";
import { formatClock } from "@/lib/time";
import { cn } from "@/lib/utils";
import { MetricEditor, VisionDialog } from "./widgets";
import { MeetingNoteForm, TodayTopTactics, type TodayTactic } from "./commitment-widgets";
import { loadRecommendations } from "@/lib/recommendations";
import { Recommendations } from "@/components/recommendations";
import { OnboardingFlow } from "./onboarding/onboarding";
import { StakeForm } from "../dompet/stake-form";
import { WaitingPanel } from "../dompet/waiting-panel";
import { StakeTopupPanel, type StakeTopup } from "../dompet/stake-topup";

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
  const { mulai, langkah } = await searchParams;
  const cycle = await getOrCreateDraft();

  // Belum menandatangani komitmen: tampilkan seluruh langkah onboarding di /dashboard.
  if (cycle.status !== "active" && !(cycle.commitment_signed_at && cycle.stake_required !== false)) {
    return <OnboardingFlow cycle={cycle} langkah={typeof langkah === "string" ? langkah : undefined} />;
  }

  const { supabase, userId } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const isPreview = cycle.status !== "active";
  const start = cycle.start_date ?? today;
  const week = cycleWeek(start, today);

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, start, today);
  const inCycle = week >= 1 && week <= WEEKS;
  const thisWeek = inCycle ? scores[week - 1] : null;
  const finishedWeeks = scores.filter((s) => s.week < week);
  const todayItems = inCycle ? itemsForDate(plan.tactics, logs, start, today) : [];
  const todayDone = todayItems.filter((t) => logs.some((l) => l.tactic_id === t.id && l.log_date === today && l.done)).length;
  const daysLeft = daysLeftInWeek(start, today);

  const { count: viewsThisWeek } = await supabase
    .from("vision_views")
    .select("id", { count: "exact", head: true })
    .eq("cycle_id", cycle.id)
    .gte("viewed_at", `${weekStartDate(start, today < start ? start : today)}T00:00:00`);
  const [{ data: reviews }, recs, wallet, participants, preferences, checkins, paymentRes, topupsRes] = await Promise.all([
    supabase.from("weekly_reviews").select("week_no, submitted_at").eq("cycle_id", cycle.id),
    loadRecommendations({ supabase, cycle: { ...cycle, start_date: start }, plan, logs, timezone: profile.timezone, today }),
    loadWallet(supabase, userId, 20),
    loadParticipants(supabase),
    getPreferencesOptional(),
    loadCheckins(supabase, userId, start, addDays(start, WEEKS * 7 - 1)),
    isPreview
      ? supabase.from("stakes").select("amount, status, midtrans_order_id, redirect_url").eq("cycle_id", cycle.id).maybeSingle<{
          amount: number;
          status: string;
          midtrans_order_id: string | null;
          redirect_url: string | null;
        }>()
      : Promise.resolve({ data: null, error: null }),
    isPreview
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("stake_topups")
          .select("id, amount, effective_week, status, redirect_url, created_at")
          .eq("cycle_id", cycle.id)
          .order("created_at", { ascending: false })
          .limit(20),
  ]);
  const payment = paymentRes.data;
  const topups = (topupsRes.data ?? []) as StakeTopup[];
  const pendingTopup = topups.find((t) => t.status === "pending") ?? null;
  const topupEffectiveWeek = stakeTopupEffectiveWeek(week);
  const reviewedWeeks = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const pendingReview = inCycle ? pendingReviewWeek(start, today) : null;
  const needsReview = typeof pendingReview === "number" && pendingReview >= 1 && !reviewedWeeks.has(pendingReview);
  // Pengingat evaluasi mingguan muncul 3 hari sebelum hari refleksi pilihan pengguna (PRD F16.7).
  const showReviewReminder = needsReview && shouldShowReviewReminder(start, today) && !isPreview;
  const reflectionDayLabel = WEEKDAY_LABELS[reflectionWeekday(start) - 1];

  const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
  const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
  const sortedToday: TodayTactic[] = todayItems
    .map((t) => ({
      t,
      key: tacticSortKey({
        usual: recs.usual.get(t.id) ?? null,
        startTime: t.start_time ?? null,
        goalOrder: goalOrder.get(t.goal_id) ?? 0,
        sortOrder: t.sort_order,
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
        timeLabel: usual !== null ? `Biasanya selesai sekitar pukul ${formatClock(usual)}` : startMinutes !== null ? `Jam mulai ${formatClock(startMinutes)}` : null,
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
    ? `${formatDate(weekRange(start, week).start)} – ${formatDate(weekRange(start, week).end, true)} · ${daysLeft ? `${daysLeft} hari lagi minggu ini` : "hari terakhir minggu ini"}${isPreview ? " · mode pratinjau" : ""}`
    : week < 1
      ? `Siklus dimulai ${formatDate(start, true)}${isPreview ? " · mode pratinjau" : ""}`
      : `Dua belas minggu selesai. Ini minggu ke-13: tinjau hasil dan rencanakan siklus berikutnya.${isPreview ? " · mode pratinjau" : ""}`;

  return (
    <div className="grid gap-8">
      <PageHeader title={inCycle ? `Minggu ${week} dari ${WEEKS}` : week < 1 ? "Siklus belum dimulai" : "Minggu ke-13"} description={description}>
        <div className="flex flex-wrap gap-2">
          {needsReview && !isPreview ? (
            <Button asChild variant="outline">
              <Link href={`/skor?minggu=${pendingReview}#refleksi`}>
                <NotebookPen aria-hidden /> Tulis refleksi minggu {pendingReview}
              </Link>
            </Button>
          ) : null}
          {inCycle ? (
            <Button asChild variant={isPreview ? "outline" : "default"}>
              <Link href="/hari-ini">
                <CalendarCheck aria-hidden /> {isPreview ? "Lihat pratinjau checklist" : "Isi checklist hari ini"}
              </Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {isPreview ? (
        <section className="grid gap-4 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5" aria-labelledby="pembayaran-taruhan">
          <div className="grid gap-1">
            <h2 id="pembayaran-taruhan" className="flex items-center gap-2 font-semibold">
              <Wallet className="size-5 text-primary" aria-hidden /> Pembayaran taruhan
            </h2>
            <p className="text-sm text-muted-foreground">
              Surat komitmen sudah ditandatangani. Selesaikan setoran taruhan minimal Rp90.000 agar siklus 12 minggu aktif mulai{" "}
              {formatDate(start, true)}. Taruhan bukan perjudian: nilainya hangus sesuai taktik yang tidak dieksekusi lalu dibagikan ke pengguna lain.
            </p>
          </div>
          {payment?.status === "pending" ? (
            <WaitingPanel amount={Number(payment.amount)} orderId={payment.midtrans_order_id ?? "–"} redirectUrl={payment.redirect_url} />
          ) : payment?.status === "paid" ? (
            <p role="status" className="rounded-lg border bg-card p-3 text-sm">
              Pembayaran sudah diterima Midtrans. Siklus akan aktif otomatis setelah verifikasi selesai; muat ulang halaman ini.
            </p>
          ) : (
            <StakeForm />
          )}
        </section>
      ) : null}

      {isPreview ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Mode pratinjau: kamu bisa melihat dashboard dan checklist, tetapi pencatatan taktik, refleksi, mutasi metrik, dan tindakan lain dinonaktifkan
            sampai taruhan aktif.
          </span>
        </p>
      ) : null}

      {mulai ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-sm">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          {isPreview
            ? `Komitmen tersimpan untuk siklus mulai ${formatDate(start, true)}. Selesaikan pembayaran taruhan untuk mengaktifkan siklus.`
            : `Komitmen tersimpan. Siklus 12 minggumu aktif mulai ${formatDate(start, true)}.`}
        </p>
      ) : null}

      {showReviewReminder ? (
        <section role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4" aria-label="Pengingat evaluasi mingguan">
          <div className="flex items-start gap-2">
            <NotebookPen className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <div className="grid gap-0.5 text-sm">
              <p className="font-medium">Pengingat evaluasi mingguan (format PPM)</p>
              <p className="text-muted-foreground">
                Tenggat hari {reflectionDayLabel}. Refleksi minggu {pendingReview} belum terisi; luangkan beberapa menit untuk menulis laporan individual, niat, dan teknik yang sukses.
              </p>
            </div>
          </div>
          <Button asChild size="sm">
            <Link href={`/skor?minggu=${pendingReview}#refleksi`}>Tulis refleksi</Link>
          </Button>
        </section>
      ) : null}

      {/* (a) Saldo pertaruhan tersisa dan jumlah peserta (PRD F15.9, F16.2). */}
      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="saldo">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="grid gap-1">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Wallet className="size-3.5" aria-hidden /> Saldo pertaruhan tersisa
            </p>
            <p className="text-3xl font-semibold tabular">{rupiah(wallet.balance)}</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Users className="size-3.5" aria-hidden /> {participants} peserta taruhan aktif
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/dompet">Buka dompet dan mutasi</Link>
          </Button>
        </div>
        {wallet.entries.length ? (
          <details className="rounded-lg border bg-background/50 p-3 text-sm">
            <summary className="cursor-pointer font-medium">Lihat mutasi terbaru</summary>
            <ul className="mt-2 grid gap-1.5">
              {wallet.entries.slice(0, 3).map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}{" "}
                    <span className="text-xs text-muted-foreground">
                      {new Date(entry.created_at).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    </span>
                  </span>
                  <span className={cn("tabular font-medium", entry.amount > 0 ? "text-success" : "text-destructive")}>
                    {entry.amount > 0 ? "+" : "−"}
                    {rupiah(Math.abs(entry.amount))}
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/dompet#mutasi" className="mt-2 inline-block text-xs text-primary underline-offset-4 hover:underline">
              Lihat semua mutasi dan detailnya
            </Link>
          </details>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada mutasi. Setoran taruhan yang lunas akan tercatat di buku besar dompet.</p>
        )}
      </section>

      {!isPreview ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="tambah-taruhan-dashboard">
          <div className="grid gap-1">
            <h2 id="tambah-taruhan-dashboard" className="flex items-center gap-2 font-semibold">
              <Wallet className="size-4 text-primary" aria-hidden /> Tambah taruhan
            </h2>
            <p className="text-sm text-muted-foreground">
              Tambahan taruhan yang dibayar hari ini berlaku mulai minggu ke-{topupEffectiveWeek ?? "-"} dan dibagi rata sampai minggu ke-12. Rincian
              mutasi dan penarikan tetap tersedia di halaman Dompet.
            </p>
          </div>
          <StakeTopupPanel effectiveWeek={topupEffectiveWeek} pending={pendingTopup} history={topups} />
          <div>
            <Button asChild variant="outline" size="sm">
              <Link href="/dompet">Buka dompet dan mutasi</Link>
            </Button>
          </div>
        </section>
      ) : null}

      {/* (b) 3 taktik teratas hari ini + "dan lihat N lainnya". */}
      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="taktik-hari-ini">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="grid gap-0.5">
            <h2 id="taktik-hari-ini" className="font-semibold">
              Taktik yang harus diselesaikan hari ini
            </h2>
            <p className="text-xs text-muted-foreground">
              Diurutkan dari jam penyelesaian yang dipelajari, lalu jam mulai taktik, lalu prioritas target. {todayDone}/{todayItems.length} selesai.
            </p>
          </div>
          {inCycle ? (
            <Button asChild variant="outline" size="sm">
              <Link href="/hari-ini">
                <CalendarCheck aria-hidden /> Buka checklist
              </Link>
            </Button>
          ) : null}
        </div>
        {inCycle ? (
          sortedToday.length ? (
            <TodayTopTactics items={sortedToday} />
          ) : (
            <p className="text-sm text-muted-foreground">Tidak ada taktik terjadwal hari ini.</p>
          )
        ) : (
          <p className="text-sm text-muted-foreground">
            {week < 1 ? `Siklus dimulai ${formatDate(start, true)}.` : "Dua belas minggu selesai. Tidak ada taktik terjadwal."}
          </p>
        )}
      </section>

      {/* (c) Kata motivasi harian dari daftar kurasi internal. */}
      {quote ? (
        <section className="flex items-start gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-label="Kata motivasi harian">
          <Quote className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
          <div className="grid gap-1">
            <p className="text-xs font-medium text-muted-foreground">Kata motivasi hari ini</p>
            <p className="text-base font-medium">{quote}</p>
            <Link href="/pengaturan/tampilan" className="text-xs text-muted-foreground underline-offset-4 hover:underline">
              Bisa dimatikan di Pengaturan tampilan
            </Link>
          </div>
        </section>
      ) : null}

      {/* (d) Visi 12 minggu dalam bentuk list. */}
      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="visi-ringkas">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="visi-ringkas" className="font-semibold">
            Visi 12 minggu
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/rencana/visi">
                <Network aria-hidden /> Peta visi
              </Link>
            </Button>
            <VisionDialog
              horizon={horizonLabel(cycle.long_term_horizon, cycle.long_term_until)}
              visions={plan.visions.map((v) => ({ area: v.area, long: v.long_term_text, short: v.twelve_week_text }))}
              preview={isPreview}
            />
          </div>
        </div>
        <ul className="grid gap-2 text-sm">
          {plan.visions.map((v) => (
            <li key={v.id}>
              <span className="font-medium">{v.area}:</span> {v.twelve_week_text}
            </li>
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">
          Dibuka {viewsThisWeek ?? 0} kali minggu ini · rencanamu {cycle.vision_review_frequency === "weekly" ? "setiap minggu" : "setiap hari"}
        </p>
      </section>

      {/* (e) Kotak hijau gaya GitHub commit, 12 minggu × 7 hari. */}
      <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="kotak-hijau">
        <div className="grid gap-1">
          <h2 id="kotak-hijau" className="font-semibold">
            Kotak hijau 12 minggu
          </h2>
          <p className="text-sm text-muted-foreground">
            Kotak suatu hari terisi saat kamu menekan tombol OK pada modal harian. Warna mengikuti waktu menekan: 02.00–09.00 hijau banget, 09.00–12.00 hijau, 12.00–02.00 hari berikutnya hijau muda. Tanpa menekan OK, kotak hari tersebut tetap abu-abu pudar.
          </p>
        </div>
        <div className="overflow-x-auto pb-1">
          <ol className="flex min-w-max gap-1" aria-label="Kalender kotak hijau 12 minggu">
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
                          "size-3.5 rounded-sm border sm:size-4",
                          cell.future
                            ? "border-dashed bg-transparent"
                            : cell.level === 0
                              ? "border-border bg-muted/50"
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
            <span aria-hidden className="size-3 rounded-sm border border-border bg-muted/50" /> Abu-abu (belum diisi)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-sm border border-success/40 bg-success/30" /> Hijau muda (12.00–02.00 hari berikutnya)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-sm border border-success/60 bg-success/60" /> Hijau (09.00–12.00)
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-sm border border-success bg-success" /> Hijau banget (02.00–09.00)
          </span>
        </div>

        {habitTop.length ? (
          <div className="grid gap-2 border-t pt-4">
            <h3 className="flex items-center gap-2 text-sm font-medium">
              <Flame className="size-4 text-primary" aria-hidden /> Pola kebiasaanmu (mulai minggu ke-2)
            </h3>
            <p className="text-xs text-muted-foreground">
              Rata-rata jam penyelesaian per taktik dari log 4 minggu terakhir. Analisis statistik deterministik dari datamu sendiri, bukan AI generatif.
            </p>
            <ul className="grid gap-2 sm:grid-cols-3">
              {habitTop.map((h, i) => (
                <li key={h.id} className="rounded-lg border bg-background/50 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">
                    #{i + 1} · {h.goal}
                  </p>
                  <p className="font-medium">{h.title}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Clock className="size-3" aria-hidden /> Biasanya selesai sekitar <strong className="text-foreground tabular">{formatClock(h.minutes)}</strong>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : inCycle && week < 2 ? (
          <p className="border-t pt-4 text-xs text-muted-foreground">
            Pemetaan kebiasaan mulai muncul di minggu ke-2 setelah ada data jam penyelesaian taktik.
          </p>
        ) : null}
      </section>

      {/* Pertemuan pertanggungjawaban mingguan opsional (PRD F16.8). */}
      {cycle.partner_name ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="pertemuan">
          <div className="flex items-start gap-2">
            <Handshake className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
            <div className="grid gap-1">
              <h2 id="pertemuan" className="font-semibold">
                Pertemuan pertanggungjawaban mingguan
              </h2>
              <p className="text-sm text-muted-foreground">
                Partner: {cycle.partner_name}. Opsional: atur pertemuan santai untuk sharing, saling menguatkan, dan mengingatkan target 12 minggu.
              </p>
            </div>
          </div>
          {cycle.meeting_schedule ? <p className="whitespace-pre-line rounded-lg bg-muted/50 p-3 text-sm">{cycle.meeting_schedule}</p> : null}
          {cycle.meeting_link ? (
            <Button asChild variant="outline" size="sm" className="justify-self-start">
              <a href={cycle.meeting_link} target="_blank" rel="noreferrer">
                <ExternalLink aria-hidden /> Buka tautan pertemuan
              </a>
            </Button>
          ) : null}
          {!isPreview ? <MeetingNoteForm initialSchedule={cycle.meeting_schedule ?? ""} initialLink={cycle.meeting_link ?? ""} /> : null}
        </section>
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

      <section className="grid content-start gap-3" aria-labelledby="target">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="target" className="font-semibold">
            Target 12 minggu
          </h2>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/cetak">
                <CalendarCheck aria-hidden /> Cetak lembar eksekusi
              </Link>
            </Button>
          </div>
        </div>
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
                    <MetricEditor goalId={g.id} current={g.metric_current} unit={g.metric_unit ?? ""} preview={isPreview} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
