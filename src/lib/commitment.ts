/** Aturan murni peta visi, kotak hijau, kunci rencana, dan pematangan visi (PRD F14–F16). */
import {
  CHECKIN_TARGET_SECONDS,
  MORNING_END,
  MORNING_START,
  VISION_MATURATION_HOURS,
  WEEKDAY_LABELS,
} from "./constants.ts";

export function isMorningWindow(minutes: number): boolean {
  return minutes >= MORNING_START && minutes < MORNING_END;
}

/** 0 = belum dapat kotak hijau, 1–3 = makin hijau sesuai lama aktif di pagi hari (data lama). */
export function greenLevel(activeSeconds: number): 0 | 1 | 2 | 3 {
  if (activeSeconds < CHECKIN_TARGET_SECONDS) return 0;
  if (activeSeconds < CHECKIN_TARGET_SECONDS * 2) return 1;
  if (activeSeconds < CHECKIN_TARGET_SECONDS * 3) return 2;
  return 3;
}

/**
 * Tingkat warna kotak hijau saat tombol OK modal harian ditekan:
 * 02.00–09.00 = 3 (hijau banget), 09.00–12.00 = 2 (hijau),
 * 12.00–02.00 hari berikutnya = 1 (hijau muda).
 */
export function pressGreenLevel(minutes: number): 1 | 2 | 3 {
  if (minutes >= 120 && minutes < 540) return 3;
  if (minutes >= 540 && minutes < 720) return 2;
  return 1;
}

/** Siklus dianggap sudah dimulai (terkunci) sejak tanggal mulai tiba. */
export function isPlanLocked(startDate: string | null | undefined, today: string): boolean {
  return Boolean(startDate && today >= startDate);
}

/** Admin bisa membuka edit rencana sementara (mis. lewat persetujuan tiket). */
export function isPlanEditGrantActive(planEditUntil: string | null | undefined, nowMs: number = Date.now()): boolean {
  if (!planEditUntil) return false;
  const until = new Date(planEditUntil).getTime();
  return Number.isFinite(until) && until > nowMs;
}

export function isPlanEditable(
  startDate: string | null | undefined,
  today: string,
  planEditUntil?: string | null,
  nowMs: number = Date.now(),
): boolean {
  return !isPlanLocked(startDate, today) || isPlanEditGrantActive(planEditUntil, nowMs);
}

/** Label batas waktu taktik untuk tabel target: "Setiap Hari", "Setiap Minggu", "Setiap Hari Sabtu", dst. */
export function tacticScheduleLabel(t: {
  schedule_type: "daily" | "weekdays" | "due_week";
  weekdays: number[] | null;
  due_week: number | null;
}): string {
  if (t.schedule_type === "daily") return "Setiap Hari";
  if (t.schedule_type === "weekdays") {
    const days = [...new Set(t.weekdays ?? [])].filter((d) => d >= 1 && d <= 7).sort((a, b) => a - b);
    if (!days.length) return "Hari tertentu";
    if (days.length === 7) return "Setiap Hari";
    if (days.length === 1) {
      const day = days[0];
      return day === 7 ? "Setiap Minggu" : `Setiap Hari ${WEEKDAY_LABELS[day - 1]}`;
    }
    return `Setiap ${days.map((d) => WEEKDAY_LABELS[d - 1]).join(", ")}`;
  }
  return t.due_week ? `Selesai minggu ke-${t.due_week}` : "Minggu tenggat";
}

export type MaturationStatus = { ready: boolean; remainingMs: number; readyAt: Date | null };

/** Visi bisa dikunci setelah masa pematangan (minimal 48 jam) sejak visi mulai ditulis. */
export function maturationStatus(startedAt: string | Date | null | undefined, now: Date = new Date()): MaturationStatus {
  if (!startedAt) return { ready: false, remainingMs: VISION_MATURATION_HOURS * 3_600_000, readyAt: null };
  const started = startedAt instanceof Date ? startedAt : new Date(startedAt);
  const readyAt = new Date(started.getTime() + VISION_MATURATION_HOURS * 3_600_000);
  const remainingMs = Math.max(0, readyAt.getTime() - now.getTime());
  return { ready: remainingMs === 0, remainingMs, readyAt };
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days} hari ${hours % 24} jam`;
  }
  if (hours > 0) return `${hours} jam ${minutes} menit`;
  return `${minutes} menit`;
}

/** Parse kolom `time` Postgres ("HH:MM" atau "HH:MM:SS") menjadi menit-dalam-hari. */
export function parseStartMinutes(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
}

/**
 * Urutan taktik hari ini untuk dashboard (PRD F16.3):
 * 1) jam penyelesaian yang dipelajari, 2) jam mulai taktik,
 * 3) prioritas target, 4) urutan taktik di target.
 */
export function tacticSortKey(input: {
  usual: number | null;
  startTime: string | null | undefined;
  goalOrder: number;
  sortOrder: number;
}): [number, number, number, number] {
  if (input.usual !== null) return [0, input.usual, input.goalOrder, input.sortOrder];
  const start = parseStartMinutes(input.startTime);
  if (start !== null) return [1, start, input.goalOrder, input.sortOrder];
  return [2, 0, input.goalOrder, input.sortOrder];
}

export function compareTacticKeys(a: number[], b: number[]): number {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return a.length - b.length;
}

/**
 * Urutan agenda taktik untuk Hari ini/Dashboard: taktik yang waktu acuannya
 * (jam biasanya atau waktu acuan) sedang atau paling dekat dengan sekarang
 * tampil lebih dulu. Tanpa `now`, diurutkan maju berdasarkan jam acuan.
 * Taktik tanpa waktu acuan tampil setelahnya mengikuti prioritas target.
 */
export function tacticAgendaSortKey(input: {
  usual: number | null;
  startTime: string | null | undefined;
  goalOrder: number;
  sortOrder: number;
  now?: number | null;
}): [number, number, number, number, number] {
  const reference = input.usual ?? parseStartMinutes(input.startTime);
  if (reference === null) return [1, 0, 0, input.goalOrder, input.sortOrder];
  if (input.now === undefined || input.now === null) {
    return [0, reference, 0, input.goalOrder, input.sortOrder];
  }
  const diff = reference - input.now;
  return [0, Math.abs(diff), diff < 0 ? 1 : 0, input.goalOrder, input.sortOrder];
}
