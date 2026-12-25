import { decryptOpt } from "@/lib/crypto";
import { getActiveCycle, getProfile, requireUser } from "@/lib/data";
import { addDays, isoWeekday, todayIn, WEEKS } from "@/lib/schedule";
import { zonedToUtcIso } from "@/lib/time";

export const instant = false;

type IcsEvent = {
  uid: string;
  summary: string;
  description?: string;
  location?: string;
  allDay: boolean;
  date?: string;
  startUtc?: string;
  endUtc?: string;
};

type MeetingRow = {
  id: string;
  group_id: string;
  day_of_week: number;
  start_time: string;
  duration_minutes: number;
  timezone: string | null;
  meet_link: string | null;
  note: string | null;
  active: boolean;
};

function compactDate(date: string) {
  return date.replaceAll("-", "");
}

function compactUtc(iso: string) {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeText(value: string) {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll(";", "\\;")
    .replaceAll(",", "\\,")
    .replace(/\r?\n/g, "\\n");
}

/** Lipat baris panjang maksimal ~75 karakter sesuai RFC 5545. */
function foldLine(line: string) {
  if (line.length <= 73) return line;
  const parts: string[] = [];
  let rest = line;
  parts.push(rest.slice(0, 73));
  rest = rest.slice(73);
  while (rest.length > 72) {
    parts.push(` ${rest.slice(0, 72)}`);
    rest = rest.slice(72);
  }
  if (rest.length) parts.push(` ${rest}`);
  return parts.join("\r\n");
}

function eventLines(event: IcsEvent, dtstamp: string) {
  const lines = [
    "BEGIN:VEVENT",
    `UID:${event.uid}`,
    `DTSTAMP:${dtstamp}`,
  ];
  if (event.allDay && event.date) {
    lines.push(`DTSTART;VALUE=DATE:${compactDate(event.date)}`);
    lines.push(`DTEND;VALUE=DATE:${compactDate(addDays(event.date, 1))}`);
  } else if (event.startUtc && event.endUtc) {
    lines.push(`DTSTART:${compactUtc(event.startUtc)}`);
    lines.push(`DTEND:${compactUtc(event.endUtc)}`);
  }
  lines.push(`SUMMARY:${escapeText(event.summary)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeText(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeText(event.location)}`);
  lines.push("END:VEVENT");
  return lines.map(foldLine);
}

export async function GET() {
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const nowIso = new Date().toISOString();
  const events: IcsEvent[] = [];

  const cycle = await getActiveCycle();
  if (cycle) {
    // Refleksi mingguan jatuh pada hari yang sama dengan hari mulai, di awal minggu berikutnya.
    for (let week = 1; week <= WEEKS; week += 1) {
      const date = addDays(cycle.start_date, week * 7);
      if (date < today) continue;
      events.push({
        uid: `refleksi-${cycle.id}-${week}@eduvive`,
        allDay: true,
        date,
        summary: `Refleksi mingguan — Minggu ${week}`,
        description:
          "Laporan individual (PPM), niat untuk minggu depan, teknik yang sukses, dan penyemangat. Buka /skor untuk mengisi refleksi.",
      });
    }
  }

  const { data: meetingData } = await supabase
    .from("ppm_meetings")
    .select("id, group_id, day_of_week, start_time, duration_minutes, timezone, meet_link, note, active")
    .eq("active", true)
    .order("day_of_week")
    .order("start_time");
  const meetings = (meetingData ?? []) as MeetingRow[];
  const groupIds = Array.from(new Set(meetings.map((m) => m.group_id)));
  const groupNames = new Map<string, string>();
  if (groupIds.length) {
    const { data: groups } = await supabase.from("ppm_groups").select("id, name").in("id", groupIds);
    for (const group of (groups ?? []) as { id: string; name: string | null }[]) {
      groupNames.set(group.id, decryptOpt(group.name));
    }
  }

  const nowMs = Date.now();
  for (const m of meetings) {
    const tz = m.timezone || profile.timezone;
    const localToday = todayIn(tz);
    const clock = m.start_time.slice(0, 5);
    let firstDate = addDays(localToday, (m.day_of_week - isoWeekday(localToday) + 7) % 7);
    if (new Date(zonedToUtcIso(firstDate, clock, tz)).getTime() < nowMs) {
      firstDate = addDays(firstDate, 7);
    }
    const groupName = groupNames.get(m.group_id);
    const link = decryptOpt(m.meet_link);
    const note = decryptOpt(m.note);
    for (let i = 0; i < 12; i += 1) {
      const date = addDays(firstDate, i * 7);
      const startIso = zonedToUtcIso(date, clock, tz);
      const endIso = new Date(new Date(startIso).getTime() + m.duration_minutes * 60_000).toISOString();
      events.push({
        uid: `ppm-${m.id}-${date}@eduvive`,
        allDay: false,
        startUtc: startIso,
        endUtc: endIso,
        summary: `PPM ${groupName ? `— ${groupName}` : "Partner"}`,
        description: `${note ? `${note}\n` : ""}Pertemuan Pertanggungjawaban Mingguan · ${m.duration_minutes} menit · zona ${tz}`,
        location: link || undefined,
      });
    }
  }

  // Jendela penukaran EV Coin: setiap Minggu 08.00–24.00 waktu setempat, 12 minggu ke depan.
  const firstSunday = addDays(today, (7 - isoWeekday(today) + 7) % 7);
  for (let i = 0; i < 12; i += 1) {
    const date = addDays(firstSunday, i * 7);
    events.push({
      uid: `evcoin-${date}@eduvive`,
      allDay: true,
      date,
      summary: "Jendela penukaran EV Coin",
      description:
        "Penukaran EV Coin menjadi rupiah hanya bisa diminta hari Minggu pukul 08.00–24.00 waktu setempat. Kurs 1 EV Coin = Rp1. Buka /dompet.",
    });
  }

  const dtstamp = compactUtc(nowIso);
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Eduvive//Jadwal 12 Minggu//ID",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Eduvive — Jadwal 12 Minggu",
    ...events.flatMap((event) => eventLines(event, dtstamp)),
    "END:VCALENDAR",
  ].join("\r\n");

  return new Response(`${body}\r\n`, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="eduvive-kalender-${today}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
