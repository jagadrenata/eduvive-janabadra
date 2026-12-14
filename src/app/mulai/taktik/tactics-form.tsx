"use client";

import { useState } from "react";
import { Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { WEEKDAY_LABELS, WEEKDAY_SHORT } from "@/lib/constants";
import { weeklyLoad, type EvidenceType, type ScheduleType } from "@/lib/schedule";
import { saveTactics } from "../actions";
import { WizardForm, fieldClass, newId } from "../wizard-form";

export type TacticDraft = {
  id: string;
  goal_id: string;
  title: string;
  schedule_type: ScheduleType;
  weekdays: number[];
  due_week: number | null;
  evidence_type: EvidenceType;
  count_target: number | null;
};

const SCHEDULES: { value: ScheduleType; label: string }[] = [
  { value: "daily", label: "Setiap hari" },
  { value: "weekdays", label: "Hari tertentu" },
  { value: "due_week", label: "Minggu ke-N" },
];

const EVIDENCE: { value: EvidenceType; label: string; hint: string }[] = [
  { value: "check", label: "Centang", hint: "Selesai atau belum" },
  { value: "count", label: "Hitungan", hint: "Contoh: makan 5 kali" },
  { value: "note", label: "Catatan", hint: "Contoh: topik yang ditulis" },
];

export function TacticsForm({ initial, goals }: { initial: TacticDraft[]; goals: { id: string; title: string }[] }) {
  const blank = (goalId: string): TacticDraft => ({
    id: newId(),
    goal_id: goalId,
    title: "",
    schedule_type: "daily",
    weekdays: [],
    due_week: null,
    evidence_type: "check",
    count_target: null,
  });
  const [tactics, setTactics] = useState<TacticDraft[]>(initial.length ? initial : goals.map((g) => blank(g.id)));
  const update = (id: string, patch: Partial<TacticDraft>) => setTactics((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const perWeek = weeklyLoad(tactics);
  const perDay = Math.round((perWeek / 7) * 10) / 10;
  const dueCount = tactics.filter((t) => t.schedule_type === "due_week").length;

  return (
    <WizardForm action={saveTactics} payload={{ tactics }} backHref="/mulai/target">
      <div className="sticky top-2 z-10 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm">
        <span>
          Rencana ini menghasilkan <strong className="tabular">{perWeek}</strong> item per minggu (rata-rata <strong className="tabular">{perDay.toLocaleString("id-ID")}</strong> per hari)
          {dueCount ? `, ditambah ${dueCount} taktik bertenggat` : ""}.
        </span>
        {perDay > 12 ? (
          <span role="status" className="flex items-center gap-1.5 text-destructive">
            <TriangleAlert className="size-4" aria-hidden /> Lebih dari 12 item per hari sulit dijaga. Kurangi atau ubah jadwal.
          </span>
        ) : null}
      </div>

      {goals.map((goal, gi) => {
        const own = tactics.filter((t) => t.goal_id === goal.id);
        return (
          <section key={goal.id} className="grid gap-3" aria-labelledby={`goal-${goal.id}`}>
            <h2 id={`goal-${goal.id}`} className="font-semibold">
              <span className="text-muted-foreground">Target {gi + 1}:</span> {goal.title}
            </h2>
            <ol className="grid gap-3">
              {own.map((t, ti) => (
                <li key={t.id} className="grid gap-4 rounded-xl border bg-card p-4">
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 gap-1.5">
                      <Label htmlFor={`title-${t.id}`}>Taktik {ti + 1}</Label>
                      <Input
                        id={`title-${t.id}`}
                        value={t.title}
                        onChange={(e) => update(t.id, { title: e.target.value })}
                        placeholder="Awali dengan kata kerja. Contoh: Membuka proyek minimal 1 jam"
                        required
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="mt-6"
                      onClick={() => setTactics((ts) => ts.filter((x) => x.id !== t.id))}
                      disabled={own.length === 1}
                      aria-label={`Hapus taktik ${ti + 1}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>

                  <fieldset className="grid gap-2">
                    <legend className="mb-1 text-sm font-medium">Batas waktu</legend>
                    <div className="flex flex-wrap gap-2">
                      {SCHEDULES.map((s) => (
                        <label
                          key={s.value}
                          className={cn(
                            "flex min-h-9 cursor-pointer items-center rounded-md border px-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                            t.schedule_type === s.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
                          )}
                        >
                          <input
                            type="radio"
                            className="sr-only"
                            name={`schedule-${t.id}`}
                            checked={t.schedule_type === s.value}
                            onChange={() => update(t.id, { schedule_type: s.value, due_week: s.value === "due_week" ? (t.due_week ?? 4) : t.due_week })}
                          />
                          {s.label}
                        </label>
                      ))}
                    </div>

                    {t.schedule_type === "weekdays" ? (
                      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih hari">
                        {WEEKDAY_SHORT.map((label, di) => {
                          const day = di + 1;
                          const on = t.weekdays.includes(day);
                          return (
                            <label
                              key={day}
                              className={cn(
                                "grid size-10 cursor-pointer place-items-center rounded-md border text-xs font-medium has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                                on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                              )}
                            >
                              <input
                                type="checkbox"
                                className="sr-only"
                                checked={on}
                                aria-label={WEEKDAY_LABELS[di]}
                                onChange={() => update(t.id, { weekdays: on ? t.weekdays.filter((d) => d !== day) : [...t.weekdays, day] })}
                              />
                              {label}
                            </label>
                          );
                        })}
                      </div>
                    ) : null}

                    {t.schedule_type === "due_week" ? (
                      <div className="flex items-center gap-2 text-sm">
                        <Label htmlFor={`due-${t.id}`}>Selesai paling lambat minggu ke</Label>
                        <select
                          id={`due-${t.id}`}
                          className={cn(fieldClass, "w-20")}
                          value={t.due_week ?? 4}
                          onChange={(e) => update(t.id, { due_week: Number(e.target.value) })}
                        >
                          {Array.from({ length: 12 }, (_, w) => (
                            <option key={w + 1} value={w + 1}>
                              {w + 1}
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                  </fieldset>

                  <fieldset className="grid gap-2">
                    <legend className="mb-1 text-sm font-medium">Bukti eksekusi</legend>
                    <div className="flex flex-wrap items-center gap-2">
                      {EVIDENCE.map((ev) => (
                        <label
                          key={ev.value}
                          title={ev.hint}
                          className={cn(
                            "flex min-h-9 cursor-pointer items-center rounded-md border px-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
                            t.evidence_type === ev.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
                          )}
                        >
                          <input
                            type="radio"
                            className="sr-only"
                            name={`evidence-${t.id}`}
                            checked={t.evidence_type === ev.value}
                            onChange={() => update(t.id, { evidence_type: ev.value, count_target: ev.value === "count" ? (t.count_target ?? 5) : null })}
                          />
                          {ev.label}
                        </label>
                      ))}
                      {t.evidence_type === "count" ? (
                        <span className="flex items-center gap-2 text-sm">
                          <Label htmlFor={`count-${t.id}`}>Target</Label>
                          <Input
                            id={`count-${t.id}`}
                            type="number"
                            min={1}
                            max={50}
                            className="w-20"
                            value={t.count_target ?? ""}
                            onChange={(e) => update(t.id, { count_target: e.target.value ? Number(e.target.value) : null })}
                            required
                          />
                          kali
                        </span>
                      ) : null}
                    </div>
                  </fieldset>
                </li>
              ))}
            </ol>
            <Button type="button" variant="outline" className="justify-self-start" onClick={() => setTactics((ts) => [...ts, blank(goal.id)])}>
              <Plus aria-hidden /> Tambah taktik untuk target ini
            </Button>
          </section>
        );
      })}
    </WizardForm>
  );
}
