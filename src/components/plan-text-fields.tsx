"use client";

import { useId, useMemo } from "react";
import { CircleAlert, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { PLAN_TEXT_EXAMPLE_COMBINED, PLAN_TEXT_EXAMPLE_SEPARATE, parsePlanText } from "@/lib/plan-text";

export function PlanTextFields({
  value,
  onChange,
  error = null,
  footer,
  headingId = "mode-teks-target",
  textareaId,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  footer?: React.ReactNode;
  headingId?: string;
  textareaId?: string;
}) {
  const autoId = useId().replace(/:/g, "");
  const inputId = textareaId ?? `plan-text-${autoId}`;
  const helpId = `${inputId}-help`;
  const previewId = `${inputId}-preview`;
  const errorId = `${inputId}-error`;
  const preview = useMemo(() => parsePlanText(value), [value]);
  const describedBy = [helpId, previewId, error ? errorId : undefined].filter(Boolean).join(" ");

  return (
    <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby={headingId}>
      <div className="grid gap-1">
        <h2 id={headingId} className="flex items-center gap-2 font-semibold">
          <FileText className="size-4 text-primary" aria-hidden /> Teks target &amp; taktik
        </h2>
        <p id={helpId} className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Tulis target dan taktik sekaligus dalam satu teks. Format ringkas gabungan memakai{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">T1 = judul target</code> dan{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">T1.1 = judul taktik</code>, dipisah tanda{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">|</code>. Kamu juga bisa memakai bagian{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs"># TARGET</code> dan{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs"># TAKTIK</code> terpisah. Menyimpan teks akan mengganti daftar target dan taktik
          yang ada.
        </p>
        <ul className="grid gap-1 text-xs leading-relaxed text-muted-foreground sm:grid-cols-2">
          <li>
            <strong className="text-foreground">Target:</strong> visi, kenapa, berubah, metrik.
          </li>
          <li>
            <strong className="text-foreground">Taktik:</strong> jadwal, bukti, metode, pertanyaan, subtask, verifikator.
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Isi contoh format teks">
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => onChange(PLAN_TEXT_EXAMPLE_COMBINED)}>
          Pakai contoh gabungan
        </Button>
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => onChange(PLAN_TEXT_EXAMPLE_SEPARATE)}>
          Pakai contoh terpisah
        </Button>
      </div>

      <Label htmlFor={inputId} className="sr-only">
        Teks target dan taktik
      </Label>
      <Textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={20}
        spellCheck={false}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className="font-mono text-xs leading-relaxed sm:text-sm"
        placeholder={PLAN_TEXT_EXAMPLE_COMBINED}
      />

      <p id={previewId} className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {value.trim()
          ? preview.ok
            ? `Terbaca: ${preview.goals.length} target dan ${preview.tactics.length} taktik.`
            : `Format belum valid — ${preview.error}`
          : "Belum ada teks. Pilih contoh atau tulis target dan taktikmu."}
      </p>

      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}

      {footer ? <div className="flex flex-wrap items-center gap-3">{footer}</div> : null}

      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh format gabungan</summary>
        <pre className="scrollbar-subtle mt-2 overflow-x-auto rounded-xl bg-muted p-3 text-xs text-foreground">{PLAN_TEXT_EXAMPLE_COMBINED}</pre>
        <p className="mt-2 text-xs leading-relaxed">
          Field opsional: <code>visi</code>, <code>kenapa</code>, <code>berubah</code>, <code>metrik</code>, <code>pertanyaan</code>,{" "}
          <code>subtask</code> (pisahkan dengan titik koma), dan <code>verifikator</code>.
        </p>
      </details>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh format terpisah</summary>
        <pre className="scrollbar-subtle mt-2 overflow-x-auto rounded-xl bg-muted p-3 text-xs text-foreground">{PLAN_TEXT_EXAMPLE_SEPARATE}</pre>
      </details>
    </section>
  );
}
