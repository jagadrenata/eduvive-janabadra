"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
  FileText,
  ListChecks,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { WORKFLOW_STATUSES, WORKFLOW_STATUS_LABEL } from "@/lib/completion";
import {
  parseProgressImport,
  parseProgressImportForm,
  type ProgressImportRequest,
  type ProgressImportTactic,
} from "@/lib/progress-import";
import { cn } from "@/lib/utils";
import { importProgress } from "./actions";

type FormRow = {
  id: number;
  tacticCode: string;
  date: string;
  status: string;
  count: string;
  note: string;
};

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] transition-[border-color,box-shadow] outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm";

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
  const [mode, setMode] = useState<"form" | "text">("form");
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
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const preview = useMemo(() => {
    if (mode === "text") {
      return draft.trim() ? parseProgressImport(draft, { tactics, today }) : null;
    }
    if (!startDate) return null;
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
  }, [mode, draft, startDate, commitmentName, accountabilityActions, rows, tactics, today]);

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

  function submit() {
    if (!preview) return;
    if (!preview.ok) {
      setError(preview.error);
      return;
    }
    setError(null);
    const request: ProgressImportRequest =
      mode === "text"
        ? { mode: "text", text: draft }
        : {
            mode: "form",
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
            Pilih mode formulir untuk mengisi lewat daftar tanpa menulis format teks, atau mode teks untuk menempel format siap pakai. Rencana
            tidak berubah dari halaman ini.
          </p>
        </div>
        <div
          role="tablist"
          aria-label="Mode impor progres"
          className="grid w-full grid-cols-2 gap-1 rounded-xl border border-border bg-muted/40 p-1 sm:w-fit"
        >
          <button
            type="button"
            role="tab"
            id="tab-mode-form"
            aria-selected={mode === "form"}
            aria-controls="panel-impor-progres"
            onClick={() => {
              setMode("form");
              setError(null);
            }}
            disabled={pending}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
              mode === "form" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <ListChecks className="size-4" aria-hidden /> Mode formulir
          </button>
          <button
            type="button"
            role="tab"
            id="tab-mode-text"
            aria-selected={mode === "text"}
            aria-controls="panel-impor-progres"
            onClick={() => {
              setMode("text");
              setError(null);
            }}
            disabled={pending}
            className={cn(
              "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none",
              mode === "text" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <FileText className="size-4" aria-hidden /> Mode teks
          </button>
        </div>
      </div>

      <div id="panel-impor-progres" role="tabpanel" aria-labelledby={mode === "form" ? "tab-mode-form" : "tab-mode-text"} className="grid gap-4">
        {mode === "form" ? (
          <>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="impor-tanggal-mulai">Tanggal mulai minggu pertama</Label>
            <Input
              id="impor-tanggal-mulai"
              type="date"
              value={startDate}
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
                    return (
                      <li key={row.id} className="grid gap-3 rounded-xl border border-border bg-background/60 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Baris {index + 1}</p>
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
          </>
        ) : (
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
        )}
      </div>

      <p id="pratinjau-impor-progres" className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {preview === null
          ? mode === "text"
            ? "Belum ada teks. Klik Isi contoh untuk melihat format siap pakai."
            : "Isi tanggal mulai untuk melihat pratinjau impor."
          : preview.ok
            ? `Terbaca: ${preview.progress.length} entri progres mulai ${preview.cycle.startDate}.`
            : `Format belum valid — ${preview.error}`}
      </p>

      {preview && !preview.ok && !error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {preview.error}
        </p>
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
