"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt, encryptOpt } from "@/lib/crypto";
import {
  completionMethodLabel,
  fileKindForMethod,
  isCompletionMethod,
  MAX_TACTIC_FILE_BYTES,
  TACTIC_FILE_MIME_TYPES,
  TACTIC_FILES_BUCKET,
  usesManualEvidence,
  WORKFLOW_STATUSES,
  type CompletionMethod,
  type TacticFileKind,
  type WorkflowStatus,
} from "@/lib/completion";
import { logTacticActivity, signedUrlForPath, syncMethodCompletion, tacticFeatureError } from "@/lib/completion-server";
import { getProfile, requireActiveCycle, requireUser, type Supabase } from "@/lib/data";
import { progressEditableDates, todayIn } from "@/lib/schedule";
import { localParts, parseClock, zonedToUtcIso } from "@/lib/time";

const logSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  done: z.boolean().optional(),
  count: z.number().int().min(0).max(99).optional(),
  note: z.string().max(2000).optional(),
  client_id: z.string().trim().min(8).max(80).optional(),
});

/** completedMinutes: jam selesai (menit-dalam-hari, zona waktu pengguna), null bila belum ada. */
export type LogResult = { ok: true; done: boolean; count: number; completedMinutes: number | null } | { ok: false; error: string };

/** Kolom completed_at belum ada di database (migrasi belum dijalankan). */
const missingColumn = (code?: string) => code === "42703" || code === "PGRST204";

type TacticForLog = {
  id: string;
  cycle_id: string;
  completion_method: CompletionMethod;
  evidence_type: "check" | "count" | "note";
  count_target: number | null;
};

/** Ambil taktik + metode penyelesaian, dengan fallback boolean bila migrasi metode belum ada. */
async function loadTacticForLog(
  supabase: Supabase,
  tacticId: string,
  cycleId: string,
): Promise<TacticForLog | null> {
  type Row = {
    id: string;
    cycle_id: string;
    completion_method?: string | null;
    evidence_type: string;
    count_target: number | null;
  };
  const full = await supabase
    .from("tactics")
    .select("id, cycle_id, completion_method, evidence_type, count_target")
    .eq("id", tacticId)
    .eq("cycle_id", cycleId)
    .maybeSingle();
  if (!full.error) {
    const row = full.data as Row | null;
    if (!row) return null;
    return {
      id: row.id,
      cycle_id: row.cycle_id,
      completion_method: isCompletionMethod(row.completion_method) ? row.completion_method : "boolean",
      evidence_type: row.evidence_type as "check" | "count" | "note",
      count_target: row.count_target,
    };
  }
  if (missingColumn(full.error.code)) {
    const fallback = await supabase
      .from("tactics")
      .select("id, cycle_id, evidence_type, count_target")
      .eq("id", tacticId)
      .eq("cycle_id", cycleId)
      .maybeSingle();
    const row = fallback.data as Row | null;
    if (!row) return null;
    return {
      id: row.id,
      cycle_id: row.cycle_id,
      completion_method: "boolean",
      evidence_type: row.evidence_type as "check" | "count" | "note",
      count_target: row.count_target,
    };
  }
  return null;
}

async function assertEditable(date: string) {
  const cycle = await requireActiveCycle();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (!progressEditableDates(cycle.start_date, today, cycle.progress_edit_until).includes(date)) {
    if (date > today) throw new Error("Tanggal ini belum tiba.");
    throw new Error("Tanggal ini sudah terkunci. Ajukan perubahan progres lewat tiket agar admin membuka kunci sementara.");
  }
  return cycle;
}

export async function setLog(input: z.input<typeof logSchema>): Promise<LogResult> {
  const parsed = logSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data tidak valid." };
  const { tactic_id, date } = parsed.data;

  try {
    const cycle = await assertEditable(date);
    const { supabase, userId } = await requireUser();
    const tactic = await loadTacticForLog(supabase, tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    if (!usesManualEvidence(tactic.completion_method)) {
      return {
        ok: false,
        error: `Taktik ini memakai metode ${completionMethodLabel(tactic.completion_method)}. Gunakan kontrol metode tersebut di halaman Hari ini.`,
      };
    }

    const { timezone } = await getProfile();
    type ExistingLog = { count: number; note: string | null; done: boolean; completed_at?: string | null; client_id?: string | null };
    const fullExisting = await supabase
      .from("tactic_logs")
      .select("count, note, done, completed_at, client_id")
      .eq("tactic_id", tactic_id)
      .eq("log_date", date)
      .maybeSingle();
    let existingData: ExistingLog | null = (fullExisting.data as ExistingLog | null) ?? null;
    if (fullExisting.error && missingColumn(fullExisting.error.code)) {
      const fallback = await supabase.from("tactic_logs").select("count, note, done, client_id").eq("tactic_id", tactic_id).eq("log_date", date).maybeSingle();
      existingData = (fallback.data as ExistingLog | null) ?? null;
    }
    // Idempotensi sinkronisasi offline: client_id yang sama sudah diterapkan → kembalikan state sekarang.
    if (parsed.data.client_id && existingData?.client_id === parsed.data.client_id) {
      const at = existingData.completed_at;
      return {
        ok: true,
        done: existingData.done,
        count: existingData.count,
        completedMinutes: at ? localParts(at, timezone).minutes : null,
      };
    }
    const existing = existingData;
    const count = parsed.data.count ?? existing?.count ?? 0;
    const note = parsed.data.note;

    let done: boolean;
    if (tactic.evidence_type === "count") done = count >= (tactic.count_target ?? 1);
    else if (tactic.evidence_type === "note") done = note !== undefined ? note.trim().length > 0 : Boolean(existing?.note);
    else done = parsed.data.done ?? false;

    const row: Record<string, unknown> = { tactic_id, log_date: date, done, count };
    if (note !== undefined) row.note = encryptOpt(note);
    if (parsed.data.client_id) row.client_id = parsed.data.client_id;

    // Jam selesai: dicatat saat berubah menjadi selesai di hari ini; dihapus bila dibatalkan.
    // Untuk hari yang sudah lewat, pengguna mengisinya sendiri lewat setCompletionTime.
    const nowIso = new Date().toISOString();
    let completedMinutes: number | null | undefined;
    if (!done) {
      row.completed_at = null;
      completedMinutes = null;
    } else if (!existing?.done) {
      const isToday = date === todayIn(timezone);
      row.completed_at = isToday ? nowIso : null;
      completedMinutes = isToday ? localParts(nowIso, timezone).minutes : null;
    }

    let { error } = await supabase.from("tactic_logs").upsert(row);
    if (error && missingColumn(error.code) && ("completed_at" in row || "client_id" in row)) {
      delete row.completed_at;
      delete row.client_id;
      completedMinutes = null;
      ({ error } = await supabase.from("tactic_logs").upsert(row));
    }
    if (error && error.code === "23505" && parsed.data.client_id) {
      // Balapan dua kiriman dengan client_id sama: baris sudah tersimpan oleh kiriman lain.
      const { data } = await supabase
        .from("tactic_logs")
        .select("done, count, completed_at")
        .eq("tactic_id", tactic_id)
        .eq("log_date", date)
        .maybeSingle();
      if (data) {
        const at = (data as { completed_at?: string | null }).completed_at;
        return { ok: true, done: Boolean(data.done), count: Number(data.count) || 0, completedMinutes: at ? localParts(at, timezone).minutes : null };
      }
    }
    if (error) return { ok: false, error: "Gagal menyimpan. Coba lagi." };
    if (completedMinutes === undefined) {
      // Tetap selesai (misalnya hitungan bertambah): pertahankan jam yang sudah tercatat.
      const { data } = await supabase.from("tactic_logs").select("completed_at").eq("tactic_id", tactic_id).eq("log_date", date).maybeSingle();
      const at = (data as { completed_at?: string | null } | null)?.completed_at;
      completedMinutes = at ? localParts(at, timezone).minutes : null;
    }

    if (tactic.completion_method === "activity_log") {
      const wasDone = Boolean(existing?.done);
      const wasCount = existing?.count ?? 0;
      if (wasDone !== done) {
        await logTacticActivity(supabase, {
          tactic_id,
          cycle_id: cycle.id,
          user_id: userId,
          log_date: date,
          kind: done ? "completed" : "uncompleted",
          from_value: String(wasDone),
          to_value: String(done),
        });
      } else if (wasCount !== count || note !== undefined) {
        await logTacticActivity(supabase, {
          tactic_id,
          cycle_id: cycle.id,
          user_id: userId,
          log_date: date,
          kind: "updated",
          from_value: `hitungan:${wasCount}`,
          to_value: `hitungan:${count}${note !== undefined ? ";catatan" : ""}`,
        });
      }
    }

    await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
    revalidatePath("/dashboard");
    revalidatePath("/hari-ini");
    revalidatePath("/rencana/target");
    revalidatePath("/dompet");
    return { ok: true, done, count, completedMinutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Gagal menyimpan." };
  }
}

/** Ubah jam selesai sebuah taktik ("HH:MM", zona waktu pengguna), atau hapus dengan null. */
export async function setCompletionTime(tacticId: string, date: string, time: string | null): Promise<{ ok: true; completedMinutes: number | null } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(tacticId).success || !z.iso.date().safeParse(date).success) return { ok: false, error: "Data tidak valid." };
  const minutes = time === null ? null : parseClock(time);
  if (time !== null && minutes === null) return { ok: false, error: "Format jam tidak valid." };
  try {
    const cycle = await assertEditable(date);
    const { supabase } = await requireUser();
    const { timezone } = await getProfile();
    const iso = time === null ? null : zonedToUtcIso(date, time, timezone);
    if (iso && iso > new Date().toISOString()) return { ok: false, error: "Jam selesai tidak boleh di masa depan." };

    const { data: tactic } = await supabase.from("tactics").select("id").eq("id", tacticId).eq("cycle_id", cycle.id).maybeSingle();
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    const { data: updated, error } = await supabase
      .from("tactic_logs")
      .update({ completed_at: iso })
      .eq("tactic_id", tacticId)
      .eq("log_date", date)
      .eq("done", true)
      .select("tactic_id");
    if (error) return { ok: false, error: missingColumn(error.code) ? "Fitur jam selesai belum aktif: jalankan migrasi database terbaru." : "Jam gagal disimpan." };
    if (!updated?.length) return { ok: false, error: "Centang taktiknya dulu sebelum mengisi jam selesai." };
    revalidatePath("/dashboard");
    return { ok: true, completedMinutes: minutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Jam gagal disimpan." };
  }
}

export async function saveDailyNote(date: string, note: string): Promise<{ ok: boolean; error?: string }> {
  if (!z.iso.date().safeParse(date).success || note.length > 4000) return { ok: false, error: "Data tidak valid." };
  try {
    const cycle = await assertEditable(date);
    const { supabase } = await requireUser();
    const { error } = await supabase.from("daily_notes").upsert({ cycle_id: cycle.id, note_date: date, note: encryptOpt(note) });
    if (error) return { ok: false, error: "Catatan gagal disimpan." };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Catatan gagal disimpan." };
  }
}

// ---------------------------------------------------------------------------
// Metode penyelesaian: status, subtask, file/foto, persetujuan
// ---------------------------------------------------------------------------

async function bumpActivity(supabase: Supabase, userId: string) {
  await supabase.from("profiles").update({ last_active_at: new Date().toISOString() }).eq("id", userId);
}

function revalidateToday() {
  revalidatePath("/dashboard");
  revalidatePath("/hari-ini");
  revalidatePath("/rencana/target");
  revalidatePath("/dompet");
  revalidatePath("/persetujuan");
}

// --- Status / alur kerja ---------------------------------------------------

const workflowSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  status: z.enum(WORKFLOW_STATUSES as unknown as [WorkflowStatus, ...WorkflowStatus[]]),
});

export type WorkflowResult =
  | { ok: true; done: boolean; workflowStatus: WorkflowStatus; completedMinutes: number | null }
  | { ok: false; error: string };

export async function setWorkflowStatus(input: z.input<typeof workflowSchema>): Promise<WorkflowResult> {
  const parsed = workflowSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data status tidak valid." };
  const { tactic_id, date, status } = parsed.data;
  try {
    const cycle = await assertEditable(date);
    const { supabase, userId } = await requireUser();
    const tactic = await loadTacticForLog(supabase, tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    if (tactic.completion_method !== "status") {
      return { ok: false, error: "Taktik ini tidak memakai metode status." };
    }

    const { timezone } = await getProfile();
    const today = todayIn(timezone);
    const existingRes = await supabase
      .from("tactic_logs")
      .select("done, completed_at, workflow_status")
      .eq("tactic_id", tactic_id)
      .eq("log_date", date)
      .maybeSingle();
    if (existingRes.error && existingRes.error.code !== "PGRST116") {
      return { ok: false, error: tacticFeatureError(existingRes.error, "Status gagal dimuat. Coba lagi.") };
    }
    const existing = existingRes.data as { done: boolean; completed_at: string | null; workflow_status: string | null } | null;
    const previousStatus = existing?.workflow_status ?? null;
    const wasDone = Boolean(existing?.done);
    const done = status === "DONE";
    const nowIso = new Date().toISOString();
    let completedAt: string | null = null;
    if (done) {
      if (wasDone && existing?.completed_at) completedAt = existing.completed_at;
      else completedAt = date === today ? nowIso : null;
    }

    const { error } = await supabase.from("tactic_logs").upsert({
      tactic_id,
      log_date: date,
      done,
      workflow_status: status,
      completed_at: completedAt,
    });
    if (error) return { ok: false, error: tacticFeatureError(error, "Status gagal disimpan. Coba lagi.") };

    if (previousStatus !== status) {
      await logTacticActivity(supabase, {
        tactic_id,
        cycle_id: cycle.id,
        user_id: userId,
        log_date: date,
        kind: "status_changed",
        from_value: previousStatus ?? "TODO",
        to_value: status,
      });
    }
    if (wasDone !== done) {
      await logTacticActivity(supabase, {
        tactic_id,
        cycle_id: cycle.id,
        user_id: userId,
        log_date: date,
        kind: done ? "completed" : "uncompleted",
        from_value: String(wasDone),
        to_value: String(done),
      });
    }

    await bumpActivity(supabase, userId);
    revalidateToday();
    return {
      ok: true,
      done,
      workflowStatus: status,
      completedMinutes: completedAt ? localParts(completedAt, timezone).minutes : null,
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Status gagal disimpan." };
  }
}

// --- Subtask / checklist ---------------------------------------------------

const subtaskLogSchema = z.object({
  tactic_id: z.uuid(),
  subtask_id: z.uuid(),
  date: z.iso.date(),
  done: z.boolean(),
});

export type SubtaskLogResult =
  | { ok: true; subtaskDone: boolean; done: boolean; completedMinutes: number | null }
  | { ok: false; error: string };

export async function setSubtaskLog(input: z.input<typeof subtaskLogSchema>): Promise<SubtaskLogResult> {
  const parsed = subtaskLogSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data subtask tidak valid." };
  const { tactic_id, subtask_id, date, done } = parsed.data;
  try {
    const cycle = await assertEditable(date);
    const { supabase, userId } = await requireUser();
    const tactic = await loadTacticForLog(supabase, tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    if (tactic.completion_method !== "subtask") {
      return { ok: false, error: "Taktik ini tidak memakai metode subtask." };
    }

    const { data: subtask } = await supabase
      .from("tactic_subtasks")
      .select("id")
      .eq("id", subtask_id)
      .eq("tactic_id", tactic_id)
      .maybeSingle();
    if (!subtask) return { ok: false, error: "Subtask tidak ditemukan." };

    const { timezone } = await getProfile();
    const today = todayIn(timezone);
    const { error } = await supabase.from("tactic_subtask_logs").upsert({
      subtask_id,
      tactic_id,
      log_date: date,
      done,
      completed_at: done ? (date === today ? new Date().toISOString() : null) : null,
    });
    if (error) return { ok: false, error: tacticFeatureError(error, "Subtask gagal disimpan. Coba lagi.") };

    await logTacticActivity(supabase, {
      tactic_id,
      cycle_id: cycle.id,
      user_id: userId,
      log_date: date,
      kind: done ? "subtask_completed" : "subtask_uncompleted",
      from_value: String(!done),
      to_value: String(done),
      entity_id: subtask_id,
    });

    const synced = await syncMethodCompletion(supabase, {
      userId,
      cycleId: cycle.id,
      tactic: { id: tactic.id, cycle_id: tactic.cycle_id, completion_method: tactic.completion_method },
      date,
      timezone,
      today,
    });
    if (!synced.ok) return { ok: false, error: synced.error };

    await bumpActivity(supabase, userId);
    revalidateToday();
    return { ok: true, subtaskDone: done, done: synced.done, completedMinutes: synced.completedMinutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Subtask gagal disimpan." };
  }
}

// --- File / lampiran & foto bukti ------------------------------------------

const fileAddSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  kind: z.enum(["attachment", "photo_evidence"]),
  storage_path: z.string().min(3).max(500),
  file_name: z.string().trim().min(1).max(200),
  mime_type: z.string().max(120).nullable().optional(),
  size_bytes: z.number().int().min(0).max(MAX_TACTIC_FILE_BYTES).nullable().optional(),
  answer: z.string().max(1000).optional(),
});

export type AddedTacticFile = {
  id: string;
  kind: TacticFileKind;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  answer: string;
  url: string | null;
  created_at: string;
};

export type FileAddResult =
  | { ok: true; file: AddedTacticFile; done: boolean; completedMinutes: number | null }
  | { ok: false; error: string };

export async function addTacticFile(input: z.input<typeof fileAddSchema>): Promise<FileAddResult> {
  const parsed = fileAddSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data file tidak valid." };
  const data = parsed.data;
  try {
    const cycle = await assertEditable(data.date);
    const { supabase, userId } = await requireUser();
    const tactic = await loadTacticForLog(supabase, data.tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    const expectedKind = fileKindForMethod(tactic.completion_method);
    if (!expectedKind || expectedKind !== data.kind) {
      return { ok: false, error: "Jenis file tidak sesuai dengan metode penyelesaian taktik." };
    }

    const prefix = `${userId}/`;
    if (!data.storage_path.startsWith(prefix) || data.storage_path.includes("..")) {
      return { ok: false, error: "Lokasi file tidak valid." };
    }
    const mime = data.mime_type?.trim() || null;
    if (mime && !(TACTIC_FILE_MIME_TYPES as readonly string[]).includes(mime)) {
      return { ok: false, error: "Jenis file tidak didukung." };
    }
    if ((data.size_bytes ?? 0) > MAX_TACTIC_FILE_BYTES) {
      return { ok: false, error: "Ukuran file maksimal 10 MB." };
    }

    const answer = data.kind === "photo_evidence" ? (data.answer ?? "").trim() : "";
    const { data: inserted, error } = await supabase
      .from("tactic_files")
      .insert({
        tactic_id: data.tactic_id,
        cycle_id: cycle.id,
        user_id: userId,
        log_date: data.date,
        kind: data.kind,
        storage_path: data.storage_path,
        file_name: encrypt(data.file_name),
        mime_type: mime,
        size_bytes: data.size_bytes ?? null,
        answer: answer ? encrypt(answer) : null,
      })
      .select("id, created_at")
      .single();
    if (error || !inserted) {
      return { ok: false, error: tacticFeatureError(error, "File gagal dicatat. Coba lagi.") };
    }
    const row = inserted as { id: string; created_at: string };

    await logTacticActivity(supabase, {
      tactic_id: data.tactic_id,
      cycle_id: cycle.id,
      user_id: userId,
      log_date: data.date,
      kind: "file_uploaded",
      to_value: data.kind,
      entity_id: row.id,
    });

    const { timezone } = await getProfile();
    const today = todayIn(timezone);
    const synced = await syncMethodCompletion(supabase, {
      userId,
      cycleId: cycle.id,
      tactic: { id: tactic.id, cycle_id: tactic.cycle_id, completion_method: tactic.completion_method },
      date: data.date,
      timezone,
      today,
    });
    if (!synced.ok) {
      await supabase.from("tactic_files").delete().eq("id", row.id);
      return { ok: false, error: synced.error };
    }

    const url = await signedUrlForPath(supabase, data.storage_path);
    await bumpActivity(supabase, userId);
    revalidateToday();
    return {
      ok: true,
      done: synced.done,
      completedMinutes: synced.completedMinutes,
      file: {
        id: row.id,
        kind: data.kind,
        file_name: data.file_name,
        mime_type: mime,
        size_bytes: data.size_bytes ?? null,
        answer,
        url,
        created_at: row.created_at,
      },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "File gagal dicatat." };
  }
}

export type RemoveFileResult = { ok: true; done: boolean; completedMinutes: number | null } | { ok: false; error: string };

export async function deleteTacticFile(fileId: string): Promise<RemoveFileResult> {
  if (!z.uuid().safeParse(fileId).success) return { ok: false, error: "Data file tidak valid." };
  try {
    const { supabase, userId } = await requireUser();
    type FileRow = { id: string; tactic_id: string; cycle_id: string; log_date: string; kind: string; storage_path: string };
    const { data: file } = await supabase
      .from("tactic_files")
      .select("id, tactic_id, cycle_id, log_date, kind, storage_path")
      .eq("id", fileId)
      .eq("user_id", userId)
      .maybeSingle();
    const row = file as FileRow | null;
    if (!row) return { ok: false, error: "File tidak ditemukan." };
    const cycle = await assertEditable(row.log_date);
    const tactic = await loadTacticForLog(supabase, row.tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };

    const { error } = await supabase.from("tactic_files").delete().eq("id", fileId).eq("user_id", userId);
    if (error) return { ok: false, error: tacticFeatureError(error, "File gagal dihapus. Coba lagi.") };
    try {
      await supabase.storage.from(TACTIC_FILES_BUCKET).remove([row.storage_path]);
    } catch {
      // Pembersihan objek storage gagal tidak membatalkan penghapusan catatan file.
    }

    await logTacticActivity(supabase, {
      tactic_id: row.tactic_id,
      cycle_id: cycle.id,
      user_id: userId,
      log_date: row.log_date,
      kind: "file_removed",
      from_value: row.kind,
      entity_id: fileId,
    });

    const { timezone } = await getProfile();
    const today = todayIn(timezone);
    const synced = await syncMethodCompletion(supabase, {
      userId,
      cycleId: cycle.id,
      tactic: { id: tactic.id, cycle_id: tactic.cycle_id, completion_method: tactic.completion_method },
      date: row.log_date,
      timezone,
      today,
    });
    if (!synced.ok) return { ok: false, error: synced.error };

    await bumpActivity(supabase, userId);
    revalidateToday();
    return { ok: true, done: synced.done, completedMinutes: synced.completedMinutes };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "File gagal dihapus." };
  }
}

export async function setTacticFileAnswer(fileId: string, answer: string): Promise<{ ok: boolean; error?: string }> {
  if (!z.uuid().safeParse(fileId).success || typeof answer !== "string" || answer.length > 1000) {
    return { ok: false, error: "Jawaban tidak valid." };
  }
  try {
    const { supabase, userId } = await requireUser();
    const { data: file } = await supabase
      .from("tactic_files")
      .select("id, kind, log_date")
      .eq("id", fileId)
      .eq("user_id", userId)
      .maybeSingle();
    const row = file as { id: string; kind: string; log_date: string } | null;
    if (!row) return { ok: false, error: "File tidak ditemukan." };
    if (row.kind !== "photo_evidence") return { ok: false, error: "Jawaban hanya untuk bukti foto." };
    await assertEditable(row.log_date);
    const trimmed = answer.trim();
    const { error } = await supabase
      .from("tactic_files")
      .update({ answer: trimmed ? encrypt(trimmed) : null })
      .eq("id", fileId)
      .eq("user_id", userId);
    if (error) return { ok: false, error: tacticFeatureError(error, "Jawaban gagal disimpan.") };
    revalidatePath("/hari-ini");
    revalidatePath("/persetujuan");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Jawaban gagal disimpan." };
  }
}

// --- Persetujuan / verifikasi ----------------------------------------------

const approvalSubmitSchema = z.object({
  tactic_id: z.uuid(),
  date: z.iso.date(),
  approver_id: z.uuid("Pilih verifikator."),
  note: z.string().max(1000).optional(),
});

export type ApprovalSubmitResult =
  | { ok: true; approval: { id: string; status: "pending"; approver_id: string; note: string } }
  | { ok: false; error: string };

export async function submitTacticApproval(
  input: z.input<typeof approvalSubmitSchema>,
): Promise<ApprovalSubmitResult> {
  const parsed = approvalSubmitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Data persetujuan tidak valid." };
  const { tactic_id, date, approver_id } = parsed.data;
  const note = parsed.data.note?.trim() ?? "";
  try {
    const cycle = await assertEditable(date);
    const { supabase, userId } = await requireUser();
    const tactic = await loadTacticForLog(supabase, tactic_id, cycle.id);
    if (!tactic) return { ok: false, error: "Taktik tidak ditemukan." };
    if (tactic.completion_method !== "approval") {
      return { ok: false, error: "Taktik ini tidak memakai metode persetujuan." };
    }
    const { data, error } = await supabase.rpc("submit_tactic_approval", {
      p_tactic: tactic_id,
      p_log_date: date,
      p_approver: approver_id,
      p_note: note ? encrypt(note) : null,
    });
    if (error) {
      if (error.code === "PGRST202" || error.code === "42883") {
        return { ok: false, error: "Fitur persetujuan belum aktif di database. Jalankan migrasi terbaru di Supabase." };
      }
      return { ok: false, error: error.message || "Permintaan persetujuan gagal dikirim." };
    }
    await bumpActivity(supabase, userId);
    revalidateToday();
    return {
      ok: true,
      approval: { id: String(data), status: "pending", approver_id, note },
    };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Permintaan persetujuan gagal dikirim." };
  }
}
