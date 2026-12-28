"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CircleAlert, CircleCheck, Loader2, RotateCcw, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { parseProgressImport } from "@/lib/progress-import";
import { importProgress } from "./actions";

export function ProgressImportForm({
  exampleText,
  today,
  exampleLabel,
}: {
  exampleText: string;
  today: string;
  exampleLabel: string;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const preview = useMemo(() => (draft.trim() ? parseProgressImport(draft, today) : null), [draft, today]);

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await importProgress(draft);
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

  return (
    <form
      className="surface grid gap-4 rounded-2xl p-4 sm:p-5"
      aria-labelledby="form-impor-progres"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (preview && !preview.ok) {
          setError(preview.error);
          return;
        }
        submit();
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 id="form-impor-progres" className="section-title text-lg">
            Tempel format impor
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Salin format di bagian format impor, lalu ganti isinya dengan visi, target, taktik, dan progres siklusmu. Periksa pratinjau sebelum mengimpor.
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="max-sm:h-12 max-sm:flex-1"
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
              className="max-sm:h-12"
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
        <label htmlFor="teks-impor-progres" className="text-sm font-medium">
          Teks impor progres
        </label>
        <Textarea
          id="teks-impor-progres"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            if (error) setError(null);
          }}
          rows={24}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          aria-invalid={preview !== null && !preview.ok}
          aria-describedby="pratinjau-impor-progres"
          className="font-mono text-base leading-relaxed md:text-sm"
          placeholder="# SIKLUS&#10;mulai: 2026-11-09&#10;..."
        />
      </div>

      <p id="pratinjau-impor-progres" className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {preview === null
          ? "Belum ada teks. Klik Isi contoh untuk melihat format siap pakai."
          : preview.ok
            ? `Terbaca: ${preview.plan.goals.length} target, ${preview.plan.tactics.length} taktik, dan ${preview.progress.length} baris progres mulai ${preview.cycle.startDate}.`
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
        <Button
          type="submit"
          disabled={pending || !draft.trim()}
          className="max-sm:h-12 max-sm:w-full"
        >
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          {pending ? "Mengimpor progres…" : "Impor dan aktifkan siklus"}
        </Button>
        <p className="flex items-start gap-1.5 text-xs leading-relaxed text-muted-foreground">
          <CircleCheck className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
          Siklus akan langsung aktif dengan tanggal mulai dari bagian # SIKLUS, lalu kamu diarahkan memilih paket.
        </p>
      </div>
    </form>
  );
}
