import { cycleHorizonToNode, type VisionHorizon } from "@/lib/constants";

export type VisionNode = {
  id: string;
  horizon: VisionHorizon;
  area: string;
  text: string;
  x: number;
  y: number;
  sort_order: number;
};

export type VisionLink = {
  id: string;
  from_node_id: string;
  to_node_id: string;
  label: string;
};

export const NODE_W = 208;
export const NODE_H = 148;

export const HORIZON_ORDER: VisionHorizon[] = ["10y", "5y", "3y", "1y", "12w"];

export function horizonColumn(horizon: VisionHorizon): number {
  return HORIZON_ORDER.indexOf(horizon);
}

/** Susun node awal dari visi wizard: satu rantai 10y→5y→3y→1y→12w per area. */
export function seedVisionMap(
  visions: { id: string; area: string; long_term_text: string; twelve_week_text: string }[],
  cycleHorizon: string,
): { nodes: VisionNode[]; links: VisionLink[] } {
  const nodes: VisionNode[] = [];
  const links: VisionLink[] = [];
  const longHorizon = cycleHorizonToNode(cycleHorizon);

  visions.forEach((v, row) => {
    const ids = new Map<VisionHorizon, string>();
    HORIZON_ORDER.forEach((h) => {
      const id = crypto.randomUUID();
      ids.set(h, id);
      const text = h === "12w" ? v.twelve_week_text : h === longHorizon ? v.long_term_text : "";
      nodes.push({
        id,
        horizon: h,
        area: v.area,
        text,
        x: 20 + horizonColumn(h) * (NODE_W + 32),
        y: 20 + row * (NODE_H + 32),
        sort_order: nodes.length,
      });
    });
    for (let i = 0; i < HORIZON_ORDER.length - 1; i++) {
      links.push({
        id: crypto.randomUUID(),
        // Panah dari horizon jauh ke dekat: 10y → 5y → 3y → 1y → 12w.
        from_node_id: ids.get(HORIZON_ORDER[i])!,
        to_node_id: ids.get(HORIZON_ORDER[i + 1])!,
        label: "",
      });
    }
  });
  return { nodes, links };
}

export function center(node: Pick<VisionNode, "x" | "y">) {
  return { cx: node.x + NODE_W / 2, cy: node.y + NODE_H / 2 };
}
