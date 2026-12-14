"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/server";
import { getCurrentCycle, requireUser } from "@/lib/data";
import { TIMEZONES } from "@/lib/constants";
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
  // Semua tabel memakai ON DELETE CASCADE dari auth.users, jadi seluruh data ikut terhapus.
  const { error } = await createAdminClient().auth.admin.deleteUser(userId);
  if (error) return { error: "Akun gagal dihapus. Coba lagi atau hubungi admin." };
  await supabase.auth.signOut();
  redirect("/?akun=dihapus");
}
