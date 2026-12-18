import "server-only";
import { decrypt, decryptOpt } from "@/lib/crypto";
import type { Cycle, Plan, Supabase } from "@/lib/data";
import type { VisionHorizon } from "@/lib/constants";
import {
  normalizeRelationType,
  seedVisionMapFromLegacy,
  type VisionLink,
  type VisionNode,
} from "@/lib/vision-map";

export async function loadVisionMap(
  supabase: Supabase,
  cycle: Cycle,
  plan: Plan,
): Promise<{ nodes: VisionNode[]; links: VisionLink[]; seeded: boolean }> {
  const [nodesRes, linksRes] = await Promise.all([
    supabase
      .from("vision_nodes")
      .select("id, horizon, text, x, y, sort_order")
      .eq("cycle_id", cycle.id)
      .order("sort_order"),
    supabase.from("vision_links").select("id, from_node_id, to_node_id, label").eq("cycle_id", cycle.id),
  ]);

  if (nodesRes.error) {
    // Migrasi peta visi belum dijalankan: tampilkan data sementara dari visi lama.
    const seed = seedVisionMapFromLegacy(plan.visions, cycle.long_term_horizon);
    return { ...seed, seeded: false };
  }

  if (!nodesRes.data?.length) {
    if (!plan.visions.length) return { nodes: [], links: [], seeded: false };
    return { ...seedVisionMapFromLegacy(plan.visions, cycle.long_term_horizon), seeded: true };
  }

  return {
    seeded: false,
    nodes: nodesRes.data.map((n) => ({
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

export function decryptVisionFreeText(value: string | null | undefined): string {
  return decryptOpt(value) || "";
}

export { decrypt };
