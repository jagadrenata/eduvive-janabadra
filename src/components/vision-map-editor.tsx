"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  GripVertical,
  Link2,
  ListOrdered,
  Loader2,
  Network,
  Plus,
  Save,
  Table2,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { VISION_HORIZONS, type VisionHorizon } from "@/lib/constants";
import { cn } from "@/lib/utils";
import {
  HORIZON_ORDER,
  NODE_H,
  NODE_W,
  center,
  horizonColumn,
  type VisionLink,
  type VisionNode,
} from "@/lib/vision-map";
import {
  addVisionLink,
  deleteVisionLink,
  deleteVisionNode,
  moveVisionNode,
  saveVisionFreeText,
  saveVisionNode,
  seedVisionMap,
} from "@/app/(app)/rencana/visi/actions";

type View = "list" | "map" | "table" | "text";

function horizonLabel(h: VisionHorizon) {
  return VISION_HORIZONS.find((x) => x.value === h)?.label ?? h;
}

type NumberedItem = {
  node: VisionNode;
  depth: number;
  index: number;
  linkLabel?: string;
};

function buildHierarchyList(nodes: VisionNode[], links: VisionLink[]): NumberedItem[] {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const incoming = new Set(links.map((l) => l.to_node_id));
  const childrenOf = new Map<string, { node: VisionNode; label: string }[]>();

  for (const link of links) {
    const child = byId.get(link.to_node_id);
    if (!child) continue;
    const list = childrenOf.get(link.from_node_id) ?? [];
    list.push({ node: child, label: link.label });
    childrenOf.set(link.from_node_id, list);
  }

  const sortNodes = (a: VisionNode, b: VisionNode) => {
    const ha = HORIZON_ORDER.indexOf(a.horizon);
    const hb = HORIZON_ORDER.indexOf(b.horizon);
    if (ha !== hb) return ha - hb;
    return a.sort_order - b.sort_order;
  };

  const roots = nodes.filter((n) => !incoming.has(n.id)).sort(sortNodes);
  const visited = new Set<string>();
  const result: NumberedItem[] = [];

  function walk(node: VisionNode, depth: number, index: number, linkLabel?: string) {
    if (visited.has(node.id)) return;
    visited.add(node.id);
    result.push({ node, depth, index, linkLabel });
    const kids = (childrenOf.get(node.id) ?? []).sort((a, b) => sortNodes(a.node, b.node));
    kids.forEach((kid, i) => walk(kid.node, depth + 1, i + 1, kid.label));
  }

  roots.forEach((root, i) => walk(root, 0, i + 1));

  // Jika ada node di dalam siklus yang belum terkunjungi, tampilkan di akhir.
  const remaining = nodes.filter((n) => !visited.has(n.id)).sort(sortNodes);
  remaining.forEach((node, i) => walk(node, 0, roots.length + i + 1));

  return result;
}

export function VisionMapEditor({
  initialNodes,
  initialLinks,
  seeded,
  freeText,
  areaOptions,
  defaultView = "list",
}: {
  initialNodes: VisionNode[];
  initialLinks: VisionLink[];
  seeded: boolean;
  freeText: string;
  areaOptions: string[];
  defaultView?: View;
}) {
  const router = useRouter();
  const [nodes, setNodes] = useState(initialNodes);
  const nodesRef = useRef(nodes);
  useEffect(() => {
    nodesRef.current = nodes;
  }, [nodes]);

  const [links, setLinks] = useState(initialLinks);

  const [view, setView] = useState<View>(defaultView);
  const [selectedId, setSelectedId] = useState<string | null>(initialNodes[0]?.id ?? null);
  const [zoom, setZoom] = useState(1);
  const [adding, setAdding] = useState(false);
  const [newNode, setNewNode] = useState({ horizon: "12w" as VisionHorizon, area: areaOptions[0] ?? "", text: "" });
  const [freeDraft, setFreeDraft] = useState(freeText);
  const [pending, startTransition] = useTransition();

  const scrollRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ id: string; px: number; py: number; x: number; y: number; moved: boolean } | null>(null);
  const panRef = useRef<{ left: number; top: number; px: number; py: number } | null>(null);
  const seededOnce = useRef(false);

  useEffect(() => {
    if (!seeded || seededOnce.current) return;
    seededOnce.current = true;
    let cancelled = false;
    void (async () => {
      const result = await seedVisionMap();
      if (cancelled) return;
      if (result.ok) router.refresh();
      else toast.error(result.error);
    })();
    return () => {
      cancelled = true;
    };
  }, [seeded, router]);

  const numberedItems = useMemo(() => buildHierarchyList(nodes, links), [nodes, links]);
  const selected = nodes.find((n) => n.id === selectedId) ?? null;
  const canvasH = Math.max(760, ...nodes.map((n) => n.y + NODE_H + 80));
  const canvasW = Math.max(1280, ...nodes.map((n) => n.x + NODE_W + 80));

  function selectNode(id: string) {
    setSelectedId(id);
  }

  function addNode() {
    if (!newNode.area.trim()) {
      toast.error("Isi nama area node.");
      return;
    }
    const column = horizonColumn(newNode.horizon);
    const sameHorizon = nodes.filter((n) => n.horizon === newNode.horizon);
    const x = 20 + column * (NODE_W + 32);
    const y = sameHorizon.length ? Math.max(...sameHorizon.map((n) => n.y)) + NODE_H + 28 : 20;

    startTransition(async () => {
      const result = await saveVisionNode({
        horizon: newNode.horizon,
        area: newNode.area.trim(),
        text: newNode.text.trim(),
        x,
        y,
        sort_order: nodes.length,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setNodes((list) => [...list, result.data]);
      setSelectedId(result.data.id);
      setNewNode({ horizon: newNode.horizon, area: newNode.area, text: "" });
      setAdding(false);
      toast.success("Node ditambahkan.");
    });
  }

  function saveNode(id: string, patch: { horizon: VisionHorizon; area: string; text: string }) {
    const current = nodesRef.current.find((n) => n.id === id);
    if (!current) return;
    if (!patch.area.trim()) {
      toast.error("Isi nama area node.");
      return;
    }
    startTransition(async () => {
      const result = await saveVisionNode({ id, horizon: patch.horizon, area: patch.area.trim(), text: patch.text.trim(), x: current.x, y: current.y, sort_order: current.sort_order });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setNodes((list) => list.map((n) => (n.id === id ? { ...result.data, x: current.x, y: current.y } : n)));
      toast.success("Node tersimpan.");
    });
  }

  function removeNode(id: string) {
    if (!window.confirm("Hapus node ini beserta tautannya?")) return;
    startTransition(async () => {
      const result = await deleteVisionNode(id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setNodes((list) => list.filter((n) => n.id !== id));
      setLinks((list) => list.filter((l) => l.from_node_id !== id && l.to_node_id !== id));
      setSelectedId((cur) => (cur === id ? (nodesRef.current.find((n) => n.id !== id)?.id ?? null) : cur));
      toast.success("Node dihapus.");
    });
  }

  function linkNodes(fromId: string, toId: string, label: string) {
    if (!toId) {
      toast.error("Pilih node tujuan.");
      return;
    }
    startTransition(async () => {
      const result = await addVisionLink({ from_node_id: fromId, to_node_id: toId, label });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setLinks((list) => [...list, result.data]);
      toast.success("Tautan ditambahkan.");
    });
  }

  function unlink(id: string) {
    startTransition(async () => {
      const result = await deleteVisionLink(id);
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setLinks((list) => list.filter((l) => l.id !== id));
      toast.success("Tautan dihapus.");
    });
  }

  function saveFreeText() {
    startTransition(async () => {
      const result = await saveVisionFreeText(freeDraft);
      if (result.ok) toast.success("Teks visi tersimpan.");
      else toast.error(result.error);
    });
  }

  function onHandlePointerDown(e: React.PointerEvent<HTMLButtonElement>, node: VisionNode) {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { id: node.id, px: e.clientX, py: e.clientY, x: node.x, y: node.y, moved: false };
  }

  function onHandlePointerMove(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.px) / zoom;
    const dy = (e.clientY - d.py) / zoom;
    if (Math.abs(dx) + Math.abs(dy) > 2) d.moved = true;
    const x = Math.max(0, Math.round(d.x + dx));
    const y = Math.max(0, Math.round(d.y + dy));
    setNodes((list) => list.map((n) => (n.id === d.id ? { ...n, x, y } : n)));
  }

  function onHandlePointerUp(e: React.PointerEvent<HTMLButtonElement>) {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d) return;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (!d.moved) return;
    const node = nodesRef.current.find((n) => n.id === d.id);
    if (!node) return;
    void moveVisionNode(node.id, node.x, node.y).then((result) => {
      if (!result.ok) toast.error(result.error);
    });
  }

  function onCanvasPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.target !== e.currentTarget || !scrollRef.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    panRef.current = { left: scrollRef.current.scrollLeft, top: scrollRef.current.scrollTop, px: e.clientX, py: e.clientY };
  }
  function onCanvasPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const p = panRef.current;
    if (!p || !scrollRef.current) return;
    scrollRef.current.scrollLeft = p.left - (e.clientX - p.px);
    scrollRef.current.scrollTop = p.top - (e.clientY - p.py);
  }
  function onCanvasPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    panRef.current = null;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Tampilan peta visi" className="flex flex-wrap gap-1 rounded-lg border bg-card p-1">
          {(
            [
              { value: "list", label: "Daftar bernomor", icon: ListOrdered },
              { value: "map", label: "Peta jaringan", icon: Network },
              { value: "table", label: "Tabel", icon: Table2 },
              { value: "text", label: "Teks bebas", icon: FileText },
            ] as const
          ).map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={view === value}
              onClick={() => setView(value)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm transition-colors",
                view === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {view === "map" ? (
            <div className="flex items-center gap-1" role="group" aria-label="Zoom kanvas">
              <Button type="button" size="icon-sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.6, Math.round((z - 0.1) * 10) / 10))} aria-label="Perkecil">
                <ZoomOut aria-hidden />
              </Button>
              <span className="w-12 text-center text-xs tabular text-muted-foreground">{Math.round(zoom * 100)}%</span>
              <Button type="button" size="icon-sm" variant="outline" onClick={() => setZoom((z) => Math.min(1.4, Math.round((z + 0.1) * 10) / 10))} aria-label="Perbesar">
                <ZoomIn aria-hidden />
              </Button>
            </div>
          ) : null}
          <Button type="button" variant="outline" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>
            <Plus aria-hidden /> Tambah node
          </Button>
        </div>
      </div>

      {adding ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4" aria-label="Tambah node visi">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="new-node-horizon">Horizon</Label>
              <select
                id="new-node-horizon"
                className="h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm focus-visible:ring-3 focus-visible:ring-ring/50"
                value={newNode.horizon}
                onChange={(e) => setNewNode((n) => ({ ...n, horizon: e.target.value as VisionHorizon }))}
              >
                {HORIZON_ORDER.map((h) => (
                  <option key={h} value={h}>
                    {horizonLabel(h)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="new-node-area">Area hidup</Label>
              <Input id="new-node-area" list="vision-area-options" value={newNode.area} onChange={(e) => setNewNode((n) => ({ ...n, area: e.target.value }))} maxLength={60} />
              <datalist id="vision-area-options">
                {areaOptions.map((a) => (
                  <option key={a} value={a} />
                ))}
              </datalist>
            </div>
            <div className="grid gap-1.5 sm:col-span-3">
              <Label htmlFor="new-node-text">Teks visi</Label>
              <Textarea id="new-node-text" rows={2} value={newNode.text} onChange={(e) => setNewNode((n) => ({ ...n, text: e.target.value }))} placeholder="Tulis gambaran visi untuk node ini." />
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={addNode} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Simpan node
            </Button>
            <Button type="button" variant="ghost" onClick={() => setAdding(false)}>
              Batal
            </Button>
          </div>
        </section>
      ) : null}

      {view === "list" ? (
        <section className="grid gap-2 rounded-xl border bg-card p-4 sm:p-5" aria-label="Daftar visi berjenjang">
          {numberedItems.length ? (
            <ol className="grid gap-2">
              {numberedItems.map(({ node, depth, index, linkLabel }) => {
                const isSelected = selectedId === node.id;
                const prefix = depth > 0 ? `↳ ${index}.` : `${index}.`;
                return (
                  <li key={node.id} style={{ paddingLeft: `${Math.min(depth, 5) * 1.25}rem` }}>
                    <button
                      type="button"
                      onClick={() => selectNode(node.id)}
                      aria-pressed={isSelected}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors",
                        isSelected ? "border-primary bg-primary/5 ring-1 ring-primary/30" : "hover:bg-muted/60",
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold tabular text-primary">
                          {prefix} Visi {horizonLabel(node.horizon)}
                        </span>
                        <span className="rounded bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">{node.area}</span>
                        {linkLabel ? <span className="text-xs text-muted-foreground">({linkLabel})</span> : null}
                      </div>
                      <p className={cn("whitespace-pre-line text-sm", node.text ? "text-foreground" : "italic text-muted-foreground")}>
                        {node.text || "Belum diisi. Klik untuk menulis visi pada horizon ini."}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada node visi. Tambahkan node atau simpan visi terlebih dahulu.</p>
          )}
        </section>
      ) : null}

      {view === "map" ? (
        <div className="grid gap-4">
          <div ref={scrollRef} className="relative max-h-[70svh] overflow-auto rounded-xl border bg-card">
            <div style={{ width: canvasW * zoom, height: canvasH * zoom }}>
              <div
                ref={canvasRef}
                className="relative origin-top-left touch-none"
                style={{
                  width: canvasW,
                  height: canvasH,
                  transform: `scale(${zoom})`,
                  backgroundImage:
                    "linear-gradient(to right, var(--border) 1px, transparent 1px), linear-gradient(to bottom, var(--border) 1px, transparent 1px)",
                  backgroundSize: "32px 32px",
                }}
                onPointerDown={onCanvasPointerDown}
                onPointerMove={onCanvasPointerMove}
                onPointerUp={onCanvasPointerUp}
                onPointerCancel={onCanvasPointerUp}
              >
                <svg width={canvasW} height={canvasH} className="pointer-events-none absolute inset-0 z-0 text-muted-foreground" aria-hidden>
                  <defs>
                    <marker id="vision-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="currentColor" />
                    </marker>
                  </defs>
                  {links.map((l) => {
                    const from = nodes.find((n) => n.id === l.from_node_id);
                    const to = nodes.find((n) => n.id === l.to_node_id);
                    if (!from || !to) return null;
                    const a = center(from);
                    const b = center(to);
                    const active = selectedId === l.from_node_id || selectedId === l.to_node_id;
                    return (
                      <g key={l.id} className={active ? "text-primary" : undefined}>
                        <line x1={a.cx} y1={a.cy} x2={b.cx} y2={b.cy} stroke="currentColor" strokeWidth={active ? 2.5 : 1.5} opacity={active ? 0.9 : 0.5} markerEnd="url(#vision-arrow)" />
                        {l.label ? (
                          <text x={(a.cx + b.cx) / 2} y={(a.cy + b.cy) / 2 - 6} textAnchor="middle" fontSize="11" fill="currentColor">
                            {l.label}
                          </text>
                        ) : null}
                      </g>
                    );
                  })}
                </svg>

                {HORIZON_ORDER.map((h, i) => (
                  <div
                    key={h}
                    aria-hidden
                    className="pointer-events-none absolute top-2 z-0 rounded-md border bg-card/90 px-2 py-0.5 text-[11px] font-medium text-muted-foreground"
                    style={{ left: 20 + i * (NODE_W + 32) }}
                  >
                    {horizonLabel(h)}
                  </div>
                ))}

                {nodes.map((node) => (
                  <div
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Node ${node.area} horizon ${horizonLabel(node.horizon)}${node.text ? `: ${node.text}` : ""}`}
                    aria-pressed={selectedId === node.id}
                    onClick={() => selectNode(node.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        selectNode(node.id);
                      }
                    }}
                    className={cn(
                      "absolute z-10 flex flex-col overflow-hidden rounded-lg border bg-card text-left shadow-sm outline-none transition-shadow focus-visible:ring-3 focus-visible:ring-ring/50",
                      selectedId === node.id ? "border-primary ring-2 ring-primary/40" : "hover:border-primary/50",
                    )}
                    style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
                  >
                    <div className="flex items-center gap-1.5 border-b bg-muted/40 px-2.5 py-1.5">
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">{horizonLabel(node.horizon)}</span>
                      <span className="truncate text-xs font-medium">{node.area}</span>
                      <button
                        type="button"
                        aria-label={`Geser node ${node.area}`}
                        className="ml-auto grid size-6 shrink-0 cursor-grab touch-none place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
                        onPointerDown={(e) => onHandlePointerDown(e, node)}
                        onPointerMove={onHandlePointerMove}
                        onPointerUp={onHandlePointerUp}
                        onPointerCancel={onHandlePointerUp}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <GripVertical className="size-3.5" aria-hidden />
                      </button>
                    </div>
                    <p className="line-clamp-4 whitespace-pre-line px-2.5 py-2 text-xs leading-relaxed text-muted-foreground">
                      {node.text || <span className="italic opacity-70">Belum diisi. Klik lalu tulis di panel bawah.</span>}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Seret latar kanvas untuk menggeser tampilan, gunakan tombol zoom, dan seret ikon titik-titik pada kartu untuk memindahkan node.</p>
        </div>
      ) : null}

      {view === "table" ? (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead scope="col">Horizon</TableHead>
                <TableHead scope="col">Area</TableHead>
                <TableHead scope="col">Teks visi</TableHead>
                <TableHead scope="col" className="text-right">
                  Aksi
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {nodes.map((n) => (
                <TableRow key={n.id} className={selectedId === n.id ? "bg-primary/5" : undefined}>
                  <TableCell className="whitespace-nowrap">{horizonLabel(n.horizon)}</TableCell>
                  <TableCell>{n.area}</TableCell>
                  <TableCell className="max-w-md whitespace-pre-line text-muted-foreground">{n.text || "–"}</TableCell>
                  <TableCell className="text-right">
                    <Button type="button" size="sm" variant={selectedId === n.id ? "default" : "outline"} onClick={() => setSelectedId(n.id)}>
                      {selectedId === n.id ? "Dipilih" : "Pilih"}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}

      {view === "text" ? (
        <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="teks-bebas">
          <div className="grid gap-1">
            <h2 id="teks-bebas" className="font-semibold">
              Teks bebas visi
            </h2>
            <p className="text-sm text-muted-foreground">
              Tulis ulang pemahaman visimu dengan kalimat sendiri. Tampilan ini tidak mengubah node peta; semua data tetap tersimpan di siklus yang sama.
            </p>
          </div>
          <Textarea
            rows={12}
            value={freeDraft}
            onChange={(e) => setFreeDraft(e.target.value)}
            aria-label="Teks bebas visi"
            placeholder="Visi 10 tahunku... lalu 5 tahun... 3 tahun... 1 tahun... dan 12 minggu ini..."
          />
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setFreeDraft(
                  HORIZON_ORDER.map((h) => {
                    const rows = nodes.filter((n) => n.horizon === h && n.text.trim());
                    return rows.length ? `${horizonLabel(h)}\n${rows.map((n) => `- ${n.area}: ${n.text}`).join("\n")}` : "";
                  })
                    .filter(Boolean)
                    .join("\n\n"),
                )
              }
            >
              Susun dari node
            </Button>
            <Button type="button" onClick={saveFreeText} disabled={pending}>
              {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Simpan teks
            </Button>
          </div>
        </section>
      ) : null}

      {view !== "text" && selected ? (
        <NodeEditor
          key={selected.id}
          node={selected}
          nodes={nodes}
          links={links}
          pending={pending}
          onSave={(patch) => saveNode(selected.id, patch)}
          onDelete={() => removeNode(selected.id)}
          onLink={(toId, label) => linkNodes(selected.id, toId, label)}
          onUnlink={unlink}
        />
      ) : null}
    </div>
  );
}

function NodeEditor({
  node,
  nodes,
  links,
  pending,
  onSave,
  onDelete,
  onLink,
  onUnlink,
}: {
  node: VisionNode;
  nodes: VisionNode[];
  links: VisionLink[];
  pending: boolean;
  onSave: (patch: { horizon: VisionHorizon; area: string; text: string }) => void;
  onDelete: () => void;
  onLink: (toId: string, label: string) => void;
  onUnlink: (id: string) => void;
}) {
  const [horizon, setHorizon] = useState<VisionHorizon>(node.horizon);
  const [area, setArea] = useState(node.area);
  const [text, setText] = useState(node.text);
  const [targetId, setTargetId] = useState("");
  const [linkLabel, setLinkLabel] = useState("");

  const nameOf = (id: string) => {
    const n = nodes.find((x) => x.id === id);
    return n ? `${n.area} (${horizonLabel(n.horizon)})` : "Node terhapus";
  };
  const related = links.filter((l) => l.from_node_id === node.id || l.to_node_id === node.id);
  const others = nodes.filter((n) => n.id !== node.id);

  return (
    <section className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="edit-node">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="edit-node" className="font-semibold">
          Detail node
        </h2>
        <Button type="button" variant="ghost" size="sm" onClick={onDelete} disabled={pending}>
          <Trash2 aria-hidden /> Hapus node
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`node-horizon-${node.id}`}>Horizon</Label>
          <select
            id={`node-horizon-${node.id}`}
            className="h-10 rounded-lg border border-input bg-transparent px-2.5 text-sm focus-visible:ring-3 focus-visible:ring-ring/50"
            value={horizon}
            onChange={(e) => setHorizon(e.target.value as VisionHorizon)}
          >
            {HORIZON_ORDER.map((h) => (
              <option key={h} value={h}>
                {horizonLabel(h)}
              </option>
            ))}
          </select>
        </div>
        <div className="grid content-start gap-1.5">
          <Label htmlFor={`node-area-${node.id}`}>Area hidup</Label>
          <Input id={`node-area-${node.id}`} value={area} maxLength={60} onChange={(e) => setArea(e.target.value)} />
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`node-text-${node.id}`}>Teks visi</Label>
        <Textarea id={`node-text-${node.id}`} rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tulis visi untuk horizon dan area ini." />
      </div>
      <div>
        <Button type="button" onClick={() => onSave({ horizon, area, text })} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Simpan node
        </Button>
      </div>

      <div className="grid gap-3 border-t pt-4">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Link2 className="size-4 text-primary" aria-hidden /> Tautan node
        </h3>
        {related.length ? (
          <ul className="grid gap-1.5 text-sm">
            {related.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center gap-2 rounded-md border px-2.5 py-1.5">
                <span>
                  {nameOf(l.from_node_id)} → {nameOf(l.to_node_id)}
                </span>
                {l.label ? <span className="text-xs text-muted-foreground">({l.label})</span> : null}
                <Button type="button" size="sm" variant="ghost" className="ml-auto" onClick={() => onUnlink(l.id)} disabled={pending}>
                  Putuskan
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Belum ada tautan untuk node ini.</p>
        )}
        {others.length ? (
          <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <div className="grid gap-1">
              <Label htmlFor={`node-link-to-${node.id}`} className="text-xs">
                Hubungkan ke node
              </Label>
              <select
                id={`node-link-to-${node.id}`}
                className="h-9 rounded-lg border border-input bg-transparent px-2 text-sm focus-visible:ring-3 focus-visible:ring-ring/50"
                value={targetId}
                onChange={(e) => setTargetId(e.target.value)}
              >
                <option value="">Pilih tujuan…</option>
                {others.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.area} · {horizonLabel(n.horizon)}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-1">
              <Label htmlFor={`node-link-label-${node.id}`} className="text-xs">
                Label (opsional)
              </Label>
              <Input id={`node-link-label-${node.id}`} className="h-9" value={linkLabel} maxLength={200} onChange={(e) => setLinkLabel(e.target.value)} placeholder="mis. lewat beasiswa" />
            </div>
            <Button
              type="button"
              variant="outline"
              className="self-end"
              disabled={pending || !targetId}
              onClick={() => {
                onLink(targetId, linkLabel.trim());
                setTargetId("");
                setLinkLabel("");
              }}
            >
              <Link2 aria-hidden /> Hubungkan
            </Button>
          </div>
        ) : null}
      </div>
    </section>
  );
}
