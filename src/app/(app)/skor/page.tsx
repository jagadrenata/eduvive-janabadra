import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, NotebookPen, Trophy } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WeekChart } from "@/components/week-chart";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, loadLogs, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { allWeekScores, average } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, weekRange, WEEKS } from "@/lib/schedule";
import { ReviewForm } from "./review-form";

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

        {/* Mobile: kartu per minggu agar tidak perlu menggeser tabel lebar. */}
        <ol className="grid gap-2 sm:hidden" aria-label="Rincian skor per minggu">
          {scores.map((s) => {
            const range = weekRange(start, s.week);
            const reached = s.week <= current;
            return (
              <li
                key={s.week}
                aria-current={s.week === current ? "true" : undefined}
                className="surface grid gap-3 rounded-2xl p-4 data-[current]:border-primary/40"
                data-current={s.week === current ? "" : undefined}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="grid gap-0.5">
                    <p className="text-sm font-semibold">
                      Minggu {s.week}
                      {s.week === current ? <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">Berjalan</span> : null}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(range.start)} – {formatDate(range.end)}
                    </p>
                  </div>
                  {reached ? <ScoreBadge score={s.score} /> : <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">Belum tiba</span>}
                </div>
                {reached ? (
                  <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
                    <p className="text-xs text-muted-foreground tabular">
                      <strong className="font-semibold text-foreground">{s.completed}</strong> dari {s.planned} taktik selesai
                    </p>
                    <Link
                      href={`/skor?minggu=${s.week}#refleksi`}
                      className="inline-flex min-h-10 items-center rounded-lg px-2 text-sm font-semibold text-primary underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none"
                    >
                      {reviewed.has(s.week) ? "Lihat refleksi" : "Tulis refleksi"}
                    </Link>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>

        {/* Tablet & desktop: tabel ringkas. */}
        <div className="surface hidden overflow-hidden rounded-2xl sm:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead scope="col">Minggu</TableHead>
                <TableHead scope="col">Tanggal</TableHead>
                <TableHead scope="col" className="text-right">Terjadwal</TableHead>
                <TableHead scope="col" className="text-right">Selesai</TableHead>
                <TableHead scope="col">Skor</TableHead>
                <TableHead scope="col">Refleksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {scores.map((s) => {
                const range = weekRange(start, s.week);
                const reached = s.week <= current;
                return (
                  <TableRow key={s.week} aria-current={s.week === current ? "true" : undefined} className={s.week === current ? "bg-primary/5 hover:bg-primary/8" : undefined}>
                    <TableCell className="font-semibold tabular">
                      {s.week}
                      {s.week === current ? <span className="ml-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">Berjalan</span> : null}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(range.start)} – {formatDate(range.end)}
                    </TableCell>
                    <TableCell className="text-right tabular">{reached ? s.planned : "–"}</TableCell>
                    <TableCell className="text-right tabular">{reached ? s.completed : "–"}</TableCell>
                    <TableCell>{reached ? <ScoreBadge score={s.score} /> : <span className="text-muted-foreground">–</span>}</TableCell>
                    <TableCell>
                      {reached ? (
                        <Link href={`/skor?minggu=${s.week}#refleksi`} className="text-sm font-medium text-primary underline-offset-4 hover:underline">
                          {reviewed.has(s.week) ? "Lihat" : "Tulis"}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">–</span>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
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
