"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { getCurrentCycle, loadPlan, requireActiveCycle, requireUser, type Cycle, type Supabase } from "@/lib/data";
import { VISION_HORIZONS, type VisionHorizon } from "@/lib/constants";
import { seedVisionMap as buildSeed } from "@/lib/vision-map";
import type { VisionLink, VisionNode } from "@/lib/vision-map";
import type { ActionState } from "@/components/common";

const horizonEnum = z.enum(VISION_HORIZONS.map((h) => h.value) as [VisionHorizon, ...VisionHorizon[]]);
const text = (max = 2000) => z.string().trim().max(max);

function revalidateVision() {
  revalidatePath("/rencana/visi");
  revalidatePath("/mulai/visi");
  revalidatePath("/rencana/target");
  revalidatePath("/dashboard");
}

type CycleContext = { ok: false; error: string } | { ok: true; cycle: Cycle; supabase: Supabase };

async function currentCycle(): Promise<CycleContext> {
  const cycle = await getCurrentCycle();
  if (!cycle) return { ok: false, error: "Belum ada rencana. Mulai dari langkah Visi." };
  const { supabase } = await requireUser();
  return { ok: true, cycle, supabase };
}

export type VisionActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

// ---------------------------------------------------------------------------
// CRUD Visi pada siklus aktif (/rencana/visi)
// ---------------------------------------------------------------------------

const visionCrudSchema = z.object({
  id: z.uuid().optional(),
  area: text(60).min(1, "Nama area wajib diisi."),
  long_term_text: text(4000).min(1, "Tulis visi jangka panjang untuk area ini."),
  twelve_week_text: text(600).min(1, "Tulis visi 12 minggu untuk area ini."),
});

export async function upsertVision(_: ActionState, formData: FormData): Promise<ActionState> {
  const raw = {
    id: String(formData.get("id") ?? "").trim() || undefined,
    area: String(formData.get("area") ?? ""),
    long_term_text: String(formData.get("long_term_text") ?? ""),
    twelve_week_text: String(formData.get("twelve_week_text") ?? ""),
  };
  const parsed = visionCrudSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();

  if (parsed.data.id) {
    const { error } = await supabase
      .from("visions")
      .update({
        area: parsed.data.area,
        long_term_text: encrypt(parsed.data.long_term_text),
        twelve_week_text: encrypt(parsed.data.twelve_week_text),
      })
      .eq("id", parsed.data.id)
      .eq("cycle_id", cycle.id);
    if (error) return { error: "Visi gagal diperbarui. Coba lagi." };
    revalidateVision();
    return { ok: true, message: "Visi diperbarui. Perubahan diterapkan mulai minggu berikutnya." };
  }

  const { data: last } = await supabase
    .from("visions")
    .select("sort_order")
    .eq("cycle_id", cycle.id)
    .order("sort_order", { ascending: false })
    .limit(1);
  const sort_order = (last?.[0]?.sort_order ?? -1) + 1;

  const { error } = await supabase.from("visions").insert({
    cycle_id: cycle.id,
    area: parsed.data.area,
    long_term_text: encrypt(parsed.data.long_term_text),
    twelve_week_text: encrypt(parsed.data.twelve_week_text),
    sort_order,
  });
  if (error) return { error: "Visi gagal ditambahkan. Coba lagi." };
  revalidateVision();
  return { ok: true, message: "Visi ditambahkan. Perubahan diterapkan mulai minggu berikutnya." };
}

export async function deleteVision(id: string): Promise<VisionActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "ID visi tidak valid." };
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();

  const { count: totalVisions } = await supabase.from("visions").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if ((totalVisions ?? 0) <= 1) return { ok: false, error: "Minimal harus ada satu visi dalam siklus." };

  const { count: linkedGoals } = await supabase.from("goals").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id).eq("vision_id", id);
  if ((linkedGoals ?? 0) > 0) return { ok: false, error: "Visi ini masih terhubung ke target. Pindahkan atau hapus targetnya lebih dulu." };

  const { error } = await supabase.from("visions").delete().eq("id", id).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Visi gagal dihapus." };
  revalidateVision();
  return { ok: true, data: undefined };
}

// ---------------------------------------------------------------------------
// Node dan tautan peta visi
// ---------------------------------------------------------------------------

const nodeSchema = z.object({
  id: z.uuid().optional(),
  horizon: horizonEnum,
  area: text(60),
  text: text(),
  x: z.number().finite().min(0).max(5000),
  y: z.number().finite().min(0).max(5000),
  sort_order: z.number().int().min(0).max(32767).optional(),
});

export async function saveVisionNode(input: z.input<typeof nodeSchema>): Promise<VisionActionResult<VisionNode>> {
  const parsed = nodeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data node tidak valid." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;

  if (!parsed.data.area) return { ok: false, error: "Isi nama area node." };
  const id = parsed.data.id ?? crypto.randomUUID();
  const row = {
    id,
    cycle_id: cycle.id,
    horizon: parsed.data.horizon,
    area: parsed.data.area,
    text: encryptOpt(parsed.data.text),
    x: parsed.data.x,
    y: parsed.data.y,
    sort_order: parsed.data.sort_order ?? 0,
  };
  const { error } = await supabase.from("vision_nodes").upsert(row);
  if (error) {
    return {
      ok: false,
      error: error.code === "42P01" || error.code === "PGRST205" ? "Tabel peta visi belum ada. Jalankan migrasi commitment di Supabase." : "Node gagal disimpan. Coba lagi.",
    };
  }
  revalidateVision();
  return {
    ok: true,
    data: {
      id,
      horizon: parsed.data.horizon,
      area: parsed.data.area,
      text: parsed.data.text,
      x: parsed.data.x,
      y: parsed.data.y,
      sort_order: parsed.data.sort_order ?? 0,
    },
  };
}

export async function moveVisionNode(id: string, x: number, y: number): Promise<VisionActionResult> {
  if (!z.uuid().safeParse(id).success || !Number.isFinite(x) || !Number.isFinite(y)) return { ok: false, error: "Data node tidak valid." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;
  const { error } = await supabase
    .from("vision_nodes")
    .update({ x: Math.min(5000, Math.max(0, Math.round(x))), y: Math.min(5000, Math.max(0, Math.round(y))) })
    .eq("id", id)
    .eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Posisi node gagal disimpan." };
  revalidateVision();
  return { ok: true, data: undefined };
}

export async function deleteVisionNode(id: string): Promise<VisionActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Data node tidak valid." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;
  const { error } = await supabase.from("vision_nodes").delete().eq("id", id).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Node gagal dihapus." };
  revalidateVision();
  return { ok: true, data: undefined };
}

const linkSchema = z.object({
  from_node_id: z.uuid(),
  to_node_id: z.uuid(),
  label: text(200).default(""),
});

export async function addVisionLink(input: z.input<typeof linkSchema>): Promise<VisionActionResult<VisionLink>> {
  const parsed = linkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Tautan tidak valid." };
  if (parsed.data.from_node_id === parsed.data.to_node_id) return { ok: false, error: "Node tidak bisa dihubungkan ke dirinya sendiri." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;

  const { data: owned } = await supabase
    .from("vision_nodes")
    .select("id")
    .eq("cycle_id", cycle.id)
    .in("id", [parsed.data.from_node_id, parsed.data.to_node_id]);
  if ((owned ?? []).length !== 2) return { ok: false, error: "Node yang dihubungkan harus berasal dari peta ini." };

  const { data, error } = await supabase
    .from("vision_links")
    .insert({
      cycle_id: cycle.id,
      from_node_id: parsed.data.from_node_id,
      to_node_id: parsed.data.to_node_id,
      label: encryptOpt(parsed.data.label),
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Kedua node ini sudah terhubung." };
    return { ok: false, error: "Tautan gagal dibuat." };
  }
  revalidateVision();
  return {
    ok: true,
    data: { id: data.id as string, from_node_id: parsed.data.from_node_id, to_node_id: parsed.data.to_node_id, label: parsed.data.label },
  };
}

export async function deleteVisionLink(id: string): Promise<VisionActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Tautan tidak valid." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;
  const { error } = await supabase.from("vision_links").delete().eq("id", id).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Tautan gagal dihapus." };
  revalidateVision();
  return { ok: true, data: undefined };
}

// ---------------------------------------------------------------------------
// Tampilan teks bebas dan seed awal dari visi wizard
// ---------------------------------------------------------------------------

export async function saveVisionFreeText(value: string): Promise<VisionActionResult> {
  if (typeof value !== "string" || value.length > 4000) return { ok: false, error: "Teks visi maksimal 4000 karakter." };
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;
  const { error } = await supabase.from("cycles").update({ vision_free_text: encryptOpt(value) }).eq("id", cycle.id);
  if (error) return { ok: false, error: "Teks visi gagal disimpan." };
  revalidateVision();
  return { ok: true, data: undefined };
}

/** Simpan node awal yang dibentuk dari visi wizard ke database (dipanggil sekali dari klien). */
export async function seedVisionMap(): Promise<VisionActionResult> {
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;

  const { count } = await supabase.from("vision_nodes").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (count) return { ok: true, data: undefined };
  const plan = await loadPlan(supabase, cycle.id);
  if (!plan.visions.length) return { ok: true, data: undefined };

  const seed = buildSeed(plan.visions, cycle.long_term_horizon);
  const nodes = seed.nodes.map((n) => ({
    id: n.id,
    cycle_id: cycle.id,
    horizon: n.horizon,
    area: n.area,
    text: encryptOpt(n.text),
    x: n.x,
    y: n.y,
    sort_order: n.sort_order,
  }));
  const { error: nodeError } = await supabase.from("vision_nodes").insert(nodes);
  if (nodeError) return { ok: false, error: "Peta visi awal gagal disimpan." };
  if (seed.links.length) {
    const links = seed.links.map((l) => ({
      id: l.id,
      cycle_id: cycle.id,
      from_node_id: l.from_node_id,
      to_node_id: l.to_node_id,
      label: encryptOpt(l.label),
    }));
    const { error: linkError } = await supabase.from("vision_links").insert(links);
    if (linkError) return { ok: false, error: "Tautan peta visi awal gagal disimpan." };
  }
  revalidateVision();
  return { ok: true, data: undefined };
}
