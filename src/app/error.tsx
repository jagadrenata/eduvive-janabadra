"use client";

import Link from "next/link";
import { CircleAlert, RotateCcw } from "lucide-react";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";

export default function RootError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-4 py-10">
      <Logo />
      <div className="surface grid gap-4 rounded-2xl p-5 sm:p-6">
        <span className="grid size-11 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <CircleAlert className="size-5" aria-hidden />
        </span>
        <div className="grid gap-1.5">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-destructive uppercase">Terjadi kendala</p>
          <h1 className="display-title text-2xl text-balance">Halaman belum bisa ditampilkan</h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Ada gangguan saat memuat data. Datamu tetap aman; coba muat ulang sebentar lagi. Bila masih gagal, kembali ke beranda.
          </p>
          {error.digest ? <p className="text-xs text-muted-foreground tabular">Kode: {error.digest}</p> : null}
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="button" size="lg" onClick={reset} className="max-sm:w-full">
            <RotateCcw aria-hidden /> Coba lagi
          </Button>
          <Button asChild variant="outline" size="lg" className="max-sm:w-full">
            <Link href="/">Kembali ke beranda</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
