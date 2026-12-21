import Link from "next/link";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-5 px-4 py-10">
      <Logo />
      <div className="surface grid gap-3 rounded-2xl p-5 sm:p-6">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">404</p>
        <h1 className="display-title text-2xl text-balance">Halaman tidak ditemukan</h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">Tautan mungkin salah ketik, sudah dicabut pemiliknya, atau halamannya sudah tidak ada.</p>
        <div className="pt-1">
          <Button asChild size="lg" className="max-sm:w-full">
            <Link href="/">Kembali ke beranda</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
