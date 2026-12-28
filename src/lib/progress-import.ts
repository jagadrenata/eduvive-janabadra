/**
 * Format impor progres siklus 12 minggu yang sudah berjalan.
 * Menggabungkan bagian siklus, peta visi, target & taktik (format teks yang
 * sama dengan halaman Rencana), dan log progres per taktik.
 */

import { WORKFLOW_STATUSES, isWorkflowStatus, type WorkflowStatus } from "./completion.ts";
import { parsePlanText, type ParsedPlanGoal, type ParsedPlanTactic } from "./plan-text.ts";
import { parseVisionText, type ParsedVisionLink, type ParsedVisionNode } from "./vision-map.ts";
import { addDays, cycleWeek, isoWeekday, WEEKS } from "./schedule.ts";

export type ProgressImportEntry = {
  lineNo: number;
  tacticCode: string;
  dates: string[];
  fromRange: boolean;
  done: boolean;
  count: number | null;
  workflowStatus: WorkflowStatus | null;
  note: string;
};

export type ProgressImportCycle = {
  startDate: string;
  commitmentName: string | null;
  accountabilityActions: string | null;
};

export type ParseProgressImportResult =
  | {
      ok: true;
      cycle: ProgressImportCycle;
      vision: { nodes: ParsedVisionNode[]; links: ParsedVisionLink[] };
      plan: { goals: ParsedPlanGoal[]; tactics: ParsedPlanTactic[] };
      progress: ProgressImportEntry[];
      visionText: string;
      planText: string;
    }
  | { ok: false; error: string };

type Section = "siklus" | "visi" | "relasi" | "target" | "taktik" | "combined" | "progres" | null;

const SECTION_ALIASES: { pattern: RegExp; section: Exclude<Section, null> }[] = [
  { pattern: /^SIKLUS$/i, section: "siklus" },
  { pattern: /^(VISI|VISION\s+NODES|PETA\s+VISI)$/i, section: "visi" },
  { pattern: /^(RELASI(\s+VISI)?|HUBUNGAN\s+VISI|RELATIONS)$/i, section: "relasi" },
  { pattern: /^TARGET(\s*&\s*TAKTIK)?$/i, section: "target" },
  { pattern: /^RENCANA$/i, section: "combined" },
  { pattern: /^TAKTIK$/i, section: "taktik" },
  { pattern: /^(PROGRES|PROGRESS|LOG\s+PROGRES)$/i, section: "progres" },
];

function sectionForHeading(raw: string): Exclude<Section, null> | null {
  const text = raw.replace(/^#+/, "").trim();
  if (!text) return null;
  if (/^TARGET\s*(&|DAN)\s*TAKTIK$/i.test(text)) return "combined";
  const found = SECTION_ALIASES.find((item) => item.pattern.test(text));
  return found?.section ?? null;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function parseDateRange(raw: string): { dates?: string[]; fromRange?: boolean; error?: string } {
  const items = raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (!items.length) return { error: "tulis minimal satu tanggal, contoh 2026-11-09." };

  const dates = new Set<string>();
  let fromRange = false;
  for (const item of items) {
    const range = /^(\d{4}-\d{2}-\d{2})\s*(?:s\/d|sampai|hingga|\.\.|–|—)\s*(\d{4}-\d{2}-\d{2})$/i.exec(item);
    if (range) {
      const from = range[1];
      const to = range[2];
      if (!isValidDate(from) || !isValidDate(to)) return { error: `tanggal "${item}" tidak valid.` };
      if (from > to) return { error: `rentang tanggal "${item}" dibalik.` };
      let cursor = from;
      let guard = 0;
      while (cursor <= to && guard < 400) {
        dates.add(cursor);
        cursor = addDays(cursor, 1);
        guard += 1;
      }
      if (cursor <= to) return { error: `rentang tanggal "${item}" terlalu panjang.` };
      fromRange = true;
      continue;
    }
    if (!isValidDate(item)) {
      return { error: `tanggal "${item}" tidak valid. Gunakan format YYYY-MM-DD.` };
    }
    dates.add(item);
  }
  return { dates: [...dates].sort(), fromRange };
}

function scheduledForProgress(tactic: ParsedPlanTactic, date: string, startDate: string): boolean {
  if (tactic.schedule_type === "daily" || tactic.schedule_type === "weekdays") {
    const week = cycleWeek(startDate, date);
    const startWeek = tactic.period_start_week ?? 1;
    const endWeek = tactic.period_end_week ?? WEEKS;
    if (week < startWeek || week > endWeek) return false;
    if (tactic.schedule_type === "daily") return true;
    return tactic.weekdays.includes(isoWeekday(date));
  }
  if (tactic.schedule_type === "due_week" && tactic.due_week !== null) {
    // Taktik bertenggat bisa dicatat sejak siklus dimulai sampai akhir minggu tenggat.
    const weekEnd = addDays(startDate, (tactic.due_week - 1) * 7 + 6);
    return date <= weekEnd;
  }
  return false;
}

function parseStatusToken(raw: string): { done?: boolean; workflowStatus?: WorkflowStatus | null; error?: string } {
  const token = raw.trim().toLowerCase();
  if (!token) return {};
  if (isWorkflowStatus(token.toUpperCase())) {
    const status = token.toUpperCase() as WorkflowStatus;
    return { done: status === "DONE", workflowStatus: status };
  }
  if (/^(selesai|done|ya|sudah|true|1)$/.test(token)) return { done: true, workflowStatus: null };
  if (/^(belum|tidak|todo|kosong|false|0)$/.test(token)) return { done: false, workflowStatus: null };
  return { error: `status "${raw}" tidak dikenal. Gunakan selesai/belum atau status alur: ${WORKFLOW_STATUSES.join(", ")}.` };
}

function parseProgressLine(
  raw: string,
  lineNo: number,
  cycleStart: string,
  cycleEnd: string,
  tacticCodes: Set<string>,
): { entry?: ProgressImportEntry; error?: string } {
  const eq = raw.indexOf("=");
  if (eq === -1) return { error: `Baris ${lineNo}: gunakan format "T1.1 = 2026-11-09 | selesai | catatan: ...".` };
  const code = raw.slice(0, eq).trim().toUpperCase();
  if (!/^T\d+\.\d+$/.test(code)) {
    return { error: `Baris ${lineNo}: kode taktik tidak dikenal. Gunakan format T1.1.` };
  }
  if (!tacticCodes.has(code)) {
    return { error: `Baris ${lineNo}: taktik ${code} belum ditulis di bagian # TAKTIK.` };
  }

  const parts = raw
    .slice(eq + 1)
    .split("|")
    .map((part) => part.trim());
  const datePart = parts[0];
  if (!datePart) return { error: `Baris ${lineNo}: tanggal progres wajib diisi.` };
  const parsedDates = parseDateRange(datePart);
  if (parsedDates.error) return { error: `Baris ${lineNo}: ${parsedDates.error}` };

  let done: boolean | null = null;
  let workflowStatus: WorkflowStatus | null = null;
  let count: number | null = null;
  let note = "";

  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const colon = part.indexOf(":");
    const key = colon === -1 ? "" : part.slice(0, colon).trim().toLowerCase().replace(/[\s-]+/g, "_");
    const value = colon === -1 ? part : part.slice(colon + 1).trim();

    if (key === "catatan" || key === "note") {
      if (value.length > 2000) return { error: `Baris ${lineNo}: catatan maksimal 2.000 karakter.` };
      note = value;
      continue;
    }
    if (key === "jumlah" || key === "count" || key === "hitungan") {
      if (!/^\d+$/.test(value)) return { error: `Baris ${lineNo}: jumlah harus berupa angka bulat 0–50.` };
      const parsed = Number(value);
      if (parsed < 0 || parsed > 50) return { error: `Baris ${lineNo}: jumlah harus 0–50.` };
      count = parsed;
      continue;
    }
    if (key === "status" || key === "alur" || key === "workflow" || key === "workflow_status") {
      const upper = value.toUpperCase();
      if (isWorkflowStatus(upper)) {
        workflowStatus = upper;
        done = upper === "DONE";
      } else if (/^(selesai|belum|done|todo)$/i.test(value)) {
        done = /^(selesai|done)$/i.test(value);
        workflowStatus = null;
      } else {
        return { error: `Baris ${lineNo}: status "${value}" tidak dikenal. Gunakan selesai, belum, atau ${WORKFLOW_STATUSES.join(", ")}.` };
      }
      continue;
    }
    if (colon === -1) {
      const status = parseStatusToken(part);
      if (status.error) return { error: `Baris ${lineNo}: ${status.error}` };
      if (done !== null) return { error: `Baris ${lineNo}: status ditulis lebih dari sekali.` };
      done = status.done ?? null;
      workflowStatus = status.workflowStatus ?? null;
      continue;
    }
    return { error: `Baris ${lineNo}: field "${part.slice(0, colon).trim()}" tidak dikenal. Pilihan: catatan, jumlah, status.` };
  }

  const dates = parsedDates.dates ?? [];
  for (const date of dates) {
    if (date < cycleStart || date > cycleEnd) {
      return { error: `Baris ${lineNo}: tanggal ${date} di luar siklus ${cycleStart} s/d ${cycleEnd}.` };
    }
  }

  const finalDone = done ?? true;
  if (finalDone && workflowStatus !== null && workflowStatus !== "DONE") {
    return { error: `Baris ${lineNo}: status ${workflowStatus} tidak bisa ditandai selesai.` };
  }

  return {
    entry: {
      lineNo,
      tacticCode: code,
      dates,
      fromRange: Boolean(parsedDates.fromRange),
      done: finalDone,
      count,
      workflowStatus: finalDone && workflowStatus === null ? null : workflowStatus,
      note,
    },
  };
}

export function parseProgressImport(value: string, today?: string): ParseProgressImportResult {
  if (!value.trim()) return { ok: false, error: "Tempelkan format impor progres terlebih dahulu." };
  if (value.length > 300_000) return { ok: false, error: "Teks impor maksimal 300.000 karakter." };
  if (today !== undefined && !isValidDate(today)) return { ok: false, error: "Tanggal acuan impor tidak valid." };

  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  const planLines = lines.map(() => "");
  const visionLines = lines.map(() => "");
  const cycleLines: { lineNo: number; raw: string }[] = [];
  const progressLines: { lineNo: number; raw: string }[] = [];

  let section: Section = null;
  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (raw.startsWith("#")) {
      const next = sectionForHeading(raw);
      if (!next) return { ok: false, error: `Baris ${lineNo}: bagian "${raw}" tidak dikenal. Gunakan # SIKLUS, # VISI, # RELASI VISI, # TARGET, # TAKTIK, atau # PROGRES.` };
      section = next;
      if (next === "visi") visionLines[i] = "# VISION NODES";
      else if (next === "relasi") visionLines[i] = "# RELATIONS";
      else if (next === "target") planLines[i] = "# TARGET";
      else if (next === "taktik") planLines[i] = "# TAKTIK";
      else if (next === "combined") planLines[i] = "# TARGET & TAKTIK";
      continue;
    }
    if (!raw) continue;

    if (section === "siklus") cycleLines.push({ lineNo, raw });
    else if (section === "visi") visionLines[i] = raw;
    else if (section === "relasi") visionLines[i] = raw;
    else if (section === "target" || section === "taktik" || section === "combined") planLines[i] = raw;
    else if (section === "progres") progressLines.push({ lineNo, raw });
    else return { ok: false, error: `Baris ${lineNo}: tulis bagian # SIKLUS atau # VISI terlebih dahulu.` };
  }

  let startDate = "";
  let commitmentName: string | null = null;
  let accountabilityActions: string | null = null;
  for (const item of cycleLines) {
    const colon = item.raw.indexOf(":");
    if (colon === -1) return { ok: false, error: `Baris ${item.lineNo}: gunakan format "mulai: YYYY-MM-DD".` };
    const key = item.raw.slice(0, colon).trim().toLowerCase().replace(/[\s-]+/g, "_");
    const val = item.raw.slice(colon + 1).trim();
    if (["mulai", "start", "start_date", "tanggal_mulai"].includes(key)) {
      if (!isValidDate(val)) return { ok: false, error: `Baris ${item.lineNo}: tanggal mulai harus YYYY-MM-DD yang valid.` };
      startDate = val;
    } else if (["nama", "komitmen", "nama_komitmen", "commitment_name"].includes(key)) {
      if (val.length > 200) return { ok: false, error: `Baris ${item.lineNo}: nama komitmen maksimal 200 karakter.` };
      commitmentName = val || null;
    } else if (["tindakan", "akuntabilitas", "accountability_actions"].includes(key)) {
      if (val.length > 4000) return { ok: false, error: `Baris ${item.lineNo}: tindakan maksimal 4.000 karakter.` };
      accountabilityActions = val || null;
    } else {
      return { ok: false, error: `Baris ${item.lineNo}: field "${key}" tidak dikenal di # SIKLUS. Pilihan: mulai, nama, tindakan.` };
    }
  }
  if (!startDate) return { ok: false, error: "Bagian # SIKLUS wajib berisi tanggal mulai, contoh: mulai: 2026-11-09." };
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);

  const visionText = visionLines.join("\n");
  const parsedVision = parseVisionText(visionText);
  if (!parsedVision.ok) return { ok: false, error: parsedVision.error };
  if (!parsedVision.nodes.some((node) => node.horizon === "12w")) {
    return { ok: false, error: "Sertakan minimal satu visi 12 minggu di # VISI, contoh: 12W.01 = visi 12 mingguku." };
  }

  const planText = planLines.join("\n");
  const parsedPlan = parsePlanText(planText);
  if (!parsedPlan.ok) return { ok: false, error: parsedPlan.error };
  if (!parsedPlan.goals.length) {
    return {
      ok: false,
      error: "Tulis minimal satu target di # TARGET, contoh: T1 = Menyelesaikan skripsi | visi: 12W.01 | kenapa: ... | berubah: ...",
    };
  }
  const tacticCodes = new Set(parsedPlan.tactics.map((tactic) => tactic.code.toUpperCase()));
  for (const tactic of parsedPlan.tactics) {
    if (tactic.schedule_type === "due_week" && tactic.due_week !== null) {
      const weekEnd = addDays(startDate, (tactic.due_week - 1) * 7 + 6);
      if (weekEnd < startDate) return { ok: false, error: `Taktik ${tactic.code}: minggu tenggat tidak valid.` };
    }
  }

  const tacticByCode = new Map(parsedPlan.tactics.map((tactic) => [tactic.code.toUpperCase(), tactic]));
  const progress: ProgressImportEntry[] = [];
  for (const item of progressLines) {
    const parsed = parseProgressLine(item.raw, item.lineNo, startDate, cycleEnd, tacticCodes);
    if (parsed.error) return { ok: false, error: parsed.error };
    const entry = parsed.entry!;
    if (today) {
      const future = entry.dates.find((date) => date > today);
      if (future) return { ok: false, error: `Baris ${entry.lineNo}: tanggal progres ${future} belum tiba.` };
    }
    const tactic = tacticByCode.get(entry.tacticCode.toUpperCase())!;
    const scheduledDates = entry.dates.filter((date) => scheduledForProgress(tactic, date, startDate));
    if (!scheduledDates.length) {
      return {
        ok: false,
        error: `Baris ${entry.lineNo}: tanggal ${entry.dates.join(", ")} bukan jadwal ${tactic.code} (${tactic.schedule_type}). Periksa jadwal taktik atau tanggal progres.`,
      };
    }
    if (!entry.fromRange && scheduledDates.length !== entry.dates.length) {
      const unscheduled = entry.dates.find((date) => !scheduledDates.includes(date))!;
      return {
        ok: false,
        error: `Baris ${entry.lineNo}: ${unscheduled} bukan jadwal ${tactic.code} (${tactic.schedule_type}). Periksa jadwal taktik atau tanggal progres.`,
      };
    }
    progress.push({ ...entry, dates: scheduledDates });
  }

  return {
    ok: true,
    cycle: { startDate, commitmentName, accountabilityActions },
    vision: { nodes: parsedVision.nodes, links: parsedVision.links },
    plan: { goals: parsedPlan.goals, tactics: parsedPlan.tactics },
    progress,
    visionText,
    planText,
  };
}

/** Contoh format impor untuk siklus yang mulai `startDate` (default 7 minggu lalu). */
export function progressImportExample(startDate: string): string {
  const week7End = addDays(startDate, 7 * 7 - 1);
  const fridayOfWeek = (week: number) => {
    const weekStart = addDays(startDate, (week - 1) * 7);
    for (let offset = 0; offset < 7; offset++) {
      const date = addDays(weekStart, offset);
      if (isoWeekday(date) === 5) return date;
    }
    return weekStart;
  };
  const week8Start = addDays(startDate, 7 * 7);
  return `# SIKLUS
mulai: ${startDate}
nama: Nama Lengkap
tindakan: Mencatat progres setiap malam dan melapor ke partner setiap Minggu.

# VISI
12W.01 = Menyelesaikan skripsi dengan nilai baik
1Y.01 = Lulus tepat waktu dan siap kerja

# RELASI VISI
12W.01 <=> 1Y.01
TYPE: DEVELOPMENT

# TARGET
T1 = Menyelesaikan bab 1-5 skripsi | visi: 12W.01 | metrik: 0 -> 100 % | kenapa: Syarat kelulusan | berubah: Skripsi siap sidang

# TAKTIK
T1.1 = Menulis 300 kata skripsi | jadwal: harian | bukti: hitung 1 | metode: boolean
T1.2 = Konsultasi ke dosen pembimbing | jadwal: mingguan jumat | bukti: catatan | metode: activity_log
T1.3 = Menyelesaikan revisi bab | jadwal: tenggat 8 | bukti: centang | metode: subtask | subtask: Revisi isi; Revisi format; Cek plagiarisme

# PROGRES
T1.1 = ${startDate} s/d ${week7End} | selesai
T1.2 = ${fridayOfWeek(1)}, ${fridayOfWeek(3)}, ${fridayOfWeek(7)} | selesai | catatan: Konsultasi bab 1-3
T1.3 = ${week8Start} | belum | catatan: Bab 3 masih direvisi
`;
}
