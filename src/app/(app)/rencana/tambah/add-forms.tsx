"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage, type ActionState } from "@/components/common";
import { LIFE_AREAS, WEEKDAY_LABELS, WEEKDAY_SHORT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { fieldClass } from "@/app/mulai/wizard-form";
import { addGoal, addTactic, addVision } from "../actions";

type Action = (state: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * Form tambah item. Dikirim lewat onSubmit (bukan prop action) supaya isian tidak
 * di-reset React ketika server menolak; validasi native `required` tetap jalan dulu.
 */
function AddForm({ action, submitLabel, children }: { action: Action; submitLabel: string; children: React.ReactNode }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form
      className="grid gap-6 rounded-xl border bg-card p-4 sm:p-6"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => formAction(data));
      }}
    >
      {children}
      <FormMessage state={state} />
      <div className="flex flex-wrap justify-end gap-2 border-t pt-5">
        <Button asChild variant="ghost">
          <Link href="/rencana">Batal</Link>
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {hint ? (
        <p id={`${id}-hint`} className="-mt-0.5 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function AddVisionForm({ usedAreas, horizonWords }: { usedAreas: string[]; horizonWords: string }) {
  const suggestions = LIFE_AREAS.filter((a) => !usedAreas.includes(a));
  return (
    <AddForm action={addVision} submitLabel="Simpan visi">
      <Field id="area" label="Area hidup" hint="Pilih dari saran atau ketik area sendiri.">
        <Input id="area" name="area" list="area-list" maxLength={60} required aria-describedby="area-hint" placeholder="Contoh: Keuangan" />
        <datalist id="area-list">
          {suggestions.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </Field>
      <Field id="long_term_text" label={`Visi ${horizonWords}`} hint="Tulis seolah sudah terjadi.">
        <Textarea id="long_term_text" name="long_term_text" rows={4} maxLength={4000} required aria-describedby="long_term_text-hint" />
      </Field>
      <Field id="twelve_week_text" label="Apa yang harus terlihat nyata dalam 12 minggu ini?">
        <Textarea id="twelve_week_text" name="twelve_week_text" rows={3} maxLength={600} required />
      </Field>
    </AddForm>
  );
}

// ---------------------------------------------------------------------------

export function AddGoalForm({ visions, defaultVision }: { visions: { id: string; area: string }[]; defaultVision?: string }) {
  return (
    <AddForm action={addGoal} submitLabel="Simpan dan lanjut ke taktik">
      <Field id="vision_id" label="Untuk visi">
        <select id="vision_id" name="vision_id" className={fieldClass} defaultValue={defaultVision ?? visions[0]?.id} required>
          {visions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.area}
            </option>
          ))}
        </select>
      </Field>
      <Field id="title" label="Target">
        <Input id="title" name="title" maxLength={200} required placeholder="Contoh: Menabung 3 juta rupiah" />
      </Field>
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">
          Indikator angka <span className="font-normal text-muted-foreground">(opsional)</span>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {[
            { name: "metric_start", label: "Dari", placeholder: "0" },
            { name: "metric_target", label: "Menjadi", placeholder: "3000000" },
            { name: "metric_unit", label: "Satuan", placeholder: "rupiah" },
          ].map((f) => (
            <div key={f.name} className="grid gap-1">
              <Label htmlFor={f.name} className="text-xs font-normal text-muted-foreground">
                {f.label}
              </Label>
              <Input id={f.name} name={f.name} inputMode={f.name === "metric_unit" ? "text" : "decimal"} placeholder={f.placeholder} maxLength={30} />
            </div>
          ))}
        </div>
      </fieldset>
      <Field id="why_important" label="Kenapa target ini penting?">
        <Textarea id="why_important" name="why_important" rows={3} maxLength={4000} required />
      </Field>
      <Field id="what_changes" label="Jika tercapai, apa yang berbeda?">
        <Textarea id="what_changes" name="what_changes" rows={3} maxLength={4000} required />
      </Field>
    </AddForm>
  );
}

// ---------------------------------------------------------------------------

const SCHEDULES = [
  { value: "daily", label: "Setiap hari" },
  { value: "weekdays", label: "Hari tertentu" },
  { value: "due_week", label: "Minggu ke-N" },
] as const;

const EVIDENCE = [
  { value: "check", label: "Centang" },
  { value: "count", label: "Hitungan" },
  { value: "note", label: "Catatan" },
] as const;

const chip = (on: boolean) =>
  cn(
    "flex min-h-9 cursor-pointer items-center rounded-md border px-3 text-sm has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50",
    on ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
  );

export function AddTacticForm({
  goals,
  defaultGoal,
  firstWeek,
  startsToday,
}: {
  goals: { id: string; title: string }[];
  defaultGoal?: string;
  /** Minggu tenggat paling awal yang boleh dipilih. */
  firstWeek: number;
  startsToday: boolean;
}) {
  const [schedule, setSchedule] = useState<(typeof SCHEDULES)[number]["value"]>("daily");
  const [evidence, setEvidence] = useState<(typeof EVIDENCE)[number]["value"]>("check");
  const [days, setDays] = useState<number[]>([]);

  return (
    <AddForm action={addTactic} submitLabel="Simpan taktik">
      <Field id="goal_id" label="Untuk target">
        <select id="goal_id" name="goal_id" className={fieldClass} defaultValue={defaultGoal ?? goals[0]?.id} required>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      </Field>
      <Field id="title" label="Tindakan" hint="Awali dengan kata kerja dan buat cukup spesifik untuk dicentang.">
        <Input id="title" name="title" maxLength={200} required aria-describedby="title-hint" placeholder="Contoh: Mencatat semua pengeluaran hari ini" />
      </Field>

      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Batas waktu</legend>
        <div className="flex flex-wrap gap-2">
          {SCHEDULES.map((s) => (
            <label key={s.value} className={chip(schedule === s.value)}>
              <input type="radio" className="sr-only" name="schedule_type" value={s.value} checked={schedule === s.value} onChange={() => setSchedule(s.value)} />
              {s.label}
            </label>
          ))}
        </div>
        {schedule === "weekdays" ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih hari">
            {WEEKDAY_SHORT.map((label, i) => {
              const day = i + 1;
              const on = days.includes(day);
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
                    name="weekdays"
                    value={day}
                    checked={on}
                    aria-label={WEEKDAY_LABELS[i]}
                    onChange={() => setDays((d) => (on ? d.filter((x) => x !== day) : [...d, day]))}
                  />
                  {label}
                </label>
              );
            })}
          </div>
        ) : null}
        {schedule === "due_week" ? (
          <div className="flex items-center gap-2 text-sm">
            <Label htmlFor="due_week">Selesai paling lambat minggu ke</Label>
            <select id="due_week" name="due_week" className={cn(fieldClass, "w-20")} defaultValue={Math.min(12, firstWeek + 1)}>
              {Array.from({ length: 13 - firstWeek }, (_, i) => firstWeek + i).map((w) => (
                <option key={w} value={w}>
                  {w}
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
            <label key={ev.value} className={chip(evidence === ev.value)}>
              <input type="radio" className="sr-only" name="evidence_type" value={ev.value} checked={evidence === ev.value} onChange={() => setEvidence(ev.value)} />
              {ev.label}
            </label>
          ))}
          {evidence === "count" ? (
            <span className="flex items-center gap-2 text-sm">
              <Label htmlFor="count_target">Target</Label>
              <Input id="count_target" name="count_target" type="number" min={1} max={50} defaultValue={5} className="w-20" required />
              kali
            </span>
          ) : null}
        </div>
      </fieldset>

      {startsToday ? (
        <p className="text-sm text-muted-foreground">Taktik baru mulai dihitung hari ini, jadi skor minggu-minggu sebelumnya tidak berubah.</p>
      ) : null}
    </AddForm>
  );
}
