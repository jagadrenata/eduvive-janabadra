/** Helper jam lokal di zona waktu pengguna. Murni (tanpa I/O), aman dipakai di server dan klien. */

const partsFormatter = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string) {
  let f = partsFormatter.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    partsFormatter.set(timeZone, f);
  }
  return f;
}

/** Tanggal (YYYY-MM-DD) dan menit-dalam-hari sebuah waktu, menurut zona waktu tertentu. */
export function localParts(instant: string | number | Date, timeZone: string): { date: string; minutes: number } {
  const parts = Object.fromEntries(formatterFor(timeZone).formatToParts(new Date(instant)).map((p) => [p.type, p.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}

/** Tanggal dan menit lokal saat ini di zona pengguna; dipanggil dari server component agar aturan purity terpisah dari render. */
export function currentLocalParts(timeZone: string): { date: string; minutes: number } {
  return localParts(Date.now(), timeZone);
}

/** Waktu UTC (ISO) untuk jam dinding `HH:MM` pada tanggal tertentu di zona waktu pengguna. */
export function zonedToUtcIso(date: string, clock: string, timeZone: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = clock.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const local = localParts(guess, timeZone);
  const [ly, lm, ld] = local.date.split("-").map(Number);
  const offset = Date.UTC(ly, lm - 1, ld) + local.minutes * 60_000 - guess;
  return new Date(guess - offset).toISOString();
}

/** 370 -> "06.10" (format jam Indonesia). */
export function formatClock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}.${String(m % 60).padStart(2, "0")}`;
}

/** 370 -> "06:10" untuk <input type="time">. */
export function toTimeInput(minutes: number): string {
  return formatClock(minutes).replace(".", ":");
}

/** "06:10" -> 370, atau null bila tidak valid. */
export function parseClock(value: string): number | null {
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(value.trim());
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  return h < 24 && m < 60 ? h * 60 + m : null;
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}
