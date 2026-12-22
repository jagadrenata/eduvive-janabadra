"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { OfflineNotice, useOnline } from "@/components/online";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { addDays, formatDate, isValidStartDate, reflectionWeekday } from "@/lib/schedule";
import { startCycle } from "./actions";

function lastDayOfCycle(start: string) {
  return addDays(start, 12 * 7 - 1);
}

export function StartForm({
  defaultStart,
  recommendedStart,
  minStart,
  maxStart,
  today,
}: {
  defaultStart: string;
  recommendedStart: string;
  minStart: string;
  maxStart: string;
  today: string;
}) {
  const [state, action] = useActionState(startCycle, {});
  const online = useOnline();
  const [start, setStart] = useState(defaultStart);
  const valid = isValidStartDate(start, today);
  const weekday = valid ? WEEKDAY_LABELS[reflectionWeekday(start) - 1] : null;
  const startHint = valid
    ? `Minggu 1 dimulai ${formatDate(start, true)} dan berakhir ${formatDate(addDays(start, 6), true)}. Minggu ke-12 berakhir ${formatDate(lastDayOfCycle(start), true)}.`
    : `Pilih tanggal antara ${formatDate(minStart, true)} dan ${formatDate(maxStart, true)} (batas pemilihan 1 minggu).`;

  return (
    <form action={action} className="grid gap-6">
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
          “Hari minggu pertama” adalah hari yang kamu pilih untuk memulai minggu ke-1 siklus 12 minggu. Hari itu boleh hari apa saja, bukan hanya Senin
          atau Minggu.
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
              Batas pemilihan hari mulai adalah 1 minggu ke depan (sampai {formatDate(maxStart, true)}). Setelah siklus aktif, tanggal mulai tidak bisa
              diubah.
            </span>
          </p>
          {valid && weekday ? (
            <p className="flex items-start gap-2">
              <Info className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <span>
                Karena kamu memilih hari <strong>{weekday}</strong>, seluruh minggu berjalan 7 hari mulai {weekday}. Refleksi mingguan (PPM) wajib ditulis
                setiap hari <strong>{weekday}</strong>; pengingat muncul 3 hari sebelumnya. Pilih hari libur atau hari relaksasi (Jumat, Sabtu, atau
                Minggu) agar lebih mudah konsisten.
              </span>
            </p>
          ) : null}
        </div>
      </section>

      <OfflineNotice action="Memulai siklus 12 minggu" />
      <FormMessage state={state} />
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="ghost" className="max-sm:w-full">
          <Link href="/dashboard?langkah=paket">
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
        <SubmitButton className="max-sm:w-full" pendingText="Memulai siklus…" disabled={!online || !valid}>
          Mulai siklus 12 minggu <ArrowRight aria-hidden />
        </SubmitButton>
      </div>
    </form>
  );
}
