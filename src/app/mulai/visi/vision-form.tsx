"use client";

import { useState } from "react";
import { Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { HORIZONS, LIFE_AREAS, VISION_EXAMPLES, VISION_PROMPTS, type HorizonValue } from "@/lib/constants";
import type { Vision } from "@/lib/data";
import { saveVision } from "../actions";
import { WizardForm, newId } from "../wizard-form";

type Draft = Pick<Vision, "id" | "area" | "long_term_text" | "twelve_week_text">;

const HORIZON_WORDS: Record<HorizonValue, string> = {
  "1y": "1 tahun",
  "3y": "3 tahun",
  "5y": "5 tahun",
  "10y": "10 tahun",
  custom: "beberapa tahun",
};

export function VisionForm({ initial, horizon: initialHorizon, until: initialUntil }: {
  initial: Draft[];
  horizon: HorizonValue;
  until: string | null;
}) {
  const [horizon, setHorizon] = useState<HorizonValue>(initialHorizon);
  const [until, setUntil] = useState(initialUntil ?? "");
  const [visions, setVisions] = useState<Draft[]>(initial);
  // Teks area yang dimatikan disimpan, agar tidak hilang bila dinyalakan lagi.
  const [stash, setStash] = useState<Record<string, Draft>>({});
  const [customArea, setCustomArea] = useState("");
  const [promptIndex, setPromptIndex] = useState<Record<string, number>>({});

  const selected = new Set(visions.map((v) => v.area));
  const customAreas = visions.map((v) => v.area).filter((a) => !(LIFE_AREAS as readonly string[]).includes(a));

  function toggleArea(area: string) {
    if (selected.has(area)) {
      const current = visions.find((v) => v.area === area);
      if (current) setStash((s) => ({ ...s, [area]: current }));
      setVisions((vs) => vs.filter((v) => v.area !== area));
    } else {
      setVisions((vs) => [...vs, stash[area] ?? { id: newId(), area, long_term_text: "", twelve_week_text: "" }]);
    }
  }

  function addCustomArea() {
    const area = customArea.trim();
    if (!area || selected.has(area)) return;
    setVisions((vs) => [...vs, { id: newId(), area, long_term_text: "", twelve_week_text: "" }]);
    setCustomArea("");
  }

  function update(id: string, patch: Partial<Draft>) {
    setVisions((vs) => vs.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  }

  const horizonWords = HORIZON_WORDS[horizon];

  return (
    <WizardForm action={saveVision} payload={{ horizon, until: horizon === "custom" ? until || null : null, visions }}>
      <fieldset className="grid gap-3">
        <legend className="mb-3 font-medium">1. Sejauh apa kamu ingin melihat ke depan?</legend>
        <p className="-mt-2 text-sm text-muted-foreground">Visi jangka panjang memberi alasan. Visi 12 minggu memberi langkah yang bisa dikerjakan sekarang.</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {HORIZONS.map((h) => (
            <label
              key={h.value}
              className={cn(
                "flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                horizon === h.value ? "border-primary bg-primary/5" : "hover:bg-muted",
              )}
            >
              <input type="radio" name="horizon" value={h.value} checked={horizon === h.value} onChange={() => setHorizon(h.value)} className="sr-only" />
              <span className="font-medium">{h.label}</span>
              <span className="text-xs text-muted-foreground">{h.hint}</span>
            </label>
          ))}
        </div>
        {horizon === "custom" ? (
          <div className="grid max-w-xs gap-1.5">
            <Label htmlFor="until">Sampai tanggal</Label>
            <Input id="until" type="date" value={until} onChange={(e) => setUntil(e.target.value)} required />
          </div>
        ) : null}
      </fieldset>

      <fieldset className="grid gap-3">
        <legend className="mb-3 font-medium">2. Area hidup mana yang ingin kamu ubah?</legend>
        <p className="-mt-2 text-sm text-muted-foreground">Pilih yang benar-benar penting. Dua sampai tiga area sudah cukup untuk satu siklus.</p>
        <div className="flex flex-wrap gap-2">
          {[...LIFE_AREAS, ...customAreas].map((area) => {
            const on = selected.has(area);
            return (
              <label
                key={area}
                className={cn(
                  "flex min-h-10 cursor-pointer items-center rounded-full border px-4 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                  on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                )}
              >
                <input type="checkbox" className="sr-only" checked={on} onChange={() => toggleArea(area)} />
                {area}
              </label>
            );
          })}
        </div>
        <div className="flex max-w-sm gap-2">
          <Label htmlFor="custom-area" className="sr-only">
            Area lain
          </Label>
          <Input
            id="custom-area"
            placeholder="Area lain, misalnya Hobi"
            value={customArea}
            onChange={(e) => setCustomArea(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addCustomArea();
              }
            }}
          />
          <Button type="button" variant="outline" size="lg" onClick={addCustomArea}>
            <Plus aria-hidden /> Tambah
          </Button>
        </div>
      </fieldset>

      {visions.length ? (
        <section className="grid gap-4" aria-labelledby="tulis-visi">
          <h2 id="tulis-visi" className="font-medium">
            3. Tulis visimu, satu area per kartu
          </h2>
          {visions.map((v) => {
            const pi = promptIndex[v.area] ?? 0;
            const prompt = VISION_PROMPTS[pi % VISION_PROMPTS.length].replaceAll("{h}", horizonWords).replaceAll("{a}", v.area.toLowerCase());
            const example = VISION_EXAMPLES.find((e) => e.area === v.area) ?? VISION_EXAMPLES[0];
            return (
              <article key={v.id} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{v.area}</h3>
                  <Button type="button" variant="ghost" size="icon-sm" onClick={() => toggleArea(v.area)} aria-label={`Hapus area ${v.area}`}>
                    <X aria-hidden />
                  </Button>
                </div>

                <div className="grid gap-2">
                  <Label htmlFor={`long-${v.id}`} className="leading-snug">
                    {prompt}
                  </Label>
                  <div className="flex flex-wrap items-center gap-3 text-xs">
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                      onClick={() => setPromptIndex((p) => ({ ...p, [v.area]: pi + 1 }))}
                    >
                      <RefreshCw className="size-3" aria-hidden /> Prompt lain
                    </button>
                    <details className="text-muted-foreground">
                      <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh</summary>
                      <p className="mt-2 rounded-md bg-muted p-2 text-foreground">&ldquo;{example.long}&rdquo;</p>
                    </details>
                  </div>
                  <Textarea
                    id={`long-${v.id}`}
                    rows={4}
                    value={v.long_term_text}
                    onChange={(e) => update(v.id, { long_term_text: e.target.value })}
                    placeholder={`Visi ${horizonWords} untuk ${v.area.toLowerCase()}. Tulis seolah sudah terjadi.`}
                    required
                  />
                </div>

                <div className="grid gap-2 border-t pt-4">
                  <Label htmlFor={`short-${v.id}`}>Dari visi itu, apa yang harus terlihat nyata dalam 12 minggu?</Label>
                  <span id={`short-${v.id}-hint`} className="text-xs text-muted-foreground">
                    Singkat dan bisa dicek. Contoh: &ldquo;{example.short}&rdquo;
                  </span>
                  <Input
                    id={`short-${v.id}`}
                    value={v.twelve_week_text}
                    onChange={(e) => update(v.id, { twelve_week_text: e.target.value })}
                    aria-describedby={`short-${v.id}-hint`}
                    required
                  />
                </div>
              </article>
            );
          })}
        </section>
      ) : (
        <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Pilih minimal satu area hidup untuk mulai menulis visi.</p>
      )}
    </WizardForm>
  );
}
