"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Coins, FileText, Info, ListChecks, Loader2, Pencil, Plus, Ticket, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/components/common";
import { FormMessage } from "@/components/common";
import { CompletionGuide } from "@/components/completion-guide";
import { parseStartMinutes, tacticScheduleLabel } from "@/lib/commitment";
import { formatClock } from "@/lib/time";
import {
  COMPLETION_METHOD_META,
  COMPLETION_METHODS,
  completionMethodShort,
  subtaskTitlesToText,
  usesManualEvidence,
  type CompletionMethod,
} from "@/lib/completion";
import { WEEKDAY_SHORT } from "@/lib/constants";
import type { Goal, Tactic, Vision } from "@/lib/data";
import { formatDate, tacticPeriodWeeks, WEEKS, type EvidenceType, type ScheduleType } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { deleteGoal, deleteTactic, upsertGoal, upsertTactic } from "./actions";
import { PlanTextEditor } from "./plan-text-editor";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] transition-[border-color,box-shadow] outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm";

function scheduleLabel(t: Tactic) {
  const when = tacticScheduleLabel(t);
  const { startWeek, endWeek } = tacticPeriodWeeks(t, null);
  const period =
    t.schedule_type !== "due_week" && (startWeek !== 1 || endWeek !== WEEKS)
      ? ` · minggu ${startWeek}–${endWeek}`
      : "";
  const startMinutes = parseStartMinutes(t.start_time);
  const reference = startMinutes !== null ? ` · acuan pukul ${formatClock(startMinutes)}` : "";
  const manual = usesManualEvidence(t.completion_method);
  const evidence = manual && t.evidence_type === "count" ? ` · hitungan ${t.count_target} kali` : manual && t.evidence_type === "note" ? " · dengan catatan" : "";
  return when + period + reference + evidence;
}

export function PlanManager({
  visions,
  goals,
  tactics,
  today,
  nextWeekStart,
  baseCoin,
  accumulatedCoin,
  packageName,
  remainingOccurrences,
  remainingPool,
  nextWeekLoad,
  locked,
  subtasksByTactic,
  partners,
  initialPlanText,
  textModeAllowed,
  textModeReason,
}: {
  visions: Vision[];
  goals: Goal[];
  tactics: Tactic[];
  today: string;
  nextWeekStart: string;
  baseCoin: number;
  accumulatedCoin: number;
  packageName: string;
  remainingOccurrences: number;
  remainingPool: number;
  nextWeekLoad: number;
  locked: boolean;
  subtasksByTactic: Record<string, string[]>;
  partners: { id: string; name: string }[];
  initialPlanText: string;
  textModeAllowed: boolean;
  textModeReason?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"list" | "text">("list");
  const [goalFormOpen, setGoalFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [tacticFormForGoal, setTacticFormForGoal] = useState<string | null>(null);
  const [editingTactic, setEditingTactic] = useState<Tactic | null>(null);
  const [pending, startTransition] = useTransition();

  const nextWeekTactics = tactics.filter((t) => !t.active_until || t.active_until >= nextWeekStart);
  const currentTactics = tactics.filter((t) => !t.active_until || t.active_until >= today);
  const historyTactics = tactics.filter((t) => Boolean(t.active_until && t.active_until < today));

  function handleDeleteGoal(goal: Goal) {
    if (!window.confirm(`Hapus target "${goal.title}" beserta taktiknya?`)) return;
    startTransition(async () => {
      const res = await deleteGoal(goal.id);
      if (res.ok) {
        toast.success("Target dihapus.");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

  function handleDeleteTactic(tactic: Tactic) {
    if (!window.confirm(`Hapus taktik "${tactic.title}"?`)) return;
    startTransition(async () => {
      const res = await deleteTactic(tactic.id);
      if (res.ok) {
        toast.success(res.scheduledStop ? "Taktik akan berhenti mulai awal minggu depan." : "Taktik dihapus.");
        router.refresh();
      } else {
        toast.error(res.error);
      }
    });
  }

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

      {mode === "text" ? (
        textModeAllowed ? (
          <PlanTextEditor initialText={initialPlanText} />
        ) : (
          <p role="status" className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>{textModeReason ?? "Mode teks tidak tersedia saat ini."}</span>
          </p>
        )
      ) : (
        <>
      <CompletionGuide headingLevel="h2" />
      <div className="surface flex flex-col gap-2 rounded-2xl px-4 py-3.5 text-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <span className="flex items-start gap-2 leading-relaxed">
          <Coins className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          {accumulatedCoin > 0 && remainingPool > 0 && remainingOccurrences > 0 ? (
            <span>
              Base coin per taktik: <strong className="text-primary tabular">{baseCoin.toLocaleString("id-ID")} EV Coin</strong> (sisa pool{" "}
              {remainingPool.toLocaleString("id-ID")} EV Coin ÷ {remainingOccurrences} kemunculan taktik tersisa mulai hari ini; paket {packageName}).
              Dihitung ulang setiap taktik selesai atau rencana berubah.
            </span>
          ) : accumulatedCoin > 0 && remainingPool <= 0 ? (
            <span>Seluruh accumulated coin paket {packageName} sudah diberikan sebagai base coin pada siklus ini.</span>
          ) : accumulatedCoin > 0 ? (
            <span>Semua kemunculan taktik tersisa di siklus ini sudah selesai dan mendapat base coin.</span>
          ) : (
            <span>
              Paket {packageName} belum memiliki accumulated coin. Upgrade ke Junior atau Senior di halaman Paket layanan untuk mulai mengumpulkan EV Coin.
            </span>
          )}
        </span>
        <span className="text-xs text-muted-foreground tabular">{nextWeekLoad} item terjadwal minggu depan</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="section-title text-lg">Daftar target &amp; taktik</h2>
        {!locked ? (
          <Button
            type="button"
            variant={goalFormOpen ? "ghost" : "outline"}
            size="sm"
            className="max-sm:h-10"
            onClick={() => {
              setEditingGoal(null);
              setGoalFormOpen((v) => !v);
            }}
          >
            {goalFormOpen ? <X aria-hidden /> : <Plus aria-hidden />}
            {goalFormOpen ? "Tutup form target" : "Tambah target"}
          </Button>
        ) : null}
      </div>

      {!locked && (goalFormOpen || editingGoal) ? (
        <GoalEditorForm
          key={editingGoal?.id ?? "new-goal"}
          visions={visions}
          initial={editingGoal}
          onSaved={() => {
            setGoalFormOpen(false);
            setEditingGoal(null);
            router.refresh();
          }}
          onCancel={() => {
            setGoalFormOpen(false);
            setEditingGoal(null);
          }}
        />
      ) : null}

      <div className="grid gap-4">
        {goals.map((g) => {
          const ownTactics = currentTactics.filter((t) => t.goal_id === g.id);
          const ownNextWeekTactics = nextWeekTactics.filter((t) => t.goal_id === g.id);
          const ownHistory = historyTactics.filter((t) => t.goal_id === g.id);
          const showTacticForm = tacticFormForGoal === g.id || editingTactic?.goal_id === g.id;
          return (
            <article key={g.id} className="surface grid gap-4 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
                <div className="grid min-w-0 gap-1">
                  <p className="text-[11px] font-semibold tracking-[0.08em] text-primary uppercase">Target</p>
                  <h3 className="section-title text-lg text-pretty">{g.title}</h3>
                  <p className="text-xs text-muted-foreground">{ownNextWeekTactics.length} taktik terjadwal minggu depan</p>
                </div>
                {!locked ? (
                  <div className="flex shrink-0 gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setGoalFormOpen(false);
                        setEditingGoal(g);
                      }}
                      aria-label={`Edit target ${g.title}`}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={pending || goals.length <= 1}
                      className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                      onClick={() => handleDeleteGoal(g)}
                      aria-label={`Hapus target ${g.title}`}
                    >
                      <Trash2 aria-hidden />
                    </Button>
                  </div>
                ) : null}
              </div>

              <ul className="grid gap-2" aria-label={`Taktik untuk target ${g.title}`}>
                {ownTactics.map((t) => {
                  const startsNextWeek = Boolean(t.active_from && t.active_from > today);
                  const stoppingNextWeek = Boolean(t.active_until && t.active_until < nextWeekStart);
                  const isClosedVersion = Boolean(t.active_until && t.active_until < nextWeekStart);
                  return (
                    <li key={t.id} className="grid gap-2 rounded-xl border border-border bg-background/60 p-3 sm:p-3.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="grid min-w-0 flex-1 gap-1">
                          <p className="text-sm font-semibold leading-snug text-pretty">{t.title}</p>
                          <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                            <ListChecks className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                            {scheduleLabel(t)}
                          </p>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            Metode: <span className="font-medium text-foreground">{completionMethodShort(t.completion_method)}</span>
                            {t.completion_method === "subtask"
                              ? ` · ${subtasksByTactic[t.id]?.length ?? 0} subtask`
                              : t.completion_method === "approval" && t.approver_id
                                ? ` · verifikator ${partners.find((p) => p.id === t.approver_id)?.name ?? "partner"}`
                                : ""}
                          </p>
                        </div>
                        {!locked && !isClosedVersion ? (
                          <div className="flex shrink-0 gap-0.5">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="size-10 sm:size-9"
                              onClick={() => {
                                setTacticFormForGoal(null);
                                setEditingTactic(t);
                              }}
                              aria-label={`Edit taktik ${t.title}`}
                            >
                              <Pencil aria-hidden />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              className="size-10 text-destructive hover:bg-destructive/10 hover:text-destructive sm:size-9"
                              disabled={pending}
                              onClick={() => handleDeleteTactic(t)}
                              aria-label={`Hapus taktik ${t.title}`}
                            >
                              <Trash2 aria-hidden />
                            </Button>
                          </div>
                        ) : null}
                      </div>
                      {startsNextWeek || stoppingNextWeek || locked ? (
                        <div className="flex flex-wrap items-center gap-2">
                          {startsNextWeek ? (
                            <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">Mulai minggu depan</span>
                          ) : null}
                          {stoppingNextWeek ? (
                            <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground">Berhenti minggu depan</span>
                          ) : null}
                          {locked ? (
                            <Link
                              href={`/tiket?baru=1&terkait=taktik:${t.id}`}
                              className="inline-flex min-h-9 items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                            >
                              <Ticket className="size-3.5" aria-hidden /> Ajukan perubahan lewat tiket
                            </Link>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
                {!ownTactics.length ? (
                  <li className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada taktik aktif untuk target ini.</li>
                ) : null}
              </ul>

              {ownHistory.length ? (
                <details className="rounded-xl border border-border bg-muted/20 p-3.5">
                  <summary className="cursor-pointer text-sm font-medium underline-offset-4 hover:underline">
                    Riwayat versi taktik ({ownHistory.length})
                  </summary>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Versi lama tetap tersimpan agar riwayat metode, catatan, dan persetujuannya tidak hilang.
                  </p>
                  <ul className="mt-3 grid gap-2" aria-label={`Riwayat taktik untuk target ${g.title}`}>
                    {ownHistory.map((t) => (
                      <li key={t.id} className="grid gap-1 rounded-lg border border-border bg-background/60 p-3">
                        <p className="text-sm font-medium leading-snug text-pretty">{t.title}</p>
                        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
                          <ListChecks className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                          {scheduleLabel(t)}
                        </p>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Metode: <span className="font-medium text-foreground">{completionMethodShort(t.completion_method)}</span>
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Berlaku {t.active_from ? formatDate(t.active_from, true) : "sejak awal"} – {t.active_until ? formatDate(t.active_until, true) : "sekarang"}
                        </p>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}

              <dl className="grid gap-3 rounded-xl border border-border bg-muted/25 p-3.5 text-sm sm:grid-cols-2">
                {g.metric_target !== null ? (
                  <div className="sm:col-span-2">
                    <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Indikator</dt>
                    <dd className="mt-0.5 font-medium tabular">
                      {g.metric_start ?? 0} → {g.metric_target} {g.metric_unit}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Kenapa penting</dt>
                  <dd className="mt-0.5 leading-relaxed text-muted-foreground">{g.why_important}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Jika tercapai</dt>
                  <dd className="mt-0.5 leading-relaxed text-muted-foreground">{g.what_changes}</dd>
                </div>
              </dl>

              {locked ? (
                <Button asChild variant="outline" size="sm" className="justify-self-start max-sm:h-10">
                  <Link href={`/tiket?baru=1&terkait=target:${g.id}`}>
                    <Ticket aria-hidden /> Ajukan perubahan target ini lewat tiket
                  </Link>
                </Button>
              ) : showTacticForm ? (
                <TacticEditorForm
                  key={editingTactic?.id ?? `new-tactic-${g.id}`}
                  goalId={g.id}
                  initial={editingTactic?.goal_id === g.id ? editingTactic : null}
                  initialSubtasks={editingTactic?.goal_id === g.id ? subtasksByTactic[editingTactic.id] ?? [] : []}
                  partners={partners}
                  onSaved={() => {
                    setTacticFormForGoal(null);
                    setEditingTactic(null);
                    router.refresh();
                  }}
                  onCancel={() => {
                    setTacticFormForGoal(null);
                    setEditingTactic(null);
                  }}
                />
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-self-start max-sm:h-10"
                  onClick={() => {
                    setEditingTactic(null);
                    setTacticFormForGoal(g.id);
                  }}
                >
                  <Plus aria-hidden /> Tambah taktik<span className="sr-only"> untuk {g.title}</span>
                </Button>
              )}
            </article>
          );
        })}
      </div>
        </>
      )}
    </div>
  );
}

function GoalEditorForm({
  visions,
  initial,
  onSaved,
  onCancel,
}: {
  visions: Vision[];
  initial: Goal | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState>({});
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        setState({});
        startTransition(async () => {
          const result = await upsertGoal({}, fd);
          if (result.ok) {
            toast.success(result.message ?? "Target tersimpan.");
            onSaved();
          } else {
            setState(result);
          }
        });
      }}
      className="surface grid gap-4 rounded-2xl border-primary/25 p-4 sm:p-5"
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <div className="flex items-start justify-between gap-2">
        <h3 className="section-title text-lg text-pretty">{initial ? `Edit target: ${initial.title}` : "Tambah target baru"}</h3>
        <Button type="button" variant="ghost" size="sm" className="max-sm:h-10" onClick={onCancel}>
          Batal
        </Button>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="goal-vision">Untuk visi 12 minggu</Label>
        <select id="goal-vision" name="vision_id" className={fieldClass} defaultValue={initial?.vision_id ?? visions[0]?.id ?? ""} required>
          {visions.map((v) => (
            <option key={v.id} value={v.id}>
              {v.area}: {v.twelve_week_text}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="goal-title">Target</Label>
        <Input id="goal-title" name="title" defaultValue={initial?.title ?? ""} required />
      </div>
      <fieldset className="grid gap-1.5">
        <legend className="text-sm font-semibold">Indikator terukur (opsional)</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          <div className="grid gap-1">
            <Label htmlFor="goal-start" className="text-xs font-normal text-muted-foreground">
              Nilai awal
            </Label>
            <Input id="goal-start" name="metric_start" inputMode="decimal" defaultValue={initial?.metric_start ?? ""} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="goal-target" className="text-xs font-normal text-muted-foreground">
              Nilai target
            </Label>
            <Input id="goal-target" name="metric_target" inputMode="decimal" defaultValue={initial?.metric_target ?? ""} />
          </div>
          <div className="grid gap-1">
            <Label htmlFor="goal-unit" className="text-xs font-normal text-muted-foreground">
              Satuan
            </Label>
            <Input id="goal-unit" name="metric_unit" defaultValue={initial?.metric_unit ?? ""} placeholder="kg" />
          </div>
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="goal-why">Kenapa target ini penting?</Label>
          <Textarea id="goal-why" name="why_important" rows={3} defaultValue={initial?.why_important ?? ""} required />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="goal-change">Jika tercapai, apa yang berbeda?</Label>
          <Textarea id="goal-change" name="what_changes" rows={3} defaultValue={initial?.what_changes ?? ""} required />
        </div>
      </div>
      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:w-full">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Menyimpan…" : initial ? "Simpan perubahan" : "Tambah target"}
        </Button>
      </div>
    </form>
  );
}

function TacticEditorForm({
  goalId,
  initial,
  initialSubtasks,
  partners,
  onSaved,
  onCancel,
}: {
  goalId: string;
  initial: Tactic | null;
  initialSubtasks: string[];
  partners: { id: string; name: string }[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const initialPeriod = initial ? tacticPeriodWeeks(initial, null) : { startWeek: 1, endWeek: WEEKS };
  const [schedule, setSchedule] = useState<ScheduleType>(initial?.schedule_type ?? "daily");
  const [periodStart, setPeriodStart] = useState(initialPeriod.startWeek);
  const [periodEnd, setPeriodEnd] = useState(initialPeriod.endWeek);
  const [evidence, setEvidence] = useState<EvidenceType>(initial?.evidence_type ?? "check");
  const [method, setMethod] = useState<CompletionMethod>(initial?.completion_method ?? "boolean");
  const [pending, startTransition] = useTransition();
  const [state, setState] = useState<ActionState>({});

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        if (!form.reportValidity()) return;
        const fd = new FormData(form);
        setState({});
        startTransition(async () => {
          const result = await upsertTactic({}, fd);
          if (result.ok) {
            toast.success(result.message ?? "Taktik tersimpan.");
            onSaved();
          } else {
            setState(result);
          }
        });
      }}
      className="grid gap-4 rounded-xl border border-border bg-muted/30 p-4"
    >
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="goal_id" value={goalId} />
      <div className="flex items-center justify-between gap-2">
        <h4 className="text-sm font-semibold">{initial ? "Edit taktik" : "Tambah taktik baru"}</h4>
        <Button type="button" variant="ghost" size="sm" className="max-sm:h-10" onClick={onCancel}>
          Batal
        </Button>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`tactic-title-${goalId}`}>Tindakan taktik</Label>
        <Input
          id={`tactic-title-${goalId}`}
          name="title"
          defaultValue={initial?.title ?? ""}
          placeholder="Awali dengan kata kerja. Contoh: Belajar 45 menit"
          required
        />
      </div>
      <div className="grid gap-1.5 sm:max-w-xs">
        <Label htmlFor={`tactic-time-${goalId}`}>Waktu acuan (opsional)</Label>
        <Input
          id={`tactic-time-${goalId}`}
          name="start_time"
          type="time"
          defaultValue={initial?.start_time ? initial.start_time.slice(0, 5) : ""}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">
          Hanya acuan pengurutan di Hari ini dan Dashboard, bukan batas waktu.
        </p>
      </div>
      <fieldset className="grid gap-3">
        <legend className="mb-1 text-sm font-medium">Jadwal &amp; periode</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { value: "daily", label: "Setiap hari" },
              { value: "weekdays", label: "Hari tertentu" },
              { value: "due_week", label: "Minggu ke-N" },
            ] as const
          ).map((s) => (
            <label
              key={s.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 md:min-h-10",
                schedule === s.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name="schedule_type"
                value={s.value}
                checked={schedule === s.value}
                onChange={() => setSchedule(s.value)}
              />
              {s.label}
            </label>
          ))}
        </div>
        {schedule === "weekdays" ? (
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pilih hari">
            {WEEKDAY_SHORT.map((label, di) => {
              const day = di + 1;
              return (
                <label
                  key={day}
                  className="grid size-11 cursor-pointer place-items-center rounded-xl border border-border bg-card text-xs font-semibold transition-colors has-[:checked]:border-primary has-[:checked]:bg-primary has-[:checked]:text-primary-foreground hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    className="sr-only"
                    name="weekdays"
                    value={day}
                    defaultChecked={(initial?.weekdays ?? []).includes(day)}
                  />
                  {label}
                </label>
              );
            })}
          </div>
        ) : null}
        {schedule === "due_week" ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Label htmlFor={`tactic-due-${goalId}`}>Selesai paling lambat minggu ke</Label>
            <select id={`tactic-due-${goalId}`} name="due_week" className={cn(fieldClass, "w-24")} defaultValue={initial?.due_week ?? WEEKS}>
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
                <Label htmlFor={`tactic-period-start-${goalId}`} className="text-xs font-normal text-muted-foreground">
                  Mulai minggu ke
                </Label>
                <select
                  id={`tactic-period-start-${goalId}`}
                  name="period_start_week"
                  className={fieldClass}
                  value={periodStart}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setPeriodStart(value);
                    setPeriodEnd((current) => Math.max(value, current));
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
                <Label htmlFor={`tactic-period-end-${goalId}`} className="text-xs font-normal text-muted-foreground">
                  Sampai minggu ke
                </Label>
                <select
                  id={`tactic-period-end-${goalId}`}
                  name="period_end_week"
                  className={fieldClass}
                  value={periodEnd}
                  onChange={(event) => setPeriodEnd(Number(event.target.value))}
                >
                  {Array.from({ length: WEEKS - periodStart + 1 }, (_, offset) => {
                    const week = periodStart + offset;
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
              Taktik hanya dijadwalkan pada minggu ke-{periodStart} sampai minggu ke-{periodEnd} siklus. Tanggal aktual mengikuti hari mulai siklus;
              saat siklus berjalan, perubahan berlaku mulai minggu berikutnya.
            </p>
          </div>
        )}
      </fieldset>
      <fieldset className="grid gap-1.5">
        <Label htmlFor={`tactic-method-${goalId}`}>Metode penyelesaian</Label>
        <select
          id={`tactic-method-${goalId}`}
          name="completion_method"
          className={fieldClass}
          value={method}
          onChange={(event) => setMethod(event.target.value as CompletionMethod)}
        >
          {COMPLETION_METHODS.map((m) => (
            <option key={m} value={m}>
              {COMPLETION_METHOD_META[m].label}
            </option>
          ))}
        </select>
        <p className="text-xs leading-relaxed text-muted-foreground">{COMPLETION_METHOD_META[method].hint}</p>
      </fieldset>
      {method === "subtask" ? (
        <div className="grid gap-1.5">
          <Label htmlFor={`tactic-subtasks-${goalId}`}>Daftar subtask</Label>
          <Textarea
            id={`tactic-subtasks-${goalId}`}
            name="subtasks"
            rows={4}
            defaultValue={subtaskTitlesToText(initialSubtasks)}
            placeholder={"Satu subtask per baris.\nContoh: Kumpulkan bahan bacaan"}
            required
          />
          <p className="text-xs leading-relaxed text-muted-foreground">
            Satu subtask per baris (atau pisahkan dengan titik koma). Progres dihitung dari subtask; base coin tetap 1 taktik.
          </p>
        </div>
      ) : null}
      {method === "photo_evidence" ? (
        <div className="grid gap-1.5">
          <Label htmlFor={`tactic-question-${goalId}`}>Pertanyaan bukti (opsional)</Label>
          <Input
            id={`tactic-question-${goalId}`}
            name="evidence_question"
            defaultValue={initial?.evidence_question ?? ""}
            maxLength={300}
            placeholder="Contoh: Tugas yang dikerjakan?"
          />
        </div>
      ) : null}
      {method === "approval" ? (
        <div className="grid gap-1.5">
          <Label htmlFor={`tactic-approver-${goalId}`}>Verifikator (partner)</Label>
          <select id={`tactic-approver-${goalId}`} name="approver_id" className={fieldClass} defaultValue={initial?.approver_id ?? ""}>
            <option value="">Pilih saat mengajukan</option>
            {partners.map((partner) => (
              <option key={partner.id} value={partner.id}>
                {partner.name}
              </option>
            ))}
          </select>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {partners.length
              ? "Taktik resmi selesai setelah verifikator menyetujuinya di halaman Persetujuan."
              : "Belum ada partner terhubung. Hubungkan partner di halaman Partner & PPM, atau pilih verifikator saat mengajukan di Hari ini."}
          </p>
        </div>
      ) : null}
      {usesManualEvidence(method) ? (
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-medium">Bukti eksekusi</legend>
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { value: "check", label: "Centang" },
              { value: "count", label: "Hitungan" },
              { value: "note", label: "Catatan" },
            ] as const
          ).map((ev) => (
            <label
              key={ev.value}
              className={cn(
                "flex min-h-11 cursor-pointer items-center rounded-xl border px-3.5 text-sm transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 md:min-h-10",
                evidence === ev.value ? "border-primary bg-primary/5 font-medium" : "hover:bg-muted",
              )}
            >
              <input
                type="radio"
                className="sr-only"
                name="evidence_type"
                value={ev.value}
                checked={evidence === ev.value}
                onChange={() => setEvidence(ev.value)}
              />
              {ev.label}
            </label>
          ))}
          {evidence === "count" ? (
            <span className="flex items-center gap-2 text-sm">
              <Label htmlFor={`tactic-count-${goalId}`}>Target</Label>
              <Input
                id={`tactic-count-${goalId}`}
                name="count_target"
                type="number"
                min={1}
                max={50}
                className="w-20"
                defaultValue={initial?.count_target ?? 5}
                required
              />
              kali
            </span>
          ) : null}
        </div>
      </fieldset>
      ) : (
        <input type="hidden" name="evidence_type" value="check" />
      )}
      <FormMessage state={state} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending} className="max-sm:w-full">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : null}
          {pending ? "Menyimpan…" : initial ? "Simpan perubahan" : "Tambah taktik"}
        </Button>
      </div>
    </form>
  );
}
