"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt } from "@/lib/crypto";
import { getCurrentCycle, loadPlan, requireUser, type Cycle, type Supabase } from "@/lib/data";
import { VISION_HORIZONS, VISION_MATURATION_HOURS, type VisionHorizon } from "@/lib/constants";
import { maturationStatus } from "@/lib/commitment";
import { seedVisionMap as buildSeed } from "@/lib/vision-map";
import type { VisionLink, VisionNode } from "@/lib/vision-map";

const horizonEnum = z.enum(VISION_HORIZONS.map((h) => h.value) as [VisionHorizon, ...VisionHorizon[]]);
const text = (max = 2000) => z.string().trim().max(max);

function revalidateVision() {
  revalidatePath("/peta-visi");
  revalidatePath("/mulai/visi");
  revalidatePath("/rencana");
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
// Pematangan dan Visi fix (PRD F14.4)
// ---------------------------------------------------------------------------

export async function fixVision(): Promise<VisionActionResult> {
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { cycle, supabase } = ctx;
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };

  const { count } = await supabase.from("visions").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (!count) return { ok: false, error: "Tulis minimal satu visi 12 minggu sebelum mengunci visi." };

  const now = new Date();
  const startedAt = cycle.vision_started_at ?? null;
  if (!startedAt) {
    // Pertama kali masa pematangan dimulai: simpan waktunya dan minta pengguna kembali setelah 2 hari.
    const { error } = await supabase.from("cycles").update({ vision_started_at: now.toISOString() }).eq("id", cycle.id);
    if (error) return { ok: false, error: "Gagal memulai masa pematangan visi." };
    revalidateVision();
    return { ok: false, error: `Masa pematangan visi dimulai sekarang. Kamu bisa mengunci visi setelah ${VISION_MATURATION_HOURS} jam.` };
  }

  const status = maturationStatus(startedAt, now);
  if (!status.ready) {
    return { ok: false, error: `Visi belum matang. Masih kurang ${Math.ceil(status.remainingMs / 3_600_000)} jam lagi sebelum bisa dikunci.` };
  }

  const { error } = await supabase.from("cycles").update({ vision_fixed_at: now.toISOString() }).eq("id", cycle.id);
  if (error) return { ok: false, error: "Visi gagal dikunci. Coba lagi." };
  revalidateVision();
  revalidatePath("/mulai/komitmen");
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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci. Buka kunci tidak tersedia pada siklus ini." };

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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };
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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };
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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };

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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };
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
  if (cycle.vision_fixed_at) return { ok: false, error: "Visi sudah dikunci." };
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
  if (cycle.vision_fixed_at) return { ok: true, data: undefined };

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
