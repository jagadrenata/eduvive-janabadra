import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, NotebookPen, Trophy } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { WeekChart } from "@/components/week-chart";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, loadLogs, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { allWeekScores, average, weekDailyScores } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, weekRange, WEEKS } from "@/lib/schedule";
import { ReviewForm } from "./review-form";
import { WeeklyScores } from "./weekly-scores";

export const instant = false;

export const metadata: Metadata = { title: "Skor dan refleksi" };

export default async function ScorePage({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const { minggu } = await searchParams;
  const cycle = await requirePageCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const isPreview = cycle.status !== "active";
  const start = cycle.start_date ?? today;
  const current = cycleWeek(start, today);

  const rawWeek = minggu ? Number(minggu) : Math.min(Math.max(current, 1), WEEKS + 1);
  const selectedWeek = Number.isInteger(rawWeek) && rawWeek >= 1 && rawWeek <= WEEKS + 1 ? rawWeek : Math.min(Math.max(current, 1), WEEKS + 1);

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, start, today);
  const { data: reviews } = await supabase
    .from("weekly_reviews")
    .select("week_no, planned, completed, score, intentions, successful_techniques, encouragement, submitted_at")
    .eq("cycle_id", cycle.id);

  const reviewed = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const avg = average(scores.filter((s) => s.week < current));
  const weekRows = scores.map((s) => {
    const reached = s.week <= current;
    return {
      ...s,
      reviewed: reviewed.has(s.week),
      reached,
      range: weekRange(start, s.week),
      days: reached ? weekDailyScores(plan.tactics, logs, start, s.week) : [],
    };
  });

  const review = reviews?.find((r) => r.week_no === selectedWeek);
  const previous = reviews?.find((r) => r.week_no === selectedWeek - 1);
  const selectedScore = selectedWeek <= WEEKS ? scores[selectedWeek - 1] : null;
  const toDate = average(scores.filter((s) => s.week <= Math.min(selectedWeek, WEEKS)));
  const maxSelectableWeek = Math.max(1, Math.min(current, WEEKS + 1));
  const frozen = Boolean(review?.submitted_at);
  const displayWeekScore = frozen && review?.score !== null && review?.score !== undefined ? review.score : (selectedScore?.score ?? null);
  const displayCompleted = frozen && review?.completed !== null && review?.completed !== undefined ? review.completed : (selectedScore?.completed ?? null);
  const displayPlanned = frozen && review?.planned !== null && review?.planned !== undefined ? review.planned : (selectedScore?.planned ?? null);

  return (
    <div className="grid gap-8">
      <div className="grid gap-6">
        <PageHeader
          eyebrow="Ukur, jangan menebak"
          title="Skor eksekusi"
          description={`Skor = taktik selesai ÷ taktik terjadwal × 100. Target buku: 85% setiap minggu.${avg !== null ? ` Rata-rata minggu yang sudah selesai: ${avg}%.` : ""}`}
        />
        {current > WEEKS ? (
          <section
            role="status"
            className="surface flex flex-col items-start gap-3 rounded-2xl border-primary/25 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            aria-label="Laporan akhir siklus"
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <Trophy className="size-4" aria-hidden />
              </span>
              <div className="grid gap-0.5 text-sm">
                <p className="font-semibold">Dua belas minggu sudah selesai</p>
                <p className="leading-relaxed text-muted-foreground">
                  Lihat rata-rata akhir, minggu terbaik, streak, capaian target, dan arsip refleksi. Dari sana kamu bisa memulai siklus berikutnya.
                </p>
              </div>
            </div>
            <Button asChild size="sm" className="max-sm:w-full">
              <Link href="/siklus">Buka laporan akhir siklus</Link>
            </Button>
          </section>
        ) : null}
        <section className="surface rounded-2xl p-4 sm:p-5" aria-label="Grafik skor mingguan">
          <WeekChart scores={scores} currentWeek={current} titleId="score-week-chart" />
        </section>

        <WeeklyScores rows={weekRows} current={current} today={today} />
      </div>

      <section id="refleksi" className="grid max-w-3xl scroll-mt-24 gap-5 border-t border-border pt-8" aria-labelledby="refleksi-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1.5">
            <h2 id="refleksi-heading" className="flex items-start gap-2.5 text-xl font-bold tracking-[-0.025em]">
              <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <NotebookPen className="size-4" aria-hidden />
              </span>
              {selectedWeek <= WEEKS ? `Refleksi mingguan (PPM) — Minggu ${selectedWeek}` : "Refleksi minggu ke-13"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {selectedWeek <= WEEKS
                ? `${formatDate(weekRange(start, selectedWeek).start)} – ${formatDate(weekRange(start, selectedWeek).end, true)} · format Pertemuan Pertanggungjawaban Mingguan`
                : "Tinjau seluruh siklus sebelum memulai yang baru."}
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button asChild variant="outline" size="icon-lg" aria-disabled={selectedWeek <= 1}>
              <Link href={`/skor?minggu=${Math.max(1, selectedWeek - 1)}#refleksi`} aria-label="Minggu sebelumnya">
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" size="icon-lg" aria-disabled={selectedWeek >= maxSelectableWeek}>
              <Link href={`/skor?minggu=${Math.min(maxSelectableWeek, selectedWeek + 1)}#refleksi`} aria-label="Minggu berikutnya">
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </div>
        </div>

        {isPreview ? (
          <p role="status" className="rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
            Mode pratinjau: skor sudah bisa dilihat, tetapi formulir refleksi mingguan baru aktif setelah komitmen ditandatangani, cara main dibaca,
            paket dipilih, dan siklus dimulai.
          </p>
        ) : selectedWeek > current ? (
          <p className="text-sm text-muted-foreground">
            Minggu ini belum tiba. Refleksi bisa ditulis mulai {formatDate(weekRange(start, selectedWeek).start, true)}.
          </p>
        ) : (
          <ReviewForm
            key={selectedWeek}
            cycleId={cycle.id}
            week={selectedWeek}
            initial={{
              intentions: decryptOpt(review?.intentions),
              successful_techniques: decryptOpt(review?.successful_techniques),
              encouragement: decryptOpt(review?.encouragement),
            }}
            previousIntentions={decryptOpt(previous?.intentions)}
            toDate={toDate}
            weekScore={displayWeekScore}
            weekCompleted={displayCompleted}
            weekPlanned={displayPlanned}
            submittedAt={review?.submitted_at ?? null}
            timezone={profile.timezone}
          />
        )}
      </section>
    </div>
  );
}
