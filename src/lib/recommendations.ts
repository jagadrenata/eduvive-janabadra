import "server-only";
import { buildInsights, usualTimes, type InsightLog } from "@/lib/insights";
import { loadVisionViews, type Cycle, type LogWithNote, type Plan, type Supabase } from "@/lib/data";
import { allWeekScores, streak } from "@/lib/progress";
import { addDays } from "@/lib/schedule";
import { localParts, zonedToUtcIso } from "@/lib/time";

/** Siapkan data kebiasaan pengguna lalu jalankan aturan rekomendasi. */
export async function loadRecommendations({ supabase, cycle, plan, logs, timezone, today }: {
  supabase: Supabase;
  cycle: Cycle & { start_date: string };
  plan: Plan;
  logs: LogWithNote[];
  timezone: string;
  today: string;
}) {
  const now = localParts(Date.now(), timezone).minutes;
  const since = addDays(today, -28);
  const views = await loadVisionViews(supabase, cycle.id, zonedToUtcIso(since, "00:00", timezone));
  const insightLogs: InsightLog[] = logs.map((l) => ({ ...l, minutes: l.completed_at ? localParts(l.completed_at, timezone).minutes : null }));
  const start = cycle.start_date;

  const insights = buildInsights({
    today,
    now,
    startDate: start,
    tactics: plan.tactics,
    logs: insightLogs,
    visionViews: views.map((v) => localParts(v, timezone)),
    visionFrequency: cycle.vision_review_frequency,
    scores: allWeekScores(plan.tactics, logs, start, today),
    streak: today >= start ? streak(plan.tactics, logs, start, today) : 0,
  });
  return { insights, usual: usualTimes(insightLogs, today), now };
}
