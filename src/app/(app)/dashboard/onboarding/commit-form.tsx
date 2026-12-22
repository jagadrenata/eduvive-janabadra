"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, Handshake, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { OfflineNotice, useOnline } from "@/components/online";
import { ACCOUNTABILITY_SUGGESTIONS, COMMITMENT_PROMISES } from "@/lib/constants";
import { commit } from "./actions";

export function CommitForm({
  initialActions,
  partnerName,
  summary,
}: {
  initialActions: string;
  partnerName: string;
  summary: { goals: number; tactics: number; perWeek: number };
}) {
  const [state, action] = useActionState(commit, {});
  const [actions, setActions] = useState(initialActions);
  const online = useOnline();

  const addSuggestion = (s: string) => setActions((a) => (a.includes(s) ? a : a.trim() ? `${a.trim()}\n${s}` : s));

  return (
    <form action={action} className="grid gap-8">
      <section className="grid gap-3" aria-labelledby="pertanggungjawaban">
        <h2 id="pertanggungjawaban" className="section-title text-lg leading-snug">
          Tindakan apa yang akan kamu lakukan untuk memperbesar pertanggungjawabanmu?
        </h2>
        <p className="-mt-1 text-sm leading-relaxed text-muted-foreground">
          Pertanggungjawaban berarti kepemilikan: kamu memegang hasilmu sendiri. Tulis langkah konkret yang menutup celah alasan.
        </p>
        <div className="flex flex-wrap gap-2">
          {ACCOUNTABILITY_SUGGESTIONS.map((s) => (
            <Button key={s} type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => addSuggestion(s)}>
              <Plus aria-hidden /> {s}
            </Button>
          ))}
        </div>
        <Label htmlFor="accountability_actions" className="sr-only">
          Tindakan pertanggungjawaban
        </Label>
        <Textarea id="accountability_actions" name="accountability_actions" rows={5} value={actions} onChange={(e) => setActions(e.target.value)} required />
        {partnerName ? (
          <p className="text-sm text-muted-foreground">
            Partner akuntabilitasmu: {partnerName}. Kamu bisa mengundangnya lewat halaman Partner setelah paket aktif.
          </p>
        ) : null}
      </section>

      <section className="grid gap-4 rounded-2xl border-2 border-primary/25 bg-primary/[0.025] p-4 sm:p-5" aria-labelledby="komitmen">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <Handshake className="size-4" aria-hidden />
          </span>
          <h2 id="komitmen" className="section-title text-lg leading-snug">
            Pernyataan komitmen
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Rencanamu: {summary.goals} target, {summary.tactics} taktik, sekitar {summary.perWeek} item terjadwal per minggu. Target skor eksekusi: 85% setiap
          minggu.
        </p>
        <div className="grid gap-3">
          {COMMITMENT_PROMISES.map((promise, i) => (
            <div key={promise} className="flex items-start gap-3">
              <Checkbox id={`promise_${i}`} name={`promise_${i}`} required className="mt-0.5 size-5" />
              <Label htmlFor={`promise_${i}`} className="font-normal leading-snug">
                {promise}
              </Label>
            </div>
          ))}
        </div>
        <div className="grid w-full gap-1.5 sm:max-w-sm">
          <Label htmlFor="commitment_name">Ketik nama lengkapmu sebagai tanda tangan</Label>
          <Input id="commitment_name" name="commitment_name" autoComplete="name" required />
        </div>
        <p className="text-xs leading-relaxed text-muted-foreground">
          Tanggal mulai siklus belum ditentukan di langkah ini. Setelah tanda tangan, kamu akan membaca cara main, memilih paket, lalu menentukan tanggal
          mulai.
        </p>
      </section>

      <OfflineNotice action="Menandatangani surat komitmen" />
      <FormMessage state={state} />
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <Button asChild variant="ghost" className="max-sm:w-full">
          <Link href="/dashboard?langkah=target">
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
        <div className="flex w-full flex-col items-stretch gap-1.5 sm:w-auto sm:items-end">
          <SubmitButton className="max-sm:w-full" pendingText="Menyimpan komitmen…" disabled={!online}>
            Saya berkomitmen, lanjut baca cara main
          </SubmitButton>
          {!online ? <span className="text-xs text-muted-foreground">Tanda tangan membutuhkan koneksi internet.</span> : null}
        </div>
      </div>
    </form>
  );
}
