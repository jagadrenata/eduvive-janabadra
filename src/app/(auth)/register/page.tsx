import type { Metadata } from "next";
import { RegisterForm } from "../auth-forms";
import { RegisterGuide } from "./register-guide";

export const metadata: Metadata = { title: "Buat akun" };

export default function RegisterPage() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-primary uppercase">Mulai dari sini</p>
        <h1 className="display-title text-[1.75rem]">Buat akun</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Gratis. Setelah verifikasi email, kamu langsung menyusun visi 12 minggu pertamamu.</p>
        <RegisterGuide />
      </div>
      <RegisterForm />
    </div>
  );
}
