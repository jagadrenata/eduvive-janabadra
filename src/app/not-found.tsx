import Link from "next/link";
import { Logo } from "@/components/common";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-4 px-4">
      <Logo />
      <h1 className="text-2xl font-semibold tracking-tight">Halaman tidak ditemukan</h1>
      <p className="text-muted-foreground">Tautan mungkin salah ketik, sudah dicabut pemiliknya, atau halamannya sudah tidak ada.</p>
      <div>
        <Button asChild>
          <Link href="/">Kembali ke beranda</Link>
        </Button>
      </div>
    </main>
  );
}
