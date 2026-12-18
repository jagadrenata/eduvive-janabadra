import { cycleHorizonToNode, type VisionHorizon } from "./constants.ts";

export type { VisionHorizon };

export type VisionNode = {
  id: string;
  horizon: VisionHorizon;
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

/** Urutan horizon pada peta jaringan: 12 minggu → 10 tahun. */
export const VISION_PERIOD_ORDER: VisionHorizon[] = ["12w", "1y", "3y", "5y", "10y"];

export const PERIOD_CODE: Record<VisionHorizon, string> = {
  "12w": "12W",
  "1y": "1Y",
  "3y": "3Y",
  "5y": "5Y",
  "10y": "10Y",
};

export const VISION_RELATION_TYPES = [
  "DEVELOPMENT",
  "ADOPTION",
  "POSSIBLE_CONTRIBUTION",
  "FINANCIAL_CONNECTION",
  "NO_DIRECT_DEPENDENCY",
] as const;

export type VisionRelationType = (typeof VISION_RELATION_TYPES)[number];

export const VISION_HORIZON_META: Record<VisionHorizon, { label: string; color: string }> = {
  "12w": { label: "12 Minggu", color: "#f87171" },
  "1y": { label: "1 Tahun", color: "#60a5fa" },
  "3y": { label: "3 Tahun", color: "#a78bfa" },
  "5y": { label: "5 Tahun", color: "#fb923c" },
  "10y": { label: "10 Tahun", color: "#34d399" },
};

export const RELATION_LABELS: Record<VisionRelationType, string> = {
  DEVELOPMENT: "Pengembangan",
  ADOPTION: "Adopsi",
  POSSIBLE_CONTRIBUTION: "Kontribusi potensial",
  FINANCIAL_CONNECTION: "Koneksi keuangan",
  NO_DIRECT_DEPENDENCY: "Tidak ada ketergantungan langsung",
};

export function isVisionRelationType(value: string): value is VisionRelationType {
  return (VISION_RELATION_TYPES as readonly string[]).includes(value);
}

export function normalizeRelationType(value: string | null | undefined): VisionRelationType {
  const upper = (value ?? "").trim().toUpperCase();
  return isVisionRelationType(upper) ? upper : "DEVELOPMENT";
}

// Tata letak peta jaringan (diadaptasi dari VISION.MD).
export const NODE_W = 190;
export const NODE_H = 70;
const GAP = 16;
const ROW_GAP = 80;
const TOP = 85;
const ROW0: VisionHorizon[] = ["12w", "1y", "3y"];
const ROW1: VisionHorizon[] = ["5y", "10y"];
const COL_X: Record<VisionHorizon, number> = {
  "12w": 35,
  "1y": 410,
  "3y": 770,
  "5y": 65,
  "10y": 770,
};

/** Posisi node ditentukan oleh horizon dan urutannya, bukan drag bebas. */
export function computeNodePositions(nodes: Pick<VisionNode, "id" | "horizon">[]): Record<string, { x: number; y: number }> {
  const groups: Record<VisionHorizon, typeof nodes> = {
    "12w": [],
    "1y": [],
    "3y": [],
    "5y": [],
    "10y": [],
  };
  nodes.forEach((n) => groups[n.horizon].push(n));

  const colHeight = (h: VisionHorizon) => {
    const len = groups[h].length;
    return len * NODE_H + Math.max(0, len - 1) * GAP;
  };

  const row0H = Math.max(...ROW0.map(colHeight));
  const row1Y = TOP + row0H + ROW_GAP;
  const positions: Record<string, { x: number; y: number }> = {};

  ROW0.forEach((h) => {
    let y = TOP;
    groups[h].forEach((n) => {
      positions[n.id] = { x: COL_X[h], y };
      y += NODE_H + GAP;
    });
  });
  ROW1.forEach((h) => {
    let y = row1Y;
    groups[h].forEach((n) => {
      positions[n.id] = { x: COL_X[h], y };
      y += NODE_H + GAP;
    });
  });

  return positions;
}

/** ID = HORIZON_NAME.HORIZON_ID, urut dari atas di dalam tiap horizon. */
export function visionNodeCodes(nodes: Pick<VisionNode, "id" | "horizon">[]): Record<string, string> {
  const map: Record<string, string> = {};
  VISION_PERIOD_ORDER.forEach((horizon) => {
    nodes
      .filter((n) => n.horizon === horizon)
      .forEach((n, index) => {
        map[n.id] = `${PERIOD_CODE[horizon]}.${String(index + 1).padStart(2, "0")}`;
      });
  });
  return map;
}

// ---------------------------------------------------------------------------
// Mode teks: # VISION NODES / # RELATIONS
// ---------------------------------------------------------------------------

export type ParsedVisionNode = { code: string; horizon: VisionHorizon; text: string };
export type ParsedVisionLink = { fromCode: string; toCode: string; type: VisionRelationType };

export type ParseVisionTextResult =
  | { ok: true; nodes: ParsedVisionNode[]; links: ParsedVisionLink[] }
  | { ok: false; error: string };

const CODE_TO_HORIZON: Record<string, VisionHorizon> = {
  "12W": "12w",
  "1Y": "1y",
  "3Y": "3y",
  "5Y": "5y",
  "10Y": "10y",
};

function parseCode(raw: string): { code: string; horizon: VisionHorizon; number: number } | null {
  const match = /^(12W|10Y|1Y|3Y|5Y)\.(\d{1,3})$/i.exec(raw.trim());
  if (!match) return null;
  const prefix = match[1].toUpperCase();
  const number = Number(match[2]);
  if (!Number.isInteger(number) || number < 1) return null;
  return {
    code: `${prefix}.${String(number).padStart(2, "0")}`,
    horizon: CODE_TO_HORIZON[prefix],
    number,
  };
}

function oneLine(value: string): string {
  return value.replace(/\s*\r?\n\s*/g, " ").trim();
}

export function parseVisionText(value: string): ParseVisionTextResult {
  if (!value.trim()) return { ok: true, nodes: [], links: [] };

  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  let section: "nodes" | "relations" | null = null;
  const nodes: (ParsedVisionNode & { number: number })[] = [];
  const links: ParsedVisionLink[] = [];
  const seenCodes = new Map<string, number>();
  const seenRelations = new Set<string>();
  let pendingLink: ParsedVisionLink | null = null;
  let sawNodesHeading = false;

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (!raw) continue;

    if (/^#\s*VISION\s+NODES\s*$/i.test(raw)) {
      section = "nodes";
      sawNodesHeading = true;
      pendingLink = null;
      continue;
    }
    if (/^#\s*RELATIONS\s*$/i.test(raw)) {
      section = "relations";
      pendingLink = null;
      continue;
    }
    if (raw.startsWith("#")) continue;

    if (!section) {
      return { ok: false, error: `Baris ${lineNo}: mulai dengan # VISION NODES atau # RELATIONS.` };
    }

    if (section === "nodes") {
      const eq = raw.indexOf("=");
      if (eq === -1) return { ok: false, error: `Baris ${lineNo}: gunakan format "12W.01 = teks visi".` };
      const parsed = parseCode(raw.slice(0, eq));
      if (!parsed) {
        return { ok: false, error: `Baris ${lineNo}: kode visi tidak dikenal. Contoh: 12W.01, 1Y.01, 3Y.01, 5Y.01, 10Y.01.` };
      }
      if (seenCodes.has(parsed.code)) {
        return { ok: false, error: `Baris ${lineNo}: kode ${parsed.code} ditulis lebih dari sekali.` };
      }
      seenCodes.set(parsed.code, lineNo);
      nodes.push({
        code: parsed.code,
        horizon: parsed.horizon,
        number: parsed.number,
        text: raw.slice(eq + 1).trim(),
      });
      continue;
    }

    if (/^TYPE\s*:/i.test(raw)) {
      if (!pendingLink) return { ok: false, error: `Baris ${lineNo}: TYPE harus ditulis tepat setelah baris relasi.` };
      const type = raw.slice(raw.indexOf(":") + 1).trim().toUpperCase();
      if (!isVisionRelationType(type)) {
        return {
          ok: false,
          error: `Baris ${lineNo}: tipe relasi ${type || "(kosong)"} tidak dikenal. Pilihan: ${VISION_RELATION_TYPES.join(", ")}.`,
        };
      }
      pendingLink.type = type;
      pendingLink = null;
      continue;
    }

    const relation = /^(\S+)\s*<=>\s*(\S+)$/.exec(raw);
    if (!relation) {
      return { ok: false, error: `Baris ${lineNo}: gunakan format relasi "12W.01 <=> 1Y.01" lalu baris "TYPE: DEVELOPMENT".` };
    }
    const from = parseCode(relation[1]);
    const to = parseCode(relation[2]);
    if (!from || !to) return { ok: false, error: `Baris ${lineNo}: kode visi pada relasi tidak dikenal.` };
    if (from.code === to.code) return { ok: false, error: `Baris ${lineNo}: node tidak bisa dihubungkan ke dirinya sendiri.` };
    const pairKey = [from.code, to.code].sort().join("|");
    if (seenRelations.has(pairKey)) {
      return { ok: false, error: `Baris ${lineNo}: relasi ${from.code} <=> ${to.code} ditulis lebih dari sekali.` };
    }
    seenRelations.add(pairKey);
    const link: ParsedVisionLink = { fromCode: from.code, toCode: to.code, type: "DEVELOPMENT" };
    links.push(link);
    pendingLink = link;
  }

  if (!sawNodesHeading) return { ok: false, error: "Sertakan bagian # VISION NODES." };

  for (const link of links) {
    if (!seenCodes.has(link.fromCode) || !seenCodes.has(link.toCode)) {
      return { ok: false, error: `Relasi ${link.fromCode} <=> ${link.toCode} merujuk kode visi yang belum ditulis di # VISION NODES.` };
    }
  }

  // Kode harus berurutan mulai 01 di setiap horizon agar ID peta tetap stabil.
  for (const horizon of VISION_PERIOD_ORDER) {
    const prefix = PERIOD_CODE[horizon];
    const group = nodes.filter((n) => n.horizon === horizon).sort((a, b) => a.number - b.number);
    for (let i = 0; i < group.length; i++) {
      const expected = `${prefix}.${String(i + 1).padStart(2, "0")}`;
      if (group[i].code !== expected) {
        return { ok: false, error: `Kode ${prefix} harus berurutan mulai ${prefix}.01 (ditemukan ${group[i].code}).` };
      }
    }
  }

  const sorted = [...nodes].sort(
    (a, b) => VISION_PERIOD_ORDER.indexOf(a.horizon) - VISION_PERIOD_ORDER.indexOf(b.horizon) || a.number - b.number,
  );

  return {
    ok: true,
    nodes: sorted.map(({ code, horizon, text }) => ({ code, horizon, text })),
    links,
  };
}

export function serializeVisionText(
  nodes: Pick<VisionNode, "id" | "horizon" | "text">[],
  links: { from_node_id: string; to_node_id: string; type: string }[],
): string {
  const codes = visionNodeCodes(nodes);
  const lines: string[] = ["# VISION NODES"];
  const ordered: Pick<VisionNode, "id" | "horizon" | "text">[] = [];
  VISION_PERIOD_ORDER.forEach((horizon) => {
    nodes.filter((n) => n.horizon === horizon).forEach((n) => ordered.push(n));
  });
  ordered.forEach((node) => {
    lines.push(`${codes[node.id]} = ${oneLine(node.text)}`);
  });
  lines.push("", "# RELATIONS");
  const codeOrder = new Map(Object.entries(codes).map(([id, code]) => [code, ordered.findIndex((n) => n.id === id)]));
  const validLinks = links
    .filter((l) => codes[l.from_node_id] && codes[l.to_node_id])
    .sort(
      (a, b) =>
        (codeOrder.get(codes[a.from_node_id]) ?? 0) - (codeOrder.get(codes[b.from_node_id]) ?? 0) ||
        (codeOrder.get(codes[a.to_node_id]) ?? 0) - (codeOrder.get(codes[b.to_node_id]) ?? 0),
    );
  validLinks.forEach((link) => {
    lines.push(`${codes[link.from_node_id]} <=> ${codes[link.to_node_id]}`);
    lines.push(`TYPE: ${normalizeRelationType(link.type)}`);
  });
  return `${lines.join("\n")}\n`;
}

// ---------------------------------------------------------------------------
// Benih dari data lama (visions per area) agar data pengguna lama tidak hilang.
// Node 12 minggu memakai id baris visions lama supaya target yang sudah tertaut tetap valid.
// ---------------------------------------------------------------------------

export function seedVisionMapFromLegacy(
  visions: { id: string; long_term_text: string; twelve_week_text: string }[],
  cycleHorizon: string,
): { nodes: VisionNode[]; links: VisionLink[] } {
  const longHorizon = cycleHorizonToNode(cycleHorizon);
  const rawNodes: { id: string; horizon: VisionHorizon; text: string }[] = [];
  const rawLinks: { id: string; from_node_id: string; to_node_id: string; type: VisionRelationType }[] = [];

  visions.forEach((v) => {
    const longId = crypto.randomUUID();
    rawNodes.push({ id: v.id, horizon: "12w", text: v.twelve_week_text });
    rawNodes.push({ id: longId, horizon: longHorizon, text: v.long_term_text });
    rawLinks.push({
      id: crypto.randomUUID(),
      from_node_id: longId,
      to_node_id: v.id,
      type: "DEVELOPMENT",
    });
  });

  const ordered = [...rawNodes].sort(
    (a, b) => VISION_PERIOD_ORDER.indexOf(a.horizon) - VISION_PERIOD_ORDER.indexOf(b.horizon),
  );
  const positions = computeNodePositions(ordered);
  const nodes: VisionNode[] = ordered.map((n, index) => ({
    id: n.id,
    horizon: n.horizon,
    text: n.text,
    x: positions[n.id]?.x ?? 0,
    y: positions[n.id]?.y ?? 0,
    sort_order: index,
  }));
  const links: VisionLink[] = rawLinks.map((l) => ({
    id: l.id,
    from_node_id: l.from_node_id,
    to_node_id: l.to_node_id,
    label: l.type,
  }));
  return { nodes, links };
}
