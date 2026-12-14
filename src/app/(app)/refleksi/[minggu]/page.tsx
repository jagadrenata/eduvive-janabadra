import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { PageHeader, ScoreBadge } from "@/components/common";
import { Button } from "@/components/ui/button";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { allWeekScores, average } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, weekRange, WEEKS } from "@/lib/schedule";
import { ReviewForm } from "./review-form";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Refleksi mingguan" };

export default async function ReflectionPage({ params }: PageProps<"/refleksi/[minggu]">) {
  const { minggu } = await params;
  const week = Number(minggu);
  const cycle = await requireActiveCycle();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const current = cycleWeek(cycle.start_date, today);
  if (!Number.isInteger(week) || week < 1 || week > WEEKS + 1) notFound();

  const { supabase } = await requireUser();
  if (week > current) {
    return (
      <div className="grid gap-6">
        <PageHeader title={`Refleksi minggu ${week}`} />
        <p className="text-sm text-muted-foreground">Minggu ini belum tiba. Refleksi bisa ditulis mulai {formatDate(weekRange(cycle.start_date, week).start, true)}.</p>
      </div>
    );
  }

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, cycle.start_date, today);
  const score = week <= WEEKS ? scores[week - 1] : null;
  const toDate = average(scores.filter((s) => s.week <= Math.min(week, WEEKS)));

  const { data: rows } = await supabase
    .from("weekly_reviews")
    .select("week_no, score, intentions, successful_techniques, encouragement, submitted_at")
    .eq("cycle_id", cycle.id)
    .in("week_no", [week, week - 1]);
  const review = rows?.find((r) => r.week_no === week);
  const previous = rows?.find((r) => r.week_no === week - 1);

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader
        title={week <= WEEKS ? `Refleksi minggu ${week}` : "Refleksi minggu ke-13"}
        description={
          week <= WEEKS ? `${formatDate(weekRange(cycle.start_date, week).start)} – ${formatDate(weekRange(cycle.start_date, week).end, true)} · format Pertemuan Pertanggungjawaban Mingguan` : "Tinjau seluruh siklus sebelum memulai yang baru."
        }
      >
        <div className="flex gap-1">
          <Button asChild variant="outline" size="icon" aria-disabled={week <= 1}>
            <Link href={`/refleksi/${Math.max(1, week - 1)}`} aria-label="Minggu sebelumnya">
              <ChevronLeft aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="outline" size="icon">
            <Link href={`/refleksi/${Math.min(current, WEEKS + 1, week + 1)}`} aria-label="Minggu berikutnya">
              <ChevronRight aria-hidden />
            </Link>
          </Button>
        </div>
      </PageHeader>

      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="laporan">
        <h2 id="laporan" className="font-semibold">
          1. Laporan individual
        </h2>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <dt className="text-xs text-muted-foreground">Skor eksekusi minggu ini{week === current ? " (sampai hari ini)" : ""}</dt>
            <dd>
              <ScoreBadge score={review?.submitted_at && review.score !== null ? review.score : (score?.score ?? null)} className="text-sm" />
              {score ? <span className="ml-2 text-xs text-muted-foreground tabular">{score.completed} dari {score.planned} item</span> : null}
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
        {review?.submitted_at ? <p className="text-xs text-muted-foreground">Terakhir disimpan {new Date(review.submitted_at).toLocaleString("id-ID", { timeZone: profile.timezone })}.</p> : null}
      </section>

      <ReviewForm
        week={week}
        initial={{
          intentions: decryptOpt(review?.intentions),
          successful_techniques: decryptOpt(review?.successful_techniques),
          encouragement: decryptOpt(review?.encouragement),
        }}
      />
    </div>
  );
}
