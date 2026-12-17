import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, NotebookPen } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { WeekChart } from "@/components/week-chart";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { allWeekScores, average } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, weekRange, WEEKS } from "@/lib/schedule";
import { ReviewForm } from "./review-form";

export const instant = false;

export const metadata: Metadata = { title: "Skor dan refleksi" };

export default async function ScorePage({ searchParams }: { searchParams: Promise<{ minggu?: string }> }) {
  const { minggu } = await searchParams;
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const current = cycleWeek(cycle.start_date, today);

  const rawWeek = minggu ? Number(minggu) : Math.min(Math.max(current, 1), WEEKS + 1);
  const selectedWeek = Number.isInteger(rawWeek) && rawWeek >= 1 && rawWeek <= WEEKS + 1 ? rawWeek : Math.min(Math.max(current, 1), WEEKS + 1);

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, cycle.start_date, today);
  const { data: reviews } = await supabase
    .from("weekly_reviews")
    .select("week_no, score, intentions, successful_techniques, encouragement, submitted_at")
    .eq("cycle_id", cycle.id);

  const reviewed = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const avg = average(scores.filter((s) => s.week < current));

  const review = reviews?.find((r) => r.week_no === selectedWeek);
  const previous = reviews?.find((r) => r.week_no === selectedWeek - 1);
  const selectedScore = selectedWeek <= WEEKS ? scores[selectedWeek - 1] : null;
  const toDate = average(scores.filter((s) => s.week <= Math.min(selectedWeek, WEEKS)));
  const maxSelectableWeek = Math.max(1, Math.min(current, WEEKS + 1));

  return (
    <div className="grid gap-10">
      <div className="grid gap-8">
        <PageHeader
          title="Skor eksekusi"
          description={`Skor = taktik selesai ÷ taktik terjadwal × 100. Target buku: 85% setiap minggu.${avg !== null ? ` Rata-rata minggu yang sudah selesai: ${avg}%.` : ""}`}
        />
        <section className="rounded-xl border bg-card p-4 sm:p-5">
          <WeekChart scores={scores} currentWeek={current} />
        </section>
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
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
                const range = weekRange(cycle.start_date, s.week);
                const reached = s.week <= current;
                return (
                  <TableRow key={s.week} aria-current={s.week === current ? "true" : undefined} className={s.week === current ? "bg-primary/5" : undefined}>
                    <TableCell className="font-medium tabular">{s.week}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatDate(range.start)} – {formatDate(range.end)}
                    </TableCell>
                    <TableCell className="text-right tabular">{reached ? s.planned : "–"}</TableCell>
                    <TableCell className="text-right tabular">{reached ? s.completed : "–"}</TableCell>
                    <TableCell>{reached ? <ScoreBadge score={s.score} /> : <span className="text-muted-foreground">–</span>}</TableCell>
                    <TableCell>
                      {reached ? (
                        <Link href={`/skor?minggu=${s.week}#refleksi`} className="text-sm text-primary underline-offset-4 hover:underline">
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

      <section id="refleksi" className="grid max-w-3xl scroll-mt-6 gap-6 border-t pt-8" aria-labelledby="refleksi-heading">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="grid gap-1">
            <h2 id="refleksi-heading" className="flex items-center gap-2 text-xl font-semibold">
              <NotebookPen className="size-5 text-primary" aria-hidden />
              {selectedWeek <= WEEKS ? `Refleksi mingguan (PPM) — Minggu ${selectedWeek}` : "Refleksi minggu ke-13"}
            </h2>
            <p className="text-sm text-muted-foreground">
              {selectedWeek <= WEEKS
                ? `${formatDate(weekRange(cycle.start_date, selectedWeek).start)} – ${formatDate(weekRange(cycle.start_date, selectedWeek).end, true)} · format Pertemuan Pertanggungjawaban Mingguan`
                : "Tinjau seluruh siklus sebelum memulai yang baru."}
            </p>
          </div>
          <div className="flex gap-1">
            <Button asChild variant="outline" size="icon" aria-disabled={selectedWeek <= 1}>
              <Link href={`/skor?minggu=${Math.max(1, selectedWeek - 1)}#refleksi`} aria-label="Minggu sebelumnya">
                <ChevronLeft aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" size="icon" aria-disabled={selectedWeek >= maxSelectableWeek}>
              <Link href={`/skor?minggu=${Math.min(maxSelectableWeek, selectedWeek + 1)}#refleksi`} aria-label="Minggu berikutnya">
                <ChevronRight aria-hidden />
              </Link>
            </Button>
          </div>
        </div>

        {selectedWeek > current ? (
          <p className="text-sm text-muted-foreground">
            Minggu ini belum tiba. Refleksi bisa ditulis mulai {formatDate(weekRange(cycle.start_date, selectedWeek).start, true)}.
          </p>
        ) : (
          <>
            <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="laporan">
              <h3 id="laporan" className="font-semibold">
                1. Laporan individual
              </h3>
              <dl className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1">
                  <dt className="text-xs text-muted-foreground">Skor eksekusi minggu ini{selectedWeek === current ? " (sampai hari ini)" : ""}</dt>
                  <dd>
                    <ScoreBadge score={review?.submitted_at && review.score !== null ? review.score : (selectedScore?.score ?? null)} className="text-sm" />
                    {selectedScore ? (
                      <span className="ml-2 text-xs text-muted-foreground tabular">
                        {selectedScore.completed} dari {selectedScore.planned} item
                      </span>
                    ) : null}
                  </dd>
                </div>
                <div className="grid gap-1">
                  <dt className="text-xs text-muted-foreground">Hasil 12 minggu sampai saat ini (rata-rata)</dt>
                  <dd>
                    <ScoreBadge score={toDate} className="text-sm" />
                  </dd>
                </div>
              </dl>
              {previous?.intentions ? (
                <p className="rounded-md bg-muted p-3 text-sm">
                  <span className="font-medium">Niatmu minggu lalu:</span> {decryptOpt(previous.intentions)}
                </p>
              ) : null}
              {review?.submitted_at ? (
                <p className="text-xs text-muted-foreground">Terakhir disimpan {new Date(review.submitted_at).toLocaleString("id-ID", { timeZone: profile.timezone })}.</p>
              ) : null}
            </section>

            <ReviewForm
              week={selectedWeek}
              initial={{
                intentions: decryptOpt(review?.intentions),
                successful_techniques: decryptOpt(review?.successful_techniques),
                encouragement: decryptOpt(review?.encouragement),
              }}
            />
          </>
        )}
      </section>
    </div>
  );
}
