"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { encryptOpt, decryptOpt } from "@/lib/crypto";
import { getCurrentCycle, loadPlan, requireUser, type Cycle, type Supabase } from "@/lib/data";
import { VISION_HORIZONS, type VisionHorizon } from "@/lib/constants";
import {
  VISION_PERIOD_ORDER,
  VISION_RELATION_TYPES,
  computeNodePositions,
  normalizeRelationType,
  parseVisionText,
  seedVisionMapFromLegacy,
  visionNodeCodes,
  type VisionLink,
  type VisionNode,
  type VisionRelationType,
} from "@/lib/vision-map";

export type VisionActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

function revalidateVision() {
  revalidatePath("/mulai/visi");
  revalidatePath("/mulai/kepemilikan");
  revalidatePath("/mulai/target");
  revalidatePath("/rencana/visi");
  revalidatePath("/rencana/target");
  revalidatePath("/dashboard");
  revalidatePath("/dompet");
  revalidatePath("/cetak");
}

type CycleContext = { ok: false; error: string } | { ok: true; cycle: Cycle; supabase: Supabase };

async function currentCycle(): Promise<CycleContext> {
  const cycle = await getCurrentCycle();
  if (!cycle) return { ok: false, error: "Belum ada rencana. Mulai dari langkah Visi." };
  const { supabase } = await requireUser();
  return { ok: true, cycle, supabase };
}

const horizonEnum = z.enum(VISION_HORIZONS.map((h) => h.value) as [VisionHorizon, ...VisionHorizon[]]);
const relationEnum = z.enum(VISION_RELATION_TYPES);

const graphNodeSchema = z.object({
  id: z.uuid(),
  horizon: horizonEnum,
  text: z.string().max(4000),
});
const graphLinkSchema = z.object({
  id: z.uuid(),
  from_node_id: z.uuid(),
  to_node_id: z.uuid(),
  label: relationEnum,
});
const networkSchema = z.object({
  nodes: z.array(graphNodeSchema).max(500),
  links: z.array(graphLinkSchema).max(2000),
});

type GraphNode = z.infer<typeof graphNodeSchema>;
type GraphLink = z.infer<typeof graphLinkSchema>;

function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function mapGraph(
  nodes: { id: string; horizon: VisionHorizon; text: string }[],
  links: { id: string; from_node_id: string; to_node_id: string; label: VisionRelationType }[],
): { nodes: VisionNode[]; links: VisionLink[] } {
  const positions = computeNodePositions(nodes);
  return {
    nodes: nodes.map((n, i) => ({
      id: n.id,
      horizon: n.horizon,
      text: n.text,
      x: positions[n.id]?.x ?? 0,
      y: positions[n.id]?.y ?? 0,
      sort_order: i,
    })),
    links: links.map((l) => ({
      id: l.id,
      from_node_id: l.from_node_id,
      to_node_id: l.to_node_id,
      label: l.label,
    })),
  };
}

/**
 * Samakan baris visions (dipakai target dan tampilan 12 minggu) dengan node 12W.
 * Node 12W memakai id yang sama dengan baris visions agar target tetap tertaut.
 */
async function syncTwelveWeekVisions(
  supabase: Supabase,
  cycleId: string,
  nodes: GraphNode[],
  links: GraphLink[],
): Promise<string | null> {
  const codes = visionNodeCodes(nodes);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const twelve = nodes.filter((n) => n.horizon === "12w");

  const longTextFor = (nodeId: string): string => {
    for (const link of links) {
      if (link.from_node_id !== nodeId && link.to_node_id !== nodeId) continue;
      const otherId = link.from_node_id === nodeId ? link.to_node_id : link.from_node_id;
      const other = nodeById.get(otherId);
      if (other && other.horizon !== "12w" && other.text.trim()) return other.text;
    }
    return "";
  };

  const rows = twelve.map((node, i) => ({
    id: node.id,
    cycle_id: cycleId,
    area: codes[node.id],
    long_term_text: encryptOpt(longTextFor(node.id)),
    twelve_week_text: encryptOpt(node.text),
    sort_order: i,
  }));

  if (rows.length) {
    const { error } = await supabase.from("visions").upsert(rows);
    if (error) return "Ringkasan visi 12 minggu gagal disimpan.";
  }

  let prune = supabase.from("visions").delete().eq("cycle_id", cycleId);
  if (rows.length) prune = prune.not("id", "in", `(${rows.map((r) => r.id).join(",")})`);
  const { error: pruneError } = await prune;
  if (pruneError) return "Visi 12 minggu lama gagal dibersihkan.";
  return null;
}

async function persistGraph(
  supabase: Supabase,
  cycle: Cycle,
  inputNodes: GraphNode[],
  inputLinks: GraphLink[],
): Promise<VisionActionResult<{ nodes: VisionNode[]; links: VisionLink[] }>> {
  const nodes = inputNodes.map((n) => ({ ...n, text: n.text.trim() }));
  const links = inputLinks.map((l) => ({ ...l, label: normalizeRelationType(l.label) }));
  const mapped = mapGraph(nodes, links);

  const nodeRows = nodes.map((n, i) => ({
    id: n.id,
    cycle_id: cycle.id,
    horizon: n.horizon,
    area: "",
    text: encryptOpt(n.text),
    x: mapped.nodes[i].x,
    y: mapped.nodes[i].y,
    sort_order: i,
  }));

  if (nodeRows.length) {
    const { error } = await supabase.from("vision_nodes").upsert(nodeRows);
    if (error) {
      return {
        ok: false,
        error:
          error.code === "42P01" || error.code === "PGRST205"
            ? "Tabel peta visi belum ada. Jalankan migrasi commitment di Supabase."
            : "Node visi gagal disimpan. Coba lagi.",
      };
    }
  }

  // Hapus tautan yang tidak lagi ada.
  let deleteLinks = supabase.from("vision_links").delete().eq("cycle_id", cycle.id);
  if (links.length) deleteLinks = deleteLinks.not("id", "in", `(${links.map((l) => l.id).join(",")})`);
  const { error: linkDeleteError } = await deleteLinks;
  if (linkDeleteError) return { ok: false, error: "Tautan visi lama gagal dibersihkan." };

  if (links.length) {
    const linkRows = links.map((l) => ({
      id: l.id,
      cycle_id: cycle.id,
      from_node_id: l.from_node_id,
      to_node_id: l.to_node_id,
      label: encryptOpt(l.label),
    }));
    const { error } = await supabase.from("vision_links").upsert(linkRows);
    if (error) return { ok: false, error: "Tautan visi gagal disimpan. Coba lagi." };
  }

  // Hapus node yang tidak lagi ada.
  let deleteNodes = supabase.from("vision_nodes").delete().eq("cycle_id", cycle.id);
  if (nodes.length) deleteNodes = deleteNodes.not("id", "in", `(${nodes.map((n) => n.id).join(",")})`);
  const { error: nodeDeleteError } = await deleteNodes;
  if (nodeDeleteError) return { ok: false, error: "Node visi lama gagal dibersihkan." };

  const syncError = await syncTwelveWeekVisions(supabase, cycle.id, nodes, links);
  if (syncError) return { ok: false, error: syncError };

  revalidateVision();
  return { ok: true, data: mapped };
}

async function readGraph(supabase: Supabase, cycleId: string): Promise<{ nodes: VisionNode[]; links: VisionLink[] }> {
  const [nodesRes, linksRes] = await Promise.all([
    supabase.from("vision_nodes").select("id, horizon, text, x, y, sort_order").eq("cycle_id", cycleId).order("sort_order"),
    supabase.from("vision_links").select("id, from_node_id, to_node_id, label").eq("cycle_id", cycleId),
  ]);
  return {
    nodes: (nodesRes.data ?? []).map((n) => ({
      id: n.id as string,
      horizon: n.horizon as VisionHorizon,
      text: decryptOpt(n.text as string | null),
      x: Number(n.x) || 0,
      y: Number(n.y) || 0,
      sort_order: Number(n.sort_order) || 0,
    })),
    links: (linksRes.data ?? []).map((l) => ({
      id: l.id as string,
      from_node_id: l.from_node_id as string,
      to_node_id: l.to_node_id as string,
      label: normalizeRelationType(decryptOpt(l.label as string | null)),
    })),
  };
}

// ---------------------------------------------------------------------------
// Simpan peta dari mode jaringan (React Flow)
// ---------------------------------------------------------------------------

export async function saveVisionNetwork(
  input: z.input<typeof networkSchema>,
): Promise<VisionActionResult<{ nodes: VisionNode[]; links: VisionLink[] }>> {
  const parsed = networkSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Data peta visi tidak valid." };

  const nodeIds = new Set<string>();
  for (const node of parsed.data.nodes) {
    if (nodeIds.has(node.id)) return { ok: false, error: "Ada node dengan ID ganda." };
    nodeIds.add(node.id);
  }
  const linkIds = new Set<string>();
  const pairs = new Set<string>();
  for (const link of parsed.data.links) {
    if (linkIds.has(link.id)) return { ok: false, error: "Ada tautan dengan ID ganda." };
    linkIds.add(link.id);
    if (link.from_node_id === link.to_node_id) return { ok: false, error: "Node tidak bisa dihubungkan ke dirinya sendiri." };
    if (!nodeIds.has(link.from_node_id) || !nodeIds.has(link.to_node_id)) {
      return { ok: false, error: "Tautan merujuk node yang tidak ada di peta." };
    }
    const key = pairKey(link.from_node_id, link.to_node_id);
    if (pairs.has(key)) return { ok: false, error: "Kedua node ini sudah terhubung." };
    pairs.add(key);
  }

  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  return persistGraph(ctx.supabase, ctx.cycle, parsed.data.nodes, parsed.data.links);
}

// ---------------------------------------------------------------------------
// Simpan peta dari mode teks (# VISION NODES / # RELATIONS)
// ---------------------------------------------------------------------------

export async function saveVisionText(value: string): Promise<VisionActionResult<{ nodes: VisionNode[]; links: VisionLink[] }>> {
  if (typeof value !== "string" || value.length > 100_000) {
    return { ok: false, error: "Teks visi maksimal 100.000 karakter." };
  }
  const parsed = parseVisionText(value);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (parsed.nodes.length > 500 || parsed.links.length > 2000) {
    return { ok: false, error: "Peta visi maksimal 500 node dan 2.000 relasi." };
  }
  if (parsed.nodes.some((node) => node.text.length > 4000)) {
    return { ok: false, error: "Teks setiap node visi maksimal 4.000 karakter." };
  }

  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { supabase, cycle } = ctx;

  const existing = await readGraph(supabase, cycle.id);
  const existingByCode = new Map(Object.entries(visionNodeCodes(existing.nodes)).map(([id, code]) => [code, id]));
  const existingLinkByPair = new Map(existing.links.map((l) => [pairKey(l.from_node_id, l.to_node_id), l.id]));

  const codeToId = new Map<string, string>();
  const nodes: GraphNode[] = parsed.nodes.map((node) => {
    const id = existingByCode.get(node.code) ?? crypto.randomUUID();
    codeToId.set(node.code, id);
    return { id, horizon: node.horizon, text: node.text };
  });

  const links: GraphLink[] = parsed.links.map((link) => {
    const from = codeToId.get(link.fromCode)!;
    const to = codeToId.get(link.toCode)!;
    return {
      id: existingLinkByPair.get(pairKey(from, to)) ?? crypto.randomUUID(),
      from_node_id: from,
      to_node_id: to,
      label: link.type,
    };
  });

  return persistGraph(supabase, cycle, nodes, links);
}

// ---------------------------------------------------------------------------
// Benih dari visi lama (area) saat peta node masih kosong
// ---------------------------------------------------------------------------

export async function seedVisionMap(): Promise<VisionActionResult<{ nodes: VisionNode[]; links: VisionLink[] }>> {
  const ctx = await currentCycle();
  if (!ctx.ok) return { ok: false, error: ctx.error };
  const { supabase, cycle } = ctx;

  const { count } = await supabase.from("vision_nodes").select("id", { count: "exact", head: true }).eq("cycle_id", cycle.id);
  if (count) return { ok: true, data: await readGraph(supabase, cycle.id) };

  const plan = await loadPlan(supabase, cycle.id);
  if (!plan.visions.length) return { ok: true, data: { nodes: [], links: [] } };

  const seed = seedVisionMapFromLegacy(plan.visions, cycle.long_term_horizon);
  return persistGraph(
    supabase,
    cycle,
    seed.nodes.map((n) => ({ id: n.id, horizon: n.horizon, text: n.text })).sort(
      (a, b) => VISION_PERIOD_ORDER.indexOf(a.horizon) - VISION_PERIOD_ORDER.indexOf(b.horizon),
    ),
    seed.links.map((l) => ({
      id: l.id,
      from_node_id: l.from_node_id,
      to_node_id: l.to_node_id,
      label: normalizeRelationType(l.label),
    })),
  );
}
