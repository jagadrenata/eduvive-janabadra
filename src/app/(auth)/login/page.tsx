import type { Metadata } from "next";
import { LoginForm } from "../auth-forms";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const { next, error } = await searchParams;
  return (
    <div className="grid gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Masuk</h1>
        <p className="text-sm text-muted-foreground">Lanjutkan siklus 12 minggumu.</p>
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
