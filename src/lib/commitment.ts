/** Aturan murni komitmen taruhan, kotak hijau, dan pematangan visi (PRD F14–F16). */
import { CHECKIN_TARGET_SECONDS, MORNING_END, MORNING_START, STAKE_WEEKS, VISION_MATURATION_HOURS } from "./constants.ts";

export function isMorningWindow(minutes: number): boolean {
  return minutes >= MORNING_START && minutes < MORNING_END;
}

/** 0 = belum dapat kotak hijau, 1–3 = makin hijau sesuai lama aktif di pagi hari. */
export function greenLevel(activeSeconds: number): 0 | 1 | 2 | 3 {
  if (activeSeconds < CHECKIN_TARGET_SECONDS) return 0;
  if (activeSeconds < CHECKIN_TARGET_SECONDS * 2) return 1;
  if (activeSeconds < CHECKIN_TARGET_SECONDS * 3) return 2;
  return 3;
}

/** Nilai satu minggu dari taruhan: dibagi rata ke 12 minggu, sisa rupiah masuk minggu awal. */
export function stakeWeeklyAmount(total: number, week: number): number {
  if (!Number.isInteger(total) || total <= 0 || week < 1 || week > STAKE_WEEKS) return 0;
  return Math.floor(total / STAKE_WEEKS) + (week <= total % STAKE_WEEKS ? 1 : 0);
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

/** Penarikan hanya Minggu setelah 08.00 waktu pengguna; maintenance Minggu 05.00–08.00. */
export function withdrawalWindow(isoWeekday: number, minutes: number): { allowed: boolean; reason: string | null } {
  if (isoWeekday !== 7) return { allowed: false, reason: "Penarikan hanya bisa dilakukan hari Minggu setelah pukul 08.00." };
  if (minutes >= MORNING_START && minutes < MORNING_START + 180) {
    return { allowed: false, reason: "Server maintenance Minggu 05.00–08.00. Coba lagi setelah pukul 08.00." };
  }
  if (minutes < MORNING_START + 180) return { allowed: false, reason: "Penarikan hanya bisa dilakukan hari Minggu setelah pukul 08.00." };
  return { allowed: true, reason: null };
}

/**
 * Maintenance Minggu 05.00–08.00 waktu pengguna (PRD F15.7): setoran dan
 * penarikan ditolak di server, sedangkan eksekusi taktik tetap berjalan.
 */
export function depositWindow(isoWeekday: number, minutes: number): { allowed: boolean; reason: string | null } {
  if (isoWeekday === 7 && minutes >= MORNING_START && minutes < MORNING_START + 180) {
    return { allowed: false, reason: "Server maintenance Minggu 05.00–08.00. Setoran dan penarikan ditunda sampai pukul 08.00." };
  }
  return { allowed: true, reason: null };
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

export function compareTacticKeys(a: [number, number, number, number], b: [number, number, number, number]): number {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}
