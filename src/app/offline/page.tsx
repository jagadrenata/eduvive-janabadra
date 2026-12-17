import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";

export const instant = false;

export const metadata: Metadata = { title: "Offline" };

export default function OfflinePage() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <CloudOff className="size-8 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">Kamu sedang offline</h1>
      <p className="text-muted-foreground">
        Halaman ini belum tersimpan di perangkat. Halaman yang pernah kamu buka tetap bisa diakses, dan centang taktik akan disinkronkan saat internet kembali.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href="/hari-ini">Coba buka Hari ini</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/dashboard">Dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
