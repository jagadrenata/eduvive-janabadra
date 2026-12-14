"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Vision } from "@/lib/data";
import { saveGoals } from "../actions";
import { WizardForm, fieldClass, newId } from "../wizard-form";

export type GoalDraft = {
  id: string;
  vision_id: string;
  title: string;
  why_important: string;
  what_changes: string;
  metric_start: string;
  metric_target: string;
  metric_unit: string;
};

const toNumber = (v: string) => (v.trim() === "" || Number.isNaN(Number(v.replace(",", "."))) ? null : Number(v.replace(",", ".")));

export function GoalsForm({ initial, visions }: { initial: GoalDraft[]; visions: Pick<Vision, "id" | "area" | "twelve_week_text">[] }) {
  const blank = (visionId = visions[0]?.id ?? ""): GoalDraft => ({
    id: newId(),
    vision_id: visionId,
    title: "",
    why_important: "",
    what_changes: "",
    metric_start: "",
    metric_target: "",
    metric_unit: "",
  });
  const [goals, setGoals] = useState<GoalDraft[]>(initial.length ? initial : visions.map((v) => blank(v.id)));

  const update = (id: string, patch: Partial<GoalDraft>) => setGoals((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const move = (i: number, delta: number) =>
    setGoals((gs) => {
      const next = [...gs];
      const [item] = next.splice(i, 1);
      next.splice(i + delta, 0, item);
      return next;
    });

  const payload = {
    goals: goals.map((g) => ({
      ...g,
      metric_start: toNumber(g.metric_start),
      metric_target: toNumber(g.metric_target),
    })),
  };

  return (
    <WizardForm action={saveGoals} payload={payload} backHref="/mulai/kepemilikan">
      {goals.length > 3 ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Buku menyarankan 2–3 target agar fokus. Kamu punya {goals.length} target. Boleh lanjut, tapi pertimbangkan menggabungkan atau menunda sebagian.
        </p>
      ) : null}

      <ol className="grid gap-4">
        {goals.map((g, i) => (
          <li key={g.id} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold">Target {i + 1}</h2>
              <div className="flex gap-1">
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Naikkan prioritas target ${i + 1}`}>
                  <ArrowUp aria-hidden />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => move(i, 1)} disabled={i === goals.length - 1} aria-label={`Turunkan prioritas target ${i + 1}`}>
                  <ArrowDown aria-hidden />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  onClick={() => setGoals((gs) => gs.filter((x) => x.id !== g.id))}
                  disabled={goals.length === 1}
                  aria-label={`Hapus target ${i + 1}`}
                >
                  <Trash2 aria-hidden />
                </Button>
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`vision-${g.id}`}>Untuk visi 12 minggu</Label>
              <select id={`vision-${g.id}`} className={fieldClass} value={g.vision_id} onChange={(e) => update(g.id, { vision_id: e.target.value })} required>
                {visions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.area}: {v.twelve_week_text}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor={`title-${g.id}`}>Target</Label>
              <Input
                id={`title-${g.id}`}
                value={g.title}
                onChange={(e) => update(g.id, { title: e.target.value })}
                placeholder="Contoh: Menaikkan berat badan 6 kg"
                required
              />
            </div>

            <fieldset className="grid gap-1.5">
              <legend className="text-sm font-medium">Indikator terukur (opsional)</legend>
              <div className="grid grid-cols-3 gap-2">
                <div className="grid gap-1">
                  <Label htmlFor={`start-${g.id}`} className="text-xs font-normal text-muted-foreground">
                    Nilai awal
                  </Label>
                  <Input id={`start-${g.id}`} inputMode="decimal" value={g.metric_start} onChange={(e) => update(g.id, { metric_start: e.target.value })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`target-${g.id}`} className="text-xs font-normal text-muted-foreground">
                    Nilai target
                  </Label>
                  <Input id={`target-${g.id}`} inputMode="decimal" value={g.metric_target} onChange={(e) => update(g.id, { metric_target: e.target.value })} />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`unit-${g.id}`} className="text-xs font-normal text-muted-foreground">
                    Satuan
                  </Label>
                  <Input id={`unit-${g.id}`} value={g.metric_unit} onChange={(e) => update(g.id, { metric_unit: e.target.value })} placeholder="kg" />
                </div>
              </div>
            </fieldset>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor={`why-${g.id}`}>Kenapa target ini penting?</Label>
                <Textarea id={`why-${g.id}`} rows={3} value={g.why_important} onChange={(e) => update(g.id, { why_important: e.target.value })} required />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`change-${g.id}`}>Jika tercapai, apa yang berbeda?</Label>
                <Textarea id={`change-${g.id}`} rows={3} value={g.what_changes} onChange={(e) => update(g.id, { what_changes: e.target.value })} required />
              </div>
            </div>
          </li>
        ))}
      </ol>

      <Button type="button" variant="outline" size="lg" className="justify-self-start" onClick={() => setGoals((gs) => [...gs, blank()])}>
        <Plus aria-hidden /> Tambah target
      </Button>
    </WizardForm>
  );
}
