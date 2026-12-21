"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CloudOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { OWNERSHIP_QUESTIONS, REQUIRED_OWNERSHIP } from "@/lib/constants";
import { saveOwnership } from "./actions";
import { WizardForm } from "./wizard-form";

export type OwnershipInitial = {
  answers: Record<number, string>;
  commit_choice: "ya" | "belum" | null;
  partner_name: string;
  partner_email: string;
  frequency: "daily" | "weekly";
};

const HELP: Record<number, string> = {
  4: "Jujur saja. Jika belum yakin, tulis apa yang membuatmu ragu.",
  5: "Orang yang kamu ajak berbagi visi bisa menjadi partner akuntabilitas mingguan.",
  6: "Di siklus pertama, pilih seberapa sering kamu akan membaca visimu. Eduvive akan mencatatnya.",
  9: "Di Eduvive tidak ada coach. Tulis dukungan apa yang kamu butuhkan, dan dari siapa.",
};

export function OwnershipForm({ initial, visionSummary }: { initial: OwnershipInitial; visionSummary: string[] }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>(initial.answers);
  const [choice, setChoice] = useState(initial.commit_choice);
  const [partnerName, setPartnerName] = useState(initial.partner_name);
  const [partnerEmail, setPartnerEmail] = useState(initial.partner_email);
  const [frequency, setFrequency] = useState(initial.frequency);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const saveSeq = useRef(0);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const q = index + 1;
  const isLast = q === OWNERSHIP_QUESTIONS.length;
  const required = REQUIRED_OWNERSHIP.includes(q);

  const payload = { answers, commit_choice: choice, partner_name: partnerName, partner_email: partnerEmail, frequency };

  /** Simpan di latar belakang; UI tidak menunggu respons server. */
  function autosave() {
    const id = ++saveSeq.current;
    const formData = new FormData();
    formData.set("payload", JSON.stringify(payload));
    formData.set("intent", "autosave");
    setSaveState("saving");
    saveOwnership({}, formData).then(
      (result) => id === saveSeq.current && setSaveState(result.error ? "error" : "saved"),
      () => id === saveSeq.current && setSaveState("error"),
    );
  }

  function showQuestion(next: number, message = "") {
    setError(message);
    setIndex(next);
    // Pindahkan fokus ke pertanyaan baru agar pembaca layar mengumumkannya.
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function go(delta: number) {
    if (delta > 0) {
      if (required && !answers[q]?.trim()) return setError("Jawab pertanyaan ini minimal satu kalimat.");
      if (q === 4 && !choice) return setError("Pilih Ya atau Belum yakin.");
    }
    autosave();
    showQuestion(index + delta);
  }

  /** Cek kelengkapan di browser sebelum kirim, supaya kesalahan tidak menunggu respons server. */
  function validate() {
    const missing = REQUIRED_OWNERSHIP.find((n) => !answers[n]?.trim());
    if (missing) {
      showQuestion(missing - 1, "Jawab pertanyaan ini minimal satu kalimat.");
      return false;
    }
    if (!choice) {
      showQuestion(3, "Pilih Ya atau Belum yakin.");
      return false;
    }
    return true;
  }

  const setAnswer = (value: string) => setAnswers((a) => ({ ...a, [q]: value }));

  return (
    <WizardForm
      action={saveOwnership}
      backHref="/dashboard?langkah=visi"
      submitLabel="Simpan & lanjut"
      payload={payload}
      validate={validate}
    >
      <details className="surface rounded-2xl p-4 text-sm">
        <summary className="flex min-h-8 cursor-pointer list-none items-center font-semibold">Visi 12 minggumu</summary>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
          {visionSummary.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </details>

      <section className="surface grid gap-5 rounded-2xl p-4 sm:p-6" aria-live="off">
        <div className="grid gap-2">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="tabular">
              Pertanyaan {q} dari {OWNERSHIP_QUESTIONS.length}
            </span>
            <span className="flex items-center gap-3">
              <SaveStatus state={saveState} />
              <span>{required ? "Wajib" : "Opsional"}</span>
            </span>
          </div>
          <Progress value={(q / OWNERSHIP_QUESTIONS.length) * 100} aria-label="Kemajuan pertanyaan" />
        </div>

        <h2 ref={headingRef} tabIndex={-1} className="section-title text-lg leading-snug outline-none sm:text-xl">
          {OWNERSHIP_QUESTIONS[index]}
        </h2>
        {HELP[q] ? <p className="-mt-2 text-sm text-muted-foreground">{HELP[q]}</p> : null}

        {q === 4 ? (
          <fieldset className="grid gap-2">
            <legend className="sr-only">Kesediaan berkomitmen</legend>
            <div className="flex gap-2">
              {(["ya", "belum"] as const).map((value) => (
                <label
                  key={value}
                  className={cn(
                    "flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                    choice === value ? "border-primary bg-primary/5" : "hover:bg-muted",
                  )}
                >
                  <input type="radio" className="sr-only" name="commit_choice" checked={choice === value} onChange={() => setChoice(value)} />
                  {value === "ya" ? "Ya, saya bersedia" : "Belum yakin"}
                </label>
              ))}
            </div>
            {choice === "belum" ? (
              <p className="text-sm text-muted-foreground">Tidak apa-apa. Setelah menjawab semua pertanyaan, pertimbangkan meninjau ulang visimu agar terasa lebih milikmu.</p>
            ) : null}
          </fieldset>
        ) : null}

        {q === 5 ? (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="partner-name">Nama partner (opsional)</Label>
              <Input id="partner-name" value={partnerName} onChange={(e) => setPartnerName(e.target.value)} autoComplete="off" />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="partner-email">Email partner (opsional)</Label>
              <Input id="partner-email" type="email" value={partnerEmail} onChange={(e) => setPartnerEmail(e.target.value)} autoComplete="off" spellCheck={false} />
            </div>
          </div>
        ) : null}

        {q === 6 ? (
          <fieldset className="flex gap-2">
            <legend className="sr-only">Frekuensi membaca visi</legend>
            {(
              [
                ["daily", "Setiap hari"],
                ["weekly", "Setiap minggu"],
              ] as const
            ).map(([value, label]) => (
              <label
                key={value}
                className={cn(
                  "flex min-h-12 flex-1 cursor-pointer items-center justify-center rounded-xl border border-border bg-card px-4 text-sm font-medium transition-colors has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40",
                  frequency === value ? "border-primary bg-primary/5" : "hover:bg-muted",
                )}
              >
                <input type="radio" className="sr-only" name="frequency" checked={frequency === value} onChange={() => setFrequency(value)} />
                {label}
              </label>
            ))}
          </fieldset>
        ) : null}

        <div className="grid gap-1.5">
          <Label htmlFor={`answer-${q}`}>{q === 4 || q === 5 || q === 6 ? "Catatan (opsional)" : "Jawabanmu"}</Label>
          <Textarea
            id={`answer-${q}`}
            key={q}
            rows={5}
            value={answers[q] ?? ""}
            onChange={(e) => setAnswer(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `answer-${q}-error` : undefined}
          />
          {error ? (
            <p id={`answer-${q}-error`} role="alert" className="text-sm text-destructive">
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <Button type="button" variant="outline" className="max-sm:h-10" onClick={() => go(-1)} disabled={index === 0}>
            <ArrowLeft aria-hidden /> Sebelumnya
          </Button>
          {!isLast ? (
            <Button type="button" variant="secondary" className="max-sm:h-10" onClick={() => go(1)}>
              Pertanyaan berikutnya <ArrowRight aria-hidden />
            </Button>
          ) : (
            <span className="self-center text-sm text-muted-foreground">Pertanyaan terakhir. Simpan di bawah.</span>
          )}
        </div>
      </section>
    </WizardForm>
  );
}

function SaveStatus({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  return (
    <span role="status" className="inline-flex items-center gap-1">
      {state === "saving" ? (
        <>
          <Loader2 className="size-3 animate-spin" aria-hidden /> Menyimpan…
        </>
      ) : state === "saved" ? (
        <>
          <Check className="size-3 text-success" aria-hidden /> Tersimpan
        </>
      ) : state === "error" ? (
        <>
          <CloudOff className="size-3 text-destructive" aria-hidden /> Belum tersimpan
        </>
      ) : null}
    </span>
  );
}
