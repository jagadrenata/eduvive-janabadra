import type { Metadata } from "next";
import { ForgotForm } from "../auth-forms";

export const metadata: Metadata = { title: "Lupa password" };

export default function ForgotPage() {
  return (
    <div className="grid gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold">Reset password</h1>
        <p className="text-sm text-muted-foreground">Kami kirim tautan untuk membuat password baru.</p>
      </div>
      <ForgotForm />
    </div>
  );
}
