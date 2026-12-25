"use client";

import { useActionState } from "react";
import { Archive, Copy, FilePlus2, Loader2 } from "lucide-react";
import { FormMessage } from "@/components/common";
import { Button } from "@/components/ui/button";
import { manageCycle } from "./actions";

function CycleActionButton({
  mode,
  label,
  pendingText,
  variant,
  icon: Icon,
}: {
  mode: "archive" | "empty" | "copy";
  label: string;
  pendingText: string;
  variant: "default" | "outline" | "ghost";
  icon: typeof Archive;
}) {
  const [state, action, pending] = useActionState(manageCycle, {});
  return (
    <form action={action} className="grid gap-1.5">
      <input type="hidden" name="mode" value={mode} />
      <Button type="submit" variant={variant} disabled={pending} className="max-sm:w-full">
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Icon aria-hidden />}
        {pending ? pendingText : label}
      </Button>
      {state.error ? <FormMessage state={state} /> : null}
    </form>
  );
}

export function CycleActions() {
  return (
    <section className="surface grid gap-4 rounded-2xl border-primary/25 p-4 sm:p-5" aria-labelledby="aksi-siklus">
      <div className="grid gap-1">
        <h2 id="aksi-siklus" className="section-title text-lg">
          Lanjut ke siklus berikutnya
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Siklus lama tetap tersimpan sebagai arsip dan laporannya bisa dibuka lagi dari data arsip. Setelah memilih, kamu akan diarahkan ke Dashboard
          untuk menyelesaikan langkah siklus baru.
        </p>
      </div>
      <div className="grid gap-2.5 sm:grid-cols-3">
        <CycleActionButton
          mode="copy"
          label="Mulai siklus baru dengan salin rencana"
          pendingText="Menyalin rencana…"
          variant="default"
          icon={Copy}
        />
        <CycleActionButton
          mode="empty"
          label="Mulai siklus baru kosong"
          pendingText="Menyiapkan siklus…"
          variant="outline"
          icon={FilePlus2}
        />
        <CycleActionButton mode="archive" label="Arsipkan siklus saja" pendingText="Mengarsipkan…" variant="ghost" icon={Archive} />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Salin rencana menyalin visi, jawaban kepemilikan, target, dan taktik beserta jadwalnya. Komitmen, cara main, paket, dan tanggal mulai tetap diisi ulang
        untuk siklus baru.
      </p>
    </section>
  );
}
