"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage, type ActionState } from "@/components/common";
import { PasswordInput, SubmitButton } from "@/components/form-controls";
import { forgotPassword, login, register, resetPassword } from "./actions";

const initial: ActionState = {};

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      {hint ? (
        <span id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </span>
      ) : null}
      {children}
    </div>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(login, initial);
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field id="email" label="Email">
        <Input id="email" name="email" type="email" autoComplete="username" spellCheck={false} required enterKeyHint="next" />
      </Field>
      <Field id="password" label="Password">
        <PasswordInput id="password" name="password" autoComplete="current-password" required enterKeyHint="done" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Masuk…">Masuk</SubmitButton>
      <div className="flex justify-between text-sm">
        <Link href="/lupa-password" className="text-muted-foreground underline-offset-4 hover:underline">
          Lupa password?
        </Link>
        <Link href="/register" className="font-medium text-primary underline-offset-4 hover:underline">
          Buat akun
        </Link>
      </div>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(register, initial);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={action} className="grid gap-4">
      <Field id="full_name" label="Nama lengkap">
        <Input id="full_name" name="full_name" autoComplete="name" required enterKeyHint="next" />
      </Field>
      <Field id="email" label="Email" hint="Tautan verifikasi dikirim ke email ini.">
        <Input id="email" name="email" type="email" autoComplete="username" spellCheck={false} required aria-describedby="email-hint" enterKeyHint="next" />
      </Field>
      <Field id="password" label="Password" hint="Minimal 8 karakter.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" enterKeyHint="done" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Membuat akun…">Buat akun</SubmitButton>
      <p className="text-sm text-muted-foreground">
        Sudah punya akun?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Masuk
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState(forgotPassword, initial);
  return (
    <form action={action} className="grid gap-4">
      <Field id="email" label="Email akun">
        <Input id="email" name="email" type="email" autoComplete="username" spellCheck={false} required />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pendingText="Mengirim…">Kirim tautan reset</SubmitButton>
      <Link href="/login" className="text-sm text-muted-foreground underline-offset-4 hover:underline">
        Kembali ke halaman masuk
      </Link>
    </form>
  );
}

export function ResetForm() {
  const [state, action] = useActionState(resetPassword, initial);
  return (
    <form action={action} className="grid gap-4">
      <Field id="password" label="Password baru" hint="Minimal 8 karakter.">
        <PasswordInput id="password" name="password" autoComplete="new-password" minLength={8} required aria-describedby="password-hint" />
      </Field>
      <FormMessage state={state} />
      <SubmitButton>Simpan password baru</SubmitButton>
    </form>
  );
}
