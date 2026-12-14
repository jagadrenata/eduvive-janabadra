import type { Metadata } from "next";
import { RegisterForm } from "../auth-forms";

export const metadata: Metadata = { title: "Buat akun" };

export default function RegisterPage() {
  return (
    <div className="grid gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Buat akun</h1>
        <p className="text-sm text-muted-foreground">Gratis. Setelah verifikasi email, kamu langsung menyusun visi.</p>
      </div>
      <RegisterForm />
    </div>
  );
}
