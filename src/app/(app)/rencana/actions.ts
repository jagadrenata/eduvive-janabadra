"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt } from "@/lib/crypto";
import { getProfile, requireActiveCycle, requireUser, type Supabase } from "@/lib/data";
import { cycleWeek, todayIn, WEEKS } from "@/lib/schedule";
import type { ActionState } from "@/components/common";

// Menambah item ke siklus yang sedang berjalan. Hanya insert: baris lama, log, dan skor tidak disentuh.

const text = (max = 4000) => z.string().trim().max(max);
const optionalNumber = z
  .string()
  .trim()
  .transform((s) => (s === "" ? null : Number(s.replace(",", "."))))
  .refine((n) => n === null || Number.isFinite(n), "Indikator harus berupa angka.");

function parse<T>(schema: z.ZodType<T>, formData: FormData): { data?: T; error?: string } {
  const raw: Record<string, unknown> = {};
  for (const key of new Set(formData.keys())) {
    if (key.startsWith("$")) continue; // field internal React
    const values = formData.getAll(key);
    raw[key] = key === "weekdays" ? values : values[0];
  }
  const parsed = schema.safeParse(raw);
  return parsed.success ? { data: parsed.data } : { error: parsed.error.issues[0].message };
}

async function nextSortOrder(supabase: Supabase, table: "visions" | "goals" | "tactics", cycleId: string) {
  const { data } = await supabase.from(table).select("sort_order").eq("cycle_id", cycleId).order("sort_order", { ascending: false }).limit(1);
  return (data?.[0]?.sort_order ?? -1) + 1;
}

function done(hash: string): never {
  revalidatePath("/", "layout");
  redirect(`/rencana#${hash}`);
}

// ---------------------------------------------------------------------------

const visionSchema = z.object({
  area: text(60).min(1, "Nama area wajib diisi."),
  long_term_text: text().min(1, "Tulis visi jangka panjang untuk area ini."),
  twelve_week_text: text(600).min(1, "Tulis visi 12 minggu untuk area ini."),
});

export async function addVision(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parse(visionSchema, formData);
  if (!data) return { error };
  const cycle = await requireActiveCycle();
  if (cycle.vision_fixed_at) return { error: "Visi sudah dikunci pada siklus ini. Tambah visi baru di siklus berikutnya." };
  const { supabase } = await requireUser();

  const { error: insertError } = await supabase.from("visions").insert({
    cycle_id: cycle.id,
    area: data.area,
    long_term_text: encrypt(data.long_term_text),
    twelve_week_text: encrypt(data.twelve_week_text),
    sort_order: await nextSortOrder(supabase, "visions", cycle.id),
  });
  if (insertError) return { error: "Visi gagal disimpan. Coba lagi." };
  done("visi");
}

// ---------------------------------------------------------------------------

const goalSchema = z.object({
  vision_id: z.uuid("Pilih visi yang didukung target ini."),
  title: text(200).min(1, "Judul target wajib diisi."),
  why_important: text().min(1, "Isi alasan kenapa target ini penting."),
  what_changes: text().min(1, "Isi apa yang berbeda jika target ini tercapai."),
  metric_start: optionalNumber,
  metric_target: optionalNumber,
  metric_unit: text(30).default(""),
});

export async function addGoal(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parse(goalSchema, formData);
  if (!data) return { error };
  if (data.metric_target === null && data.metric_start !== null) return { error: "Isi angka target, atau kosongkan angka awal." };

  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const { data: vision } = await supabase.from("visions").select("id").eq("id", data.vision_id).eq("cycle_id", cycle.id).maybeSingle();
  if (!vision) return { error: "Visi yang dipilih tidak ditemukan di rencana ini." };

  const { data: goal, error: insertError } = await supabase
    .from("goals")
    .insert({
      cycle_id: cycle.id,
      vision_id: data.vision_id,
      title: encrypt(data.title),
      why_important: encrypt(data.why_important),
      what_changes: encrypt(data.what_changes),
      metric_start: data.metric_target === null ? null : (data.metric_start ?? 0),
      metric_target: data.metric_target,
      metric_current: data.metric_target === null ? null : (data.metric_start ?? 0),
      metric_unit: data.metric_unit || null,
      sort_order: await nextSortOrder(supabase, "goals", cycle.id),
    })
    .select("id")
    .single();
  if (insertError || !goal) return { error: "Target gagal disimpan. Coba lagi." };

  // Target tanpa taktik tidak pernah dieksekusi: lanjutkan langsung ke taktik pertamanya.
  revalidatePath("/", "layout");
  redirect(`/rencana/tambah/taktik?target=${goal.id}&baru=1`);
}

// ---------------------------------------------------------------------------

const tacticSchema = z
  .object({
    goal_id: z.uuid("Pilih target untuk taktik ini."),
    title: text(200).min(1, "Tulis tindakan taktiknya."),
    schedule_type: z.enum(["daily", "weekdays", "due_week"], "Pilih batas waktu."),
    weekdays: z.array(z.coerce.number().int().min(1).max(7)).default([]),
    due_week: z.coerce.number().int().min(1).max(WEEKS).optional(),
    evidence_type: z.enum(["check", "count", "note"], "Pilih bukti eksekusi."),
    count_target: z.coerce.number().int().min(1, "Target hitungan minimal 1.").max(50, "Target hitungan maksimal 50.").optional(),
  })
  .refine((t) => t.schedule_type !== "weekdays" || t.weekdays.length > 0, "Pilih minimal satu hari.")
  .refine((t) => t.schedule_type !== "due_week" || t.due_week !== undefined, "Pilih minggu tenggat.")
  .refine((t) => t.evidence_type !== "count" || t.count_target !== undefined, "Isi jumlah target untuk taktik hitungan.");

export async function addTactic(_: ActionState, formData: FormData): Promise<ActionState> {
  const { data, error } = parse(tacticSchema, formData);
  if (!data) return { error };

  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const week = cycleWeek(cycle.start_date, today);
  if (week > WEEKS) return { error: "Siklus 12 minggu sudah selesai. Taktik baru masuk ke siklus berikutnya." };
  if (data.schedule_type === "due_week" && data.due_week! < Math.max(1, week)) {
    return { error: `Minggu tenggat tidak boleh sebelum minggu berjalan (minggu ke-${week}).` };
  }

  const { data: goal } = await supabase.from("goals").select("id").eq("id", data.goal_id).eq("cycle_id", cycle.id).maybeSingle();
  if (!goal) return { error: "Target yang dipilih tidak ditemukan di rencana ini." };

  const { error: insertError } = await supabase.from("tactics").insert({
    goal_id: data.goal_id,
    cycle_id: cycle.id,
    title: encrypt(data.title),
    schedule_type: data.schedule_type,
    weekdays: data.schedule_type === "weekdays" ? [...new Set(data.weekdays)].sort() : null,
    due_week: data.schedule_type === "due_week" ? data.due_week : null,
    evidence_type: data.evidence_type,
    count_target: data.evidence_type === "count" ? data.count_target : null,
    // Siklus sudah jalan: taktik baru dihitung mulai hari ini agar skor minggu lalu tidak turun.
    active_from: week >= 1 ? today : null,
    sort_order: await nextSortOrder(supabase, "tactics", cycle.id),
  });
  if (insertError) return { error: "Taktik gagal disimpan. Coba lagi." };
  done("target");
}
