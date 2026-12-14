import {
  TARGET_SCORE,
  WEEKS,
  addDays,
  cycleWeek,
  findLog,
  indexLogs,
  isoWeekday,
  isRecurringOn,
  mondayOf,
  weekScore,
  type LogEntry,
  type TacticRule,
  type WeekScore,
} from "@/lib/schedule";

/** Statistik satu hari untuk taktik berulang (harian / hari tertentu). */
export function dayStats(tactics: TacticRule[], logs: LogEntry[], date: string) {
  const index = indexLogs(logs);
  const due = tactics.filter((t) => isRecurringOn(t, date));
  const done = due.filter((t) => findLog(index, t.id, date)?.done).length;
  return { planned: due.length, done };
}

/** Jumlah hari berturut-turut dengan skor harian ≥ 85%, dihitung mundur dari hari ini. */
export function streak(tactics: TacticRule[], logs: LogEntry[], startDate: string, today: string) {
  let count = 0;
  let date = today;
  const todayStats = dayStats(tactics, logs, today);
  // Hari ini belum selesai: jangan memutus streak bila belum mencapai target.
  if (!todayStats.planned || (todayStats.done / todayStats.planned) * 100 < TARGET_SCORE) date = addDays(today, -1);
  while (date >= startDate) {
    const s = dayStats(tactics, logs, date);
    if (s.planned && (s.done / s.planned) * 100 < TARGET_SCORE) break;
    if (s.planned) count += 1;
    date = addDays(date, -1);
  }
  return count;
}

/** Skor minggu 1–12; minggu berjalan dihitung sampai hari ini, minggu depan bernilai null. */
export function allWeekScores(tactics: TacticRule[], logs: LogEntry[], startDate: string, today: string): WeekScore[] {
  const current = cycleWeek(startDate, today);
  return Array.from({ length: WEEKS }, (_, i) => {
    const week = i + 1;
    if (week > current) return { week, planned: 0, completed: 0, score: null };
    return weekScore(tactics, logs, startDate, week, week === current ? today : undefined);
  });
}

export function average(scores: WeekScore[]) {
  const valid = scores.filter((s) => s.score !== null).map((s) => s.score as number);
  return valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : null;
}

/** Tanggal yang masih boleh diisi: minggu berjalan, plus minggu lalu bila hari ini Senin (PRD F7.5). */
export function editableDates(startDate: string, today: string): string[] {
  const from = isoWeekday(today) === 1 ? addDays(today, -7) : mondayOf(today);
  const dates: string[] = [];
  for (let d = from < startDate ? startDate : from; d <= today; d = addDays(d, 1)) dates.push(d);
  return dates;
}
