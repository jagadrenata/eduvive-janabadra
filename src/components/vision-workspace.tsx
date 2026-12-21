"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, FileText, Loader2, Network, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { serializeVisionText, type VisionLink, type VisionNode } from "@/lib/vision-map";
import { useVisionStore } from "@/lib/vision-store";
import { saveVisionNetwork, saveVisionText, seedVisionMap } from "@/app/(app)/rencana/visi/actions";
import { completeVisionStep } from "@/app/(app)/dashboard/onboarding/actions";
import { VisionNetwork } from "./vision-network";

type Mode = "text" | "network";

const EXAMPLE_TEXT = `# VISION NODES
12W.01 = Menyelesaikan NusantaraCAD
1Y.01 = NusantaraCAD AI selesai
3Y.01 = 100 juta pertama
# RELATIONS
12W.01 <=> 1Y.01
TYPE: DEVELOPMENT
1Y.01 <=> 3Y.01
TYPE: POSSIBLE_CONTRIBUTION`;

function formatGraphText(nodes: Pick<VisionNode, "id" | "horizon" | "text">[], links: { from_node_id: string; to_node_id: string; type: string }[]): string {
  if (!nodes.length) return "";
  return serializeVisionText(nodes, links);
}

function initialText(nodes: VisionNode[], links: VisionLink[]): string {
  return formatGraphText(
    nodes,
    links.map((l) => ({ from_node_id: l.from_node_id, to_node_id: l.to_node_id, type: l.label })),
  );
}

export function VisionWorkspace({
  initialNodes,
  initialLinks,
  seeded,
  initialMode = "text",
  onboarding = false,
}: {
  initialNodes: VisionNode[];
  initialLinks: VisionLink[];
  seeded: boolean;
  initialMode?: Mode;
  onboarding?: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [textDraft, setTextDraft] = useState(() => initialText(initialNodes, initialLinks));
  const [textError, setTextError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seeding, setSeeding] = useState(seeded);

  const initialData = useRef({ nodes: initialNodes, links: initialLinks });
  const seededOnce = useRef(false);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const pendingSaves = useRef(0);

  useEffect(() => {
    useVisionStore.getState().hydrate(initialData.current.nodes, initialData.current.links);
  }, []);

  useEffect(() => {
    if (!seeded || seededOnce.current) return;
    seededOnce.current = true;
    let cancelled = false;
    void (async () => {
      try {
        const result = await seedVisionMap();
        if (cancelled) return;
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        useVisionStore.getState().hydrate(result.data.nodes, result.data.links);
        setTextDraft(initialText(result.data.nodes, result.data.links));
      } finally {
        if (!cancelled) setSeeding(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [seeded]);

  const persistGraph = useCallback(async () => {
    pendingSaves.current += 1;
    setSaving(true);
    const run = () => {
      const { nodes, edges } = useVisionStore.getState();
      return saveVisionNetwork({
        nodes: nodes.map((n) => ({ id: n.id, horizon: n.horizon, text: n.text })),
        links: edges.map((e) => ({ id: e.id, from_node_id: e.source, to_node_id: e.target, label: e.type })),
      });
    };
    const task = saveQueue.current.then(run, run);
    saveQueue.current = task.then(
      () => undefined,
      () => undefined,
    );
    try {
      return await task;
    } finally {
      pendingSaves.current -= 1;
      if (pendingSaves.current === 0) setSaving(false);
    }
  }, []);

  const applyText = useCallback(
    async (showToast = true): Promise<boolean> => {
      setTextError(null);
      const result = await saveVisionText(textDraft);
      if (!result.ok) {
        setTextError(result.error);
        toast.error(result.error);
        return false;
      }
      useVisionStore.getState().hydrate(result.data.nodes, result.data.links);
      setTextDraft(initialText(result.data.nodes, result.data.links));
      if (showToast) toast.success(`${result.data.nodes.length} visi dan ${result.data.links.length} relasi tersimpan.`);
      return true;
    },
    [textDraft],
  );

  function switchMode(next: Mode) {
    if (next === mode) return;
    if (next === "text") {
      const { nodes, edges } = useVisionStore.getState();
      setTextDraft(
        formatGraphText(
          nodes,
          edges.map((e) => ({ from_node_id: e.source, to_node_id: e.target, type: e.type })),
        ),
      );
      setTextError(null);
    }
    setMode(next);
  }

  async function handleDraft() {
    setBusy(true);
    try {
      if (mode === "text") {
        const ok = await applyText(false);
        if (ok) toast.success("Draf tersimpan.");
      } else {
        const result = await persistGraph();
        if (!result.ok) toast.error(result.error);
        else toast.success("Draf tersimpan.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleNext() {
    setBusy(true);
    try {
      if (mode === "text") {
        const ok = await applyText(false);
        if (!ok) return;
      } else {
        const result = await persistGraph();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
      }
      const result = await completeVisionStep();
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.push("/dashboard?langkah=kepemilikan");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const disabled = busy || saving || seeding;

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Mode penyusunan visi" className="flex w-full gap-1 rounded-xl border border-border bg-card p-1 sm:w-auto">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "text"}
            onClick={() => switchMode("text")}
            className={cn(
              "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-10 sm:flex-none",
              mode === "text" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <FileText className="size-4" aria-hidden /> Mode teks
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "network"}
            onClick={() => switchMode("network")}
            className={cn(
              "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-10 sm:flex-none",
              mode === "network" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
            )}
          >
            <Network className="size-4" aria-hidden /> Mode jaringan
          </button>
        </div>
        <p aria-live="polite" className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {seeding ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Menyiapkan peta visi…
            </>
          ) : saving ? (
            <>
              <Loader2 className="size-3.5 animate-spin" aria-hidden /> Menyimpan…
            </>
          ) : mode === "network" ? (
            "Perubahan jaringan tersimpan otomatis."
          ) : (
            "Tekan Terapkan teks untuk menyimpan."
          )}
        </p>
      </div>

      {mode === "text" ? (
        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="mode-teks">
          <div className="grid gap-1">
            <h2 id="mode-teks" className="font-semibold">
              Teks visi
            </h2>
            <p className="text-sm text-muted-foreground">
              Tulis node visi dan relasinya dalam format <code className="rounded bg-muted px-1 py-0.5 text-xs"># VISION NODES</code> dan{" "}
              <code className="rounded bg-muted px-1 py-0.5 text-xs"># RELATIONS</code>. Kode mengikuti horizon:{" "}
              <code>12W.01</code>, <code>1Y.01</code>, <code>3Y.01</code>, <code>5Y.01</code>, <code>10Y.01</code>.
            </p>
          </div>
          <Textarea
            value={textDraft}
            onChange={(e) => {
              setTextDraft(e.target.value);
              if (textError) setTextError(null);
            }}
            rows={18}
            spellCheck={false}
            aria-label="Teks node dan relasi visi"
            className="font-mono text-xs leading-relaxed sm:text-sm"
            placeholder={EXAMPLE_TEXT}
          />
          {textError ? (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {textError}
            </p>
          ) : null}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => void applyText()} disabled={disabled}>
              {disabled ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />} Terapkan teks
            </Button>
            <details className="text-sm text-muted-foreground">
              <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh format</summary>
              <pre className="scrollbar-subtle mt-2 overflow-x-auto rounded-xl bg-muted p-3 text-xs text-foreground">{EXAMPLE_TEXT}</pre>
              <p className="mt-2 text-xs">
                Tipe relasi: DEVELOPMENT, ADOPTION, POSSIBLE_CONTRIBUTION, FINANCIAL_CONNECTION, NO_DIRECT_DEPENDENCY.
              </p>
            </details>
          </div>
        </section>
      ) : (
        <VisionNetwork onSave={persistGraph} saving={disabled} />
      )}

      {onboarding ? (
        <div className="flex flex-col-reverse gap-2 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
          <Button type="button" variant="outline" size="lg" onClick={() => void handleDraft()} disabled={disabled}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Simpan draf
          </Button>
          <Button type="button" size="lg" onClick={() => void handleNext()} disabled={disabled}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : null} Simpan &amp; lanjut
          </Button>
        </div>
      ) : null}
    </div>
  );
}
