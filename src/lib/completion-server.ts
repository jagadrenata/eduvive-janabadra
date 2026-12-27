import "server-only";
import { encrypt } from "@/lib/crypto";
import type { Supabase } from "@/lib/data";
import { localParts } from "@/lib/time";
import { fileKindForMethod, type CompletionMethod } from "@/lib/completion";
import { isMissingCompletionFeature } from "@/lib/completion-data";

export type TacticMethodRow = {
  id: string;
  cycle_id: string;
  goal_id?: string;
  completion_method: CompletionMethod;
  evidence_type?: string;
  count_target?: number | null;
};

export type ActivityKind =
  | "completed"
  | "uncompleted"
  | "status_changed"
  | "subtask_completed"
  | "subtask_uncompleted"
  | "file_uploaded"
  | "file_removed"
  | "approval_submitted"
  | "approval_approved"
  | "approval_rejected"
  | "updated";

export function tacticFeatureError(error: { code?: string; message?: string } | null | undefined, fallback: string): string {
  if (isMissingCompletionFeature(error)) {
    return "Fitur metode penyelesaian belum aktif di database. Jalankan migrasi terbaru di Supabase.";
  }
  return error?.message || fallback;
}

export async function logTacticActivity(
  supabase: Supabase,
  input: {
    tactic_id: string;
    cycle_id: string;
    user_id: string;
    actor_id?: string;
    log_date?: string | null;
    kind: ActivityKind;
    from_value?: string | null;
    to_value?: string | null;
    entity_id?: string | null;
  },
): Promise<void> {
  try {
    await supabase.from("tactic_activities").insert({
      tactic_id: input.tactic_id,
      cycle_id: input.cycle_id,
      user_id: input.user_id,
      actor_id: input.actor_id ?? input.user_id,
      log_date: input.log_date ?? null,
      kind: input.kind,
      from_value: input.from_value ?? null,
      to_value: input.to_value ?? null,
      entity_id: input.entity_id ?? null,
    });
  } catch {
    // Jejak aktivitas gagal dicatat tidak boleh membatalkan aksi utama.
  }
}

type ExistingLog = { done: boolean; completed_at: string | null; workflow_status: string | null };

async function readExistingLog(supabase: Supabase, tacticId: string, date: string): Promise<ExistingLog | null> {
  const full = await supabase
    .from("tactic_logs")
    .select("done, completed_at, workflow_status")
    .eq("tactic_id", tacticId)
    .eq("log_date", date)
    .maybeSingle();
  if (!full.error) {
    const data = full.data as ExistingLog | null;
    return data ? { done: Boolean(data.done), completed_at: data.completed_at ?? null, workflow_status: data.workflow_status ?? null } : null;
  }
  if (full.error.code === "42703") {
    const fallback = await supabase
      .from("tactic_logs")
      .select("done, completed_at")
      .eq("tactic_id", tacticId)
      .eq("log_date", date)
      .maybeSingle();
    const data = fallback.data as { done: boolean; completed_at: string | null } | null;
    return data ? { done: Boolean(data.done), completed_at: data.completed_at ?? null, workflow_status: null } : null;
  }
  return null;
}

async function countRows(
  supabase: Supabase,
  table: "tactic_subtasks" | "tactic_subtask_logs" | "tactic_files",
  filters: Record<string, string | boolean>,
): Promise<number> {
  let query = supabase.from(table).select("*", { count: "exact", head: true });
  for (const [column, value] of Object.entries(filters)) query = query.eq(column, value);
  const { count } = await query;
  return count ?? 0;
}

export type SyncCompletionResult = {
  ok: true;
  done: boolean;
  completedMinutes: number | null;
  changed: boolean;
} | {
  ok: false;
  error: string;
};

/**
 * Hitung ulang status selesai taktik berdasarkan metode penyelesaiannya.
 * Untuk metode subtask/file/foto, `tactic_logs.done` hanya menjadi true saat
 * syarat metode terpenuhi. Base coin tetap satu per taktik karena reward
 * dipicu oleh perubahan `tactic_logs.done`, bukan oleh baris subtask/file.
 */
export async function syncMethodCompletion(
  supabase: Supabase,
  input: {
    userId: string;
    cycleId: string;
    tactic: TacticMethodRow;
    date: string;
    timezone: string;
    today: string;
  },
): Promise<SyncCompletionResult> {
  const { tactic, date, timezone, today } = input;
  const method = tactic.completion_method;
  const existing = await readExistingLog(supabase, tactic.id, date);
  let desired = existing?.done ?? false;

  if (method === "status") {
    desired = existing?.workflow_status === "DONE";
  } else if (method === "subtask") {
    const total = await countRows(supabase, "tactic_subtasks", { tactic_id: tactic.id });
    const completed = total
      ? await countRows(supabase, "tactic_subtask_logs", { tactic_id: tactic.id, log_date: date, done: true })
      : 0;
    desired = total > 0 && completed >= total;
  } else if (method === "attachment" || method === "photo_evidence") {
    const kind = fileKindForMethod(method);
    desired = kind ? (await countRows(supabase, "tactic_files", { tactic_id: tactic.id, log_date: date, kind })) > 0 : false;
  } else {
    // boolean, activity_log, approval: done diatur oleh aksi masing-masing.
    return {
      ok: true,
      done: desired,
      completedMinutes: existing?.completed_at ? localParts(existing.completed_at, timezone).minutes : null,
      changed: false,
    };
  }

  const previousDone = existing?.done ?? false;
  const changed = desired !== previousDone || (!existing && desired);
  let completedAt: string | null = existing?.completed_at ?? null;
  if (desired) {
    if (!previousDone || !completedAt) {
      completedAt = date === today ? new Date().toISOString() : null;
    }
  } else {
    completedAt = null;
  }

  if (changed) {
    const row: Record<string, unknown> = {
      tactic_id: tactic.id,
      log_date: date,
      done: desired,
      completed_at: completedAt,
    };
    let { error } = await supabase.from("tactic_logs").upsert(row);
    if (error && (error.code === "42703" || error.code === "PGRST204")) {
      delete row.completed_at;
      ({ error } = await supabase.from("tactic_logs").upsert(row));
    }
    if (error) return { ok: false, error: tacticFeatureError(error, "Progres gagal disimpan. Coba lagi.") };

    await logTacticActivity(supabase, {
      tactic_id: tactic.id,
      cycle_id: input.cycleId,
      user_id: input.userId,
      log_date: date,
      kind: desired ? "completed" : "uncompleted",
      from_value: String(previousDone),
      to_value: String(desired),
    });
  }

  return {
    ok: true,
    done: desired,
    completedMinutes: completedAt ? localParts(completedAt, timezone).minutes : null,
    changed,
  };
}

/** Ganti seluruh subtask milik satu taktik (dipakai saat simpan rencana). */
export async function replaceSubtaskRows(
  supabase: Supabase,
  input: { cycleId: string; tacticId: string; titles: string[] },
): Promise<{ error?: string }> {
  const { error: deleteError } = await supabase.from("tactic_subtasks").delete().eq("tactic_id", input.tacticId);
  if (deleteError) return { error: tacticFeatureError(deleteError, "Subtask gagal diperbarui.") };
  if (!input.titles.length) return {};
  const rows = input.titles.map((title, index) => ({
    tactic_id: input.tacticId,
    cycle_id: input.cycleId,
    title: encrypt(title),
    sort_order: index,
  }));
  const { error: insertError } = await supabase.from("tactic_subtasks").insert(rows);
  if (insertError) return { error: tacticFeatureError(insertError, "Subtask gagal disimpan.") };
  return {};
}

/** Hapus subtask seluruh taktik yang akan diganti lewat mode teks. */
export async function clearCycleSubtasks(supabase: Supabase, cycleId: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("tactic_subtasks").delete().eq("cycle_id", cycleId);
  if (error) return { error: tacticFeatureError(error, "Subtask lama gagal dibersihkan.") };
  return {};
}

export async function insertSubtaskRows(
  supabase: Supabase,
  input: { cycleId: string; tacticId: string; titles: string[] },
): Promise<{ error?: string }> {
  if (!input.titles.length) return {};
  const rows = input.titles.map((title, index) => ({
    tactic_id: input.tacticId,
    cycle_id: input.cycleId,
    title: encrypt(title),
    sort_order: index,
  }));
  const { error } = await supabase.from("tactic_subtasks").insert(rows);
  if (error) return { error: tacticFeatureError(error, "Subtask gagal disimpan.") };
  return {};
}

export type FileViewRow = {
  id: string;
  tactic_id: string;
  kind: "attachment" | "photo_evidence";
  storage_path: string;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  answer: string;
  url: string | null;
  created_at: string;
};

/** Buat signed URL untuk file yang baru didaftarkan (dipakai respons aksi). */
export async function signedUrlForPath(supabase: Supabase, path: string): Promise<string | null> {
  try {
    const { data, error } = await supabase.storage.from("tactic-files").createSignedUrl(path, 3600);
    if (error) return null;
    return data?.signedUrl ?? null;
  } catch {
    return null;
  }
}
