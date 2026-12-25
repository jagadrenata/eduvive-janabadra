"use client";

import Link from "next/link";
import { LayoutDashboard, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="surface mx-auto grid max-w-xl gap-4 rounded-2xl p-5 sm:p-6">
      <span className="grid size-11 place-items-center rounded-xl bg-warning/15 text-warning">
        <TriangleAlert className="size-5" aria-hidden />
      </span>
      <div className="grid gap-1.5">
        <p className="text-[11px] font-semibold tracking-[0.1em] text-muted-foreground uppercase">Kendala sementara</p>
        <h1 className="section-title text-xl text-balance">Bagian ini gagal dimuat</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Koneksi atau data mungkin sedang terganggu. Perubahan yang sudah tersimpan aman. Coba lagi, atau buka Dashboard.
        </p>
        {error.digest ? <p className="text-xs text-muted-foreground tabular">Kode: {error.digest}</p> : null}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" onClick={reset} className="max-sm:w-full">
          <RotateCcw aria-hidden /> Coba lagi
        </Button>
        <Button asChild variant="outline" className="max-sm:w-full">
          <Link href="/dashboard">
            <LayoutDashboard aria-hidden /> Ke Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
