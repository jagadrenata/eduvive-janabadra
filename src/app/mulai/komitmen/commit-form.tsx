"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, Handshake, Network, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { OfflineNotice, useOnline } from "@/components/online";
import { ACCOUNTABILITY_SUGGESTIONS, COMMITMENT_PROMISES } from "@/lib/constants";
import { formatDate } from "@/lib/schedule";
import { commit } from "../actions";

export function CommitForm({ initialActions, defaultStart, minStart, partnerName, summary, visionFixed, stakeRequired }: {
  visionFixed: boolean;
  stakeRequired: boolean;
  initialActions: string;
  defaultStart: string;
  minStart: string;
  partnerName: string;
  summary: { goals: number; tactics: number; perWeek: number };
}) {
  const [state, action] = useActionState(commit, {});
  const [actions, setActions] = useState(initialActions);
  const [start, setStart] = useState(defaultStart);
  const online = useOnline();

  const addSuggestion = (s: string) => setActions((a) => (a.includes(s) ? a : a.trim() ? `${a.trim()}\n${s}` : s));

  return (
    <form action={action} className="grid gap-8">
      <section className="grid gap-3" aria-labelledby="pertanggungjawaban">
        <h2 id="pertanggungjawaban" className="font-medium">
          Tindakan apa yang akan kamu lakukan untuk memperbesar pertanggungjawabanmu?
        </h2>
        <p className="-mt-1 text-sm text-muted-foreground">
          Pertanggungjawaban berarti kepemilikan: kamu memegang hasilmu sendiri. Tulis langkah konkret yang menutup celah alasan.
        </p>
        <div className="flex flex-wrap gap-2">
          {ACCOUNTABILITY_SUGGESTIONS.map((s) => (
            <Button key={s} type="button" variant="outline" size="sm" onClick={() => addSuggestion(s)}>
              <Plus aria-hidden /> {s}
            </Button>
          ))}
        </div>
        <Label htmlFor="accountability_actions" className="sr-only">
          Tindakan pertanggungjawaban
        </Label>
        <Textarea id="accountability_actions" name="accountability_actions" rows={5} value={actions} onChange={(e) => setActions(e.target.value)} required />
        {partnerName ? <p className="text-sm text-muted-foreground">Partner akuntabilitasmu: {partnerName}. Kamu bisa membuat tautan laporan untuknya di halaman Profil.</p> : null}
      </section>

      <section className="grid gap-2" aria-labelledby="mulai">
        <h2 id="mulai" className="font-medium">
          Kapan minggu pertama dimulai?
        </h2>
        <p id="start-hint" className="text-sm text-muted-foreground">
          Siklus selalu dimulai hari Senin. Minggu ke-12 berakhir {formatDate(addWeeks(start, 12), true)}.
        </p>
        <Input
          id="start_date"
          name="start_date"
          type="date"
          className="max-w-48"
          min={minStart}
          step={7}
          value={start}
          onChange={(e) => setStart(e.target.value)}
          aria-describedby="start-hint"
          required
        />
      </section>

      <section className="grid gap-4 rounded-xl border-2 border-primary/30 bg-card p-5" aria-labelledby="komitmen">
        <div className="flex items-center gap-2">
          <Handshake className="size-5 text-primary" aria-hidden />
          <h2 id="komitmen" className="font-semibold">
            Pernyataan komitmen
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Rencanamu: {summary.goals} target, {summary.tactics} taktik, sekitar {summary.perWeek} item terjadwal per minggu. Target skor eksekusi: 85% setiap minggu.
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
        <div className="grid max-w-sm gap-1.5">
          <Label htmlFor="commitment_name">Ketik nama lengkapmu sebagai tanda tangan</Label>
          <Input id="commitment_name" name="commitment_name" autoComplete="name" required />
        </div>
      </section>

      {!visionFixed ? (
        <p role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <span>Visi belum dikunci. Selesaikan masa pematangan 2 hari lalu tekan Visi fix sebelum menandatangani komitmen.</span>
          <Button asChild variant="outline" size="sm">
            <Link href="/peta-visi">
              <Network aria-hidden /> Buka peta visi
            </Link>
          </Button>
        </p>
      ) : null}
      <OfflineNotice action="Menandatangani surat komitmen" />
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-6">
        <Button asChild variant="ghost">
          <Link href="/mulai/taktik">
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
        <div className="flex flex-col items-end gap-1">
          <SubmitButton pendingText={stakeRequired ? "Menyimpan komitmen…" : "Mengaktifkan…"} disabled={!online || !visionFixed}>
            {stakeRequired ? "Saya berkomitmen, lanjut ke taruhan" : "Saya berkomitmen, mulai siklus"}
          </SubmitButton>
          {!online ? <span className="text-xs text-muted-foreground">Tanda tangan membutuhkan koneksi internet.</span> : null}
        </div>
      </div>
    </form>
  );
}

function addWeeks(date: string, weeks: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + weeks * 7 - 1);
  return d.toISOString().slice(0, 10);
}
