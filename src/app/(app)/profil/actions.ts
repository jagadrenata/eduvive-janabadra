"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import type { Supabase } from "@/lib/data";
import { getCurrentCycle, requireUser } from "@/lib/data";
import { TIMEZONES } from "@/lib/constants";
import { loadUserPackage } from "@/lib/package-data";
import { appearanceLimitReason, countAppearanceCustomizations } from "@/lib/packages";
import { getPreferencesOptional } from "@/lib/preferences";
import type { ActionState } from "@/components/common";

const profileSchema = z.object({
  full_name: z.string().trim().min(1, "Nama wajib diisi.").max(120),
  timezone: z.enum(TIMEZONES.map((t) => t.value) as [string, ...string[]]),
});

export async function updateProfile(_: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("profiles").update(parsed.data).eq("id", userId);
  if (error) return { error: "Profil gagal disimpan." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil tersimpan." };
}

// ---------------------------------------------------------------------------
// Foto profil (Supabase Storage, bucket "avatars", folder = user id)
// ---------------------------------------------------------------------------

const AVATAR_BUCKET = "avatars";
const AVATAR_TYPES = ["image/webp", "image/jpeg", "image/png"];
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

export type AvatarState = ActionState & { url?: string | null };

/** Tanda tangan byte awal file, agar tipe tidak hanya dipercaya dari klien. */
function sniffImage(bytes: Uint8Array): string | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "image/png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

async function removeAvatarFiles(supabase: Supabase, userId: string, keep?: string) {
  const { data: files } = await supabase.storage.from(AVATAR_BUCKET).list(userId, { limit: 100 });
  const stale = (files ?? []).map((f) => `${userId}/${f.name}`).filter((path) => path !== keep);
  if (stale.length) await supabase.storage.from(AVATAR_BUCKET).remove(stale);
}

function storageError(message: string | undefined): string {
  if (message && /bucket not found/i.test(message)) return "Penyimpanan foto belum disiapkan. Jalankan migrasi avatars di Supabase.";
  return "Foto gagal diunggah. Coba lagi.";
}

export async function updateAvatar(_: AvatarState, formData: FormData): Promise<AvatarState> {
  const file = formData.get("avatar");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih foto terlebih dahulu." };
  if (file.size > AVATAR_MAX_BYTES) return { error: "Ukuran foto maksimal 2 MB." };
  const { supabase, userId } = await requireUser();
  const [userPackage, preferences] = await Promise.all([loadUserPackage(supabase, userId), getPreferencesOptional()]);
  const nextCount = countAppearanceCustomizations({
    theme: preferences.theme,
    mode: preferences.mode,
    ornament: preferences.ornament,
    avatar: preferences.avatar,
    daily_quote: preferences.daily_quote,
    hasPhoto: true,
  });
  const limitError = appearanceLimitReason(userPackage.appearanceLimit, nextCount, userPackage.name);
  if (limitError) return { error: limitError };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type || !AVATAR_TYPES.includes(type)) return { error: "Format foto harus JPG, PNG, atau WebP." };

  const ext = type.split("/")[1].replace("jpeg", "jpg");
  // Nama acak per unggahan: URL lama tidak tersangkut di cache CDN/browser.
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error: uploadError } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
  if (uploadError) return { error: storageError(uploadError.message) };

  const url = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
  if (error) {
    await supabase.storage.from(AVATAR_BUCKET).remove([path]);
    return { error: error.code === "42703" || error.code === "PGRST204" ? "Kolom avatar_url belum ada. Jalankan migrasi avatars di Supabase." : "Foto gagal disimpan." };
  }
  await removeAvatarFiles(supabase, userId, path);
  revalidatePath("/", "layout");
  return { ok: true, message: "Foto profil diperbarui.", url };
}

export async function removeAvatar(): Promise<AvatarState> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("profiles").update({ avatar_url: null }).eq("id", userId);
  if (error) return { error: "Foto gagal dihapus." };
  await removeAvatarFiles(supabase, userId);
  revalidatePath("/", "layout");
  return { ok: true, message: "Foto profil dihapus.", url: null };
}

export async function createShareLink() {
  const cycle = await getCurrentCycle();
  if (!cycle || cycle.status !== "active") return;
  const { supabase } = await requireUser();
  await supabase.from("share_links").update({ revoked_at: new Date().toISOString() }).eq("cycle_id", cycle.id).is("revoked_at", null);
  await supabase.from("share_links").insert({ cycle_id: cycle.id, token: randomBytes(32).toString("base64url") });
  revalidatePath("/profil");
}

export async function revokeShareLink() {
  const { supabase } = await requireUser();
  await supabase.from("share_links").update({ revoked_at: new Date().toISOString() }).is("revoked_at", null);
  revalidatePath("/profil");
}

export async function deleteAccount(_: ActionState, formData: FormData): Promise<ActionState> {
  if (formData.get("confirm") !== "HAPUS") return { error: "Ketik HAPUS dengan huruf besar untuk mengonfirmasi." };
  const { supabase, userId } = await requireUser();
  // File Storage tidak ikut cascade dari auth.users: hapus foto profil lebih dulu.
  await removeAvatarFiles(supabase, userId).catch(() => {});
  // Semua tabel memakai ON DELETE CASCADE dari auth.users, jadi seluruh data ikut terhapus.
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { error: "Akun gagal dihapus. Coba lagi atau hubungi admin." };
  await supabase.auth.signOut();
  redirect("/?akun=dihapus");
}
