/**
 * Format impor siklus dan progres siklus 12 minggu yang sudah berjalan.
 * Visi, target, dan taktik sudah ditetapkan di Dashboard / halaman Rencana;
 * impor hanya membawa tanggal mulai (termasuk nama/tindakan) dan log progres
 * yang merujuk kode taktik dari rencana yang sudah ada.
 */

import { WORKFLOW_STATUSES, isWorkflowStatus, type WorkflowStatus } from "./completion.ts";
import { addDays, cycleWeek, isoWeekday, WEEKS, type EvidenceType, type ScheduleType } from "./schedule.ts";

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

export type ProgressImportTactic = {
  code: string;
  title?: string;
  schedule_type: ScheduleType;
  weekdays: number[] | null;
  due_week: number | null;
  period_start_week?: number | null;
  period_end_week?: number | null;
  active_from?: string | null;
  active_until?: string | null;
  evidence_type?: EvidenceType;
  count_target?: number | null;
};

export type ProgressImportFormRow = {
  tacticCode: string;
  date: string;
  status: string;
  count?: string | number | null;
  note?: string | null;
};

export type ProgressImportRequest =
  | { mode: "text"; text: string }
  | {
      mode: "form";
      startDate: string;
      commitmentName?: string | null;
      accountabilityActions?: string | null;
      rows: ProgressImportFormRow[];
    };

export type ProgressImportIssue = {
  lineNo?: number;
  message: string;
};

export type ParseProgressImportResult =
  | {
      ok: true;
      cycle: ProgressImportCycle;
      progress: ProgressImportEntry[];
    }
  | { ok: false; error: string; errors?: ProgressImportIssue[] };

export type ProgressImportOptions = {
  tactics: ProgressImportTactic[];
  today?: string;
};

const PLAN_HINT = "Visi, target, dan taktik ditetapkan di halaman Dashboard atau Rencana.";

/**
 * Beri kode T<target>.<taktik> pada taktik rencana yang sudah ada, mengikuti
 * urutan target lalu urutan taktik di dalam masing-masing target.
 */
export function buildProgressImportTactics<
  T extends {
    id: string;
    goal_id: string;
    title: string;
    schedule_type: ScheduleType;
    weekdays: number[] | null;
    due_week: number | null;
    period_start_week?: number | null;
    period_end_week?: number | null;
    active_from?: string | null;
    active_until?: string | null;
    evidence_type?: EvidenceType;
    count_target?: number | null;
  },
>(goals: { id: string }[], tactics: T[]): (T & { code: string })[] {
  const goalOrder = new Map(goals.map((goal, index) => [goal.id, index]));
  const counters = new Map<string, number>();
  const result: (T & { code: string })[] = [];
  for (const tactic of tactics) {
    const goalIndex = goalOrder.get(tactic.goal_id);
    if (goalIndex === undefined) continue;
    const tacticIndex = (counters.get(tactic.goal_id) ?? 0) + 1;
    counters.set(tactic.goal_id, tacticIndex);
    result.push({ ...tactic, code: `T${goalIndex + 1}.${tacticIndex}` });
  }
  return result;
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

function scheduledForProgress(tactic: ProgressImportTactic, date: string, startDate: string): boolean {
  if (tactic.schedule_type === "daily" || tactic.schedule_type === "weekdays") {
    const week = cycleWeek(startDate, date);
    const startWeek = tactic.period_start_week ?? 1;
    const endWeek = tactic.period_end_week ?? WEEKS;
    if (week < startWeek || week > endWeek) return false;
    if (tactic.schedule_type === "daily") return true;
    return (tactic.weekdays ?? []).includes(isoWeekday(date));
  }
  if (tactic.schedule_type === "due_week" && tactic.due_week !== null) {
    // Taktik bertenggat bisa dicatat sejak siklus dimulai sampai akhir minggu tenggat.
    const weekEnd = addDays(startDate, (tactic.due_week - 1) * 7 + 6);
    return date <= weekEnd;
  }
  return false;
}

/**
 * Tanggal yang ditampilkan di grid impor cepat untuk satu taktik.
 * Hanya kemunculan terjadwal sampai hari ini (dan di dalam siklus) yang
 * dihasilkan, sehingga sel yang tidak sesuai jadwal tidak pernah muncul.
 * Taktik bertenggat ditampilkan pada minggu tenggatnya saja.
 */
export function progressMatrixOccurrenceDates(
  tactic: ProgressImportTactic,
  startDate: string,
  today: string,
): string[] {
  if (!isValidDate(startDate) || !isValidDate(today)) return [];
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  const cutoff = today < cycleEnd ? today : cycleEnd;
  if (cutoff < startDate) return [];

  if (tactic.schedule_type === "due_week") {
    if (tactic.due_week === null || tactic.due_week < 1 || tactic.due_week > WEEKS) return [];
    const weekStart = addDays(startDate, (tactic.due_week - 1) * 7);
    const weekEnd = addDays(weekStart, 6);
    // Satu sel saja di minggu tenggat: tanggal akhir minggu, atau hari ini bila
    // tenggat belum lewat. Rincian tanggal lain tetap tersedia di mode daftar.
    const date = cutoff < weekEnd ? cutoff : weekEnd;
    if (date < weekStart) return [];
    return scheduledForProgress(tactic, date, startDate) ? [date] : [];
  }

  const dates: string[] = [];
  for (let date = startDate; date <= cutoff; date = addDays(date, 1)) {
    if (scheduledForProgress(tactic, date, startDate)) dates.push(date);
  }
  return dates;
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
    return { error: `Baris ${lineNo}: taktik ${code} tidak ada di rencana. ${PLAN_HINT} Kode taktik yang tersedia: ${[...tacticCodes].join(", ") || "(belum ada)"}.` };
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

function finalizeProgress(
  cycle: ProgressImportCycle,
  entries: ProgressImportEntry[],
  tactics: ProgressImportTactic[],
  today: string | undefined,
): ParseProgressImportResult {
  const { startDate } = cycle;
  if (!isValidDate(startDate)) return { ok: false, error: "Tanggal mulai wajib berupa tanggal valid YYYY-MM-DD." };
  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  if (!tactics.length) {
    return { ok: false, error: `Belum ada taktik di rencana. ${PLAN_HINT} Tambahkan taktik terlebih dahulu.` };
  }
  const tacticByCode = new Map(tactics.map((tactic) => [tactic.code.toUpperCase(), tactic]));
  const progress: ProgressImportEntry[] = [];
  const errors: ProgressImportIssue[] = [];

  for (const entry of entries) {
    const pushError = (message: string) => errors.push({ lineNo: entry.lineNo, message: `Baris ${entry.lineNo}: ${message}` });
    const tactic = tacticByCode.get(entry.tacticCode.toUpperCase());
    if (!tactic) {
      pushError(`taktik ${entry.tacticCode} tidak ada di rencana. Kode taktik yang tersedia: ${[...tacticByCode.keys()].join(", ")}.`);
      continue;
    }
    if (today) {
      const future = entry.dates.find((date) => date > today);
      if (future) {
        pushError(`tanggal progres ${future} belum tiba.`);
        continue;
      }
    }
    if (entry.dates.some((date) => date < startDate || date > cycleEnd)) {
      const outside = entry.dates.find((date) => date < startDate || date > cycleEnd)!;
      pushError(`tanggal ${outside} di luar siklus ${startDate} s/d ${cycleEnd}.`);
      continue;
    }
    if (entry.done && entry.workflowStatus !== null && entry.workflowStatus !== "DONE") {
      pushError(`status ${entry.workflowStatus} tidak bisa ditandai selesai.`);
      continue;
    }
    const scheduledDates = entry.dates.filter((date) => scheduledForProgress(tactic, date, startDate));
    if (!scheduledDates.length) {
      pushError(`tanggal ${entry.dates.join(", ")} bukan jadwal ${tactic.code} (${tactic.schedule_type}). Periksa jadwal taktik atau tanggal progres.`);
      continue;
    }
    if (!entry.fromRange && scheduledDates.length !== entry.dates.length) {
      const unscheduled = entry.dates.find((date) => !scheduledDates.includes(date))!;
      pushError(`${unscheduled} bukan jadwal ${tactic.code} (${tactic.schedule_type}). Periksa jadwal taktik atau tanggal progres.`);
      continue;
    }
    progress.push({ ...entry, dates: scheduledDates });
  }

  if (errors.length) {
    return { ok: false, error: errors[0].message, errors };
  }
  return { ok: true, cycle, progress };
}

/**
 * Parser mode teks: hanya bagian # SIKLUS dan # PROGRES. Visi/target/taktik
 * ditolak dengan pesan terarah karena sudah ditetapkan di Dashboard/Rencana.
 */
export function parseProgressImport(value: string, options: ProgressImportOptions): ParseProgressImportResult {
  if (typeof value !== "string" || !value.trim()) return { ok: false, error: "Tempelkan format impor progres terlebih dahulu." };
  if (value.length > 300_000) return { ok: false, error: "Teks impor maksimal 300.000 karakter." };
  if (options.today !== undefined && !isValidDate(options.today)) return { ok: false, error: "Tanggal acuan impor tidak valid." };
  if (!options.tactics.length) {
    return { ok: false, error: `Belum ada taktik di rencana. ${PLAN_HINT} Tambahkan taktik terlebih dahulu.` };
  }

  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  const cycleLines: { lineNo: number; raw: string }[] = [];
  const progressLines: { lineNo: number; raw: string }[] = [];
  let section: "siklus" | "progres" | null = null;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (raw.startsWith("#")) {
      const heading = raw.replace(/^#+/, "").trim();
      if (/^SIKLUS$/i.test(heading)) {
        section = "siklus";
      } else if (/^(PROGRES|PROGRESS|LOG\s+PROGRES)$/i.test(heading)) {
        section = "progres";
      } else if (/^(VISI|VISION\s+NODES|PETA\s+VISI|RELASI(\s+VISI)?|HUBUNGAN\s+VISI|RELATIONS|TARGET(\s*[&]?\s*(DAN\s+)?TAKTIK)?|RENCANA|TAKTIK)$/i.test(heading)) {
        return {
          ok: false,
          error: `Baris ${lineNo}: ${PLAN_HINT} Impor hanya menerima # SIKLUS dan # PROGRES.`,
        };
      } else {
        return { ok: false, error: `Baris ${lineNo}: bagian "${raw}" tidak dikenal. Gunakan # SIKLUS dan # PROGRES.` };
      }
      continue;
    }
    if (!raw) continue;
    if (section === "siklus") cycleLines.push({ lineNo, raw });
    else if (section === "progres") progressLines.push({ lineNo, raw });
    else return { ok: false, error: `Baris ${lineNo}: tulis bagian # SIKLUS atau # PROGRES terlebih dahulu.` };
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

  const tacticCodes = new Set(options.tactics.map((tactic) => tactic.code.toUpperCase()));
  const entries: ProgressImportEntry[] = [];
  const lineErrors: ProgressImportIssue[] = [];
  for (const item of progressLines) {
    const parsed = parseProgressLine(item.raw, item.lineNo, startDate, cycleEnd, tacticCodes);
    if (parsed.error) {
      lineErrors.push({ lineNo: item.lineNo, message: parsed.error });
      continue;
    }
    entries.push(parsed.entry!);
  }
  if (lineErrors.length) {
    return { ok: false, error: lineErrors[0].message, errors: lineErrors };
  }

  return finalizeProgress({ startDate, commitmentName, accountabilityActions }, entries, options.tactics, options.today);
}

/** Parser mode form terstruktur (tanpa teks). */
export function parseProgressImportForm(input: {
  startDate: string;
  commitmentName?: string | null;
  accountabilityActions?: string | null;
  rows: ProgressImportFormRow[];
}, options: ProgressImportOptions): ParseProgressImportResult {
  const today = options.today;
  if (today !== undefined && !isValidDate(today)) return { ok: false, error: "Tanggal acuan impor tidak valid." };
  if (!options.tactics.length) {
    return { ok: false, error: `Belum ada taktik di rencana. ${PLAN_HINT} Tambahkan taktik terlebih dahulu.` };
  }
  const startDate = (input.startDate ?? "").trim();
  if (!isValidDate(startDate)) return { ok: false, error: "Tanggal mulai wajib diisi dengan format YYYY-MM-DD." };
  if (today && startDate > today) return { ok: false, error: "Tanggal mulai tidak boleh di masa depan. Impor dipakai untuk siklus yang sudah berjalan." };

  const commitmentName = (input.commitmentName ?? "").trim();
  if (commitmentName.length > 200) return { ok: false, error: "Nama komitmen maksimal 200 karakter." };
  const accountabilityActions = (input.accountabilityActions ?? "").trim();
  if (accountabilityActions.length > 4000) return { ok: false, error: "Tindakan akuntabilitas maksimal 4.000 karakter." };
  if (!Array.isArray(input.rows)) return { ok: false, error: "Daftar progres tidak valid." };
  if (input.rows.length > 5000) return { ok: false, error: "Maksimal 5.000 baris progres sekali impor." };

  const cycleEnd = addDays(startDate, WEEKS * 7 - 1);
  const tacticCodes = new Set(options.tactics.map((tactic) => tactic.code.toUpperCase()));
  const entries: ProgressImportEntry[] = [];
  const rowErrors: ProgressImportIssue[] = [];

  for (let index = 0; index < input.rows.length; index++) {
    const row = input.rows[index];
    const lineNo = index + 1;
    const pushError = (message: string) => rowErrors.push({ lineNo, message: `Baris ${lineNo}: ${message}` });
    const tacticCode = String(row.tacticCode ?? "").trim().toUpperCase();
    const date = String(row.date ?? "").trim();
    const note = String(row.note ?? "").trim();
    const rawCount = row.count === null || row.count === undefined ? "" : String(row.count).trim();
    const rawStatus = String(row.status ?? "").trim();
    if (!tacticCode && !date && !note && !rawCount && (!rawStatus || rawStatus === "selesai")) continue;
    if (!tacticCode || !date) {
      pushError("pilih taktik dan tanggal progres.");
      continue;
    }
    if (!tacticCodes.has(tacticCode)) {
      pushError(`taktik ${tacticCode} tidak ada di rencana.`);
      continue;
    }
    if (!isValidDate(date)) {
      pushError("tanggal harus YYYY-MM-DD yang valid.");
      continue;
    }
    if (date < startDate || date > cycleEnd) {
      pushError(`tanggal ${date} di luar siklus ${startDate} s/d ${cycleEnd}.`);
      continue;
    }
    if (note.length > 2000) {
      pushError("catatan maksimal 2.000 karakter.");
      continue;
    }

    let count: number | null = null;
    if (rawCount) {
      if (!/^\d+$/.test(rawCount)) {
        pushError("jumlah harus berupa angka bulat 0–50.");
        continue;
      }
      count = Number(rawCount);
      if (count < 0 || count > 50) {
        pushError("jumlah harus 0–50.");
        continue;
      }
    }

    const status = parseStatusToken(rawStatus || "selesai");
    if (status.error) {
      pushError(status.error);
      continue;
    }
    const done = status.done ?? true;
    const workflowStatus = status.workflowStatus ?? null;
    if (done && workflowStatus !== null && workflowStatus !== "DONE") {
      pushError(`status ${workflowStatus} tidak bisa ditandai selesai.`);
      continue;
    }
    entries.push({
      lineNo,
      tacticCode,
      dates: [date],
      fromRange: false,
      done,
      count,
      workflowStatus: done && workflowStatus === null ? null : workflowStatus,
      note,
    });
  }

  const result = finalizeProgress(
    {
      startDate,
      commitmentName: commitmentName || null,
      accountabilityActions: accountabilityActions || null,
    },
    entries,
    options.tactics,
    today,
  );
  const finalizeErrors = result.ok ? [] : (result.errors ?? [{ message: result.error }]);
  const errors = [...rowErrors, ...finalizeErrors].sort((a, b) => (a.lineNo ?? 0) - (b.lineNo ?? 0));
  if (errors.length) {
    return { ok: false, error: errors[0].message, errors };
  }
  return result;
}

/** Contoh format impor untuk siklus yang mulai `startDate`, memakai kode taktik rencana yang ada. */
export function progressImportExample(startDate: string, tactics: ProgressImportTactic[], today?: string): string {
  const upper = today && today < addDays(startDate, WEEKS * 7 - 1) ? today : addDays(startDate, WEEKS * 7 - 1);
  const lines: string[] = [];
  for (const tactic of tactics) {
    const dates = progressMatrixOccurrenceDates(tactic, startDate, upper).slice(0, 3);
    if (!dates.length) continue;
    lines.push(
      `${tactic.code} = ${dates.join(", ")} | ${lines.length === 0 ? "selesai | catatan: Contoh catatan progres" : "belum"}`,
    );
  }
  return `# SIKLUS
mulai: ${startDate}
nama: Nama Lengkap
tindakan: Mencatat progres setiap malam dan melapor ke partner setiap Minggu.

# PROGRES
${lines.join("\n")}${lines.length ? "\n" : ""}`;
}
