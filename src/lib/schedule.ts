/**
 * Aturan jadwal taktik dan skor eksekusi (PRD F5, F7, F8).
 * Semua tanggal berupa string lokal "YYYY-MM-DD" di zona waktu pengguna.
 * Logika yang sama ada di SQL: fungsi public.week_score di migrasi.
 */

export type ScheduleType = "daily" | "weekdays" | "due_week";
export type EvidenceType = "check" | "count" | "note";

export type TacticRule = {
  id: string;
  schedule_type: ScheduleType;
  weekdays: number[] | null; // 1 = Senin ... 7 = Minggu
  due_week: number | null; // 1-12
  evidence_type: EvidenceType;
  count_target: number | null;
  active_from: string | null;
  active_until: string | null;
};

export type LogEntry = {
  tactic_id: string;
  log_date: string;
  done: boolean;
  count: number;
};

export const WEEKS = 12;
export const TARGET_SCORE = 85;

const DAY_MS = 86_400_000;

function toUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

export function todayIn(timeZone: string): string {
  // en-CA memformat tanggal sebagai YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function addDays(date: string, days: number): string {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** 1 = Senin ... 7 = Minggu */
export function isoWeekday(date: string): number {
  const day = new Date(toUtc(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function mondayOf(date: string): string {
  return addDays(date, 1 - isoWeekday(date));
}

/** Senin terdekat: hari ini bila hari ini Senin, selain itu Senin depan. */
export function nearestMonday(date: string): string {
  return isoWeekday(date) === 1 ? date : addDays(mondayOf(date), 7);
}

/** Minggu ke-n siklus (bisa < 1 sebelum mulai, atau > 12 sesudahnya). */
export function cycleWeek(startDate: string, date: string): number {
  return Math.floor(diffDays(startDate, date) / 7) + 1;
}

export function weekRange(startDate: string, week: number): { start: string; end: string; dates: string[] } {
  const start = addDays(startDate, (week - 1) * 7);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { start, end: dates[6], dates };
}

export function isActiveOn(t: TacticRule, date: string): boolean {
  if (t.active_from && date < t.active_from) return false;
  if (t.active_until && date > t.active_until) return false;
  return true;
}

/** Taktik harian/hari tertentu yang terjadwal tepat di tanggal ini. */
export function isRecurringOn(t: TacticRule, date: string): boolean {
  if (!isActiveOn(t, date)) return false;
  if (t.schedule_type === "daily") return true;
  if (t.schedule_type === "weekdays") return (t.weekdays ?? []).includes(isoWeekday(date));
  return false;
}

function logKey(tacticId: string, date: string) {
  return `${tacticId}|${date}`;
}

export function indexLogs(logs: LogEntry[]): Map<string, LogEntry> {
  return new Map(logs.map((l) => [logKey(l.tactic_id, l.log_date), l]));
}

export function findLog(index: Map<string, LogEntry>, tacticId: string, date: string): LogEntry | undefined {
  return index.get(logKey(tacticId, date));
}

/** Tanggal pertama taktik bertenggat diselesaikan (atau null). */
export function dueCompletedOn(t: TacticRule, logs: LogEntry[]): string | null {
  const done = logs.filter((l) => l.tactic_id === t.id && l.done).map((l) => l.log_date).sort();
  return done[0] ?? null;
}

export type WeekScore = { week: number; planned: number; completed: number; score: number | null };

/**
 * Skor eksekusi mingguan = taktik selesai ÷ taktik terjadwal × 100 (PRD F8).
 * Dihitung dari total item, bukan rata-rata persentase harian.
 * Taktik bertenggat dihitung satu kali, di minggu tenggatnya.
 */
export function weekScore(tactics: TacticRule[], logs: LogEntry[], startDate: string, week: number, upTo?: string): WeekScore {
  const { dates, end } = weekRange(startDate, week);
  const index = indexLogs(logs);
  let planned = 0;
  let completed = 0;

  for (const date of dates) {
    if (upTo && date > upTo) break;
    for (const t of tactics) {
      if (!isRecurringOn(t, date)) continue;
      planned += 1;
      if (findLog(index, t.id, date)?.done) completed += 1;
    }
  }

  const weekFinished = !upTo || upTo >= end;
  for (const t of tactics) {
    if (t.schedule_type !== "due_week" || t.due_week !== week) continue;
    if (!isActiveOn(t, end) && !isActiveOn(t, dates[0])) continue;
    const doneOn = dueCompletedOn(t, logs);
    const isDone = doneOn !== null && doneOn <= end;
    // Sebelum minggu berakhir, tenggat yang belum selesai belum dihitung gagal.
    if (!weekFinished && !isDone) continue;
    planned += 1;
    if (isDone) completed += 1;
  }

  return { week, planned, completed, score: planned ? Math.round((completed / planned) * 100) : null };
}

export type ScoreStatus = "baik" | "cukup" | "kurang";

export function scoreStatus(score: number): ScoreStatus {
  if (score >= TARGET_SCORE) return "baik";
  if (score >= 70) return "cukup";
  return "kurang";
}

export const STATUS_LABEL: Record<ScoreStatus, string> = {
  baik: "Sesuai target",
  cukup: "Hampir",
  kurang: "Perlu perbaikan",
};

/** Item yang muncul di checklist pada tanggal tertentu. */
export function itemsForDate<T extends TacticRule>(tactics: T[], logs: LogEntry[], startDate: string, date: string): T[] {
  const week = cycleWeek(startDate, date);
  return tactics.filter((t) => {
    if (isRecurringOn(t, date)) return true;
    if (t.schedule_type !== "due_week" || !isActiveOn(t, date) || t.due_week === null) return false;
    if (week > t.due_week) return false;
    const doneOn = dueCompletedOn(t, logs);
    // Tampilkan sampai diselesaikan; hari penyelesaian tetap terlihat.
    return doneOn === null || doneOn >= date;
  });
}

/** Jumlah item terjadwal per minggu dari rencana (untuk panel beban di wizard). */
export function weeklyLoad(tactics: Pick<TacticRule, "schedule_type" | "weekdays">[]): number {
  return tactics.reduce((sum, t) => {
    if (t.schedule_type === "daily") return sum + 7;
    if (t.schedule_type === "weekdays") return sum + (t.weekdays?.length ?? 0);
    return sum;
  }, 0);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatDate(date: string, withYear = false): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}
