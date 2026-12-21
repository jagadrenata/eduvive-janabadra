"use client";

import { useMemo } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  RELATION_LABELS,
  VISION_HORIZON_META,
  VISION_PERIOD_ORDER,
  VISION_RELATION_TYPES,
  computeNodePositions,
  visionNodeCodes,
  type VisionHorizon,
  type VisionRelationType,
} from "@/lib/vision-map";
import { useVisionStore } from "@/lib/vision-store";
import VisionNetworkNode, { type VisionFlowNode, type VisionNodeData } from "./vision-network-node";

const nodeTypes: NodeTypes = { vision: VisionNetworkNode };

type SaveResult = { ok: true } | { ok: false; error: string };

export function VisionNetwork({
  onSave,
  saving,
}: {
  onSave: () => Promise<SaveResult>;
  saving: boolean;
}) {
  const nodes = useVisionStore((s) => s.nodes);
  const edges = useVisionStore((s) => s.edges);
  const selectedId = useVisionStore((s) => s.selectedId);
  const filter = useVisionStore((s) => s.filter);
  const select = useVisionStore((s) => s.select);
  const setFilter = useVisionStore((s) => s.setFilter);
  const updateText = useVisionStore((s) => s.updateText);
  const changeHorizon = useVisionStore((s) => s.changeHorizon);
  const moveNode = useVisionStore((s) => s.moveNode);
  const addNode = useVisionStore((s) => s.addNode);
  const deleteNode = useVisionStore((s) => s.deleteNode);
  const toggleEdge = useVisionStore((s) => s.toggleEdge);
  const setEdgeType = useVisionStore((s) => s.setEdgeType);

  const codes = useMemo(() => visionNodeCodes(nodes), [nodes]);
  const positions = useMemo(() => computeNodePositions(nodes), [nodes]);
  const horizonById = useMemo(() => new Map(nodes.map((n) => [n.id, n.horizon])), [nodes]);

  const rfNodes = useMemo<VisionFlowNode[]>(
    () =>
      nodes.map((n) => ({
        id: n.id,
        type: "vision",
        position: positions[n.id] ?? { x: 0, y: 0 },
        data: {
          code: codes[n.id],
          name: n.text,
          horizon: n.horizon,
          selected: selectedId === n.id,
        },
        selected: selectedId === n.id,
        draggable: false,
      })),
    [nodes, positions, codes, selectedId],
  );

  const rfEdges = useMemo<Edge[]>(
    () =>
      edges
        .filter((e) => {
          if (filter === "all") return true;
          return horizonById.get(e.source) === filter && horizonById.get(e.target) === filter;
        })
        .map((e) => {
          const active = selectedId !== null && (e.source === selectedId || e.target === selectedId);
          return {
            id: e.id,
            source: e.source,
            target: e.target,
            label: active ? (RELATION_LABELS[e.type] ?? e.type) : undefined,
            style: {
              stroke: active ? "var(--primary)" : "var(--muted-foreground)",
              strokeWidth: active ? 3 : 2,
            },
            labelStyle: { fill: "var(--foreground)", fontSize: 10 },
            labelBgStyle: { fill: "var(--card)" },
          };
        }),
    [edges, filter, horizonById, selectedId],
  );

  const selected = nodes.find((n) => n.id === selectedId) ?? null;

  async function persist(message?: string) {
    const result = await onSave();
    if (!result.ok) toast.error(result.error);
    else if (message) toast.success(message);
  }

  function handleAdd() {
    addNode(filter === "all" ? "12w" : filter);
    void persist("Visi ditambahkan.");
  }

  function handleRelation(source: string, target: string) {
    toggleEdge(source, target);
    void persist();
  }

  function handleRelationType(source: string, target: string, type: VisionRelationType) {
    setEdgeType(source, target, type);
    void persist();
  }

  function handleChangeHorizon(id: string, horizon: VisionHorizon) {
    changeHorizon(id, horizon);
    void persist();
  }

  function handleMove(id: string, dir: -1 | 1) {
    moveNode(id, dir);
    void persist();
  }

  function handleDelete(id: string) {
    if (!window.confirm("Hapus node ini beserta relasinya?")) return;
    deleteNode(id);
    void persist("Node dihapus.");
  }

  const others = selected
    ? nodes
        .filter((n) => n.id !== selected.id)
        .sort((a, b) => VISION_PERIOD_ORDER.indexOf(a.horizon) - VISION_PERIOD_ORDER.indexOf(b.horizon))
    : [];

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex w-full flex-wrap items-center gap-1 rounded-xl border border-border bg-card p-1 sm:w-auto" role="group" aria-label="Filter horizon">
            <button
              type="button"
              onClick={() => setFilter("all")}
              aria-pressed={filter === "all"}
              className={cn(
                "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:min-h-8",
                filter === "all" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              Semua
            </button>
            {VISION_PERIOD_ORDER.map((horizon) => {
              const meta = VISION_HORIZON_META[horizon];
              return (
                <button
                  key={horizon}
                  type="button"
                  onClick={() => setFilter(horizon)}
                  aria-pressed={filter === horizon}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors sm:min-h-8",
                    filter === horizon ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <span className="size-2 rounded-full" style={{ background: meta.color }} aria-hidden />
                  {meta.label}
                </button>
              );
            })}
          </div>
          <Button type="button" size="sm" className="max-sm:h-10" onClick={handleAdd} disabled={saving}>
            {saving ? <Loader2 className="animate-spin" aria-hidden /> : <Plus aria-hidden />} Tambah visi
          </Button>
        </div>

        <div className="h-[58svh] min-h-[400px] overflow-hidden rounded-2xl border border-border bg-card shadow-sm sm:h-[65svh] sm:min-h-[460px]">
          <ReactFlow<VisionFlowNode, Edge>
            nodes={rfNodes}
            edges={rfEdges}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.15 }}
            minZoom={0.3}
            maxZoom={1.8}
            nodesDraggable={false}
            nodesConnectable={false}
            elementsSelectable
            onNodeClick={(_, node) => select(node.id)}
            onPaneClick={() => select(null)}
            proOptions={{ hideAttribution: true }}
          >
            <Background variant={BackgroundVariant.Dots} gap={23} size={1} color="var(--border)" />
            <MiniMap
              pannable
              zoomable
              nodeColor={(node) => {
                const data = node.data as VisionNodeData | undefined;
                return VISION_HORIZON_META[data?.horizon ?? "12w"].color;
              }}
              maskColor="color-mix(in oklch, var(--background) 80%, transparent)"
            />
            <Controls showInteractive={false} />
          </ReactFlow>
        </div>
        <p className="text-xs text-muted-foreground">
          Posisi node mengikuti horizon dan urutannya. Klik node untuk mengubah nama, horizon, dan relasi lewat panel di samping; seret latar
          kanvas untuk menggeser tampilan dan gunakan kontrol untuk zoom.
        </p>
      </div>

      <aside className="surface grid content-start gap-4 rounded-2xl p-4" aria-label="Detail node visi">
        {!selected ? (
          <>
            <h2 className="font-semibold">Detail visi</h2>
            <p className="text-sm text-muted-foreground">
              Pilih salah satu node untuk mengubah nama, horizon, dan relasinya. Tekan &ldquo;Tambah visi&rdquo; untuk membuat node baru.
            </p>
          </>
        ) : (
          <>
            <h2 className="break-words font-semibold">{selected.text || "(tanpa nama)"}</h2>

            <div className="grid gap-1.5">
              <Label htmlFor="vision-node-name" className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Nama visi
              </Label>
              <Input
                id="vision-node-name"
                value={selected.text}
                maxLength={4000}
                onChange={(e) => updateText(selected.id, e.target.value)}
                onBlur={() => void persist()}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur();
                }}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="vision-node-horizon" className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                Horizon
              </Label>
              <select
                id="vision-node-horizon"
                value={selected.horizon}
                onChange={(e) => handleChangeHorizon(selected.id, e.target.value as VisionHorizon)}
                className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm dark:bg-input/30"
              >
                {VISION_PERIOD_ORDER.map((horizon) => (
                  <option key={horizon} value={horizon}>
                    {VISION_HORIZON_META[horizon].label}
                  </option>
                ))}
              </select>
              <p className="text-xs font-semibold" style={{ color: VISION_HORIZON_META[selected.horizon].color }}>
                {codes[selected.id]}
              </p>
            </div>

            <div className="grid gap-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Relasi</span>
              {others.length ? (
                <div className="max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-border bg-muted/20 p-1.5">
                  {others.map((n) => {
                    const edge = edges.find(
                      (e) =>
                        (e.source === selected.id && e.target === n.id) ||
                        (e.source === n.id && e.target === selected.id),
                    );
                    const meta = VISION_HORIZON_META[n.horizon];
                    return (
                      <div key={n.id} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-muted/60">
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={Boolean(edge)}
                            onChange={() => handleRelation(selected.id, n.id)}
                            className="size-4 shrink-0 accent-primary"
                          />
                          <span className="shrink-0 text-[10px] font-bold" style={{ color: meta.color }}>
                            {codes[n.id]}
                          </span>
                          <span className="truncate text-foreground/80">{n.text || "(tanpa nama)"}</span>
                        </label>
                        {edge ? (
                          <select
                            aria-label={`Tipe relasi dengan ${codes[n.id]}`}
                            value={edge.type}
                            onChange={(e) => handleRelationType(selected.id, n.id, e.target.value as VisionRelationType)}
                            title={edge.type}
                            className="h-10 w-28 shrink-0 rounded-lg border border-input bg-card px-2 text-xs outline-none focus-visible:ring-3 focus-visible:ring-ring/30 md:h-8"
                          >
                            {VISION_RELATION_TYPES.map((type) => (
                              <option key={type} value={type}>
                                {RELATION_LABELS[type]}
                              </option>
                            ))}
                          </select>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">Belum ada node lain untuk dihubungkan.</p>
              )}
            </div>

            <div className="flex items-center gap-1.5 border-t pt-4">
              <Button type="button" variant="outline" size="icon" onClick={() => handleMove(selected.id, -1)} aria-label="Naikkan urutan node">
                <ArrowUp aria-hidden />
              </Button>
              <Button type="button" variant="outline" size="icon" onClick={() => handleMove(selected.id, 1)} aria-label="Turunkan urutan node">
                <ArrowDown aria-hidden />
              </Button>
              <Button type="button" variant="destructive" size="sm" className="ml-auto max-sm:h-10" onClick={() => handleDelete(selected.id)}>
                <Trash2 aria-hidden /> Hapus
              </Button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
