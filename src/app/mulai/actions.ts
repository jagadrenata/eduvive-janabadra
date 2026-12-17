"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { getOrCreateDraft, requireUser, type Supabase } from "@/lib/data";
import { COMMITMENT_PROMISES, REQUIRED_OWNERSHIP } from "@/lib/constants";
import { isoWeekday, mondayOf, todayIn } from "@/lib/schedule";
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
  revalidatePath("/mulai", "layout");
  if (formData.get("intent") === "draft") return { ok: true, message: "Draf tersimpan." };
  redirect(nextPath);
}

// ---------------------------------------------------------------------------
// Langkah 1: Visi
// ---------------------------------------------------------------------------

const visionSchema = z.object({
  horizon: z.enum(["1y", "3y", "5y", "10y", "custom"]),
  until: z.string().nullable(),
  visions: z
    .array(
      z.object({
        id: z.uuid(),
        area: text(60).min(1, "Nama area wajib diisi."),
        long_term_text: text().min(1, "Tulis visi jangka panjang untuk setiap area."),
        twelve_week_text: text(600).min(1, "Tulis visi 12 minggu untuk setiap area."),
      }),
    )
    .min(1, "Pilih minimal satu area hidup."),
});

export async function saveVision(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, visionSchema);
  if (!data) return { error };
  if (data.horizon === "custom" && !data.until) return { error: "Pilih tanggal untuk horizon visimu." };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();

  const rows = data.visions.map((v, i) => ({
    id: v.id,
    cycle_id: cycle.id,
    area: v.area,
    long_term_text: encrypt(v.long_term_text),
    twelve_week_text: encrypt(v.twelve_week_text),
    sort_order: i,
  }));
  const { error: upsertError } = await supabase.from("visions").upsert(rows);
  if (upsertError) return { error: "Visi gagal disimpan. Coba lagi." };
  await pruneRows(supabase, "visions", cycle.id, rows.map((r) => r.id));
  await supabase
    .from("cycles")
    .update({
      long_term_horizon: data.horizon,
      long_term_until: data.horizon === "custom" ? data.until : null,
      // Pematangan visi 2 hari dimulai sejak visi pertama ditulis (PRD F14.4).
      ...(cycle.vision_started_at ? {} : { vision_started_at: new Date().toISOString() }),
    })
    .eq("id", cycle.id);
  await advance(supabase, cycle.id, cycle.wizard_step, 2);
  return finish(formData, "/mulai/kepemilikan");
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
  return finish(formData, "/mulai/target");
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

const tacticsSchema = z.object({
  tactics: z.array(
    z
      .object({
        id: z.uuid(),
        goal_id: z.uuid(),
        title: text(200).min(1, "Setiap taktik wajib punya deskripsi tindakan."),
        schedule_type: z.enum(["daily", "weekdays", "due_week"]),
        weekdays: z.array(z.number().int().min(1).max(7)),
        due_week: z.number().int().min(1).max(12).nullable(),
        evidence_type: z.enum(["check", "count", "note"]),
        count_target: z.number().int().min(1).max(50).nullable(),
      })
      .refine((t) => t.schedule_type !== "weekdays" || t.weekdays.length > 0, "Pilih minimal satu hari untuk taktik mingguan.")
      .refine((t) => t.schedule_type !== "due_week" || t.due_week !== null, "Pilih minggu tenggat untuk taktik bertenggat.")
      .refine((t) => t.evidence_type !== "count" || t.count_target !== null, "Isi jumlah target untuk taktik hitungan."),
  ),
});

const goalsAndTacticsSchema = z.object({
  goals: goalsSchema.shape.goals,
  tactics: tacticsSchema.shape.tactics,
});

export async function saveGoalsAndTactics(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, goalsAndTacticsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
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

  const tacticRows = data.tactics.map((t, i) => ({
    id: t.id,
    goal_id: t.goal_id,
    cycle_id: cycle.id,
    title: encrypt(t.title),
    schedule_type: t.schedule_type,
    weekdays: t.schedule_type === "weekdays" ? [...new Set(t.weekdays)].sort() : null,
    due_week: t.schedule_type === "due_week" ? t.due_week : null,
    evidence_type: t.evidence_type,
    count_target: t.evidence_type === "count" ? t.count_target : null,
    sort_order: i,
  }));
  const { error: tacticUpsertError } = await supabase.from("tactics").upsert(tacticRows);
  if (tacticUpsertError) return { error: "Taktik gagal disimpan. Coba lagi." };

  await pruneRows(supabase, "tactics", cycle.id, tacticRows.map((r) => r.id));
  await pruneRows(supabase, "goals", cycle.id, goalRows.map((r) => r.id));
  await advance(supabase, cycle.id, cycle.wizard_step, 4);
  return finish(formData, "/mulai/komitmen");
}

export async function saveGoals(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, goalsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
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
  return finish(formData, "/mulai/komitmen");
}

// ---------------------------------------------------------------------------
// Langkah 4: Taktik dan batas waktu
// ---------------------------------------------------------------------------

export async function saveTactics(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = readPayload(formData, tacticsSchema);
  if (!data) return { error };

  const { supabase } = await requireUser();
  const cycle = await getOrCreateDraft();
  const { data: goals } = await supabase.from("goals").select("id").eq("cycle_id", cycle.id);
  const goalIds = (goals ?? []).map((g) => g.id);
  for (const goalId of goalIds) {
    if (!data.tactics.some((t) => t.goal_id === goalId)) return { error: "Setiap target butuh minimal satu taktik." };
  }
  if (data.tactics.some((t) => !goalIds.includes(t.goal_id))) return { error: "Ada taktik untuk target yang sudah dihapus." };

  const rows = data.tactics.map((t, i) => ({
    id: t.id,
    goal_id: t.goal_id,
    cycle_id: cycle.id,
    title: encrypt(t.title),
    schedule_type: t.schedule_type,
    weekdays: t.schedule_type === "weekdays" ? [...new Set(t.weekdays)].sort() : null,
    due_week: t.schedule_type === "due_week" ? t.due_week : null,
    evidence_type: t.evidence_type,
    count_target: t.evidence_type === "count" ? t.count_target : null,
    sort_order: i,
  }));
  const { error: upsertError } = await supabase.from("tactics").upsert(rows);
  if (upsertError) return { error: "Taktik gagal disimpan. Coba lagi." };
  await pruneRows(supabase, "tactics", cycle.id, rows.map((r) => r.id));
  await advance(supabase, cycle.id, cycle.wizard_step, 5);
  return finish(formData, "/mulai/komitmen");
}

// ---------------------------------------------------------------------------
// Langkah 5: Pertanggungjawaban dan komitmen
// ---------------------------------------------------------------------------

export async function commit(_: ActionState, formData: FormData): Promise<ActionState> {
  const actions = String(formData.get("accountability_actions") ?? "").trim();
  const startDate = String(formData.get("start_date") ?? "");
  const name = String(formData.get("commitment_name") ?? "").trim();

  if (!actions) return { error: "Tulis minimal satu tindakan untuk memperbesar pertanggungjawabanmu." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || isoWeekday(startDate) !== 1) return { error: "Tanggal mulai harus hari Senin." };
  if (COMMITMENT_PROMISES.some((_, i) => formData.get(`promise_${i}`) !== "on")) return { error: "Centang ketiga janji komitmen." };
  if (name.length < 2) return { error: "Ketik nama lengkapmu sebagai tanda tangan." };

  const { supabase, userId } = await requireUser();
  const cycle = await getOrCreateDraft();
  if (cycle.wizard_step < 4) return { error: "Selesaikan langkah sebelumnya dulu." };

  const { data: profile } = await supabase.from("profiles").select("timezone").eq("id", userId).maybeSingle();
  if (startDate < mondayOf(todayIn(profile?.timezone ?? "Asia/Jakarta"))) return { error: "Tanggal mulai tidak boleh sebelum minggu ini." };

  const { count } = await supabase.from("tactics").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (!count) return { error: "Rencana belum punya taktik." };

  const stakeRequired = cycle.stake_required !== false;
  const { error } = await supabase
    .from("cycles")
    .update({
      // Siklus wajib taruhan tetap draf sampai webhook Midtrans terverifikasi (PRD F15.2).
      status: stakeRequired ? "draft" : "active",
      start_date: startDate,
      accountability_actions: encrypt(actions),
      commitment_name: encrypt(name),
      commitment_signed_at: new Date().toISOString(),
    })
    .eq("id", cycle.id);
  if (error) return { error: "Komitmen gagal disimpan. Coba lagi." };

  revalidatePath("/", "layout");
  if (stakeRequired) redirect("/dompet");
  redirect("/dashboard?mulai=1");
}
