import assert from "node:assert/strict";
import { test } from "node:test";
import {
  computeNodePositions,
  normalizeRelationType,
  parseVisionText,
  seedVisionMapFromLegacy,
  serializeVisionText,
  visionNodeCodes,
  type VisionNode,
} from "./vision-map.ts";

const node = (id: string, horizon: VisionNode["horizon"], text: string): VisionNode => ({
  id,
  horizon,
  text,
  x: 0,
  y: 0,
  sort_order: 0,
});

test("format teks membaca node dan relasi beserta tipenya", () => {
  const parsed = parseVisionText(`# VISION NODES
12W.01 = Menyelesaikan NusantaraCAD
12W.02 = Naik kelas
1Y.01 = NusantaraCAD AI selesai
# RELATIONS
12W.01 <=> 1Y.01
TYPE: ADOPTION
12W.02 <=> 1Y.01
TYPE: NO_DIRECT_DEPENDENCY`);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(
    parsed.nodes.map((n) => [n.code, n.horizon, n.text]),
    [
      ["12W.01", "12w", "Menyelesaikan NusantaraCAD"],
      ["12W.02", "12w", "Naik kelas"],
      ["1Y.01", "1y", "NusantaraCAD AI selesai"],
    ],
  );
  assert.deepEqual(parsed.links, [
    { fromCode: "12W.01", toCode: "1Y.01", type: "ADOPTION" },
    { fromCode: "12W.02", toCode: "1Y.01", type: "NO_DIRECT_DEPENDENCY" },
  ]);
});

test("format teks menolak kode tidak berurutan, tipe asing, dan relasi yatim", () => {
  const gap = parseVisionText("# VISION NODES\n12W.02 = Naik kelas");
  assert.equal(gap.ok, false);

  const unknownType = parseVisionText("# VISION NODES\n12W.01 = A\n1Y.01 = B\n# RELATIONS\n12W.01 <=> 1Y.01\nTYPE: NGARANG");
  assert.equal(unknownType.ok, false);

  const orphan = parseVisionText("# VISION NODES\n12W.01 = A\n# RELATIONS\n12W.01 <=> 1Y.01\nTYPE: DEVELOPMENT");
  assert.equal(orphan.ok, false);

  const duplicate = parseVisionText(
    "# VISION NODES\n12W.01 = A\n1Y.01 = B\n# RELATIONS\n12W.01 <=> 1Y.01\nTYPE: DEVELOPMENT\n1Y.01 <=> 12W.01\nTYPE: DEVELOPMENT",
  );
  assert.equal(duplicate.ok, false);
});

test("serialisasi dan parsing teks bolak-balik", () => {
  const nodes = [node("a", "12w", "Menyelesaikan NusantaraCAD"), node("b", "1y", "NusantaraCAD AI selesai")];
  const links = [{ from_node_id: "a", to_node_id: "b", type: "POSSIBLE_CONTRIBUTION" }];
  const text = serializeVisionText(nodes, links);
  assert.match(text, /# VISION NODES\n12W\.01 = Menyelesaikan NusantaraCAD\n1Y\.01 = NusantaraCAD AI selesai/);
  const parsed = parseVisionText(text);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  assert.deepEqual(parsed.links, [{ fromCode: "12W.01", toCode: "1Y.01", type: "POSSIBLE_CONTRIBUTION" }]);
});

test("kode dan posisi node mengikuti horizon dan urutan", () => {
  const nodes = [
    node("a", "12w", "A"),
    node("b", "12w", "B"),
    node("c", "1y", "C"),
    node("d", "3y", "D"),
    node("e", "5y", "E"),
    node("f", "10y", "F"),
  ];
  assert.deepEqual(visionNodeCodes(nodes), {
    a: "12W.01",
    b: "12W.02",
    c: "1Y.01",
    d: "3Y.01",
    e: "5Y.01",
    f: "10Y.01",
  });
  const positions = computeNodePositions(nodes);
  assert.deepEqual(positions.a, { x: 35, y: 85 });
  assert.deepEqual(positions.b, { x: 35, y: 171 });
  assert.deepEqual(positions.c, { x: 410, y: 85 });
  assert.deepEqual(positions.d, { x: 770, y: 85 });
  assert.deepEqual(positions.e, { x: 65, y: 321 });
  assert.deepEqual(positions.f, { x: 770, y: 321 });
});

test("tipe relasi asing atau kosong dinormalkan ke DEVELOPMENT", () => {
  assert.equal(normalizeRelationType("adoption"), "ADOPTION");
  assert.equal(normalizeRelationType(" FINANCIAL_CONNECTION "), "FINANCIAL_CONNECTION");
  assert.equal(normalizeRelationType(""), "DEVELOPMENT");
  assert.equal(normalizeRelationType("NGARANG"), "DEVELOPMENT");
  assert.equal(normalizeRelationType(null), "DEVELOPMENT");
});

test("benih data lama mempertahankan id visi untuk tautan target", () => {
  const seed = seedVisionMapFromLegacy(
    [{ id: "old-vision-id", long_term_text: "Visi panjang", twelve_week_text: "Visi 12 minggu" }],
    "3y",
  );
  const twelve = seed.nodes.find((n) => n.horizon === "12w");
  const long = seed.nodes.find((n) => n.horizon === "3y");
  assert.equal(twelve?.id, "old-vision-id");
  assert.equal(twelve?.text, "Visi 12 minggu");
  assert.equal(long?.text, "Visi panjang");
  assert.equal(seed.links.length, 1);
  assert.equal(seed.links[0].from_node_id, long?.id);
  assert.equal(seed.links[0].to_node_id, "old-vision-id");
  assert.equal(seed.links[0].label, "DEVELOPMENT");
  assert.equal(seed.nodes.some((n) => n.horizon === "1y"), false);
  assert.equal(seed.nodes.some((n) => n.horizon === "5y"), false);
  assert.equal(seed.nodes.some((n) => n.horizon === "10y"), false);
});
