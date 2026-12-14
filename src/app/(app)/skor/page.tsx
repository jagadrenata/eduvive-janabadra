import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader, ScoreBadge } from "@/components/common";
import { WeekChart } from "@/components/week-chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { allWeekScores, average } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, weekRange } from "@/lib/schedule";

export const metadata: Metadata = { title: "Skor" };

export default async function ScorePage() {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const week = cycleWeek(cycle.start_date, today);

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, cycle.start_date, today);
  const { data: reviews } = await supabase.from("weekly_reviews").select("week_no, submitted_at").eq("cycle_id", cycle.id);
  const reviewed = new Set((reviews ?? []).filter((r) => r.submitted_at).map((r) => r.week_no));
  const avg = average(scores.filter((s) => s.week < week));

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Skor eksekusi"
        description={`Skor = taktik selesai ÷ taktik terjadwal × 100. Target buku: 85% setiap minggu.${avg !== null ? ` Rata-rata minggu yang sudah selesai: ${avg}%.` : ""}`}
      />
      <section className="rounded-xl border bg-card p-4 sm:p-5">
        <WeekChart scores={scores} currentWeek={week} />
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
              const reached = s.week <= week;
              return (
                <TableRow key={s.week} aria-current={s.week === week ? "true" : undefined} className={s.week === week ? "bg-primary/5" : undefined}>
                  <TableCell className="font-medium tabular">{s.week}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatDate(range.start)} – {formatDate(range.end)}
                  </TableCell>
                  <TableCell className="text-right tabular">{reached ? s.planned : "–"}</TableCell>
                  <TableCell className="text-right tabular">{reached ? s.completed : "–"}</TableCell>
                  <TableCell>{reached ? <ScoreBadge score={s.score} /> : <span className="text-muted-foreground">–</span>}</TableCell>
                  <TableCell>
                    {reached ? (
                      <Link href={`/refleksi/${s.week}`} className="text-sm text-primary underline-offset-4 hover:underline">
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
  );
}
