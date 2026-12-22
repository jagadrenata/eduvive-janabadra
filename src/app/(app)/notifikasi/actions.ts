"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";

const tokenSchema = z.object({
  token: z.string().trim().min(20, "Token notifikasi tidak valid.").max(4096),
  platform: z.enum(["web", "android", "ios", "desktop"]).default("web"),
});

export async function savePushToken(input: z.input<typeof tokenSchema>): Promise<{ ok: boolean; error?: string }> {
  const parsed = tokenSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { supabase } = await requireUser();
  const h = await headers();
  const { error } = await supabase.rpc("register_push_token", {
    p_token: parsed.data.token,
    p_platform: parsed.data.platform,
    p_user_agent: (h.get("user-agent") ?? "").slice(0, 500),
  });
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205" || error.code === "42883") {
      return { ok: false, error: "Tabel token notifikasi belum tersedia di database." };
    }
    return { ok: false, error: "Token notifikasi gagal disimpan." };
  }
  return { ok: true };
}

export async function removePushToken(token: string): Promise<{ ok: boolean }> {
  if (typeof token !== "string" || token.length < 20) return { ok: false };
  const { supabase } = await requireUser();
  await supabase.from("push_tokens").delete().eq("token", token);
  return { ok: true };
}

const idSchema = z.uuid();

export async function markNotificationRead(id: string): Promise<{ ok: boolean }> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false };
  const { supabase, userId } = await requireUser();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", parsed.data).eq("user_id", userId).is("read_at", null);
  revalidatePath("/notifikasi");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  const { supabase, userId } = await requireUser();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null);
  revalidatePath("/notifikasi");
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteNotification(id: string): Promise<{ ok: boolean }> {
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false };
  const { supabase, userId } = await requireUser();
  await supabase.from("notifications").delete().eq("id", parsed.data).eq("user_id", userId);
  revalidatePath("/notifikasi");
  revalidatePath("/", "layout");
  return { ok: true };
}
