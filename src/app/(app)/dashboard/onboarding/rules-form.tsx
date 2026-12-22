"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, ArrowRight, BookOpenCheck, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { OfflineNotice, useOnline } from "@/components/online";
import { CARA_MAIN_RULES } from "@/lib/constants";
import { acceptRules } from "./actions";

export function RulesForm() {
  const [state, action] = useActionState(acceptRules, {});
  const online = useOnline();

  return (
    <form action={action} className="grid gap-6">
      <section className="grid gap-3" aria-labelledby="cara-main-daftar">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <BookOpenCheck className="size-4" aria-hidden />
          </span>
          <h2 id="cara-main-daftar" className="section-title text-lg leading-snug">
            Cara main Eduvive
          </h2>
        </div>
        <ol className="grid gap-3 sm:grid-cols-2">
          {CARA_MAIN_RULES.map((rule, i) => (
            <li key={rule.title} className="surface grid content-start gap-1.5 rounded-2xl p-4">
              <span className="text-[11px] font-semibold tracking-[0.08em] text-primary uppercase">Poin {i + 1}</span>
              <h3 className="font-semibold leading-snug">{rule.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{rule.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-3 rounded-2xl border-2 border-primary/25 bg-primary/[0.025] p-4 sm:p-5" aria-labelledby="persetujuan-cara-main">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="size-4" aria-hidden />
          </span>
          <div className="grid gap-1">
            <h2 id="persetujuan-cara-main" className="font-semibold">
              Pernyataan membaca
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Tanggal mulai siklus baru ditentukan setelah kamu membaca cara main, menandatangani komitmen, dan memilih paket di langkah berikutnya.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox id="rules_read" name="rules_read" value="on" required className="mt-0.5 size-5" />
          <Label htmlFor="rules_read" className="font-normal leading-snug">
            Saya sudah membaca dan memahami cara main, paket layanan, EV Coin, serta penukaran EV Coin hari Minggu pukul 08.00–24.00.
          </Label>
        </div>
      </section>

      <OfflineNotice action="Menyimpan persetujuan cara main" />
      <FormMessage state={state} />
      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:items-center sm:justify-between">
        <Button asChild variant="ghost" className="max-sm:w-full">
          <Link href="/dashboard?langkah=komitmen">
            <ArrowLeft aria-hidden /> Kembali
          </Link>
        </Button>
        <SubmitButton className="max-sm:w-full" pendingText="Menyimpan…" disabled={!online}>
          Saya paham, pilih paket <ArrowRight aria-hidden />
        </SubmitButton>
      </div>
    </form>
  );
}
