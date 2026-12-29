"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  CheckCheck,
  CircleAlert,
  CircleCheck,
  Copy,
  FileText,
  ListChecks,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WORKFLOW_STATUSES, WORKFLOW_STATUS_LABEL } from "@/lib/completion";
import { WEEKDAY_SHORT } from "@/lib/constants";
import {
  parseProgressImport,
  parseProgressImportForm,
  progressMatrixOccurrenceDates,
  type ProgressImportFormRow,
  type ProgressImportRequest,
  type ProgressImportTactic,
} from "@/lib/progress-import";
import { addDays, cycleWeek, formatDate, isoWeekday, weekRange, WEEKS } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { importProgress } from "./actions";

type ImportMode = "quick" | "form" | "text";
type QuickMark = "done" | "todo";

type FormRow = {
  id: number;
  tacticCode: string;
  date: string;
  status: string;
  count: string;
  note: string;
};

type QuickCell = {
  date: string;
  weekday: number;
  day: number;
  key: string;
};

type QuickRow = {
  tactic: ProgressImportTactic;
  cells: (QuickCell | null)[];
};

type QuickWeek = {
  week: number;
  start: string;
  end: string;
  dates: string[];
  rows: QuickRow[];
};

const MODE_OPTIONS: { value: ImportMode; label: string; icon: typeof ListChecks }[] = [
  { value: "quick", label: "Isi cepat", icon: CheckCheck },
  { value: "form", label: "Daftar", icon: ListChecks },
  { value: "text", label: "Teks", icon: FileText },
];

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] transition-[border-color,box-shadow] outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm";

function cellMark(marks: Record<string, QuickMark>, key: string): QuickMark | undefined {
  return marks[key];
}

export function ProgressImportForm({
  tactics,
  exampleText,
  today,
  defaultStart,
  exampleLabel,
}: {
  tactics: ProgressImportTactic[];
  exampleText: string;
  today: string;
  defaultStart: string;
  exampleLabel: string;
}) {
  const router = useRouter();
  const nextRowId = useRef(2);
  const [mode, setMode] = useState<ImportMode>("quick");
  const [draft, setDraft] = useState("");
  const [startDate, setStartDate] = useState(defaultStart);
  const [commitmentName, setCommitmentName] = useState("");
  const [accountabilityActions, setAccountabilityActions] = useState("");
  const [rows, setRows] = useState<FormRow[]>(() => [
    {
      id: 1,
      tacticCode: tactics[0]?.code ?? "",
      date: today,
      status: "selesai",
      count: "",
      note: "",
    },
  ]);
  const [marks, setMarks] = useState<Record<string, QuickMark>>({});
  const [activeWeek, setActiveWeek] = useState(() => {
    const week = cycleWeek(defaultStart, today);
    return Math.min(WEEKS, Math.max(1, week));
  });
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const earliestStart = addDays(today, -(WEEKS * 7 - 1));
  const quickStartError =
    !startDate
      ? "Tanggal mulai wajib diisi dengan format YYYY-MM-DD."
      : startDate > today
        ? "Tanggal mulai tidak boleh di masa depan."
        : startDate < earliestStart
          ? "Tanggal mulai impor paling lama 12 minggu lalu karena siklus Eduvive berlangsung 12 minggu."
          : null;

  /** Minggu 1..berjalan, hanya berisi sel yang benar-benar terjadwal sampai hari ini. */
  const quickWeeks = useMemo<QuickWeek[]>(() => {
    if (quickStartError || !startDate) return [];
    const maxWeek = Math.min(WEEKS, Math.max(0, cycleWeek(startDate, today)));
    if (maxWeek < 1) return [];

    const perWeek = new Map<number, Map<string, string[]>>();
    for (const tactic of tactics) {
      for (const date of progressMatrixOccurrenceDates(tactic, startDate, today)) {
        const week = Math.min(WEEKS, Math.max(1, cycleWeek(startDate, date)));
        let byTactic = perWeek.get(week);
        if (!byTactic) {
          byTactic = new Map();
          perWeek.set(week, byTactic);
        }
        const list = byTactic.get(tactic.code) ?? [];
        list.push(date);
        byTactic.set(tactic.code, list);
      }
    }

    const weeks: QuickWeek[] = [];
    for (let week = 1; week <= maxWeek; week++) {
      const range = weekRange(startDate, week);
      const byTactic = perWeek.get(week);
      const scheduledRows: QuickRow[] = [];
      if (byTactic) {
        for (const tactic of tactics) {
          const dates = byTactic.get(tactic.code);
          if (!dates?.length) continue;
          const cells = range.dates.map<QuickCell | null>((date) => {
            if (!dates.includes(date)) return null;
            return {
              date,
              weekday: isoWeekday(date),
              day: Number(date.slice(8, 10)),
              key: `${tactic.code}|${date}`,
            };
          });
          scheduledRows.push({ tactic, cells });
        }
      }
      if (scheduledRows.length) weeks.push({ week, ...range, rows: scheduledRows });
    }
    return weeks;
  }, [quickStartError, startDate, tactics, today]);

  const quickRows = useMemo<ProgressImportFormRow[]>(() => {
    const result: ProgressImportFormRow[] = [];
    for (const week of quickWeeks) {
      for (const row of week.rows) {
        for (const cell of row.cells) {
          if (!cell) continue;
          const mark = marks[cell.key];
          if (!mark) continue;
          result.push({
            tacticCode: row.tactic.code,
            date: cell.date,
            status: mark === "done" ? "selesai" : "belum",
          });
        }
      }
    }
    return result;
  }, [quickWeeks, marks]);

  const quickSummary = useMemo(() => {
    let done = 0;
    let todo = 0;
    let total = 0;
    const perTactic = new Map<string, { code: string; title: string; done: number; todo: number; total: number }>();
    for (const week of quickWeeks) {
      for (const row of week.rows) {
        const entry = perTactic.get(row.tactic.code) ?? {
          code: row.tactic.code,
          title: row.tactic.title ?? "Taktik",
          done: 0,
          todo: 0,
          total: 0,
        };
        for (const cell of row.cells) {
          if (!cell) continue;
          total += 1;
          entry.total += 1;
          const mark = marks[cell.key];
          if (mark === "done") {
            done += 1;
            entry.done += 1;
          } else if (mark === "todo") {
            todo += 1;
            entry.todo += 1;
          }
        }
        perTactic.set(row.tactic.code, entry);
      }
    }
    return { done, todo, total, unmarked: total - done - todo, tactics: [...perTactic.values()] };
  }, [quickWeeks, marks]);

  const preview = useMemo(() => {
    if (mode === "text") {
      return draft.trim() ? parseProgressImport(draft, { tactics, today }) : null;
    }
    if (!startDate) return null;
    if (mode === "quick") {
      if (quickStartError) return { ok: false as const, error: quickStartError };
      return parseProgressImportForm(
        {
          startDate,
          commitmentName,
          accountabilityActions,
          rows: quickRows,
        },
        { tactics, today },
      );
    }
    return parseProgressImportForm(
      {
        startDate,
        commitmentName,
        accountabilityActions,
        rows: rows.map((row) => ({
          tacticCode: row.tacticCode,
          date: row.date,
          status: row.status,
          count: row.count,
          note: row.note,
        })),
      },
      { tactics, today },
    );
  }, [mode, draft, startDate, commitmentName, accountabilityActions, rows, quickRows, quickStartError, tactics, today]);

  const issues = preview && !preview.ok ? (preview.errors?.length ? preview.errors : [{ message: preview.error }]) : [];
  const rowErrorLines = useMemo(() => {
    if (!preview || preview.ok) return new Set<number>();
    return new Set((preview.errors ?? []).map((issue) => issue.lineNo).filter((lineNo): lineNo is number => typeof lineNo === "number"));
  }, [preview]);

  const activeQuickWeek =
    quickWeeks.find((week) => week.week === activeWeek) ??
    [...quickWeeks].reverse().find((week) => week.week <= activeWeek) ??
    quickWeeks[0];
  const activeWeekHasMarks = activeQuickWeek
    ? activeQuickWeek.rows.some((row) => row.cells.some((cell) => cell && marks[cell.key]))
    : false;

  function updateRow(id: number, patch: Partial<FormRow>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    if (error) setError(null);
  }

  function addRow() {
    setRows((current) => [
      ...current,
      {
        id: nextRowId.current++,
        tacticCode: tactics[0]?.code ?? "",
        date: today,
        status: "selesai",
        count: "",
        note: "",
      },
    ]);
    if (error) setError(null);
  }

  function removeRow(id: number) {
    setRows((current) => current.filter((row) => row.id !== id));
    if (error) setError(null);
  }

  /** Siklus status sel: kosong → selesai → belum → kosong. */
  function toggleCell(key: string) {
    setMarks((current) => {
      const next = { ...current };
      const state = next[key];
      if (!state) next[key] = "done";
      else if (state === "done") next[key] = "todo";
      else delete next[key];
      return next;
    });
    if (error) setError(null);
  }

  function markAllDone() {
    setMarks((current) => {
      const next = { ...current };
      for (const week of quickWeeks) {
        for (const row of week.rows) {
          for (const cell of row.cells) {
            if (cell) next[cell.key] = "done";
          }
        }
      }
      return next;
    });
    if (error) setError(null);
  }

  function clearAllMarks() {
    setMarks({});
    if (error) setError(null);
  }

  function markWeek(weekNumber: number, state: "done" | null) {
    const week = quickWeeks.find((item) => item.week === weekNumber);
    if (!week) return;
    setMarks((current) => {
      const next = { ...current };
      for (const row of week.rows) {
        for (const cell of row.cells) {
          if (!cell) continue;
          if (state) next[cell.key] = state;
          else delete next[cell.key];
        }
      }
      return next;
    });
    if (error) setError(null);
  }

  function markTacticAllWeeks(code: string) {
    setMarks((current) => {
      const next = { ...current };
      for (const week of quickWeeks) {
        for (const row of week.rows) {
          if (row.tactic.code !== code) continue;
          for (const cell of row.cells) {
            if (cell) next[cell.key] = "done";
          }
        }
      }
      return next;
    });
    if (error) setError(null);
  }

  /** Salin status minggu sebelumnya ke minggu terpilih untuk taktik yang sama. */
  function copyPreviousWeek(weekNumber: number) {
    if (weekNumber <= 1) return;
    const week = quickWeeks.find((item) => item.week === weekNumber);
    if (!week) return;
    setMarks((current) => {
      const next = { ...current };
      for (const row of week.rows) {
        for (const cell of row.cells) {
          if (!cell) continue;
          const previousKey = `${row.tactic.code}|${addDays(cell.date, -7)}`;
          const previous = current[previousKey];
          if (previous) next[cell.key] = previous;
          else delete next[cell.key];
        }
      }
      return next;
    });
    if (error) setError(null);
  }

  function submit() {
    if (!preview) return;
    if (!preview.ok) {
      setError(preview.error);
      return;
    }
    setError(null);
    const selectedRows: ProgressImportFormRow[] =
      mode === "quick"
        ? quickRows
        : rows.map((row) => ({
            tacticCode: row.tacticCode,
            date: row.date,
            status: row.status,
            count: row.count,
            note: row.note,
          }));
    const request: ProgressImportRequest =
      mode === "text"
        ? { mode: "text", text: draft }
        : {
            mode: "form",
            startDate,
            commitmentName,
            accountabilityActions,
            rows: selectedRows,
          };
    startTransition(async () => {
      const result = await importProgress(request);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.push(result.redirectTo);
      router.refresh();
    });
  }

  const canSubmit = !pending && preview !== null;

  return (
    <form
      className="surface grid gap-4 rounded-2xl p-4 sm:p-5"
      aria-labelledby="form-impor-progres"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        submit();
      }}
    >
      <div className="grid gap-3">
        <div className="grid gap-1">
          <h2 id="form-impor-progres" className="section-title text-lg">
            Impor siklus &amp; progres
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Mode isi cepat menampilkan jadwal taktik per minggu. Tandai semua selesai lalu koreksi yang belum; mode daftar dan teks tetap
            tersedia untuk isian detail. Rencana tidak berubah dari halaman ini.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Mode impor progres"
          className="grid w-full grid-cols-3 gap-1 rounded-xl border border-border bg-muted/40 p-1 sm:w-fit"
        >
          {MODE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const selected = mode === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                id={`tab-mode-${option.value}`}
                aria-selected={selected}
                aria-controls="panel-impor-progres"
                onClick={() => {
                  setMode(option.value);
                  setError(null);
                }}
                disabled={pending}
                className={cn(
                  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2.5 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                  selected ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden /> {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="panel-impor-progres"
        role="tabpanel"
        aria-labelledby={`tab-mode-${mode}`}
        className="grid gap-4"
      >
        {mode !== "text" ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <Label htmlFor="impor-tanggal-mulai">Tanggal mulai minggu pertama</Label>
                <Input
                  id="impor-tanggal-mulai"
                  type="date"
                  value={startDate}
                  min={earliestStart}
                  max={today}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    if (error) setError(null);
                  }}
                  disabled={pending}
                  required
                />
                <p className="text-xs leading-relaxed text-muted-foreground">Boleh tanggal lampau sampai 12 minggu lalu.</p>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="impor-nama-komitmen">Nama komitmen (opsional)</Label>
                <Input
                  id="impor-nama-komitmen"
                  value={commitmentName}
                  onChange={(event) => {
                    setCommitmentName(event.target.value);
                    if (error) setError(null);
                  }}
                  maxLength={200}
                  placeholder="Contoh: Nama Lengkap"
                  disabled={pending}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="impor-tindakan">Tindakan akuntabilitas (opsional)</Label>
              <Textarea
                id="impor-tindakan"
                rows={2}
                value={accountabilityActions}
                onChange={(event) => {
                  setAccountabilityActions(event.target.value);
                  if (error) setError(null);
                }}
                maxLength={4000}
                placeholder="Contoh: Mencatat progres setiap malam dan melapor ke partner setiap Minggu."
                disabled={pending}
              />
            </div>
          </>
        ) : null}

        {mode === "quick" ? (
          quickStartError ? null : (
            <div className="grid gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" size="sm" className="max-sm:h-11" onClick={markAllDone} disabled={pending}>
                    <CheckCheck aria-hidden /> Tandai semua selesai
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="max-sm:h-11"
                    onClick={clearAllMarks}
                    disabled={pending || quickSummary.done + quickSummary.todo === 0}
                  >
                    <RotateCcw aria-hidden /> Kosongkan semua
                  </Button>
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground tabular-nums">
                  {quickSummary.done} selesai · {quickSummary.todo} belum · {quickSummary.unmarked} belum diisi
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm border border-success/50 bg-success/15" aria-hidden /> Selesai
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm border border-warning/60 bg-warning/15" aria-hidden /> Belum
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-sm border border-border bg-card" aria-hidden /> Belum diisi
                </span>
                <span>Ketuk sel untuk berganti status. Sel yang belum diisi tidak diimpor.</span>
              </div>

              <div
                role="tablist"
                aria-label="Pilih minggu"
                className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1"
              >
                {quickWeeks.map((week) => {
                  const counted = { done: 0, total: 0 };
                  for (const row of week.rows) {
                    for (const cell of row.cells) {
                      if (!cell) continue;
                      counted.total += 1;
                      if (marks[cell.key] === "done") counted.done += 1;
                    }
                  }
                  const selected = activeQuickWeek?.week === week.week;
                  const complete = counted.total > 0 && counted.done === counted.total;
                  return (
                    <button
                      key={week.week}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      aria-controls="panel-minggu-aktif"
                      onClick={() => setActiveWeek(week.week)}
                      disabled={pending}
                      className={cn(
                        "flex min-h-11 shrink-0 flex-col items-center justify-center rounded-lg border px-3 py-1.5 tabular-nums transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
                        selected
                          ? "border-primary bg-primary/10 text-foreground"
                          : "border-border bg-card text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                      )}
                    >
                      <span className="text-xs font-semibold">M{week.week}</span>
                      <span className={cn("text-[10px] leading-tight", complete ? "text-success" : "text-muted-foreground")}>
                        {counted.done}/{counted.total}
                      </span>
                    </button>
                  );
                })}
              </div>

              {activeQuickWeek ? (
                <div
                  id="panel-minggu-aktif"
                  role="tabpanel"
                  aria-label={`Minggu ${activeQuickWeek.week}`}
                  className="grid gap-3 rounded-2xl border border-border bg-muted/20 p-2.5 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="grid gap-0.5">
                      <h3 className="text-sm font-semibold">Minggu {activeQuickWeek.week}</h3>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(activeQuickWeek.start)} – {formatDate(activeQuickWeek.end, true)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="max-sm:h-10 text-xs"
                        onClick={() => markWeek(activeQuickWeek.week, "done")}
                        disabled={pending || activeQuickWeek.rows.length === 0}
                      >
                        Selesai minggu ini
                      </Button>
                      {activeQuickWeek.week > 1 ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="max-sm:h-10 text-xs"
                          onClick={() => copyPreviousWeek(activeQuickWeek.week)}
                          disabled={pending}
                        >
                          <Copy className="size-3.5" aria-hidden /> Salin minggu lalu
                        </Button>
                      ) : null}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="max-sm:h-10 text-xs"
                        onClick={() => markWeek(activeQuickWeek.week, null)}
                        disabled={pending || !activeWeekHasMarks}
                      >
                        Kosongkan
                      </Button>
                    </div>
                  </div>

                  {activeQuickWeek.rows.length ? (
                    <ul className="grid gap-2">
                      {activeQuickWeek.rows.map((row) => (
                        <li key={row.tactic.code} className="grid gap-2 rounded-xl border border-border bg-background/60 p-2 sm:p-3">
                          <div className="flex items-start justify-between gap-2">
                            <p className="min-w-0 text-sm leading-snug">
                              <span className="mr-1 font-mono text-xs font-semibold text-primary">{row.tactic.code}</span>
                              <span className="font-medium">{row.tactic.title || "Taktik"}</span>
                            </p>
                            <button
                              type="button"
                              onClick={() => markTacticAllWeeks(row.tactic.code)}
                              disabled={pending}
                              title={`Tandai semua jadwal ${row.tactic.code} selesai`}
                              aria-label={`Tandai semua jadwal ${row.tactic.code} selesai`}
                              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50 max-sm:min-h-9"
                            >
                              <CheckCheck className="size-3.5" aria-hidden /> Semua
                            </button>
                          </div>
                          <div className="-mx-0.5 grid grid-cols-7 gap-0.5 sm:mx-0 sm:gap-1.5">
                            {row.cells.map((cell, index) => {
                              if (!cell) {
                                const date = activeQuickWeek.dates[index];
                                if (!date) return <div key={`blank-${index}`} className="min-h-12" aria-hidden />;
                                if (date > today) {
                                  return (
                                    <div
                                      key={`future-${date}`}
                                      className="flex min-h-12 items-center justify-center rounded-lg border border-dashed border-border/50 text-[10px] text-muted-foreground/50 tabular-nums"
                                      aria-hidden
                                    >
                                      {Number(date.slice(8, 10))}
                                    </div>
                                  );
                                }
                                return <div key={`blank-${date}`} className="min-h-12" aria-hidden />;
                              }
                              const mark = cellMark(marks, cell.key);
                              return (
                                <button
                                  key={cell.key}
                                  type="button"
                                  onClick={() => toggleCell(cell.key)}
                                  disabled={pending}
                                  aria-label={`${row.tactic.code} ${formatDate(cell.date, true)}: ${
                                    mark === "done" ? "selesai" : mark === "todo" ? "belum" : "belum diisi"
                                  }. Ketuk untuk ${mark === "done" ? "menandai belum" : mark === "todo" ? "mengosongkan" : "menandai selesai"}.`}
                                  className={cn(
                                    "flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-lg border px-0.5 py-1 text-center transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-60",
                                    mark === "done"
                                      ? "border-success/50 bg-success/10 text-success"
                                      : mark === "todo"
                                        ? "border-warning/60 bg-warning/15 text-foreground"
                                        : "border-border bg-card text-muted-foreground hover:border-foreground/30 hover:text-foreground",
                                  )}
                                >
                                  <span className="text-[10px] leading-none tabular-nums">
                                    {WEEKDAY_SHORT[cell.weekday - 1]} {cell.day}
                                  </span>
                                  <span className="flex h-3.5 items-center justify-center">
                                    {mark === "done" ? (
                                      <Check className="size-3.5" aria-hidden />
                                    ) : mark === "todo" ? (
                                      <X className="size-3.5" aria-hidden />
                                    ) : (
                                      <span className="size-1 rounded-full bg-border" aria-hidden />
                                    )}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="rounded-xl border border-dashed border-border bg-background/50 p-4 text-sm text-muted-foreground">
                      Tidak ada taktik terjadwal di minggu ini.
                    </p>
                  )}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-border bg-background/50 p-4 text-sm text-muted-foreground">
                  Belum ada jadwal taktik sampai hari ini. Periksa tanggal mulai atau rencana taktik.
                </p>
              )}

              {quickSummary.tactics.some((tactic) => tactic.done + tactic.todo > 0) ? (
                <ul className="flex flex-wrap gap-1.5" aria-label="Ringkasan per taktik">
                  {quickSummary.tactics.map((tactic) => {
                    if (tactic.done + tactic.todo === 0) return null;
                    const complete = tactic.done === tactic.total;
                    return (
                      <li
                        key={tactic.code}
                        title={tactic.title}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] tabular-nums",
                          complete ? "border-success/40 bg-success/10 text-success" : "border-border bg-muted/40 text-muted-foreground",
                        )}
                      >
                        <span className="font-mono font-semibold">{tactic.code}</span>
                        <span>
                          {tactic.done}/{tactic.total} selesai
                        </span>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          )
        ) : null}

        {mode === "form" ? (
          <div className="grid gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="grid gap-0.5">
                <p className="text-sm font-medium">Daftar progres</p>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  Pilih taktik, tanggal, dan status. Jumlah hanya untuk taktik hitungan; catatan opsional.
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" className="max-sm:h-11" onClick={addRow} disabled={pending}>
                <Plus aria-hidden /> Tambah baris
              </Button>
            </div>

            {rows.length ? (
              <ul className="grid gap-2.5">
                {rows.map((row, index) => {
                  const rowId = `impor-baris-${row.id}`;
                  const hasError = rowErrorLines.has(index + 1);
                  return (
                    <li
                      key={row.id}
                      className={cn(
                        "grid gap-3 rounded-xl border bg-background/60 p-3",
                        hasError ? "border-destructive/60 bg-destructive/[0.04]" : "border-border",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                          Baris {index + 1}
                          {hasError ? <span className="ml-2 text-destructive normal-case">perlu diperbaiki</span> : null}
                        </p>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="text-muted-foreground hover:text-destructive max-sm:h-10"
                          onClick={() => removeRow(row.id)}
                          disabled={pending}
                          aria-label={`Hapus baris ${index + 1}`}
                        >
                          <Trash2 aria-hidden /> Hapus
                        </Button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${rowId}-taktik`}>Taktik</Label>
                          <select
                            id={`${rowId}-taktik`}
                            value={row.tacticCode}
                            onChange={(event) => updateRow(row.id, { tacticCode: event.target.value })}
                            className={fieldClass}
                            disabled={pending}
                            required
                          >
                            <option value="">Pilih taktik</option>
                            {tactics.map((tactic) => (
                              <option key={tactic.code} value={tactic.code}>
                                {tactic.code} · {tactic.title || "Taktik"}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${rowId}-tanggal`}>Tanggal progres</Label>
                          <Input
                            id={`${rowId}-tanggal`}
                            type="date"
                            value={row.date}
                            min={startDate || undefined}
                            max={today}
                            onChange={(event) => updateRow(row.id, { date: event.target.value })}
                            disabled={pending}
                            required
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${rowId}-status`}>Status</Label>
                          <select
                            id={`${rowId}-status`}
                            value={row.status}
                            onChange={(event) => updateRow(row.id, { status: event.target.value })}
                            className={fieldClass}
                            disabled={pending}
                          >
                            <option value="selesai">Selesai</option>
                            <option value="belum">Belum</option>
                            {WORKFLOW_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {WORKFLOW_STATUS_LABEL[status]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid gap-1.5">
                          <Label htmlFor={`${rowId}-jumlah`}>Jumlah (opsional)</Label>
                          <Input
                            id={`${rowId}-jumlah`}
                            type="number"
                            inputMode="numeric"
                            min={0}
                            max={50}
                            value={row.count}
                            onChange={(event) => updateRow(row.id, { count: event.target.value })}
                            placeholder="0–50"
                            disabled={pending}
                          />
                        </div>
                        <div className="grid gap-1.5 sm:col-span-2">
                          <Label htmlFor={`${rowId}-catatan`}>Catatan (opsional)</Label>
                          <Input
                            id={`${rowId}-catatan`}
                            value={row.note}
                            onChange={(event) => updateRow(row.id, { note: event.target.value })}
                            maxLength={2000}
                            placeholder="Catatan singkat progres"
                            disabled={pending}
                          />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
                Belum ada baris progres. Siklus tetap bisa diimpor tanpa log progres, atau tambah baris untuk mengisi progres lampau.
              </p>
            )}
          </div>
        ) : null}

        {mode === "text" ? (
          <>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Tempel format <code className="rounded bg-muted px-1 py-0.5 text-xs"># SIKLUS</code> dan{" "}
                <code className="rounded bg-muted px-1 py-0.5 text-xs"># PROGRES</code>. Visi, target, dan taktik tidak ditulis di sini.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="max-sm:h-11"
                  onClick={() => {
                    setDraft(exampleText);
                    setError(null);
                  }}
                  disabled={pending}
                >
                  <CalendarDays aria-hidden /> Isi contoh {exampleLabel}
                </Button>
                {draft ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="max-sm:h-11"
                    onClick={() => {
                      setDraft("");
                      setError(null);
                    }}
                    disabled={pending}
                  >
                    <RotateCcw aria-hidden /> Kosongkan
                  </Button>
                ) : null}
              </div>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="teks-impor-progres">Teks impor progres</Label>
              <Textarea
                id="teks-impor-progres"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (error) setError(null);
                }}
                rows={18}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-invalid={preview !== null && !preview.ok}
                aria-describedby="pratinjau-impor-progres"
                className="font-mono text-base leading-relaxed md:text-sm"
                placeholder={`# SIKLUS\nmulai: ${defaultStart}\n\n# PROGRES\nT1.1 = ${today} | selesai`}
              />
            </div>
          </>
        ) : null}
      </div>

      <p id="pratinjau-impor-progres" className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {preview === null
          ? mode === "text"
            ? "Belum ada teks. Klik Isi contoh untuk melihat format siap pakai."
            : "Isi tanggal mulai untuk melihat pratinjau impor."
          : preview.ok
            ? mode === "quick"
              ? `Siap diimpor: ${quickRows.length} catatan progres (${quickSummary.done} selesai, ${quickSummary.todo} belum) mulai ${preview.cycle.startDate}.`
              : `Terbaca: ${preview.progress.length} entri progres mulai ${preview.cycle.startDate}.`
            : `Format belum valid — ${preview.error}`}
      </p>

      {!error && issues.length ? (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {issues.length === 1 ? (
            <p>{issues[0].message}</p>
          ) : (
            <div className="grid gap-1">
              <p className="font-medium">{issues.length} masalah ditemukan:</p>
              <ul className="grid list-disc gap-0.5 pl-4">
                {issues.slice(0, 6).map((issue, index) => (
                  <li key={`${issue.lineNo ?? "umum"}-${index}`}>{issue.message}</li>
                ))}
              </ul>
              {issues.length > 6 ? <p>dan {issues.length - 6} masalah lain.</p> : null}
            </div>
          )}
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={!canSubmit} className="max-sm:h-12 max-sm:w-full">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          {pending ? "Mengimpor progres…" : "Impor dan aktifkan siklus"}
        </Button>
        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
          Siklus akan aktif dengan tanggal mulai yang diisi, lalu kamu diarahkan memilih paket.
        </p>
      </div>
    </form>
  );
}
