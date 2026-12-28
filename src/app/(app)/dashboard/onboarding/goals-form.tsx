"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, FileText, ListChecks, Plus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CompletionGuide } from "@/components/completion-guide";
import { PlanTextFields } from "@/components/plan-text-fields";
import { WEEKDAY_LABELS, WEEKDAY_SHORT } from "@/lib/constants";
import {
  COMPLETION_METHOD_META,
  COMPLETION_METHODS,
  usesManualEvidence,
  type CompletionMethod,
} from "@/lib/completion";
import type { Vision } from "@/lib/data";
import { averageWeeklyLoad, WEEKS, type EvidenceType, type ScheduleType } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { saveGoalsAndTactics, saveGoalsText } from "./actions";
import { WizardForm, fieldClass, newId } from "./wizard-form";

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

export type TacticDraft = {
  id: string;
  goal_id: string;
  title: string;
  schedule_type: ScheduleType;
  weekdays: number[];
  due_week: number | null;
  period_start_week: number;
  period_end_week: number;
  start_time: string;
  evidence_type: EvidenceType;
  count_target: number | null;
  completion_method: CompletionMethod;
  evidence_question: string;
  subtasks: string;
  approver_id: string;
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

const toNumber = (v: string) => (v.trim() === "" || Number.isNaN(Number(v.replace(",", "."))) ? null : Number(v.replace(",", ".")));

const blankTactic = (goalId: string): TacticDraft => ({
  id: newId(),
  goal_id: goalId,
  title: "",
  schedule_type: "daily",
  weekdays: [],
  due_week: null,
  period_start_week: 1,
  period_end_week: WEEKS,
  start_time: "",
  evidence_type: "check",
  count_target: null,
  completion_method: "boolean",
  evidence_question: "",
  subtasks: "",
  approver_id: "",
});

export function GoalsForm({
  initial,
  initialTactics,
  visions,
  partners = [],
  initialPlanText = "",
}: {
  initial: GoalDraft[];
  initialTactics: TacticDraft[];
  visions: Pick<Vision, "id" | "area" | "twelve_week_text">[];
  partners?: { id: string; name: string }[];
  initialPlanText?: string;
}) {
  const blankGoal = (visionId = visions[0]?.id ?? ""): GoalDraft => ({
    id: newId(),
    vision_id: visionId,
    title: "",
    why_important: "",
    what_changes: "",
    metric_start: "",
    metric_target: "",
    metric_unit: "",
  });

  const [mode, setMode] = useState<"list" | "text">("list");
  const [planText, setPlanText] = useState(initialPlanText);
  const [goals, setGoals] = useState<GoalDraft[]>(() => (initial.length ? initial : visions.map((v) => blankGoal(v.id))));
  const [tactics, setTactics] = useState<TacticDraft[]>(() =>
    initialTactics.length ? initialTactics : goals.map((g) => blankTactic(g.id)),
  );

  const updateGoal = (id: string, patch: Partial<GoalDraft>) => setGoals((gs) => gs.map((g) => (g.id === id ? { ...g, ...patch } : g)));
  const updateTactic = (id: string, patch: Partial<TacticDraft>) => setTactics((ts) => ts.map((t) => (t.id === id ? { ...t, ...patch } : t)));

  const moveGoal = (i: number, delta: number) =>
    setGoals((gs) => {
      const next = [...gs];
      const [item] = next.splice(i, 1);
      next.splice(i + delta, 0, item);
      return next;
    });

  const addGoal = () => {
    const g = blankGoal();
    setGoals((gs) => [...gs, g]);
    setTactics((ts) => [...ts, blankTactic(g.id)]);
  };

  const removeGoal = (goalId: string) => {
    setGoals((gs) => gs.filter((x) => x.id !== goalId));
    setTactics((ts) => ts.filter((t) => t.goal_id !== goalId));
  };

  const perWeek = averageWeeklyLoad(tactics);
  const perDay = Math.round((perWeek / 7) * 10) / 10;
  const dueCount = tactics.filter((t) => t.schedule_type === "due_week").length;

  const payload = {
    goals: goals.map((g) => ({
      ...g,
      metric_start: toNumber(g.metric_start),
      metric_target: toNumber(g.metric_target),
    })),
    tactics: tactics.map((t) => ({
      ...t,
      evidence_type: usesManualEvidence(t.completion_method) ? t.evidence_type : ("check" as EvidenceType),
      count_target: usesManualEvidence(t.completion_method) && t.evidence_type === "count" ? t.count_target : null,
    })),
  };

  return (
    <div className="grid gap-6">
      <div
        role="tablist"
        aria-label="Mode penyusunan target dan taktik"
        className="flex w-full gap-1 rounded-xl border border-border bg-card p-1 sm:w-auto sm:justify-self-start"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "list"}
          onClick={() => setMode("list")}
          className={cn(
            "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-10 sm:flex-none",
            mode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <ListChecks className="size-4" aria-hidden /> Mode daftar
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "text"}
          onClick={() => setMode("text")}
          className={cn(
            "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors sm:min-h-10 sm:flex-none",
            mode === "text" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
          )}
        >
          <FileText className="size-4" aria-hidden /> Mode teks
        </button>
      </div>

      {mode === "list" ? (
    <WizardForm action={saveGoalsAndTactics} payload={payload} backHref="/dashboard?langkah=kepemilikan">
      <div className="surface sticky top-2 z-10 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl px-4 py-3 text-sm">
        <span>
          Rencana ini rata-rata menghasilkan{" "}
          <strong className="tabular">{perWeek.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</strong> item per minggu (rata-rata{" "}
          <strong className="tabular">{perDay.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</strong> per hari)
          {dueCount ? `, ditambah ${dueCount} taktik bertenggat` : ""}.
        </span>
        {perDay > 12 ? (
          <span role="status" className="flex items-center gap-1.5 text-destructive">
            <TriangleAlert className="size-4" aria-hidden /> Lebih dari 12 item per hari sulit dijaga. Kurangi atau ubah jadwal.
          </span>
        ) : null}
      </div>

      <CompletionGuide headingLevel="h2" />

      {goals.length > 3 ? (
        <p role="status" className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          Buku menyarankan 2–3 target agar fokus. Kamu punya {goals.length} target. Boleh lanjut, tapi pertimbangkan menggabungkan atau menunda sebagian.
        </p>
      ) : null}

      <ol className="grid gap-6">
        {goals.map((g, i) => {
          const ownTactics = tactics.filter((t) => t.goal_id === g.id);
          return (
            <li key={g.id} className="surface grid gap-5 rounded-2xl p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="section-title text-lg">Target {i + 1}</h2>
                <div className="flex gap-0.5">
                  <Button type="button" variant="ghost" size="icon" onClick={() => moveGoal(i, -1)} disabled={i === 0} aria-label={`Naikkan prioritas target ${i + 1}`}>
                    <ArrowUp aria-hidden />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" onClick={() => moveGoal(i, 1)} disabled={i === goals.length - 1} aria-label={`Turunkan prioritas target ${i + 1}`}>
                    <ArrowDown aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => removeGoal(g.id)}
                    disabled={goals.length === 1}
                    aria-label={`Hapus target ${i + 1}`}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                </div>
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor={`vision-${g.id}`}>Untuk visi 12 minggu</Label>
                <select id={`vision-${g.id}`} className={fieldClass} value={g.vision_id} onChange={(e) => updateGoal(g.id, { vision_id: e.target.value })} required>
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
                  onChange={(e) => updateGoal(g.id, { title: e.target.value })}
                  placeholder="Contoh: Menaikkan berat badan 6 kg"
                  required
                />
              </div>

              <fieldset className="grid gap-1.5">
                <legend className="text-sm font-semibold">Indikator terukur (opsional)</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  <div className="grid gap-1">
                    <Label htmlFor={`start-${g.id}`} className="text-xs font-normal text-muted-foreground">
                      Nilai awal
                    </Label>
                    <Input id={`start-${g.id}`} inputMode="decimal" value={g.metric_start} onChange={(e) => updateGoal(g.id, { metric_start: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`target-${g.id}`} className="text-xs font-normal text-muted-foreground">
                      Nilai target
                    </Label>
                    <Input id={`target-${g.id}`} inputMode="decimal" value={g.metric_target} onChange={(e) => updateGoal(g.id, { metric_target: e.target.value })} />
                  </div>
                  <div className="grid gap-1">
                    <Label htmlFor={`unit-${g.id}`} className="text-xs font-normal text-muted-foreground">
                      Satuan
                    </Label>
                    <Input id={`unit-${g.id}`} value={g.metric_unit} onChange={(e) => updateGoal(g.id, { metric_unit: e.target.value })} placeholder="kg" />
                  </div>
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor={`why-${g.id}`}>Kenapa target ini penting?</Label>
                  <Textarea id={`why-${g.id}`} rows={3} value={g.why_important} onChange={(e) => updateGoal(g.id, { why_important: e.target.value })} required />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor={`change-${g.id}`}>Jika tercapai, apa yang berbeda?</Label>
                  <Textarea id={`change-${g.id}`} rows={3} value={g.what_changes} onChange={(e) => updateGoal(g.id, { what_changes: e.target.value })} required />
                </div>
              </div>

              <div className="grid gap-3 border-t border-border pt-4">
                <h3 className="text-base font-semibold">Taktik dan jadwal pelaksanaan</h3>
                <ol className="grid gap-3">
                  {ownTactics.map((t, ti) => (
                    <li key={t.id} className="grid gap-4 rounded-xl border border-border bg-muted/25 p-3.5">
                      <div className="flex items-start gap-2">
                        <div className="grid flex-1 gap-1.5">
                          <Label htmlFor={`tactic-title-${t.id}`}>Taktik {ti + 1}</Label>
                          <Input
                            id={`tactic-title-${t.id}`}
                            value={t.title}
                            onChange={(e) => updateTactic(t.id, { title: e.target.value })}
                            placeholder="Awali dengan kata kerja. Contoh: Membuka proyek minimal 1 jam"
                          />
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="mt-6 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setTactics((ts) => ts.filter((x) => x.id !== t.id))}
                          disabled={ownTactics.length === 1}
                          aria-label={`Hapus taktik ${ti + 1}`}
                        >
                          <Trash2 aria-hidden />
                        </Button>
                      </div>

                      <div className="grid gap-1.5 sm:max-w-xs">
                        <Label htmlFor={`tactic-time-${t.id}`}>Waktu acuan (opsional)</Label>
                        <Input
                          id={`tactic-time-${t.id}`}
                          type="time"
                          value={t.start_time}
                          onChange={(e) => updateTactic(t.id, { start_time: e.target.value })}
                        />
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Hanya acuan pengurutan di Hari ini dan Dashboard, bukan batas waktu.
                        </p>
                      </div>

                      <fieldset className="grid gap-3">
                        <legend className="mb-1 text-sm font-medium">Jadwal &amp; periode</legend>
                        <div className="flex flex-wrap gap-2">
                          {SCHEDULES.map((s) => (
                            <label
                              key={s.value}
                              className={cn(
                                "flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 md:min-h-10",
                                t.schedule_type === s.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
                              )}
                            >
                              <input
                                type="radio"
                                className="sr-only"
                                name={`schedule-${t.id}`}
                                checked={t.schedule_type === s.value}
                                onChange={() => updateTactic(t.id, { schedule_type: s.value, due_week: s.value === "due_week" ? (t.due_week ?? 4) : t.due_week })}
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
                                    "grid size-11 cursor-pointer place-items-center rounded-xl border border-border bg-card text-xs font-semibold transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                                    on ? "border-primary bg-primary text-primary-foreground" : "hover:bg-muted",
                                  )}
                                >
                                  <input
                                    type="checkbox"
                                    className="sr-only"
                                    checked={on}
                                    aria-label={WEEKDAY_LABELS[di]}
                                    onChange={() => updateTactic(t.id, { weekdays: on ? t.weekdays.filter((d) => d !== day) : [...t.weekdays, day] })}
                                  />
                                  {label}
                                </label>
                              );
                            })}
                          </div>
                        ) : null}

                        {t.schedule_type === "due_week" ? (
                          <div className="flex flex-wrap items-center gap-2 text-sm">
                            <Label htmlFor={`due-${t.id}`}>Selesai paling lambat minggu ke</Label>
                            <select
                              id={`due-${t.id}`}
                              className={cn(fieldClass, "w-24")}
                              value={t.due_week ?? 4}
                              onChange={(e) => updateTactic(t.id, { due_week: Number(e.target.value) })}
                            >
                              {Array.from({ length: WEEKS }, (_, w) => (
                                <option key={w + 1} value={w + 1}>
                                  {w + 1}
                                </option>
                              ))}
                            </select>
                          </div>
                        ) : (
                          <div className="grid gap-2 rounded-xl border border-border bg-card p-3">
                            <p className="text-xs font-medium text-foreground">Periode berlaku</p>
                            <div className="grid gap-2 sm:grid-cols-2">
                              <div className="grid gap-1">
                                <Label htmlFor={`period-start-${t.id}`} className="text-xs font-normal text-muted-foreground">
                                  Mulai minggu ke
                                </Label>
                                <select
                                  id={`period-start-${t.id}`}
                                  className={fieldClass}
                                  value={t.period_start_week}
                                  onChange={(e) => {
                                    const startWeek = Number(e.target.value);
                                    updateTactic(t.id, {
                                      period_start_week: startWeek,
                                      period_end_week: Math.max(startWeek, t.period_end_week),
                                    });
                                  }}
                                >
                                  {Array.from({ length: WEEKS }, (_, w) => (
                                    <option key={w + 1} value={w + 1}>
                                      Minggu {w + 1}
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <div className="grid gap-1">
                                <Label htmlFor={`period-end-${t.id}`} className="text-xs font-normal text-muted-foreground">
                                  Sampai minggu ke
                                </Label>
                                <select
                                  id={`period-end-${t.id}`}
                                  className={fieldClass}
                                  value={t.period_end_week}
                                  onChange={(e) => updateTactic(t.id, { period_end_week: Number(e.target.value) })}
                                >
                                  {Array.from({ length: WEEKS - t.period_start_week + 1 }, (_, offset) => {
                                    const week = t.period_start_week + offset;
                                    return (
                                      <option key={week} value={week}>
                                        Minggu {week}
                                      </option>
                                    );
                                  })}
                                </select>
                              </div>
                            </div>
                            <p className="text-xs leading-relaxed text-muted-foreground">
                              Taktik hanya dijadwalkan pada minggu ke-{t.period_start_week} sampai minggu ke-{t.period_end_week} siklus,{" "}
                              {t.schedule_type === "daily"
                                ? "setiap hari"
                                : t.weekdays.length
                                  ? `pada hari ${t.weekdays
                                      .slice()
                                      .sort((a, b) => a - b)
                                      .map((day) => WEEKDAY_LABELS[day - 1])
                                      .join(", ")}`
                                  : "pada hari tertentu yang dipilih"}
                              . Tanggal aktual mengikuti hari mulai siklus.
                            </p>
                          </div>
                        )}
                      </fieldset>

                      <div className="grid gap-1.5">
                        <Label htmlFor={`method-${t.id}`}>Metode penyelesaian</Label>
                        <select
                          id={`method-${t.id}`}
                          className={fieldClass}
                          value={t.completion_method}
                          onChange={(e) => updateTactic(t.id, { completion_method: e.target.value as CompletionMethod })}
                        >
                          {COMPLETION_METHODS.map((m) => (
                            <option key={m} value={m}>
                              {COMPLETION_METHOD_META[m].label}
                            </option>
                          ))}
                        </select>
                        <p className="text-xs leading-relaxed text-muted-foreground">{COMPLETION_METHOD_META[t.completion_method].hint}</p>
                      </div>

                      {t.completion_method === "subtask" ? (
                        <div className="grid gap-1.5">
                          <Label htmlFor={`subtasks-${t.id}`}>Daftar subtask</Label>
                          <Textarea
                            id={`subtasks-${t.id}`}
                            rows={3}
                            value={t.subtasks}
                            onChange={(e) => updateTactic(t.id, { subtasks: e.target.value })}
                            placeholder={"Satu subtask per baris.\nContoh: Kumpulkan bahan bacaan"}
                            required
                          />
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Progres dihitung dari subtask; satu taktik tetap satu taktik dan satu base coin.
                          </p>
                        </div>
                      ) : null}

                      {t.completion_method === "photo_evidence" ? (
                        <div className="grid gap-1.5">
                          <Label htmlFor={`question-${t.id}`}>Pertanyaan bukti (opsional)</Label>
                          <Input
                            id={`question-${t.id}`}
                            value={t.evidence_question}
                            maxLength={300}
                            onChange={(e) => updateTactic(t.id, { evidence_question: e.target.value })}
                            placeholder="Contoh: Tugas yang dikerjakan?"
                          />
                        </div>
                      ) : null}

                      {t.completion_method === "approval" ? (
                        <div className="grid gap-1.5">
                          <Label htmlFor={`approver-${t.id}`}>Verifikator (partner)</Label>
                          <select
                            id={`approver-${t.id}`}
                            className={fieldClass}
                            value={t.approver_id}
                            onChange={(e) => updateTactic(t.id, { approver_id: e.target.value })}
                          >
                            <option value="">Pilih saat mengajukan</option>
                            {partners.map((partner) => (
                              <option key={partner.id} value={partner.id}>
                                {partner.name}
                              </option>
                            ))}
                          </select>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {partners.length
                              ? "Taktik resmi selesai setelah verifikator menyetujuinya."
                              : "Hubungkan partner di halaman Partner & PPM untuk memilih verifikator."}
                          </p>
                        </div>
                      ) : null}

                      {usesManualEvidence(t.completion_method) ? (
                        <fieldset className="grid gap-2">
                          <legend className="mb-1 text-sm font-medium">Bukti eksekusi</legend>
                          <div className="flex flex-wrap items-center gap-2">
                            {EVIDENCE.map((ev) => (
                              <label
                                key={ev.value}
                                title={ev.hint}
                                className={cn(
                                  "flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 md:min-h-10",
                                  t.evidence_type === ev.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
                                )}
                              >
                                <input
                                  type="radio"
                                  className="sr-only"
                                  name={`evidence-${t.id}`}
                                  checked={t.evidence_type === ev.value}
                                  onChange={() => updateTactic(t.id, { evidence_type: ev.value, count_target: ev.value === "count" ? (t.count_target ?? 5) : null })}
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
                                  onChange={(e) => updateTactic(t.id, { count_target: e.target.value ? Number(e.target.value) : null })}
                                  required
                                />
                                kali
                              </span>
                            ) : null}
                          </div>
                        </fieldset>
                      ) : null}
                    </li>
                  ))}
                </ol>
                <Button type="button" variant="outline" size="sm" className="justify-self-start max-sm:h-10" onClick={() => setTactics((ts) => [...ts, blankTactic(g.id)])}>
                  <Plus aria-hidden /> Tambah taktik untuk target ini
                </Button>
              </div>
            </li>
          );
        })}
      </ol>

      <Button type="button" variant="outline" size="lg" className="justify-self-start max-sm:w-full" onClick={addGoal}>
        <Plus aria-hidden /> Tambah target
      </Button>
    </WizardForm>
      ) : (
        <WizardForm action={saveGoalsText} payload={{ text: planText }} backHref="/dashboard?langkah=kepemilikan">
          <PlanTextFields
            value={planText}
            onChange={setPlanText}
            headingId="mode-teks-target-onboarding"
            textareaId="onboarding-plan-text"
          />
        </WizardForm>
      )}
    </div>
  );
}
