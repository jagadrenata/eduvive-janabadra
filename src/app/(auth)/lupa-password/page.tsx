import type { Metadata } from "next";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = {
  title: "Lupa password",
  robots: { index: false, follow: true },
};

export default function ForgotPage() {
  return (
    <div className="grid gap-6">
      <div className="grid gap-2">
        <p className="text-xs font-semibold tracking-[0.1em] text-primary uppercase">Pemulihan akun</p>
        <h1 className="display-title text-[1.75rem]">Reset password</h1>
        <p className="text-sm leading-relaxed text-muted-foreground">Kami kirim tautan untuk membuat password baru ke emailmu.</p>
      </div>
      <ForgotForm />
    </div>
  );
}
