"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, CalendarDays, Handshake, Info, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { OfflineNotice, useOnline } from "@/components/online";
import { ACCOUNTABILITY_SUGGESTIONS, COMMITMENT_PROMISES, WEEKDAY_LABELS } from "@/lib/constants";
import { addDays, formatDate, isValidStartDate, reflectionWeekday } from "@/lib/schedule";
import { commit } from "./actions";

function lastDayOfCycle(start: string) {
  return addDays(start, 12 * 7 - 1);
}

export function CommitForm({
  initialActions,
  defaultStart,
  recommendedStart,
  minStart,
  maxStart,
  partnerName,
  summary,
  stakeRequired,
}: {
  stakeRequired: boolean;
  initialActions: string;
  defaultStart: string;
  recommendedStart: string;
  minStart: string;
  maxStart: string;
  partnerName: string;
  summary: { goals: number; tactics: number; perWeek: number };
}) {
  const [state, action] = useActionState(commit, {});
  const [actions, setActions] = useState(initialActions);
  const [start, setStart] = useState(defaultStart);
  const online = useOnline();

  const addSuggestion = (s: string) => setActions((a) => (a.includes(s) ? a : a.trim() ? `${a.trim()}\n${s}` : s));
  const valid = isValidStartDate(start, minStart);
  const weekday = valid ? WEEKDAY_LABELS[reflectionWeekday(start) - 1] : null;
  const startHint = valid
    ? `Minggu 1 dimulai ${formatDate(start, true)} dan berakhir ${formatDate(addDays(start, 6), true)}. Minggu ke-12 berakhir ${formatDate(lastDayOfCycle(start), true)}.`
    : `Pilih tanggal antara ${formatDate(minStart, true)} dan ${formatDate(maxStart, true)} (batas pemilihan 1 minggu).`;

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
            Partner akuntabilitasmu: {partnerName}. Kamu bisa membuat tautan laporan untuknya di halaman Profil atau mengundangnya di halaman Partner.
          </p>
        ) : null}
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="mulai">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <CalendarDays className="size-4" aria-hidden />
          </span>
          <h2 id="mulai" className="section-title text-lg leading-snug">
            Kapan hari pertama minggu ke-1 dimulai?
          </h2>
        </div>
        <p id="start-hint" className="text-sm leading-relaxed text-muted-foreground">
          “Hari minggu pertama” adalah hari yang kamu pilih untuk memulai minggu ke-1 siklus 12 minggu. Hari itu boleh hari apa saja, bukan hanya
          Senin atau Minggu.
        </p>
        <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-end">
          <div className="grid w-full gap-1.5 sm:max-w-56">
            <Label htmlFor="start_date">Hari mulai minggu pertama</Label>
            <Input
              id="start_date"
              name="start_date"
              type="date"
              min={minStart}
              max={maxStart}
              value={start}
              onChange={(e) => setStart(e.target.value)}
              aria-describedby="start-hint start-warning"
              aria-invalid={valid ? undefined : true}
              required
            />
          </div>
          <Button type="button" variant="outline" size="sm" className="max-sm:h-10 max-sm:w-full" onClick={() => setStart(recommendedStart)} disabled={start === recommendedStart}>
            Pakai saran: {formatDate(recommendedStart, true)} ({WEEKDAY_LABELS[reflectionWeekday(recommendedStart) - 1]})
          </Button>
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">{startHint}</p>
        <div id="start-warning" className="grid gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <p className="flex items-start gap-2">
            <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <span>
              Batas pemilihan hari mulai adalah 1 minggu ke depan (sampai {formatDate(maxStart, true)}). Setelah siklus aktif, tanggal mulai tidak
              bisa diubah.
            </span>
          </p>
          {valid && weekday ? (
            <p className="flex items-start gap-2">
              <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>
                Karena kamu memilih hari <strong>{weekday}</strong>, seluruh minggu berjalan 7 hari mulai {weekday}. Refleksi mingguan (PPM) wajib
                ditulis setiap hari <strong>{weekday}</strong>; pengingat muncul 3 hari sebelumnya. Pilih hari libur atau hari relaksasi (Jumat,
                Sabtu, atau Minggu) agar lebih mudah konsisten.
              </span>
            </p>
          ) : null}
        </div>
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
          <SubmitButton className="max-sm:w-full" pendingText={stakeRequired ? "Menyimpan komitmen…" : "Mengaktifkan…"} disabled={!online || !valid}>
            {stakeRequired ? "Saya berkomitmen, lanjut ke pembayaran taruhan" : "Saya berkomitmen, mulai siklus"}
          </SubmitButton>
          {!online ? <span className="text-xs text-muted-foreground">Tanda tangan membutuhkan koneksi internet.</span> : null}
        </div>
      </div>
    </form>
  );
}
