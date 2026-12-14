"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { ActionState } from "@/components/common";

async function appUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

/** Hanya izinkan redirect ke path internal. */
function safeNext(value: FormDataEntryValue | null, fallback: string) {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

const registerSchema = z.object({
  full_name: z.string().trim().min(1, "Nama wajib diisi.").max(120),
  email: z.email("Masukkan email dengan format nama@contoh.com."),
  password: z.string().min(8, "Password minimal 8 karakter."),
});

export async function register(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.full_name },
      emailRedirectTo: `${await appUrl()}/auth/callback?next=/mulai/visi`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return { error: "Email ini sudah terdaftar. Masuk atau reset password." };
    if (error.code === "weak_password") return { error: "Password terlalu lemah. Pakai minimal 8 karakter dengan campuran huruf dan angka." };
    return { error: "Pendaftaran gagal. Coba lagi beberapa saat lagi." };
  }
  // Bila verifikasi email dimatikan di Supabase, sesi langsung ada.
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/mulai/visi");
  }
  return { ok: true, message: `Kami mengirim tautan verifikasi ke ${parsed.data.email}. Buka tautan itu untuk mulai menyusun rencana.` };
}

const loginSchema = z.object({
  email: z.email("Masukkan email dengan format nama@contoh.com."),
  password: z.string().min(1, "Password wajib diisi."),
});

export async function login(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Email belum diverifikasi. Buka tautan verifikasi di inbox-mu." };
    if (error.code === "user_banned") return { error: "Akun ini sedang dinonaktifkan. Hubungi admin." };
    return { error: "Email atau password salah." };
  }
  // Status login berubah: buang cache router klien agar navbar dan halaman tidak menampilkan status lama.
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next"), "/dashboard"));
}

export async function forgotPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.email().safeParse(formData.get("email"));
  if (!parsed.success) return { error: "Masukkan email dengan format nama@contoh.com." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${await appUrl()}/auth/callback?next=/auth/reset` });
  // Pesan sama untuk email terdaftar atau tidak, agar tidak membocorkan akun.
  return { ok: true, message: "Jika email itu terdaftar, tautan reset password sudah dikirim." };
}

export async function resetPassword(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = z.string().min(8).safeParse(formData.get("password"));
  if (!parsed.success) return { error: "Password minimal 8 karakter." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data });
  if (error) return { error: "Tautan reset sudah kedaluwarsa. Minta tautan baru." };
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}
