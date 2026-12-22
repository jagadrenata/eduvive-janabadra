"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";
import { AVATAR_PRESETS } from "@/lib/constants";
import { loadUserPackage } from "@/lib/package-data";
import { appearanceLimitReason, countAppearanceCustomizations } from "@/lib/packages";
import type { Preferences } from "@/lib/preferences";
import { COOKIE_MAX_AGE, MODE_COOKIE, ORNAMENT_COOKIE, THEME_COOKIE } from "@/lib/theme";

const schema = z.object({
  theme: z.enum(["merah", "hijau", "biru", "oranye"]),
  mode: z.enum(["system", "light", "dark"]),
  ornament: z.enum(["off", "grid", "dots", "garis"]),
  daily_quote: z.boolean(),
  avatar: z.union([z.enum(AVATAR_PRESETS.map((a) => a.value) as [string, ...string[]]), z.null()]),
});

export type PreferencesInput = z.input<typeof schema>;

export async function savePreferences(input: PreferencesInput): Promise<{ ok: true; preferences: Preferences } | { ok: false; error: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Pilihan tampilan tidak valid." };
  const { supabase, userId } = await requireUser();
  const [userPackage, profileRes] = await Promise.all([
    loadUserPackage(supabase, userId),
    supabase.from("profiles").select("avatar_url").eq("id", userId).maybeSingle<{ avatar_url: string | null }>(),
  ]);
  const nextCount = countAppearanceCustomizations({
    theme: parsed.data.theme,
    mode: parsed.data.mode,
    ornament: parsed.data.ornament,
    avatar: parsed.data.avatar,
    daily_quote: parsed.data.daily_quote,
    hasPhoto: Boolean(profileRes.data?.avatar_url),
  });
  const limitError = appearanceLimitReason(userPackage.appearanceLimit, nextCount, userPackage.name);
  if (limitError) return { ok: false, error: limitError };
  const { error } = await supabase.from("user_preferences").upsert({
    user_id: userId,
    theme: parsed.data.theme,
    mode: parsed.data.mode,
    ornament: parsed.data.ornament,
    daily_quote: parsed.data.daily_quote,
    avatar: parsed.data.avatar,
  });
  if (error) {
    return {
      ok: false,
      error: error.code === "42P01" || error.code === "PGRST205" ? "Tabel preferensi belum ada. Jalankan migrasi commitment di Supabase." : "Preferensi gagal disimpan. Coba lagi.",
    };
  }

  // Cookie dibaca root layout sebelum render pertama (PRD F17.3).
  const store = await cookies();
  const options = { path: "/", maxAge: COOKIE_MAX_AGE, sameSite: "lax" as const, httpOnly: true };
  store.set(THEME_COOKIE, parsed.data.theme, options);
  if (parsed.data.mode === "system") store.delete(MODE_COOKIE);
  else store.set(MODE_COOKIE, parsed.data.mode, options);
  store.set(ORNAMENT_COOKIE, parsed.data.ornament === "off" ? "" : parsed.data.ornament, { ...options, maxAge: parsed.data.ornament === "off" ? 0 : COOKIE_MAX_AGE });

  revalidatePath("/", "layout");
  return {
    ok: true,
    preferences: {
      theme: parsed.data.theme,
      mode: parsed.data.mode,
      ornament: parsed.data.ornament,
      avatar: parsed.data.avatar,
      daily_quote: parsed.data.daily_quote,
    },
  };
}
