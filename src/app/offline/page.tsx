import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const instant = false;

export const metadata: Metadata = {
  title: "Offline",
  robots: { index: false, follow: false },
};

export default function OfflinePage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-4 py-10">
      <div className="surface grid gap-3 rounded-2xl p-5 sm:p-6">
        <span className="grid size-11 place-items-center rounded-xl bg-muted text-muted-foreground">
          <CloudOff className="size-5" aria-hidden />
        </span>
        <h1 className="display-title text-2xl text-balance">Kamu sedang offline</h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Halaman ini belum tersimpan di perangkat. Halaman yang pernah kamu buka tetap bisa diakses, dan centang taktik akan disinkronkan saat internet kembali.
        </p>
        <div className="grid gap-2 pt-1 sm:flex sm:flex-wrap">
          <Button asChild size="lg" className="max-sm:w-full">
            <Link href="/hari-ini">Coba buka Hari ini</Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="max-sm:w-full">
            <Link href="/dashboard">Dashboard</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
