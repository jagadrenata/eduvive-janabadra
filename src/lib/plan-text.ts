/**
 * Format teks target & taktik (mode teks seperti peta visi).
 * Mendukung dua penulisan dalam satu parser:
 * 1) Gabungan ringkas (satu input): heading opsional "# TARGET & TAKTIK",
 *    baris "T1 = target" dan "T1.1 = taktik" (induk ditandai nomor target).
 * 2) Terpisah: "# TARGET" lalu baris T1, "# TAKTIK" lalu baris T1.1.
 * Field dipisahkan " | " dengan format "kunci: nilai".
 */

import { COMPLETION_METHODS, parseCompletionMethod, type CompletionMethod } from "./completion.ts";

export type PlanTextSchedule = "daily" | "weekdays" | "due_week";
export type PlanTextEvidence = "check" | "count" | "note";

export type ParsedPlanGoal = {
  code: string;
  title: string;
  visionCode: string | null;
  why_important: string;
  what_changes: string;
  metric_start: number | null;
  metric_target: number | null;
  metric_unit: string | null;
};

export type ParsedPlanTactic = {
  code: string;
  goalCode: string;
  title: string;
  schedule_type: PlanTextSchedule;
  weekdays: number[];
  due_week: number | null;
  period_start_week: number | null;
  period_end_week: number | null;
  start_time: string | null;
  evidence_type: PlanTextEvidence;
  count_target: number | null;
  completion_method: CompletionMethod;
  evidence_question: string;
  subtasks: string[];
  approver: string | null;
};

export type ParsePlanTextResult =
  | { ok: true; goals: ParsedPlanGoal[]; tactics: ParsedPlanTactic[] }
  | { ok: false; error: string };

const WEEKDAY_NAMES: Record<number, string> = {
  1: "senin",
  2: "selasa",
  3: "rabu",
  4: "kamis",
  5: "jumat",
  6: "sabtu",
  7: "minggu",
};

const WEEKDAY_ALIASES: Record<string, number> = {
  senin: 1,
  sen: 1,
  mon: 1,
  monday: 1,
  "1": 1,
  selasa: 2,
  sel: 2,
  tue: 2,
  tuesday: 2,
  "2": 2,
  rabu: 3,
  rab: 3,
  wed: 3,
  wednesday: 3,
  "3": 3,
  kamis: 4,
  kam: 4,
  thu: 4,
  thursday: 4,
  "4": 4,
  jumat: 5,
  jum: 5,
  "jumat'": 5,
  fri: 5,
  friday: 5,
  "5": 5,
  sabtu: 6,
  sab: 6,
  sat: 6,
  saturday: 6,
  "6": 6,
  minggu: 7,
  min: 7,
  ahad: 7,
  sun: 7,
  sunday: 7,
  "7": 7,
};

function oneLine(value: string): string {
  return value.replace(/\s*\r?\n\s*/g, " ").trim();
}

function cleanText(value: string): string {
  return oneLine(value).replace(/\|/g, "/");
}

function cleanSubtask(value: string): string {
  return cleanText(value).replace(/;/g, ",");
}

function parseNumber(raw: string): number | null {
  const text = raw.trim().replace(",", ".");
  if (!/^-?\d+(?:\.\d+)?$/.test(text)) return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

function parseDays(raw: string): { days?: number[]; error?: string } {
  const tokens = raw
    .split(/[,;/]+|\s+/)
    .map((token) => token.trim().toLowerCase())
    .filter(Boolean);
  if (!tokens.length) return { error: "Tulis hari, contoh: senin, rabu, jumat." };
  const days = new Set<number>();
  for (const token of tokens) {
    const day = WEEKDAY_ALIASES[token];
    if (!day) return { error: `Hari "${token}" tidak dikenal. Pakai senin sampai minggu atau angka 1–7.` };
    days.add(day);
  }
  return { days: [...days].sort((a, b) => a - b) };
}

function parseTimeField(raw: string): { time?: string; error?: string } {
  const match = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/.exec(raw.trim());
  if (!match) return { error: "waktu harus berformat HH:MM 24 jam, contoh: 07:30." };
  return { time: `${match[1].padStart(2, "0")}:${match[2]}` };
}

function parseWeekNumber(raw: string, label: string): { week?: number; error?: string } {
  const match = /^(?:minggu(?:\s+ke)?\s*)?(\d{1,2})$/i.exec(raw.trim());
  if (!match) return { error: `${label} harus berupa angka minggu 1–12, contoh: 2.` };
  const week = Number(match[1]);
  if (!Number.isInteger(week) || week < 1 || week > 12) return { error: `${label} harus berupa angka minggu 1–12.` };
  return { week };
}

function parsePeriodRange(raw: string): { startWeek?: number; endWeek?: number; error?: string } {
  const match =
    /^(?:minggu(?:\s+ke)?\s*)?(\d{1,2})(?:\s*(?:-|–|—|s\/d|sampai|hingga)\s*(?:minggu(?:\s+ke)?\s*)?(\d{1,2}))?$/i.exec(
      raw.trim(),
    );
  if (!match) {
    return { error: "periode harus berupa rentang minggu 1–12, contoh: periode: 2-6 atau periode: 4." };
  }
  const startWeek = Number(match[1]);
  const endWeek = Number(match[2] ?? match[1]);
  if (startWeek < 1 || startWeek > 12 || endWeek < 1 || endWeek > 12) {
    return { error: "periode harus berada di antara minggu 1–12." };
  }
  if (startWeek > endWeek) {
    return { error: "minggu awal periode tidak boleh setelah minggu akhir periode." };
  }
  return { startWeek, endWeek };
}

function parseMetric(raw: string): { start: number | null; target: number | null; unit: string | null } | { error: string } {
  const value = raw.trim();
  if (!value) return { start: null, target: null, unit: null };
  const arrow = /^(-?\d+(?:[.,]\d+)?)\s*(?:->|→|=>|s\/d|-|–|—)\s*(-?\d+(?:[.,]\d+)?)\s*(.*)$/i.exec(value);
  if (arrow) {
    const start = parseNumber(arrow[1]);
    const target = parseNumber(arrow[2]);
    if (start === null || target === null) return { error: "Angka metrik tidak valid." };
    return { start, target, unit: arrow[3].trim() || null };
  }
  const single = /^(-?\d+(?:[.,]\d+)?)\s*(.*)$/.exec(value);
  if (single) {
    const target = parseNumber(single[1]);
    if (target === null) return { error: "Angka metrik tidak valid." };
    return { start: null, target, unit: single[2].trim() || null };
  }
  return { error: "Format metrik tidak dikenal. Contoh: 60 -> 66 kg atau 66 kg." };
}

function normalizeKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/[\s-]+/g, "_");
}

const GOAL_KEY_ALIASES: Record<string, string> = {
  visi: "visi",
  vision: "visi",
  kenapa: "kenapa",
  alasan: "kenapa",
  why: "kenapa",
  berubah: "berubah",
  beda: "berubah",
  perubahan: "berubah",
  change: "berubah",
  metrik: "metrik",
  metric: "metrik",
  indikator: "metrik",
};

const TACTIC_KEY_ALIASES: Record<string, string> = {
  jadwal: "jadwal",
  schedule: "jadwal",
  hari: "hari",
  days: "hari",
  tenggat: "tenggat",
  due_week: "tenggat",
  periode: "periode",
  period: "periode",
  mulai: "mulai",
  awal: "mulai",
  minggu_mulai: "mulai",
  start_week: "mulai",
  selesai: "selesai",
  akhir: "selesai",
  minggu_selesai: "selesai",
  end_week: "selesai",
  waktu: "waktu",
  jam: "waktu",
  time: "waktu",
  start_time: "waktu",
  bukti: "bukti",
  evidence: "bukti",
  metode: "metode",
  method: "metode",
  pertanyaan: "pertanyaan",
  question: "pertanyaan",
  subtask: "subtask",
  verifikator: "verifikator",
  approver: "verifikator",
};

function splitFields(body: string): { title: string; fields: Map<string, string>; error?: string } {
  const parts = body.split("|").map((part) => part.trim());
  const title = parts[0] ?? "";
  const fields = new Map<string, string>();
  for (let i = 1; i < parts.length; i++) {
    const part = parts[i];
    if (!part) continue;
    const colon = part.indexOf(":");
    if (colon === -1) {
      return { title, fields, error: `Field "${part}" harus ditulis "kunci: nilai".` };
    }
    const rawKey = normalizeKey(part.slice(0, colon));
    const value = part.slice(colon + 1).trim();
    if (!rawKey) return { title, fields, error: "Nama field sebelum titik dua kosong." };
    if (fields.has(rawKey)) return { title, fields, error: `Field "${rawKey}" ditulis lebih dari sekali.` };
    fields.set(rawKey, value);
  }
  return { title, fields };
}

export function parsePlanText(value: string): ParsePlanTextResult {
  if (!value.trim()) return { ok: true, goals: [], tactics: [] };

  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  let section: "target" | "tactic" | "combined" = "combined";
  const goalsByCode = new Map<string, ParsedPlanGoal>();
  const goalOrder: number[] = [];
  const tacticsRaw: (ParsedPlanTactic & { lineNo: number; goalNumber: number; tacticNumber: number; sortIndex: number })[] = [];
  const tacticCodes = new Set<string>();

  const fail = (lineNo: number, message: string): ParsePlanTextResult => ({ ok: false, error: `Baris ${lineNo}: ${message}` });

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (!raw || raw.startsWith("#")) {
      if (/^#\s*TARGET\s*$/i.test(raw)) section = "target";
      else if (/^#\s*TAKTIK\s*$/i.test(raw)) section = "tactic";
      else if (/^#\s*(TARGET\s*(?:&|DAN)\s*TAKTIK|RENCANA)\s*$/i.test(raw)) section = "combined";
      continue;
    }

    const eq = raw.indexOf("=");
    if (eq === -1) {
      return fail(lineNo, 'gunakan format "T1 = judul target | kunci: nilai" atau "T1.1 = judul taktik | kunci: nilai".');
    }
    const codeMatch = /^T(\d+)(?:\.(\d+))?$/i.exec(raw.slice(0, eq).trim());
    if (!codeMatch) {
      return fail(lineNo, 'kode tidak dikenal. Gunakan T1 untuk target dan T1.1 untuk taktik.');
    }
    const goalNumber = Number(codeMatch[1]);
    const tacticNumber = codeMatch[2] === undefined ? null : Number(codeMatch[2]);
    if (!Number.isInteger(goalNumber) || goalNumber < 1) return fail(lineNo, "nomor target harus mulai dari 1.");
    if (tacticNumber !== null && (!Number.isInteger(tacticNumber) || tacticNumber < 1)) {
      return fail(lineNo, "nomor taktik harus mulai dari 1.");
    }

    const body = raw.slice(eq + 1).trim();
    const parsedFields = splitFields(body);
    if (parsedFields.error) return fail(lineNo, parsedFields.error);
    const title = parsedFields.title;
    if (!title) return fail(lineNo, "judul wajib diisi sebelum tanda |.");
    if (title.length > 200) return fail(lineNo, "judul maksimal 200 karakter.");

    if (tacticNumber === null) {
      if (section === "tactic") return fail(lineNo, "bagian # TAKTIK hanya untuk kode T1.1 (taktik).");
      const code = `T${goalNumber}`;
      if (goalsByCode.has(code)) return fail(lineNo, `kode ${code} ditulis lebih dari sekali.`);

      const fields = new Map<string, string>();
      for (const [rawKey, fieldValue] of parsedFields.fields) {
        const key = GOAL_KEY_ALIASES[rawKey];
        if (!key) {
          return fail(lineNo, `field "${rawKey}" tidak dikenal untuk target. Pilihan: visi, kenapa, berubah, metrik.`);
        }
        if (fields.has(key)) return fail(lineNo, `field "${key}" ditulis lebih dari sekali.`);
        fields.set(key, fieldValue);
      }

      let metricStart: number | null = null;
      let metricTarget: number | null = null;
      let metricUnit: string | null = null;
      if (fields.has("metrik")) {
        const metric = parseMetric(fields.get("metrik")!);
        if ("error" in metric) return fail(lineNo, metric.error);
        metricStart = metric.start;
        metricTarget = metric.target;
        metricUnit = metric.unit;
      }

      const kenapa = fields.get("kenapa") ?? "";
      const berubah = fields.get("berubah") ?? "";
      if (kenapa.length > 4000) return fail(lineNo, "kenapa maksimal 4.000 karakter.");
      if (berubah.length > 4000) return fail(lineNo, "berubah maksimal 4.000 karakter.");
      const visionCode = (fields.get("visi") ?? "").trim() || null;
      if (visionCode && visionCode.length > 100) return fail(lineNo, "kode visi maksimal 100 karakter.");

      goalsByCode.set(code, {
        code,
        title,
        visionCode,
        why_important: kenapa,
        what_changes: berubah,
        metric_start: metricStart,
        metric_target: metricTarget,
        metric_unit: metricUnit,
      });
      goalOrder.push(goalNumber);
      continue;
    }

    if (section === "target") return fail(lineNo, "bagian # TARGET hanya untuk kode T1 (target).");
    const code = `T${goalNumber}.${tacticNumber}`;
    if (tacticCodes.has(code)) return fail(lineNo, `kode ${code} ditulis lebih dari sekali.`);
    tacticCodes.add(code);

    const fields = new Map<string, string>();
    for (const [rawKey, fieldValue] of parsedFields.fields) {
      const key = TACTIC_KEY_ALIASES[rawKey];
      if (!key) {
        return fail(
          lineNo,
          `field "${rawKey}" tidak dikenal untuk taktik. Pilihan: jadwal, hari, tenggat, periode, mulai, selesai, waktu, bukti, metode, pertanyaan, subtask, verifikator.`,
        );
      }
      if (fields.has(key)) return fail(lineNo, `field "${key}" ditulis lebih dari sekali.`);
      fields.set(key, fieldValue);
    }

    let scheduleType: PlanTextSchedule | null = null;
    let dueWeek: number | null = null;
    let weekdays: number[] = [];
    const scheduleValue = fields.get("jadwal");

    if (scheduleValue !== undefined) {
      const lower = scheduleValue.trim().toLowerCase();
      if (/^(harian|daily|setiap\s+hari)$/.test(lower)) {
        scheduleType = "daily";
      } else if (/^(mingguan|weekdays)\b/.test(lower)) {
        scheduleType = "weekdays";
        const rest = lower.replace(/^(mingguan|weekdays)\b[\s:,-]*/, "").trim();
        if (rest) {
          const parsed = parseDays(rest);
          if (parsed.error) return fail(lineNo, parsed.error);
          weekdays = parsed.days!;
        }
      } else {
        const dueMatch = /^(?:tenggat|minggu|due(?:_week)?)(?:\s+ke[\s-]*|\s*[:\s-]\s*|\s+)(\d{1,2})$/i.exec(scheduleValue.trim());
        if (dueMatch) {
          scheduleType = "due_week";
          dueWeek = Number(dueMatch[1]);
          if (dueWeek < 1 || dueWeek > 12) return fail(lineNo, "minggu tenggat harus 1–12.");
        } else {
          return fail(lineNo, 'jadwal tidak dikenal. Contoh: jadwal: harian, jadwal: mingguan, jadwal: mingguan senin,rabu, atau jadwal: tenggat 4.');
        }
      }
    }

    if (fields.has("hari")) {
      if (scheduleType === "due_week") return fail(lineNo, "hari hanya untuk jadwal mingguan, bukan tenggat.");
      const parsed = parseDays(fields.get("hari")!);
      if (parsed.error) return fail(lineNo, parsed.error);
      if (scheduleType === "daily") return fail(lineNo, "jadwal harian tidak memerlukan field hari.");
      weekdays = parsed.days!;
      scheduleType = "weekdays";
    }

    if (fields.has("tenggat")) {
      if (scheduleType && scheduleType !== "due_week") return fail(lineNo, "tenggat tidak bisa digabung dengan jadwal harian/mingguan.");
      if (fields.has("hari")) return fail(lineNo, "tenggat tidak memerlukan field hari.");
      const rawDue = fields.get("tenggat")!.trim().replace(/^minggu\s+ke[\s-]*/i, "");
      const due = parseNumber(rawDue);
      if (due === null || !Number.isInteger(due) || due < 1 || due > 12) {
        return fail(lineNo, "tenggat harus berupa angka minggu 1–12.");
      }
      scheduleType = "due_week";
      dueWeek = due;
    }

    const finalSchedule: PlanTextSchedule = scheduleType ?? "daily";
    if (finalSchedule === "weekdays" && weekdays.length === 0) {
      return fail(lineNo, "jadwal mingguan butuh field hari, contoh: hari: senin, rabu.");
    }
    if (finalSchedule === "daily" && fields.has("hari")) {
      return fail(lineNo, "jadwal harian tidak memerlukan field hari.");
    }
    if (finalSchedule === "due_week" && dueWeek === null) {
      return fail(lineNo, "jadwal tenggat butuh angka minggu.");
    }

    let periodStartWeek: number | null = null;
    let periodEndWeek: number | null = null;
    const hasPeriodFields = fields.has("periode") || fields.has("mulai") || fields.has("selesai");
    if (hasPeriodFields && finalSchedule === "due_week") {
      return fail(lineNo, "field periode/mulai/selesai hanya untuk jadwal harian atau mingguan, bukan tenggat.");
    }
    if (fields.has("periode")) {
      if (fields.has("mulai") || fields.has("selesai")) {
        return fail(lineNo, "gunakan field periode saja atau mulai + selesai, jangan digabung.");
      }
      const period = parsePeriodRange(fields.get("periode")!);
      if (period.error) return fail(lineNo, period.error);
      periodStartWeek = period.startWeek!;
      periodEndWeek = period.endWeek!;
    } else if (hasPeriodFields) {
      if (fields.has("mulai")) {
        const parsed = parseWeekNumber(fields.get("mulai")!, "mulai");
        if (parsed.error) return fail(lineNo, parsed.error);
        periodStartWeek = parsed.week!;
      }
      if (fields.has("selesai")) {
        const parsed = parseWeekNumber(fields.get("selesai")!, "selesai");
        if (parsed.error) return fail(lineNo, parsed.error);
        periodEndWeek = parsed.week!;
      }
      periodStartWeek ??= 1;
      periodEndWeek ??= 12;
      if (periodStartWeek > periodEndWeek) {
        return fail(lineNo, "minggu awal periode tidak boleh setelah minggu akhir periode.");
      }
    }

    let startTime: string | null = null;
    if (fields.has("waktu")) {
      const parsed = parseTimeField(fields.get("waktu")!);
      if (parsed.error) return fail(lineNo, parsed.error);
      startTime = parsed.time!;
    }

    let evidenceType: PlanTextEvidence = "check";
    let countTarget: number | null = null;
    if (fields.has("bukti")) {
      const evidence = fields.get("bukti")!.trim().toLowerCase();
      if (/^(centang|check|cek)$/.test(evidence)) {
        evidenceType = "check";
      } else if (/^(catatan|note)$/.test(evidence)) {
        evidenceType = "note";
      } else {
        const count = /^(?:hitung(?:an)?|count)(?:\s+(\d{1,2}))?(?:\s+kali)?$/.exec(evidence);
        if (!count) return fail(lineNo, 'bukti tidak dikenal. Contoh: bukti: centang, bukti: catatan, atau bukti: hitung 5.');
        if (!count[1]) return fail(lineNo, "tulis jumlah hitungan, contoh: bukti: hitung 5.");
        const target = Number(count[1]);
        if (target < 1 || target > 50) return fail(lineNo, "target hitungan harus 1–50.");
        evidenceType = "count";
        countTarget = target;
      }
    }

    let method: CompletionMethod = "boolean";
    if (fields.has("metode")) {
      const parsed = parseCompletionMethod(fields.get("metode")!);
      if (!parsed) {
        return fail(lineNo, `metode tidak dikenal. Pilihan: ${COMPLETION_METHODS.join(", ")} (atau nama Indonesianya: centang, status, subtask, lampiran, aktivitas, foto, persetujuan).`);
      }
      method = parsed;
    }

    const question = (fields.get("pertanyaan") ?? "").trim();
    if (question.length > 300) return fail(lineNo, "pertanyaan maksimal 300 karakter.");
    if (question && method !== "photo_evidence") {
      return fail(lineNo, "field pertanyaan hanya untuk metode photo_evidence (foto/bukti).");
    }

    let subtasks: string[] = [];
    if (fields.has("subtask")) {
      subtasks = fields
        .get("subtask")!
        .split(";")
        .map((item) => item.trim())
        .filter(Boolean);
      if (!subtasks.length) return fail(lineNo, "tulis minimal satu subtask, pisahkan dengan titik koma (;).");
      if (subtasks.length > 30) return fail(lineNo, "maksimal 30 subtask per taktik.");
      if (subtasks.some((item) => item.length > 200)) return fail(lineNo, "judul subtask maksimal 200 karakter.");
    }
    if (method === "subtask" && subtasks.length === 0) {
      return fail(lineNo, "metode subtask butuh field subtask, contoh: subtask: langkah satu; langkah dua.");
    }
    if (method !== "subtask" && subtasks.length > 0) {
      return fail(lineNo, "field subtask hanya untuk metode subtask/checklist.");
    }

    const approver = (fields.get("verifikator") ?? "").trim() || null;
    if (approver && method !== "approval") {
      return fail(lineNo, "field verifikator hanya untuk metode approval/persetujuan.");
    }
    if (approver && approver.length > 200) return fail(lineNo, "nama verifikator maksimal 200 karakter.");

    tacticsRaw.push({
      code,
      goalCode: `T${goalNumber}`,
      title,
      schedule_type: finalSchedule,
      weekdays: finalSchedule === "weekdays" ? weekdays : [],
      due_week: finalSchedule === "due_week" ? dueWeek : null,
      period_start_week: finalSchedule === "due_week" ? null : periodStartWeek,
      period_end_week: finalSchedule === "due_week" ? null : periodEndWeek,
      start_time: startTime,
      evidence_type: evidenceType,
      count_target: evidenceType === "count" ? countTarget : null,
      completion_method: method,
      evidence_question: question,
      subtasks,
      approver,
      lineNo,
      goalNumber,
      tacticNumber,
      sortIndex: tacticsRaw.length,
    });
  }

  for (const tactic of tacticsRaw) {
    if (!goalsByCode.has(tactic.goalCode)) {
      return { ok: false, error: `Baris ${tactic.lineNo}: taktik ${tactic.code} merujuk target ${tactic.goalCode} yang belum ditulis.` };
    }
  }

  const goalOrderByNumber = [...new Set(goalOrder)].sort((a, b) => a - b);
  const goals = goalOrderByNumber.map((number) => goalsByCode.get(`T${number}`)!);
  const tactics = [...tacticsRaw]
    .sort((a, b) => a.goalNumber - b.goalNumber || a.tacticNumber - b.tacticNumber || a.sortIndex - b.sortIndex)
    .map((tactic) => ({
      code: tactic.code,
      goalCode: tactic.goalCode,
      lineNo: tactic.lineNo,
      title: tactic.title,
      schedule_type: tactic.schedule_type,
      weekdays: tactic.weekdays,
      due_week: tactic.due_week,
      period_start_week: tactic.period_start_week,
      period_end_week: tactic.period_end_week,
      start_time: tactic.start_time,
      evidence_type: tactic.evidence_type,
      count_target: tactic.count_target,
      completion_method: tactic.completion_method,
      evidence_question: tactic.evidence_question,
      subtasks: tactic.subtasks,
      approver: tactic.approver,
    }));

  return { ok: true, goals, tactics };
}

// ---------------------------------------------------------------------------
// Serialisasi dari data rencana ke format teks
// ---------------------------------------------------------------------------

export type PlanTextVision = { id: string; area: string };

export type PlanTextGoal = {
  id: string;
  vision_id: string | null;
  title: string;
  why_important: string;
  what_changes: string;
  metric_start: number | null;
  metric_target: number | null;
  metric_unit: string | null;
};

export type PlanTextTactic = {
  id: string;
  goal_id: string;
  title: string;
  schedule_type: string;
  weekdays: number[] | null;
  due_week: number | null;
  period_start_week?: number | null;
  period_end_week?: number | null;
  start_time?: string | null;
  evidence_type: string;
  count_target: number | null;
  completion_method?: string;
  evidence_question?: string;
  approver_id?: string | null;
  subtasks?: { title: string }[];
};

function formatMetric(goal: PlanTextGoal): string | null {
  if (goal.metric_target === null) return null;
  const unit = goal.metric_unit?.trim();
  return `${goal.metric_start ?? 0} -> ${goal.metric_target}${unit ? ` ${unit}` : ""}`;
}

function formatSchedule(tactic: PlanTextTactic): string {
  if (tactic.schedule_type === "weekdays") {
    const days = [...new Set(tactic.weekdays ?? [])].sort((a, b) => a - b);
    return `mingguan ${days.map((day) => WEEKDAY_NAMES[day] ?? String(day)).join(", ")}`;
  }
  if (tactic.schedule_type === "due_week") return `tenggat ${tactic.due_week ?? 1}`;
  return "harian";
}

function formatEvidence(tactic: PlanTextTactic): string {
  if (tactic.evidence_type === "count") return `hitung ${tactic.count_target ?? 1}`;
  if (tactic.evidence_type === "note") return "catatan";
  return "centang";
}

export function serializePlanText(input: {
  visions: PlanTextVision[];
  goals: PlanTextGoal[];
  tactics: PlanTextTactic[];
  partnerNames?: Record<string, string>;
  format?: "combined" | "separate";
}): string {
  const format = input.format ?? "combined";
  const visionById = new Map(input.visions.map((vision, index) => [vision.id, vision.area?.trim() || `12W.${String(index + 1).padStart(2, "0")}`]));
  const goalIndex = new Map(input.goals.map((goal, index) => [goal.id, index]));
  const tacticCounters = new Map<string, number>();

  const goalLines: string[] = [];
  input.goals.forEach((goal, index) => {
    const parts = [`T${index + 1} = ${cleanText(goal.title)}`];
    const visionLabel = goal.vision_id ? visionById.get(goal.vision_id) : null;
    if (visionLabel) parts.push(`visi: ${cleanText(visionLabel)}`);
    const metric = formatMetric(goal);
    if (metric) parts.push(`metrik: ${metric}`);
    if (goal.why_important.trim()) parts.push(`kenapa: ${cleanText(goal.why_important)}`);
    if (goal.what_changes.trim()) parts.push(`berubah: ${cleanText(goal.what_changes)}`);
    goalLines.push(parts.join(" | "));
  });

  const tacticLines: string[] = [];
  for (const tactic of input.tactics) {
    const index = goalIndex.get(tactic.goal_id);
    if (index === undefined) continue;
    const next = (tacticCounters.get(tactic.goal_id) ?? 0) + 1;
    tacticCounters.set(tactic.goal_id, next);
    const parts = [`T${index + 1}.${next} = ${cleanText(tactic.title)}`];
    parts.push(`jadwal: ${formatSchedule(tactic)}`);
    if (tactic.schedule_type !== "due_week") {
      const startWeek = tactic.period_start_week;
      const endWeek = tactic.period_end_week;
      if ((startWeek != null && startWeek !== 1) || (endWeek != null && endWeek !== 12)) {
        parts.push(`periode: ${startWeek ?? 1}-${endWeek ?? 12}`);
      }
    }
    if (tactic.start_time) parts.push(`waktu: ${tactic.start_time.slice(0, 5)}`);
    parts.push(`bukti: ${formatEvidence(tactic)}`);
    parts.push(`metode: ${tactic.completion_method ?? "boolean"}`);
    if (tactic.completion_method === "photo_evidence" && tactic.evidence_question?.trim()) {
      parts.push(`pertanyaan: ${cleanText(tactic.evidence_question)}`);
    }
    if (tactic.completion_method === "subtask") {
      const subtasks = (tactic.subtasks ?? []).map((item) => cleanSubtask(item.title)).filter(Boolean);
      if (subtasks.length) parts.push(`subtask: ${subtasks.join("; ")}`);
    }
    if (tactic.completion_method === "approval" && tactic.approver_id && input.partnerNames?.[tactic.approver_id]) {
      parts.push(`verifikator: ${cleanText(input.partnerNames[tactic.approver_id])}`);
    }
    tacticLines.push(parts.join(" | "));
  }

  if (format === "separate") {
    return [
      "# TARGET",
      ...(goalLines.length ? goalLines : []),
      "",
      "# TAKTIK",
      ...(tacticLines.length ? tacticLines : []),
      "",
    ].join("\n");
  }
  return ["# TARGET & TAKTIK", ...goalLines, ...tacticLines, ""].join("\n");
}

/** Contoh format ringkas gabungan (satu input untuk target & taktik). */
export const PLAN_TEXT_EXAMPLE_COMBINED = `# TARGET & TAKTIK
T1 = Menaikkan berat badan 6 kg | visi: 12W.01 | metrik: 60 -> 66 kg | kenapa: Badan lebih bugar | berubah: Lebih percaya diri
T1.1 = Makan 5 porsi sehari | jadwal: harian | bukti: hitung 5 | metode: boolean
T1.2 = Catat menu harian | jadwal: mingguan senin, kamis, sabtu | periode: 1-8 | bukti: catatan | metode: subtask | subtask: Sarapan; Makan siang; Makan malam
T1.3 = Lari pagi 30 menit | jadwal: mingguan selasa, jumat | periode: 2-6 | waktu: 06:30 | bukti: centang | metode: photo_evidence | pertanyaan: Rute lari mana yang ditempuh?`;

/** Contoh format terpisah dengan bagian # TARGET dan # TAKTIK. */
export const PLAN_TEXT_EXAMPLE_SEPARATE = `# TARGET
T1 = Menyelesaikan proposal klien | visi: 12W.01 | metrik: 0 -> 100 % | kenapa: Target utama bulan ini | berubah: Klien mendapatkan gambaran jelas
T2 = Tidur cukup setiap malam | visi: 12W.02 | metrik: 6 -> 7.5 jam

# TAKTIK
T1.1 = Menulis draf proposal | jadwal: harian | periode: 1-6 | waktu: 07:00 | bukti: hitung 2 | metode: status
T1.2 = Minta persetujuan atasan | jadwal: tenggat 2 | bukti: centang | metode: approval
T2.1 = Matikan layar pukul 22.00 | jadwal: harian | bukti: centang | metode: boolean
T2.2 = Unggah bukti olahraga pagi | jadwal: mingguan senin, rabu, jumat | periode: 2-12 | bukti: centang | metode: photo_evidence | pertanyaan: Olahraga apa yang dilakukan?`;
