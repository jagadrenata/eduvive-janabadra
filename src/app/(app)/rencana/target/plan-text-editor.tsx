"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, FileText, Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { PLAN_TEXT_EXAMPLE_COMBINED, PLAN_TEXT_EXAMPLE_SEPARATE, parsePlanText } from "@/lib/plan-text";
import { savePlanText } from "./actions";

export function PlanTextEditor({ initialText }: { initialText: string }) {
  const router = useRouter();
  const [draft, setDraft] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const preview = useMemo(() => parsePlanText(draft), [draft]);

  function apply() {
    setError(null);
    startTransition(async () => {
      const result = await savePlanText(draft);
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(result.message);
      router.refresh();
    });
  }

  return (
    <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="mode-teks-target">
      <div className="grid gap-1">
        <h2 id="mode-teks-target" className="flex items-center gap-2 font-semibold">
          <FileText className="size-4 text-primary" aria-hidden /> Teks target &amp; taktik
        </h2>
        <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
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
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => setDraft(PLAN_TEXT_EXAMPLE_COMBINED)} disabled={pending}>
          Pakai contoh gabungan
        </Button>
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => setDraft(PLAN_TEXT_EXAMPLE_SEPARATE)} disabled={pending}>
          Pakai contoh terpisah
        </Button>
      </div>

      <Textarea
        value={draft}
        onChange={(event) => {
          setDraft(event.target.value);
          if (error) setError(null);
        }}
        rows={20}
        spellCheck={false}
        aria-label="Teks target dan taktik"
        className="font-mono text-xs leading-relaxed sm:text-sm"
        placeholder={PLAN_TEXT_EXAMPLE_COMBINED}
      />

      <p className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {draft.trim()
          ? preview.ok
            ? `Terbaca: ${preview.goals.length} target dan ${preview.tactics.length} taktik.`
            : `Format belum valid — ${preview.error}`
          : "Belum ada teks. Pilih contoh atau tulis target dan taktikmu."}
      </p>

      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={apply} disabled={pending || !draft.trim()} className="max-sm:w-full">
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Save aria-hidden />}
          {pending ? "Menyimpan…" : "Terapkan teks"}
        </Button>
        <span className="text-xs text-muted-foreground">Target dan taktik yang ditulis di sini langsung tersimpan ke rencana.</span>
      </div>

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
