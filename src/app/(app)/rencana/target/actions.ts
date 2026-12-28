"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isPlanEditable } from "@/lib/commitment";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { COMPLETION_METHODS, parseSubtaskLines, validateSubtaskTitles, type CompletionMethod } from "@/lib/completion";
import { replaceSubtaskRows } from "@/lib/completion-server";
import { getCurrentCycle, getProfile, requireUser, type Cycle, type Supabase } from "@/lib/data";
import { loadAcceptedPartners } from "@/lib/partners";
import { persistPlanText } from "@/lib/plan-text-server";
import { addDays, cycleWeek, formatDate, nextWeekStart, periodDateRange, todayIn, weekStartDate, WEEKS } from "@/lib/schedule";
import type { ActionState } from "@/components/common";

const LOCKED_MESSAGE = "Siklus sudah dimulai. Target dan taktik tidak bisa diubah atau dihapus; kirim tiket dengan alasan yang kuat untuk meminta perubahan.";

async function assertPlanUnlocked(cycle: Cycle): Promise<string | null> {
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  return isPlanEditable(cycle.start_date, today, cycle.plan_edit_until) ? null : LOCKED_MESSAGE;
}

const text = (max = 4000) => z.string().trim().max(max);
const optionalTime = z
  .string()
  .trim()
  .refine((value) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), "Format waktu acuan tidak valid.");
const optionalNumber = z
  .string()
  .trim()
  .transform((s) => (s === "" ? null : Number(s.replace(",", "."))))
  .refine((n) => n === null || Number.isFinite(n), "Indikator harus berupa angka.");

function parse<T>(schema: z.ZodType<T>, formData: FormData): { data?: T; error?: string } {
  const raw: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$")) continue;
    const values = formData.getAll(key);
    raw[key] = key === "weekdays" ? values : values[0];
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? { data: parsed.data } : { error: parsed.error.issues[0].message };
}

async function nextSortOrder(supabase: Supabase, table: "goals" | "tactics", cycleId: string) {
  const { data } = await supabase.from(table).select("sort_order").eq("cycle_id", cycleId).order("sort_order", { ascending: false }).limit(1);
  return (data?.[0]?.sort_order ?? -1) + 1;
}

function revalidatePlan() {
  revalidatePath("/rencana/target");
  revalidatePath("/rencana/visi");
  revalidatePath("/hari-ini");
  revalidatePath("/dashboard");
  revalidatePath("/skor");
  revalidatePath("/cetak");
}

// ---------------------------------------------------------------------------
// CRUD Target
// ---------------------------------------------------------------------------

const goalSchema = z.object({
  id: z.string().trim().optional(),
  vision_id: z.uuid("Pilih visi yang didukung target ini."),
  title: text(200).min(1, "Judul target wajib diisi."),
  why_important: text().min(1, "Isi alasan kenapa target ini penting."),
  what_changes: text().min(1, "Isi apa yang berbeda jika target ini tercapai."),
  metric_start: optionalNumber,
  metric_target: optionalNumber,
  metric_unit: text(30).default(""),
});

export async function upsertGoal(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parse(goalSchema, formData);
  if (!data) return { error };
  if (data.metric_target === null && data.metric_start !== null) return { error: "Isi angka target, atau kosongkan angka awal." };

  const cycle = await getCurrentCycle();
  if (!cycle) return { error: "Belum ada rencana." };
  const locked = await assertPlanUnlocked(cycle);
  if (locked) return { error: locked };
  const { supabase } = await requireUser();
  const { data: vision } = await supabase.from("visions").select("id").eq("id", data.vision_id).eq("cycle_id", cycle.id).maybeSingle();
  if (!vision) return { error: "Visi yang dipilih tidak ditemukan di rencana ini." };

  const row = {
    vision_id: data.vision_id,
    title: encrypt(data.title),
    why_important: encrypt(data.why_important),
    what_changes: encrypt(data.what_changes),
    metric_start: data.metric_target === null ? null : (data.metric_start ?? 0),
    metric_target: data.metric_target,
    metric_unit: data.metric_unit || null,
  };

  if (data.id && z.uuid().safeParse(data.id).success) {
    const { error: updateError } = await supabase.from("goals").update(row).eq("id", data.id).eq("cycle_id", cycle.id);
    if (updateError) return { error: "Target gagal diperbarui. Coba lagi." };
    revalidatePlan();
    return { ok: true, message: "Target diperbarui." };
  }

  const { error: insertError } = await supabase.from("goals").insert({
    ...row,
    cycle_id: cycle.id,
    metric_current: row.metric_start,
    sort_order: await nextSortOrder(supabase, "goals", cycle.id),
  });
  if (insertError) return { error: "Target gagal disimpan. Coba lagi." };
  revalidatePlan();
  return { ok: true, message: "Target ditambahkan. Tambahkan taktik untuk target ini." };
}

async function hasTacticHistory(supabase: Supabase, tacticIds: string[]): Promise<boolean> {
  if (!tacticIds.length) return false;
  const checks = await Promise.all(
    ["tactic_logs", "tactic_subtask_logs", "tactic_files", "tactic_activities", "tactic_approvals"].map((table) =>
      supabase.from(table).select("*", { count: "exact", head: true }).in("tactic_id", tacticIds),
    ),
  );
  // Tabel fitur metode mungkin belum ada bila migrasi belum dijalankan; abaikan error tersebut.
  return checks.some((result) => !result.error && (result.count ?? 0) > 0);
}

export async function deleteGoal(goalId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(goalId).success) return { ok: false, error: "ID target tidak valid." };
  const cycle = await getCurrentCycle();
  if (!cycle) return { ok: false, error: "Belum ada rencana." };
  const locked = await assertPlanUnlocked(cycle);
  if (locked) return { ok: false, error: locked };
  const { supabase } = await requireUser();

  const { count } = await supabase.from("goals").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if ((count ?? 0) <= 1) return { ok: false, error: "Minimal harus ada satu target dalam siklus." };

  const { data: goalTactics } = await supabase
    .from("tactics")
    .select("id")
    .eq("goal_id", goalId)
    .eq("cycle_id", cycle.id);
  const tacticIds = ((goalTactics ?? []) as { id: string }[]).map((tactic) => tactic.id);
  if (await hasTacticHistory(supabase, tacticIds)) {
    return {
      ok: false,
      error: "Target ini sudah memiliki riwayat eksekusi sehingga tidak bisa dihapus agar riwayat metode dan catatannya tetap tersimpan.",
    };
  }

  const { error } = await supabase.from("goals").delete().eq("id", goalId).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Target gagal dihapus." };
  revalidatePlan();
  return { ok: true };
}

// ---------------------------------------------------------------------------
// CRUD Taktik (perubahan diterapkan mulai minggu berikutnya)
// ---------------------------------------------------------------------------

const completionMethodSchema = z.enum(
  COMPLETION_METHODS as unknown as [CompletionMethod, ...CompletionMethod[]],
  "Pilih metode penyelesaian.",
);

const tacticSchema = z
  .object({
    id: z.string().trim().optional(),
    goal_id: z.uuid("Pilih target untuk taktik ini."),
    title: text(200).min(1, "Tulis tindakan taktiknya."),
    schedule_type: z.enum(["daily", "weekdays", "due_week"], "Pilih batas waktu."),
    weekdays: z.array(z.coerce.number().int().min(1).max(7)).default([]),
    due_week: z.coerce.number().int().min(1).max(WEEKS).optional(),
    period_start_week: z.coerce.number().int().min(1, "Minggu awal periode minimal 1.").max(WEEKS).optional(),
    period_end_week: z.coerce.number().int().min(1, "Minggu akhir periode minimal 1.").max(WEEKS).optional(),
    start_time: optionalTime.optional().default(""),
    evidence_type: z.enum(["check", "count", "note"], "Pilih bukti eksekusi."),
    count_target: z.coerce.number().int().min(1, "Target hitungan minimal 1.").max(50, "Target hitungan maksimal 50.").optional(),
    completion_method: completionMethodSchema.default("boolean"),
    evidence_question: text(300).optional().default(""),
    subtasks: text(8000).optional().default(""),
    approver_id: z.string().trim().optional().default(""),
  })
  .refine((t) => t.schedule_type !== "weekdays" || t.weekdays.length > 0, "Pilih minimal satu hari.")
  .refine((t) => t.schedule_type !== "due_week" || t.due_week !== undefined, "Pilih minggu tenggat.")
  .refine(
    (t) => (t.period_start_week ?? 1) <= (t.period_end_week ?? 12),
    "Minggu awal periode tidak boleh setelah minggu akhir periode.",
  )
  .refine((t) => t.evidence_type !== "count" || t.count_target !== undefined, "Isi jumlah target untuk taktik hitungan.");

function completionColumnMessage(code?: string) {
  return code === "42703" || code === "PGRST204"
    ? "Fitur metode penyelesaian atau periode taktik belum aktif di database. Jalankan migrasi terbaru di Supabase."
    : code === "23514"
      ? "Periode taktik tidak valid. Pastikan minggu awal tidak melewati minggu akhir."
      : null;
}

export async function upsertTactic(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parse(tacticSchema, formData);
  if (!data) return { error };

  const method = data.completion_method;
  let subtaskTitles = parseSubtaskLines(data.subtasks);
  if (method === "subtask") {
    if (!subtaskTitles.length) return { error: "Tulis minimal satu subtask untuk metode subtask/checklist." };
    const subtaskError = validateSubtaskTitles(subtaskTitles);
    if (subtaskError) return { error: subtaskError };
  } else {
    subtaskTitles = [];
  }

  const cycle = await getCurrentCycle();
  if (!cycle) return { error: "Belum ada rencana." };
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (!isPlanEditable(cycle.start_date, today, cycle.plan_edit_until)) return { error: LOCKED_MESSAGE };
  const { supabase } = await requireUser();
  const start = cycle.start_date;
  const week = start ? cycleWeek(start, today) : 0;
  if (week > WEEKS) return { error: "Siklus 12 minggu sudah selesai. Taktik baru masuk ke siklus berikutnya." };

  const nextWeek = start ? nextWeekStart(start, today) : addDays(today, 7);
  const endOfCurrentWeek = start ? addDays(weekStartDate(start, today), 6) : addDays(today, 6);
  const effectiveWeek = week >= 1 ? week + 1 : 1;
  const nextWeekLabel = start ? formatDate(nextWeek, true) : formatDate(addDays(today, 7), true);

  if (data.schedule_type === "due_week" && data.due_week! < effectiveWeek) {
    return { error: `Minggu tenggat tidak boleh sebelum minggu ke-${effectiveWeek}.` };
  }

  const { data: goal } = await supabase.from("goals").select("id").eq("id", data.goal_id).eq("cycle_id", cycle.id).maybeSingle();
  if (!goal) return { error: "Target yang dipilih tidak ditemukan di rencana ini." };

  let approverId: string | null = null;
  if (method === "approval" && data.approver_id) {
    if (!z.uuid().safeParse(data.approver_id).success) return { error: "Verifikator tidak valid." };
    const partners = await loadAcceptedPartners(supabase);
    if (!partners.some((p) => p.id === data.approver_id)) {
      return { error: "Verifikator harus partner yang sudah menerima koneksi." };
    }
    approverId = data.approver_id;
  }

  const recurring = data.schedule_type !== "due_week";
  const selectedStartWeek = data.period_start_week ?? 1;
  const selectedEndWeek = data.period_end_week ?? 12;

  function resolvePeriod(floorDate: string | null):
    | { startWeek: number; endWeek: number; activeFrom: string | null; activeUntil: string | null }
    | { error: string } {
    if (!start) {
      return { startWeek: selectedStartWeek, endWeek: selectedEndWeek, activeFrom: null, activeUntil: null };
    }
    const dates = periodDateRange(start, selectedStartWeek, selectedEndWeek);
    const activeFrom = floorDate && dates.start < floorDate ? floorDate : dates.start;
    const activeUntil = dates.end;
    const effectiveStartWeek = cycleWeek(start, activeFrom);
    if (effectiveStartWeek > WEEKS) {
      return { error: "Siklus 12 minggu sudah selesai. Perubahan taktik tidak bisa dijadwalkan lagi." };
    }
    if (activeUntil < activeFrom) {
      return {
        error: `Minggu akhir periode (minggu ke-${selectedEndWeek}) harus sama atau setelah minggu mulai berlaku (minggu ke-${effectiveStartWeek}).`,
      };
    }
    return { startWeek: effectiveStartWeek, endWeek: selectedEndWeek, activeFrom, activeUntil };
  }

  const payload = {
    goal_id: data.goal_id,
    title: encrypt(data.title),
    schedule_type: data.schedule_type,
    weekdays: data.schedule_type === "weekdays" ? [...new Set(data.weekdays)].sort() : null,
    due_week: data.schedule_type === "due_week" ? data.due_week : null,
    start_time: data.start_time || null,
    evidence_type: data.evidence_type,
    count_target: data.evidence_type === "count" ? data.count_target : null,
    completion_method: method,
    evidence_question: method === "photo_evidence" ? encryptOpt(data.evidence_question) : null,
    approver_id: approverId,
  };

  if (data.id && z.uuid().safeParse(data.id).success) {
    const { data: existing } = await supabase
      .from("tactics")
      .select("id, active_from, sort_order")
      .eq("id", data.id)
      .eq("cycle_id", cycle.id)
      .maybeSingle();
    if (!existing) return { error: "Taktik tidak ditemukan." };

    // Jika taktik sudah aktif minggu ini atau sebelumnya, akhiri di akhir minggu ini dan buat versi baru mulai awal minggu depan.
    if (week >= 1 && (!existing.active_from || existing.active_from <= today)) {
      const { error: closeError } = await supabase
        .from("tactics")
        .update({ active_until: endOfCurrentWeek })
        .eq("id", existing.id)
        .eq("cycle_id", cycle.id);
      if (closeError) return { error: "Taktik gagal diperbarui. Coba lagi." };

      const versionFields = recurring
        ? (() => {
            const period = resolvePeriod(nextWeek);
            if ("error" in period) return period;
            return {
              period_start_week: period.startWeek,
              period_end_week: period.endWeek,
              active_from: period.activeFrom,
              active_until: period.activeUntil,
            };
          })()
        : { period_start_week: null, period_end_week: null, active_from: nextWeek };
      if ("error" in versionFields && typeof versionFields.error === "string") return { error: versionFields.error };

      const { data: inserted, error: insertError } = await supabase
        .from("tactics")
        .insert({
          ...payload,
          ...versionFields,
          cycle_id: cycle.id,
          sort_order: existing.sort_order,
        })
        .select("id")
        .single();
      if (insertError) {
        return { error: completionColumnMessage(insertError.code) ?? "Versi baru taktik gagal disimpan. Coba lagi." };
      }
      const subtaskResult = await replaceSubtaskRows(supabase, {
        cycleId: cycle.id,
        tacticId: (inserted as { id: string }).id,
        titles: subtaskTitles,
      });
      if (subtaskResult.error) return { error: subtaskResult.error };
    } else {
      let updateFields: Record<string, unknown> = {};
      if (recurring) {
        const period = resolvePeriod(start && week >= 1 ? nextWeek : null);
        if ("error" in period) return { error: period.error };
        updateFields = {
          period_start_week: period.startWeek,
          period_end_week: period.endWeek,
          active_from: period.activeFrom,
          active_until: period.activeUntil,
        };
      } else {
        updateFields = { period_start_week: null, period_end_week: null };
      }
      const { error: updateError } = await supabase
        .from("tactics")
        .update({ ...payload, ...updateFields })
        .eq("id", existing.id)
        .eq("cycle_id", cycle.id);
      if (updateError) {
        return { error: completionColumnMessage(updateError.code) ?? "Taktik gagal diperbarui. Coba lagi." };
      }
      const subtaskResult = await replaceSubtaskRows(supabase, {
        cycleId: cycle.id,
        tacticId: existing.id,
        titles: subtaskTitles,
      });
      if (subtaskResult.error) return { error: subtaskResult.error };
    }
    revalidatePlan();
    return { ok: true, message: week >= 1 ? `Taktik diperbarui. Perubahan berlaku mulai ${nextWeekLabel}.` : "Taktik diperbarui." };
  }

  let insertFields: Record<string, unknown>;
  if (recurring) {
    const period = resolvePeriod(start && week >= 1 ? nextWeek : null);
    if ("error" in period) return { error: period.error };
    insertFields = {
      period_start_week: period.startWeek,
      period_end_week: period.endWeek,
      active_from: period.activeFrom,
      active_until: period.activeUntil,
    };
  } else {
    insertFields = {
      period_start_week: null,
      period_end_week: null,
      active_from: week >= 1 ? nextWeek : null,
    };
  }

  const { data: inserted, error: insertError } = await supabase
    .from("tactics")
    .insert({
      ...payload,
      ...insertFields,
      cycle_id: cycle.id,
      sort_order: await nextSortOrder(supabase, "tactics", cycle.id),
    })
    .select("id")
    .single();
  if (insertError) {
    return { error: completionColumnMessage(insertError.code) ?? "Taktik gagal disimpan. Coba lagi." };
  }
  const subtaskResult = await replaceSubtaskRows(supabase, {
    cycleId: cycle.id,
    tacticId: (inserted as { id: string }).id,
    titles: subtaskTitles,
  });
  if (subtaskResult.error) return { error: subtaskResult.error };
  revalidatePlan();
  return { ok: true, message: week >= 1 ? `Taktik ditambahkan. Mulai berlaku ${nextWeekLabel}.` : "Taktik ditambahkan." };
}

export async function deleteTactic(tacticId: string): Promise<{ ok: true; scheduledStop: boolean } | { ok: false; error: string }> {
  if (!z.uuid().safeParse(tacticId).success) return { ok: false, error: "ID taktik tidak valid." };
  const cycle = await getCurrentCycle();
  if (!cycle) return { ok: false, error: "Belum ada rencana." };
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (!isPlanEditable(cycle.start_date, today, cycle.plan_edit_until)) return { ok: false, error: LOCKED_MESSAGE };
  const { supabase } = await requireUser();
  const start = cycle.start_date;
  const week = start ? cycleWeek(start, today) : 0;

  const { data: existing } = await supabase
    .from("tactics")
    .select("id, active_from")
    .eq("id", tacticId)
    .eq("cycle_id", cycle.id)
    .maybeSingle();
  if (!existing) return { ok: false, error: "Taktik tidak ditemukan." };

  if (week >= 1 && (!existing.active_from || existing.active_from <= today)) {
    const endOfCurrentWeek = start ? addDays(weekStartDate(start, today), 6) : addDays(today, 6);
    const { error } = await supabase
      .from("tactics")
      .update({ active_until: endOfCurrentWeek })
      .eq("id", tacticId)
      .eq("cycle_id", cycle.id);
    if (error) return { ok: false, error: "Taktik gagal dihentikan." };
    revalidatePlan();
    return { ok: true, scheduledStop: true };
  }

  const { error } = await supabase.from("tactics").delete().eq("id", tacticId).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Taktik gagal dihapus." };
  revalidatePlan();
  return { ok: true, scheduledStop: false };
}

// ---------------------------------------------------------------------------
// Mode teks: simpan target & taktik sekaligus (gabungan / terpisah)
// ---------------------------------------------------------------------------

export type SavePlanTextResult =
  | { ok: true; message: string; goals: number; tactics: number }
  | { ok: false; error: string };

export async function savePlanText(value: string): Promise<SavePlanTextResult> {
  if (typeof value !== "string" || value.length > 200_000) {
    return { ok: false, error: "Teks rencana maksimal 200.000 karakter." };
  }

  const cycle = await getCurrentCycle();
  if (!cycle) return { ok: false, error: "Belum ada rencana." };
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (cycle.start_date && today >= cycle.start_date) {
    return {
      ok: false,
      error: "Mode teks hanya bisa dipakai sebelum siklus dimulai. Gunakan mode daftar untuk perubahan saat siklus berjalan.",
    };
  }
  if (!isPlanEditable(cycle.start_date, today, cycle.plan_edit_until)) {
    return { ok: false, error: LOCKED_MESSAGE };
  }

  const { supabase } = await requireUser();
  const result = await persistPlanText(supabase, cycle.id, value);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePlan();
  return {
    ok: true,
    message: `${result.goals} target dan ${result.tactics} taktik tersimpan dari teks.`,
    goals: result.goals,
    tactics: result.tactics,
  };
}
