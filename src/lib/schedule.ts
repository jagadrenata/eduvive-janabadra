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
  period_start_week?: number | null;
  period_end_week?: number | null;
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

/** Batas pemilihan hari mulai minggu pertama: hari ini sampai 7 hari ke depan. */
export const START_DATE_WINDOW_DAYS = 7;

export function startDateRange(today: string): { min: string; max: string } {
  return { min: today, max: addDays(today, START_DATE_WINDOW_DAYS) };
}

export function isValidStartDate(startDate: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) return false;
  const { min, max } = startDateRange(today);
  return startDate >= min && startDate <= max;
}

/** Saran hari mulai: Jumat, Sabtu, atau Minggu terdekat (hari libur/relaksasi). */
export function recommendedStartDate(today: string): string {
  const day = isoWeekday(today);
  if (day >= 5) return today;
  return addDays(today, 5 - day);
}

/** Hari refleksi mingguan mengikuti hari mulai minggu pertama siklus. */
export function reflectionWeekday(startDate: string): number {
  return isoWeekday(startDate);
}

export function daysUntilReflection(startDate: string, date: string): number {
  return (reflectionWeekday(startDate) - isoWeekday(date) + 7) % 7;
}

/** Tanggal awal minggu ke-n; minggu 1 dimulai pada hari yang dipilih pengguna. */
export function weekStartDate(startDate: string, date: string): string {
  const week = Math.max(1, cycleWeek(startDate, date));
  return addDays(startDate, (week - 1) * 7);
}

/** Sisa hari menuju akhir minggu berjalan (0 pada hari terakhir minggu). */
export function daysLeftInWeek(startDate: string, date: string): number {
  const week = cycleWeek(startDate, date);
  const start = addDays(startDate, (Math.max(1, week) - 1) * 7);
  return Math.max(0, 6 - diffDays(start, date));
}

/** Awal minggu berikutnya; dipakai untuk menjadwalkan perubahan taktik. */
export function nextWeekStart(startDate: string, date: string): string {
  const week = cycleWeek(startDate, date);
  if (week < 1) return startDate;
  return addDays(weekStartDate(startDate, date), 7);
}

/**
 * Minggu yang sebaiknya direfleksikan sekarang. Refleksi jatuh pada hari yang
 * sama dengan hari mulai minggu pertama setiap minggu.
 */
export function pendingReviewWeek(startDate: string, date: string): number | null {
  const week = cycleWeek(startDate, date);
  if (week < 1 || week > WEEKS + 1) return null;
  const until = daysUntilReflection(startDate, date);
  if (until === 0) return week <= 1 ? null : Math.min(week - 1, WEEKS);
  if (week <= WEEKS && until <= 3) return week;
  if (week >= 2) return Math.min(week - 1, WEEKS);
  return null;
}

export function shouldShowReviewReminder(startDate: string, date: string): boolean {
  return pendingReviewWeek(startDate, date) !== null && daysUntilReflection(startDate, date) <= 3;
}

/** Minggu ke-n siklus (bisa < 1 sebelum mulai, atau > 12 sesudahnya). */
export function cycleWeek(startDate: string, date: string): number {
  return Math.floor(diffDays(startDate, date) / 7) + 1;
}

/**
 * Tanggal yang masih boleh diisi: minggu berjalan, plus minggu lalu pada hari
 * pertama siklus (hari refleksi mingguan) sebagai masa tenggang (PRD F7.5).
 */
export function editableDates(startDate: string, today: string): string[] {
  if (today < startDate) return [];
  const current = cycleWeek(startDate, today);
  const currentWeekStart = addDays(startDate, (Math.max(1, current) - 1) * 7);
  const grace = current >= 1 && isoWeekday(today) === isoWeekday(startDate) ? addDays(currentWeekStart, -7) : currentWeekStart;
  const from = grace < startDate ? startDate : grace;
  const dates: string[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) dates.push(d);
  return dates;
}

/** Admin bisa membuka edit progres historis sementara lewat tiket (tanpa membaca isi progres). */
export function isProgressEditGrantActive(progressEditUntil: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (!progressEditUntil) return false;
  const until = new Date(progressEditUntil).getTime();
  return Number.isFinite(until) && until > nowMs;
}

/**
 * Tanggal progres yang boleh diisi/diubah. Normalnya hanya minggu berjalan
 * (plus tenggang hari refleksi). Saat admin membuka kunci sementara lewat tiket,
 * seluruh tanggal siklus sampai hari ini boleh diubah tanpa melihat detail progres.
 */
export function progressEditableDates(
  startDate: string | null | undefined,
  today: string,
  progressEditUntil?: string | null,
  nowMs: number = Date.now(),
): string[] {
  if (!startDate || today < startDate) return [];
  if (!isProgressEditGrantActive(progressEditUntil, nowMs)) return editableDates(startDate, today);
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  const end = today < cycleEnd ? today : cycleEnd;
  const dates: string[] = [];
  for (let d = startDate; d <= end; d = addDays(d, 1)) dates.push(d);
  return dates;
}

export function weekRange(startDate: string, week: number): { start: string; end: string; dates: string[] } {
  const start = addDays(startDate, (week - 1) * 7);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  return { start, end: dates[6], dates };
}

export const DEFAULT_PERIOD_START_WEEK = 1;
export const DEFAULT_PERIOD_END_WEEK = WEEKS;

export function isValidPeriodWeeks(startWeek: number, endWeek: number): boolean {
  return (
    Number.isInteger(startWeek) &&
    Number.isInteger(endWeek) &&
    startWeek >= 1 &&
    startWeek <= WEEKS &&
    endWeek >= 1 &&
    endWeek <= WEEKS &&
    startWeek <= endWeek
  );
}

/** Tanggal mulai dan akhir periode berdasarkan nomor minggu dalam siklus. */
export function periodDateRange(
  startDate: string,
  startWeek = DEFAULT_PERIOD_START_WEEK,
  endWeek = DEFAULT_PERIOD_END_WEEK,
): { start: string; end: string } {
  const start = addDays(startDate, (startWeek - 1) * 7);
  const end = addDays(startDate, endWeek * 7 - 1);
  return { start, end };
}

/** Rentang minggu periode taktik; kolom minggu diutamakan, lalu tanggal aktif, lalu satu siklus penuh. */
export function tacticPeriodWeeks(
  t: Partial<Pick<TacticRule, "active_from" | "active_until" | "period_start_week" | "period_end_week">>,
  startDate: string | null | undefined,
): { startWeek: number; endWeek: number } {
  let startWeek = t.period_start_week && t.period_start_week >= 1 && t.period_start_week <= WEEKS ? t.period_start_week : null;
  let endWeek = t.period_end_week && t.period_end_week >= 1 && t.period_end_week <= WEEKS ? t.period_end_week : null;
  if (startDate) {
    if (startWeek === null && t.active_from) startWeek = Math.min(WEEKS, Math.max(1, cycleWeek(startDate, t.active_from)));
    if (endWeek === null && t.active_until) endWeek = Math.min(WEEKS, Math.max(1, cycleWeek(startDate, t.active_until)));
  }
  startWeek ??= DEFAULT_PERIOD_START_WEEK;
  endWeek ??= DEFAULT_PERIOD_END_WEEK;
  if (startWeek > endWeek) return { startWeek: endWeek, endWeek: startWeek };
  return { startWeek, endWeek };
}

/**
 * Rentang aktif efektif taktik: irisan tanggal aktif (termasuk batas versi)
 * dengan periode minggu pilihan pengguna. Bila tanggal aktif belum terisi,
 * periode minggu tetap membatasi jadwal di siklus.
 */
export function tacticEffectiveRange(
  t: Partial<Pick<TacticRule, "active_from" | "active_until" | "period_start_week" | "period_end_week">>,
  startDate?: string | null,
): { from: string | null; to: string | null } {
  let from = t.active_from ?? null;
  let to = t.active_until ?? null;
  const hasPeriod =
    (t.period_start_week != null && t.period_start_week >= 1 && t.period_start_week <= WEEKS) ||
    (t.period_end_week != null && t.period_end_week >= 1 && t.period_end_week <= WEEKS);
  if (startDate && hasPeriod) {
    const { startWeek, endWeek } = tacticPeriodWeeks(t, startDate);
    const range = periodDateRange(startDate, startWeek, endWeek);
    from = from && from > range.start ? from : range.start;
    to = to && to < range.end ? to : range.end;
  }
  return { from, to };
}

export function isActiveOn(t: TacticRule, date: string, startDate?: string | null): boolean {
  const { from, to } = tacticEffectiveRange(t, startDate);
  if (from && date < from) return false;
  if (to && date > to) return false;
  return true;
}

/** Taktik harian/hari tertentu yang terjadwal tepat di tanggal ini. */
export function isRecurringOn(t: TacticRule, date: string, startDate?: string | null): boolean {
  if (!isActiveOn(t, date, startDate)) return false;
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
      if (!isRecurringOn(t, date, startDate)) continue;
      planned += 1;
      if (findLog(index, t.id, date)?.done) completed += 1;
    }
  }

  const weekFinished = !upTo || upTo >= end;
  for (const t of tactics) {
    if (t.schedule_type !== "due_week" || t.due_week !== week) continue;
    if (!isActiveOn(t, end, startDate) && !isActiveOn(t, dates[0], startDate)) continue;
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
    if (isRecurringOn(t, date, startDate)) return true;
    if (t.schedule_type !== "due_week" || !isActiveOn(t, date, startDate) || t.due_week === null) return false;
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

/** Rata-rata item terjadwal per minggu di seluruh 12 minggu, memperhitungkan periode taktik. */
export function averageWeeklyLoad(
  tactics: (Pick<TacticRule, "schedule_type" | "weekdays"> & {
    active_from?: string | null;
    active_until?: string | null;
    period_start_week?: number | null;
    period_end_week?: number | null;
  })[],
): number {
  const total = tactics.reduce((sum, t) => {
    if (t.schedule_type === "due_week") return sum;
    const fallbackStart = t.period_start_week ?? DEFAULT_PERIOD_START_WEEK;
    const fallbackEnd = t.period_end_week ?? DEFAULT_PERIOD_END_WEEK;
    const startWeek = t.period_start_week && t.active_from ? Math.max(t.period_start_week, 1) : fallbackStart;
    const endWeek = t.period_end_week && t.active_until ? Math.min(t.period_end_week, WEEKS) : fallbackEnd;
    const weeks = Math.max(0, endWeek - startWeek + 1);
    const perWeek = t.schedule_type === "daily" ? 7 : t.weekdays?.length ?? 0;
    return sum + weeks * perWeek;
  }, 0);
  return Math.round((total / WEEKS) * 10) / 10;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export function formatDate(date: string, withYear = false): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ""}`;
}


/**
 * Jumlah kemunculan terjadwal satu taktik dalam siklus 12 minggu.
 * Bila fromDate diberikan, hanya kemunculan sejak tanggal itu yang dihitung
 * (dipakai untuk sisa kemunculan yang masih bisa menghasilkan base coin).
 */
export function tacticScheduledOccurrences(t: TacticRule, startDate: string, fromDate?: string): number {
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  if (t.schedule_type === "due_week") {
    if (t.due_week === null || t.due_week < 1 || t.due_week > WEEKS) return 0;
    const weekStart = addDays(startDate, (t.due_week - 1) * 7);
    const weekEnd = addDays(weekStart, 6);
    const overlaps =
      (!t.active_from || t.active_from <= weekEnd) &&
      (!t.active_until || t.active_until >= weekStart) &&
      (!fromDate || weekEnd >= fromDate);
    return overlaps ? 1 : 0;
  }

  const cycleStart = startDate;
  const lowerBound = fromDate && fromDate > cycleStart ? fromDate : cycleStart;
  const range = tacticEffectiveRange(t, startDate);
  const rangeFrom = range.from ?? cycleStart;
  const rangeTo = range.to ?? cycleEnd;
  const from = rangeFrom > lowerBound ? rangeFrom : lowerBound;
  const to = rangeTo < cycleEnd ? rangeTo : cycleEnd;
  if (from > to) return 0;
  if (t.schedule_type === "daily") return diffDays(from, to) + 1;

  const days = new Set(t.weekdays ?? []);
  if (!days.size) return 0;
  let count = 0;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    if (days.has(isoWeekday(date))) count += 1;
  }
  return count;
}

/** Total kemunculan seluruh taktik terjadwal dalam satu siklus 12 minggu. */
export function totalScheduledOccurrences(tactics: TacticRule[], startDate: string, fromDate?: string): number {
  return tactics.reduce((sum, t) => sum + tacticScheduledOccurrences(t, startDate, fromDate), 0);
}

/** Apakah taktik terjadwal pada tanggal tertentu dalam siklus. */
export function isTacticScheduledOn(
  t: Pick<TacticRule, "schedule_type" | "weekdays" | "due_week"> &
    Partial<Pick<TacticRule, "active_from" | "active_until" | "period_start_week" | "period_end_week">>,
  startDate: string,
  date: string,
): boolean {
  if (t.schedule_type === "daily" || t.schedule_type === "weekdays") {
    const { from, to } = tacticEffectiveRange(t, startDate);
    if (from && date < from) return false;
    if (to && date > to) return false;
    if (t.schedule_type === "daily") return true;
    return (t.weekdays ?? []).includes(isoWeekday(date));
  }
  if (t.schedule_type === "due_week" && t.due_week !== null) {
    const weekStart = addDays(startDate, (t.due_week - 1) * 7);
    return date >= weekStart && date <= addDays(weekStart, 6);
  }
  return false;
}

export function tacticRewardKey(tacticId: string, scheduleType: ScheduleType, date?: string): string {
  return scheduleType === "due_week" ? `tactic_reward:due:${tacticId}` : `tactic_reward:${tacticId}:${date ?? ""}`;
}

/**
 * Sisa kemunculan terjadwal mulai fromDate sampai akhir siklus yang belum
 * menghasilkan base coin. Kunci reward lampau (sebelum fromDate) diabaikan
 * agar tidak mengurangi sisa kemunculan di depan; perhitungan ini sejalan
 * dengan SQL public.cycle_remaining_tactic_occurrences.
 */
export function remainingScheduledOccurrences(
  tactics: TacticRule[],
  startDate: string,
  fromDate: string,
  rewardedKeys: Iterable<string> = [],
): number {
  const rewarded = new Set(rewardedKeys);
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  const lowerBound = fromDate > startDate ? fromDate : startDate;
  if (lowerBound > cycleEnd) return 0;

  let remaining = 0;
  for (const tactic of tactics) {
    if (tactic.schedule_type === "due_week") {
      if (tactic.due_week === null || tactic.due_week < 1 || tactic.due_week > WEEKS) continue;
      const weekStart = addDays(startDate, (tactic.due_week - 1) * 7);
      const weekEnd = addDays(weekStart, 6);
      if (weekEnd < lowerBound) continue;
      if (tactic.active_from && tactic.active_from > weekEnd) continue;
      if (tactic.active_until && tactic.active_until < weekStart) continue;
      if (!rewarded.has(tacticRewardKey(tactic.id, "due_week"))) remaining += 1;
      continue;
    }

    const range = tacticEffectiveRange(tactic, startDate);
    const rangeFrom = range.from ?? startDate;
    const rangeTo = range.to ?? cycleEnd;
    const from = rangeFrom > lowerBound ? rangeFrom : lowerBound;
    const to = rangeTo < cycleEnd ? rangeTo : cycleEnd;
    if (from > to) continue;
    if (tactic.schedule_type === "daily") {
      for (let date = from; date <= to; date = addDays(date, 1)) {
        if (!rewarded.has(tacticRewardKey(tactic.id, "daily", date))) remaining += 1;
      }
      continue;
    }

    const days = new Set(tactic.weekdays ?? []);
    if (!days.size) continue;
    for (let date = from; date <= to; date = addDays(date, 1)) {
      if (!days.has(isoWeekday(date))) continue;
      if (!rewarded.has(tacticRewardKey(tactic.id, "weekdays", date))) remaining += 1;
    }
  }
  return remaining;
}
