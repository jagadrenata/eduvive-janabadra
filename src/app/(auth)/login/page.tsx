import type { Metadata } from "next";
import { LoginForm } from "../auth-forms";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = {
  title: "Masuk",
  description: "Masuk ke Eduvive untuk melanjutkan siklus 12 minggu, checklist harian, dan skor eksekusimu.",
  alternates: { canonical: "/login" },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-primary uppercase">Selamat datang kembali</p>
        <h1 className="display-title text-[1.75rem]">Masuk</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Lanjutkan siklus 12 minggumu dari tempat kamu berhenti.</p>
      </div>
      {error === "link" ? (
        <p role="alert" className="text-sm text-destructive">
          Tautan verifikasi tidak valid atau sudah kedaluwarsa. Masuk, atau minta tautan baru.
        </p>
      ) : null}
      <LoginForm next={typeof next === "string" ? next : undefined} />
    </div>
  );
}
