/**
 * Rekomendasi berbasis aturan ("AI hardcode"): membaca pola dari data pengguna sendiri
 * (jam penyelesaian, jam membaca visi, skor, hari yang sering terlewat) lalu memilih
 * kalimat saran yang paling relevan. Murni, tanpa I/O, sehingga mudah dites.
 */
import { TARGET_SCORE, addDays, cycleWeek, daysLeftInWeek, isRecurringOn, isoWeekday, itemsForDate, weekStartDate, type LogEntry, type TacticRule, type WeekScore } from "./schedule.ts";
import { formatClock, median } from "./time.ts";

export type InsightTone = "info" | "warning" | "success";
export type Insight = { id: string; tone: InsightTone; title: string; body: string; href?: string; cta?: string; priority: number };

export type InsightLog = LogEntry & { minutes: number | null };
export type InsightTactic = TacticRule & { title: string };

export type InsightInput = {
  today: string;
  /** Menit-dalam-hari sekarang di zona waktu pengguna. */
  now: number;
  startDate: string;
  tactics: InsightTactic[];
  logs: InsightLog[];
  visionViews: { date: string; minutes: number }[];
  visionFrequency: "daily" | "weekly" | null;
  scores: WeekScore[];
  streak: number;
};

const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];
const LOOKBACK_DAYS = 28;
/** Minimal data sebelum sebuah pola dianggap kebiasaan. */
const MIN_SAMPLES = 3;
/** Sebaran maksimal (median deviasi absolut, menit) agar "jam biasa" masih bermakna. */
const MAX_SPREAD = 90;

/** Jam tipikal dari sekumpulan menit: median, bila cukup data dan cukup konsisten. */
export function typicalMinute(minutes: number[]): number | null {
  if (minutes.length < MIN_SAMPLES) return null;
  const mid = median(minutes)!;
  const spread = median(minutes.map((m) => Math.abs(m - mid)))!;
  return spread <= MAX_SPREAD ? Math.round(mid) : null;
}

/** Jam biasa tiap taktik diselesaikan, dari 4 minggu terakhir. */
export function usualTimes(logs: InsightLog[], today: string): Map<string, number> {
  const since = addDays(today, -LOOKBACK_DAYS);
  const byTactic = new Map<string, number[]>();
  for (const l of logs) {
    if (!l.done || l.minutes === null || l.log_date < since || l.log_date > today) continue;
    byTactic.set(l.tactic_id, [...(byTactic.get(l.tactic_id) ?? []), l.minutes]);
  }
  const result = new Map<string, number>();
  for (const [id, minutes] of byTactic) {
    const typical = typicalMinute(minutes);
    if (typical !== null) result.set(id, typical);
  }
  return result;
}

const quote = (title: string) => `“${title.length > 48 ? `${title.slice(0, 45)}…` : title}”`;

export function buildInsights(input: InsightInput): Insight[] {
  const { today, now, startDate, tactics, logs, visionViews, visionFrequency, scores, streak } = input;
  const week = cycleWeek(startDate, today);
  const inCycle = week >= 1 && week <= 12;
  const out: Insight[] = [];
  const since = addDays(today, -LOOKBACK_DAYS);
  const timed = logs.filter((l) => l.done && l.minutes !== null && l.log_date >= since && l.log_date <= today).map((l) => l.minutes as number);

  // --- Taktik hari ini vs jam biasanya -------------------------------------------------
  if (inCycle) {
    const usual = usualTimes(logs, today);
    const doneToday = new Set(logs.filter((l) => l.log_date === today && l.done).map((l) => l.tactic_id));
    const pending = itemsForDate(tactics, logs, startDate, today).filter((t) => !doneToday.has(t.id) && usual.has(t.id));

    const overdue = pending.filter((t) => now >= usual.get(t.id)! + 45).sort((a, b) => usual.get(a.id)! - usual.get(b.id)!);
    if (overdue.length === 1) {
      const t = overdue[0];
      out.push({
        id: "overdue",
        tone: "warning",
        priority: 10,
        title: `${quote(t.title)} biasanya selesai sekitar pukul ${formatClock(usual.get(t.id)!)}`,
        body: `Sekarang pukul ${formatClock(now)} dan belum dicentang. Kerjakan sekarang, atau centang bila sebenarnya sudah selesai.`,
        href: "/hari-ini",
        cta: "Buka checklist",
      });
    } else if (overdue.length > 1) {
      const list = overdue.slice(0, 2).map((t) => `${quote(t.title)} (biasanya ${formatClock(usual.get(t.id)!)})`);
      out.push({
        id: "overdue",
        tone: "warning",
        priority: 10,
        title: `${overdue.length} taktik sudah lewat dari jam biasanya`,
        body: `${list.join(" dan ")}${overdue.length > 2 ? `, dan ${overdue.length - 2} lainnya` : ""}. Sekarang pukul ${formatClock(now)}.`,
        href: "/hari-ini",
        cta: "Buka checklist",
      });
    }

    const upcoming = pending
      .filter((t) => usual.get(t.id)! > now && usual.get(t.id)! <= now + 120)
      .sort((a, b) => usual.get(a.id)! - usual.get(b.id)!)[0];
    if (upcoming) {
      out.push({
        id: "upcoming",
        tone: "info",
        priority: 30,
        title: `Sebentar lagi: ${quote(upcoming.title)}`,
        body: `Biasanya kamu mengerjakannya sekitar pukul ${formatClock(usual.get(upcoming.id)!)}. Siapkan yang dibutuhkan dari sekarang.`,
      });
    }
  }

  // --- Membaca visi ---------------------------------------------------------------------
  const viewedToday = visionViews.some((v) => v.date === today);
  const visionUsual = typicalMinute(visionViews.filter((v) => v.date >= since).map((v) => v.minutes));
  if (visionFrequency === "daily" && !viewedToday) {
    if (visionUsual !== null && now >= visionUsual + 30) {
      out.push({
        id: "vision",
        tone: "warning",
        priority: 20,
        title: "Waktunya membaca visimu",
        body: `Biasanya kamu membaca visi sekitar pukul ${formatClock(visionUsual)}, hari ini belum. Dua menit membaca visi menjaga alasanmu tetap jelas saat semangat turun.`,
        href: "#visi",
        cta: "Ke kartu visi",
      });
    } else if (visionUsual !== null) {
      out.push({
        id: "vision",
        tone: "info",
        priority: 60,
        title: `Jadwal membaca visi sekitar pukul ${formatClock(visionUsual)}`,
        body: "Itu jam kebiasaanmu selama beberapa minggu terakhir. Pertahankan jamnya agar menjadi rutinitas.",
      });
    } else if (now >= 12 * 60) {
      out.push({
        id: "vision",
        tone: "info",
        priority: 40,
        title: "Visimu belum dibuka hari ini",
        body: "Kamu berjanji membaca visi setiap hari. Pilih jam yang tetap, misalnya setelah bangun tidur, supaya mudah diingat.",
        href: "#visi",
        cta: "Ke kartu visi",
      });
    }
  } else if (visionFrequency === "weekly" && daysLeftInWeek(startDate, today) <= 2 && !visionViews.some((v) => v.date >= weekStartDate(startDate, today))) {
    out.push({
      id: "vision",
      tone: "info",
      priority: 40,
      title: "Visimu belum dibaca minggu ini",
      body: "Kamu berjanji membacanya setiap minggu. Bacalah sebelum menulis refleksi mingguan.",
      href: "#visi",
      cta: "Ke kartu visi",
    });
  }

  if (!inCycle) return out.sort((a, b) => a.priority - b.priority);

  // --- Skor minggu lalu -------------------------------------------------------------------
  const last = week >= 2 ? scores[week - 2] : null;
  if (last?.score !== null && last?.score !== undefined) {
    if (last.score >= TARGET_SCORE) {
      out.push({
        id: "last-week",
        tone: "success",
        priority: 35,
        title: `Minggu lalu ${last.score}%, sesuai target`,
        body: "Pertahankan ritmenya. Catat teknik yang berhasil di refleksi mingguan supaya bisa diulang.",
      });
    } else {
      const missing = Math.max(1, Math.ceil((TARGET_SCORE / 100) * last.planned) - last.completed);
      out.push({
        id: "last-week",
        tone: last.score < 70 ? "warning" : "info",
        priority: last.score < 70 ? 15 : 35,
        title: `Minggu lalu ${last.score}%, kurang ${missing} item untuk 85%`,
        body:
          last.score < 70
            ? "Pilih satu taktik yang paling sering terlewat, lalu kecilkan ukurannya atau pindahkan ke jam produktifmu."
            : "Sudah dekat. Menyelesaikan satu atau dua taktik tambahan per minggu biasanya cukup.",
        href: `/skor?minggu=${week - 1}#refleksi`,
        cta: "Refleksi minggu lalu",
      });
    }
  }

  if (streak >= 3) {
    out.push({
      id: "streak",
      tone: "success",
      priority: 40,
      title: `Streak ${streak} hari`,
      body: `${streak} hari berturut-turut dengan skor harian minimal 85%. Jangan putus hari ini.`,
    });
  }

  // --- Hari yang sering terlewat ----------------------------------------------------------
  const perDay = Array.from({ length: 7 }, () => ({ planned: 0, done: 0, days: 0 }));
  const doneSet = new Set(logs.filter((l) => l.done).map((l) => `${l.tactic_id}|${l.log_date}`));
  for (let d = startDate; d < today; d = addDays(d, 1)) {
    const due = tactics.filter((t) => isRecurringOn(t, d, startDate));
    if (!due.length) continue;
    const slot = perDay[isoWeekday(d) - 1];
    slot.days += 1;
    slot.planned += due.length;
    slot.done += due.filter((t) => doneSet.has(`${t.id}|${d}`)).length;
  }
  const rated = perDay.map((s, i) => ({ day: i, rate: s.planned ? (s.done / s.planned) * 100 : null, days: s.days })).filter((s) => s.rate !== null && s.days >= 2);
  if (rated.length >= 4) {
    const worst = rated.reduce((a, b) => ((b.rate as number) < (a.rate as number) ? b : a));
    const others = rated.filter((s) => s.day !== worst.day);
    const avgOthers = others.reduce((sum, s) => sum + (s.rate as number), 0) / others.length;
    if ((worst.rate as number) < 60 && avgOthers - (worst.rate as number) >= 20) {
      out.push({
        id: "weak-day",
        tone: "warning",
        priority: 45,
        title: `Hari ${DAY_NAMES[worst.day]} paling sering terlewat`,
        body: `Rata-rata hanya ${Math.round(worst.rate as number)}% taktik selesai di hari ${DAY_NAMES[worst.day]}, dibanding ${Math.round(avgOthers)}% di hari lain. Siapkan versi kecil taktikmu untuk hari itu.`,
      });
    }
  }

  // --- Jam produktif dan kebiasaan mencentang ---------------------------------------------
  const late = timed.length >= 8 && timed.filter((m) => m >= 21 * 60).length / timed.length >= 0.5;
  if (late) {
    out.push({
      id: "late-logging",
      tone: "info",
      priority: 55,
      title: "Banyak taktik baru dicentang setelah pukul 21.00",
      body: "Centang segera setelah selesai. Jam yang tercatat jadi akurat, dan pengingat jam kebiasaanmu lebih tepat.",
    });
  } else if (timed.length >= 8) {
    let best = { hour: 0, count: 0 };
    for (let h = 0; h <= 22; h++) {
      const count = timed.filter((m) => m >= h * 60 && m < (h + 2) * 60).length;
      if (count > best.count) best = { hour: h, count };
    }
    const share = Math.round((best.count / timed.length) * 100);
    if (share >= 40) {
      out.push({
        id: "productive-window",
        tone: "info",
        priority: 50,
        title: `Jam produktifmu: ${formatClock(best.hour * 60)}–${formatClock((best.hour + 2) * 60)}`,
        body: `${share}% taktikmu selesai di rentang ini. Taruh taktik yang paling berat di jam tersebut.`,
      });
    }
  }

  if (week === 6 || week === 7) {
    out.push({
      id: "midpoint",
      tone: "info",
      priority: 65,
      title: "Setengah jalan",
      body: `Minggu ${week} dari 12. Bandingkan rata-rata skormu dengan target 85%, lalu sesuaikan taktik yang tidak berjalan.`,
    });
  } else if (week === 12) {
    out.push({
      id: "final-week",
      tone: "info",
      priority: 25,
      title: "Minggu terakhir siklus",
      body: "Selesaikan taktik bertenggat yang tersisa. Minggu depan adalah minggu ke-13 untuk meninjau hasil.",
    });
  }

  if (timed.length < MIN_SAMPLES) {
    out.push({
      id: "learning",
      tone: "info",
      priority: 70,
      title: "Eduvive sedang mempelajari kebiasaanmu",
      body: "Centang taktik segera setelah selesai. Setelah beberapa hari, Eduvive bisa memberi tahu jam biasamu dan mengingatkan bila terlewat.",
    });
  }

  return out.sort((a, b) => a.priority - b.priority);
}
