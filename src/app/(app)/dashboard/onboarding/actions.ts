"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { COMPLETION_METHODS, parseSubtaskLines, validateSubtaskTitles, type CompletionMethod } from "@/lib/completion";
import { clearCycleSubtasks, insertSubtaskRows } from "@/lib/completion-server";
import { loadAcceptedPartners } from "@/lib/partners";
import { persistPlanText } from "@/lib/plan-text-server";
import { materializeTacticPeriods } from "@/lib/tactic-period-server";
import { getOrCreateDraft, getProfile, requireUser, type Supabase } from "@/lib/data";
import { COMMITMENT_PROMISES, REQUIRED_OWNERSHIP } from "@/lib/constants";
import { isValidStartDate, startDateRange, todayIn } from "@/lib/schedule";
import type { ActionState } from "@/components/common";

const text = (max = 4000) => z.string().trim().max(max);

function readPayload<T>(formData: FormData, schema: z.ZodType<T>): { data?: T; error?: string } {
  try {
    const parsed = schema.safeParse(JSON.parse(String(formData.get("payload") ?? "{}")));
    if (!parsed.success) return { error: parsed.error.issues[0].message };
    return { data: parsed.data };
  } catch {
    return { error: "Data form tidak terbaca. Muat ulang halaman." };
  }
}

/** Hapus baris milik siklus yang tidak ada lagi di daftar. */
async function pruneRows(supabase: Supabase, table: string, cycleId: string, keepIds: string[]) {
  let query = supabase.from(table).delete().eq("cycle_id", cycleId);
  if (keepIds.length) query = query.not("id", "in", `(${keepIds.join(",")})`);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

async function advance(supabase: Supabase, cycleId: string, current: number, step: number) {
  if (step > current) await supabase.from("cycles").update({ wizard_step: step }).eq("id", cycleId);
}

function finish(formData: FormData, nextPath: string): ActionState {
  revalidatePath("/dashboard");
  revalidatePath("/rencana/visi");
  revalidatePath("/rencana/target");
  if (formData.get("intent") === "draft") return { ok: true, message: "Draf tersimpan." };
  redirect(nextPath);
}

// ---------------------------------------------------------------------------
// Langkah 1: Visi
// ---------------------------------------------------------------------------

/** Pastikan minimal satu visi 12 minggu ada, lalu naikkan langkah wizard. */
export async function completeVisionStep(): Promise<ActionState> {
  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Kelola visi di halaman Rencana." };
  const { count } = await supabase
    .from("vision_nodes")
    .select("id", { count: "exact", head: true })
    .eq("cycle_id", cycle.id)
    .eq("horizon", "12w");
  if (!count) return { error: "Tambahkan minimal satu visi 12 minggu sebelum lanjut." };

  const { error } = await supabase
    .from("cycles")
    .update({
      wizard_step: Math.max(cycle.wizard_step, 2),
      // Pematangan visi 2 hari dimulai sejak visi pertama ditulis (PRD F14.4).
      ...(cycle.vision_started_at ? {} : { vision_started_at: new Date().toISOString() }),
    })
    .eq("id", cycle.id);
  if (error) return { error: "Langkah visi gagal disimpan. Coba lagi." };
  revalidatePath("/dashboard");
  revalidatePath("/rencana/visi");
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Langkah 2: Derajat kepemilikan
// ---------------------------------------------------------------------------

const ownershipSchema = z.object({
  answers: z.record(z.string(), text()),
  commit_choice: z.enum(["ya", "belum"]).nullable(),
  partner_name: text(120),
  partner_email: z.union([z.literal(""), z.email("Email partner tidak valid.")]),
  frequency: z.enum(["daily", "weekly"]),
});

export async function saveOwnership(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, ownershipSchema);
  if (!data) return { error };
  const intent = formData.get("intent");
  // Draf dan autosave boleh belum lengkap; validasi penuh hanya saat lanjut ke langkah berikutnya.
  if (intent === "next") {
    for (const q of REQUIRED_OWNERSHIP) {
      if (!data.answers[q]?.trim()) return { error: `Pertanyaan ${q} wajib dijawab minimal satu kalimat.` };
    }
    if (!data.commit_choice) return { error: "Jawab pertanyaan 4: apakah kamu bersedia berkomitmen?" };
  }

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Rencana onboarding tidak bisa diubah." };

  const answerFor = (q: number) => {
    const raw = data.answers[q] ?? "";
    if (q === 4 && data.commit_choice) return `${data.commit_choice === "ya" ? "Ya" : "Belum yakin"}${raw ? `. ${raw}` : ""}`;
    if (q === 5) return [data.partner_name, raw].filter(Boolean).join(". ");
    if (q === 6) return `${data.frequency === "daily" ? "Setiap hari" : "Setiap minggu"}${raw ? `. ${raw}` : ""}`;
    return raw;
  };

  const rows = Array.from({ length: 9 }, (_, i) => ({
    cycle_id: cycle.id,
    question_no: i + 1,
    answer: encryptOpt(answerFor(i + 1)),
  }));
  // Dua tulisan independen dijalankan paralel; kenaikan wizard_step ikut di update yang sama.
  const [{ error: upsertError }, { error: cycleError }] = await Promise.all([
    supabase.from("ownership_answers").upsert(rows),
    supabase
      .from("cycles")
      .update({
        partner_name: encryptOpt(data.partner_name),
        partner_email: encryptOpt(data.partner_email),
        vision_review_frequency: data.frequency,
        ...(intent === "next" && cycle.wizard_step < 3 ? { wizard_step: 3 } : {}),
      })
      .eq("id", cycle.id),
  ]);
  if (upsertError || cycleError) return { error: "Jawaban gagal disimpan. Coba lagi." };
  // Autosave latar belakang: tanpa revalidasi agar respons secepat mungkin.
  if (intent === "autosave") return { ok: true };
  return finish(formData, "/dashboard?langkah=target");
}

// ---------------------------------------------------------------------------
// Langkah 3: Target 12 minggu
// ---------------------------------------------------------------------------

const optionalNumber = z.union([z.number(), z.null()]);

const goalsSchema = z.object({
  goals: z
    .array(
      z.object({
        id: z.uuid(),
        vision_id: z.uuid("Hubungkan setiap target dengan satu visi."),
        title: text(200).min(1, "Setiap target wajib punya judul."),
        why_important: text().min(1, "Isi alasan kenapa setiap target penting."),
        what_changes: text().min(1, "Isi apa yang berbeda jika setiap target tercapai."),
        metric_start: optionalNumber,
        metric_target: optionalNumber,
        metric_unit: text(30),
      }),
    )
    .min(1, "Buat minimal satu target."),
});

const completionMethodSchema = z.enum(
  COMPLETION_METHODS as unknown as [CompletionMethod, ...CompletionMethod[]],
  "Pilih metode penyelesaian.",
);

const tacticItemSchema = z
  .object({
    id: z.uuid(),
    goal_id: z.uuid(),
    title: text(200),
    schedule_type: z.enum(["daily", "weekdays", "due_week"]),
    weekdays: z.array(z.number().int().min(1).max(7)),
    due_week: z.number().int().min(1).max(12).nullable(),
    period_start_week: z.number().int().min(1, "Minggu awal periode minimal 1.").max(12).default(1),
    period_end_week: z.number().int().min(1, "Minggu akhir periode minimal 1.").max(12).default(12),
    start_time: z
      .string()
      .trim()
      .refine((value) => value === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), "Format waktu acuan tidak valid.")
      .optional()
      .default(""),
    evidence_type: z.enum(["check", "count", "note"]),
    count_target: z.number().int().min(1).max(50).nullable(),
    completion_method: completionMethodSchema.default("boolean"),
    evidence_question: text(300).optional().default(""),
    subtasks: text(8000).optional().default(""),
    approver_id: z.union([z.uuid(), z.literal("")]).optional().default(""),
  })
  .refine((t) => t.schedule_type !== "weekdays" || t.weekdays.length > 0, "Pilih minimal satu hari untuk taktik mingguan.")
  .refine((t) => t.schedule_type !== "due_week" || t.due_week !== null, "Pilih minggu tenggat untuk taktik bertenggat.")
  .refine((t) => t.period_start_week <= t.period_end_week, "Minggu awal periode tidak boleh setelah minggu akhir periode.")
  .refine((t) => t.evidence_type !== "count" || t.count_target !== null, "Isi jumlah target untuk taktik hitungan.")
  .refine(
    (t) => t.completion_method !== "subtask" || validateSubtaskTitles(parseSubtaskLines(t.subtasks)) === null,
    "Judul subtask tidak valid.",
  )
  .refine((t) => t.completion_method !== "subtask" || parseSubtaskLines(t.subtasks).length > 0, "Tulis minimal satu subtask untuk metode subtask/checklist.");

const tacticsSchema = z.object({
  tactics: z.array(tacticItemSchema),
});

async function persistSubtasks(
  supabase: Supabase,
  cycleId: string,
  tactics: { id: string; completion_method: CompletionMethod; subtasks: string }[],
): Promise<{ error?: string }> {
  const cleared = await clearCycleSubtasks(supabase, cycleId);
  if (cleared.error) return cleared;
  for (const tactic of tactics) {
    if (tactic.completion_method !== "subtask") continue;
    const titles = parseSubtaskLines(tactic.subtasks);
    if (!titles.length) continue;
    const inserted = await insertSubtaskRows(supabase, { cycleId, tacticId: tactic.id, titles });
    if (inserted.error) return inserted;
  }
  return {};
}

async function resolveApprover(
  supabase: Supabase,
  method: CompletionMethod,
  approverId: string,
): Promise<{ approverId?: string | null; error?: string }> {
  if (method !== "approval" || !approverId) return { approverId: null };
  const partners = await loadAcceptedPartners(supabase);
  if (!partners.some((partner) => partner.id === approverId)) {
    return { error: "Verifikator harus partner yang sudah menerima koneksi." };
  }
  return { approverId };
}

const goalsAndTacticsSchema = z.object({
  goals: goalsSchema.shape.goals,
  tactics: tacticsSchema.shape.tactics,
});

export async function saveGoalsAndTactics(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, goalsAndTacticsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Kelola target dan taktik di halaman Rencana." };
  const { data: visions } = await supabase.from("visions").select("id").eq("cycle_id", cycle.id);
  const visionIds = new Set((visions ?? []).map((v) => v.id));
  if (data.goals.some((g) => !visionIds.has(g.vision_id))) return { error: "Ada target yang terhubung ke visi yang sudah dihapus." };

  const goalIds = data.goals.map((g) => g.id);
  for (const goalId of goalIds) {
    if (!data.tactics.some((t) => t.goal_id === goalId)) return { error: "Setiap target butuh minimal satu taktik." };
  }
  if (data.tactics.some((t) => !goalIds.includes(t.goal_id))) return { error: "Ada taktik untuk target yang sudah dihapus." };

  const goalRows = data.goals.map((g, i) => ({
    id: g.id,
    cycle_id: cycle.id,
    vision_id: g.vision_id,
    title: encrypt(g.title),
    why_important: encrypt(g.why_important),
    what_changes: encrypt(g.what_changes),
    metric_start: g.metric_start,
    metric_target: g.metric_target,
    metric_current: g.metric_start,
    metric_unit: g.metric_unit || null,
    sort_order: i,
  }));
  const { error: goalUpsertError } = await supabase.from("goals").upsert(goalRows);
  if (goalUpsertError) return { error: "Target gagal disimpan. Coba lagi." };

  const resolved: { approverId: string | null }[] = [];
  for (const t of data.tactics) {
    const approver = await resolveApprover(supabase, t.completion_method, t.approver_id);
    if (approver.error) return { error: approver.error };
    resolved.push({ approverId: approver.approverId ?? null });
  }
  const tacticRows = data.tactics.map((t, i) => {
    const recurring = t.schedule_type !== "due_week";
    return {
      id: t.id,
      goal_id: t.goal_id,
      cycle_id: cycle.id,
      title: encrypt(t.title),
      schedule_type: t.schedule_type,
      weekdays: t.schedule_type === "weekdays" ? [...new Set(t.weekdays)].sort() : null,
      due_week: t.schedule_type === "due_week" ? t.due_week : null,
      period_start_week: recurring ? t.period_start_week : null,
      period_end_week: recurring ? t.period_end_week : null,
      start_time: t.start_time || null,
      evidence_type: t.evidence_type,
      count_target: t.evidence_type === "count" ? t.count_target : null,
      completion_method: t.completion_method,
      evidence_question: t.completion_method === "photo_evidence" ? encryptOpt(t.evidence_question) : null,
      approver_id: t.completion_method === "approval" ? resolved[i].approverId : null,
      sort_order: i,
    };
  });
  const { error: tacticUpsertError } = await supabase.from("tactics").upsert(tacticRows);
  if (tacticUpsertError) {
    return {
      error:
        tacticUpsertError.code === "42703" || tacticUpsertError.code === "PGRST204"
          ? "Fitur periode taktik belum aktif di database. Jalankan migrasi terbaru di Supabase."
          : "Taktik gagal disimpan. Coba lagi.",
    };
  }

  await pruneRows(supabase, "tactics", cycle.id, tacticRows.map((r) => r.id));
  await pruneRows(supabase, "goals", cycle.id, goalRows.map((r) => r.id));
  const subtaskResult = await persistSubtasks(supabase, cycle.id, data.tactics);
  if (subtaskResult.error) return { error: subtaskResult.error };
  await advance(supabase, cycle.id, cycle.wizard_step, 4);
  return finish(formData, "/dashboard?langkah=komitmen");
}

const goalTextSchema = z.object({
  text: z.string("Teks rencana tidak terbaca. Muat ulang halaman.").max(200_000, "Teks rencana maksimal 200.000 karakter."),
});

export async function saveGoalsText(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, goalTextSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Kelola target dan taktik di halaman Rencana." };
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (cycle.start_date && today >= cycle.start_date) {
    return { error: "Mode teks hanya bisa dipakai sebelum siklus dimulai. Gunakan mode daftar untuk perubahan saat siklus berjalan." };
  }

  const result = await persistPlanText(supabase, cycle.id, data.text, { requireTacticPerGoal: true });
  if (!result.ok) return { error: result.error };

  await advance(supabase, cycle.id, cycle.wizard_step, 4);
  return finish(formData, "/dashboard?langkah=komitmen");
}

export async function saveGoals(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, goalsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Kelola target di halaman Rencana." };
  const { data: visions } = await supabase.from("visions").select("id").eq("cycle_id", cycle.id);
  const visionIds = new Set((visions ?? []).map((v) => v.id));
  if (data.goals.some((g) => !visionIds.has(g.vision_id))) return { error: "Ada target yang terhubung ke visi yang sudah dihapus." };

  const rows = data.goals.map((g, i) => ({
    id: g.id,
    cycle_id: cycle.id,
    vision_id: g.vision_id,
    title: encrypt(g.title),
    why_important: encrypt(g.why_important),
    what_changes: encrypt(g.what_changes),
    metric_start: g.metric_start,
    metric_target: g.metric_target,
    metric_current: g.metric_start,
    metric_unit: g.metric_unit || null,
    sort_order: i,
  }));
  const { error: upsertError } = await supabase.from("goals").upsert(rows);
  if (upsertError) return { error: "Target gagal disimpan. Coba lagi." };
  await pruneRows(supabase, "goals", cycle.id, rows.map((r) => r.id));
  await advance(supabase, cycle.id, cycle.wizard_step, 4);
  return finish(formData, "/dashboard?langkah=komitmen");
}

// ---------------------------------------------------------------------------
// Langkah 4: Taktik dan batas waktu
// ---------------------------------------------------------------------------

export async function saveTactics(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, tacticsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif. Kelola taktik di halaman Rencana." };
  const { data: goals } = await supabase.from("goals").select("id").eq("cycle_id", cycle.id);
  const goalIds = (goals ?? []).map((g) => g.id);
  for (const goalId of goalIds) {
    if (!data.tactics.some((t) => t.goal_id === goalId)) return { error: "Setiap target butuh minimal satu taktik." };
  }
  if (data.tactics.some((t) => !goalIds.includes(t.goal_id))) return { error: "Ada taktik untuk target yang sudah dihapus." };

  const resolved: { approverId: string | null }[] = [];
  for (const t of data.tactics) {
    const approver = await resolveApprover(supabase, t.completion_method, t.approver_id);
    if (approver.error) return { error: approver.error };
    resolved.push({ approverId: approver.approverId ?? null });
  }
  const rows = data.tactics.map((t, i) => {
    const recurring = t.schedule_type !== "due_week";
    return {
      id: t.id,
      goal_id: t.goal_id,
      cycle_id: cycle.id,
      title: encrypt(t.title),
      schedule_type: t.schedule_type,
      weekdays: t.schedule_type === "weekdays" ? [...new Set(t.weekdays)].sort() : null,
      due_week: t.schedule_type === "due_week" ? t.due_week : null,
      period_start_week: recurring ? t.period_start_week : null,
      period_end_week: recurring ? t.period_end_week : null,
      start_time: t.start_time || null,
      evidence_type: t.evidence_type,
      count_target: t.evidence_type === "count" ? t.count_target : null,
      completion_method: t.completion_method,
      evidence_question: t.completion_method === "photo_evidence" ? encryptOpt(t.evidence_question) : null,
      approver_id: t.completion_method === "approval" ? resolved[i].approverId : null,
      sort_order: i,
    };
  });
  const { error: upsertError } = await supabase.from("tactics").upsert(rows);
  if (upsertError) {
    return {
      error:
        upsertError.code === "42703" || upsertError.code === "PGRST204"
          ? "Fitur periode taktik belum aktif di database. Jalankan migrasi terbaru di Supabase."
          : "Taktik gagal disimpan. Coba lagi.",
    };
  }
  await pruneRows(supabase, "tactics", cycle.id, rows.map((r) => r.id));
  const subtaskResult = await persistSubtasks(supabase, cycle.id, data.tactics);
  if (subtaskResult.error) return { error: subtaskResult.error };
  await advance(supabase, cycle.id, cycle.wizard_step, 4);
  return finish(formData, "/dashboard?langkah=komitmen");
}

// ---------------------------------------------------------------------------
// Langkah 5: Pertanggungjawaban dan komitmen
// ---------------------------------------------------------------------------

export async function commit(_: ActionState, formData: FormData): Promise<ActionState> {
  const actions = String(formData.get("accountability_actions") ?? "").trim();
  const name = String(formData.get("commitment_name") ?? "").trim();

  if (!actions) return { error: "Tulis minimal satu tindakan untuk memperbesar pertanggungjawabanmu." };
  if (COMMITMENT_PROMISES.some((_, i) => formData.get(`promise_${i}`) !== "on")) return { error: "Centang ketiga janji komitmen." };
  if (name.length < 2) return { error: "Ketik nama lengkapmu sebagai tanda tangan." };

  const { supabase, userId } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif." };
  if (cycle.wizard_step < 4) return { error: "Selesaikan langkah sebelumnya dulu." };

  const { count } = await supabase.from("tactics").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (!count) return { error: "Rencana belum punya taktik." };

  // Tanggal mulai belum ditentukan di langkah ini; pengguna harus membaca cara main,
  // memilih paket, lalu memilih tanggal mulai di langkah terakhir.
  const { error } = await supabase
    .from("cycles")
    .update({
      accountability_actions: encrypt(actions),
      commitment_name: encrypt(name),
      commitment_signed_at: new Date().toISOString(),
      wizard_step: Math.max(cycle.wizard_step, 5),
    })
    .eq("id", cycle.id)
    .eq("user_id", userId);
  if (error) return { error: "Komitmen gagal disimpan. Coba lagi." };

  revalidatePath("/", "layout");
  redirect("/dashboard?langkah=cara-main");
}

// ---------------------------------------------------------------------------
// Langkah 5: Cara main
// ---------------------------------------------------------------------------

export async function acceptRules(_: ActionState, formData: FormData): Promise<ActionState> {
  if (formData.get("rules_read") !== "on") return { error: "Centang pernyataan bahwa kamu sudah membaca cara main." };
  const { supabase, userId } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif." };
  if (cycle.wizard_step < 4 || !cycle.commitment_signed_at) return { error: "Tandatangani surat komitmen dulu." };

  const { error } = await supabase
    .from("cycles")
    .update({
      rules_read_at: new Date().toISOString(),
      wizard_step: Math.max(cycle.wizard_step, 6),
    })
    .eq("id", cycle.id)
    .eq("user_id", userId);
  if (error) return { error: "Persetujuan cara main gagal disimpan. Coba lagi." };
  revalidatePath("/dashboard");
  redirect("/dashboard?langkah=paket");
}

// ---------------------------------------------------------------------------
// Langkah 6: Paket (paket berbayar diselesaikan lewat /paket/actions)
// ---------------------------------------------------------------------------

export async function completePackageStep(): Promise<ActionState> {
  const { supabase, userId } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif." };
  if (!cycle.commitment_signed_at || !cycle.rules_read_at) {
    return { error: "Selesaikan komitmen dan baca cara main sebelum memilih paket." };
  }
  const { error } = await supabase
    .from("cycles")
    .update({ wizard_step: Math.max(cycle.wizard_step, 7) })
    .eq("id", cycle.id)
    .eq("user_id", userId);
  if (error) return { error: "Langkah paket gagal disimpan. Coba lagi." };
  revalidatePath("/dashboard");
  redirect("/dashboard?langkah=mulai");
}

// ---------------------------------------------------------------------------
// Langkah 7: Tanggal mulai
// ---------------------------------------------------------------------------

export async function startCycle(_: ActionState, formData: FormData): Promise<ActionState> {
  const startDate = String(formData.get("start_date") ?? "");
  const { supabase, userId } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.status === "active") return { error: "Siklus sudah aktif." };
  if (cycle.wizard_step < 7 || !cycle.rules_read_at || !cycle.commitment_signed_at) {
    return { error: "Selesaikan komitmen, cara main, dan pilihan paket terlebih dahulu." };
  }

  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle();
  const today = todayIn(profile?.timezone ?? "Asia/Jakarta");
  if (!isValidStartDate(startDate, today)) {
    const range = startDateRange(today);
    return { error: `Pilih hari mulai minggu pertama antara ${range.min} dan ${range.max} (batas pemilihan 1 minggu).` };
  }

  const { count } = await supabase.from("tactics").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (!count) return { error: "Rencana belum punya taktik." };

  const { error } = await supabase
    .from("cycles")
    .update({
      status: "active",
      start_date: startDate,
      wizard_step: 7,
    })
    .eq("id", cycle.id)
    .eq("user_id", userId);
  if (error) return { error: "Tanggal mulai gagal disimpan. Coba lagi." };

  await materializeTacticPeriods(supabase, cycle.id, startDate);
  revalidatePath("/", "layout");
  redirect("/dashboard?mulai=1");
}
