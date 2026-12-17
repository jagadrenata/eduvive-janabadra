import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export type Preferences = {
  theme: "merah" | "hijau" | "biru" | "oranye";
  mode: "system" | "light" | "dark";
  ornament: "off" | "grid" | "dots" | "garis";
  avatar: string | null;
  daily_quote: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "merah",
  mode: "system",
  ornament: "off",
  avatar: null,
  daily_quote: true,
};

const THEMES = new Set(["merah", "hijau", "biru", "oranye"]);
const MODES = new Set(["system", "light", "dark"]);
const ORNAMENTS = new Set(["off", "grid", "dots", "garis"]);

function normalize(row: Record<string, unknown> | null | undefined): Preferences {
  if (!row) return DEFAULT_PREFERENCES;
  return {
    theme: THEMES.has(String(row.theme)) ? (row.theme as Preferences["theme"]) : "merah",
    mode: MODES.has(String(row.mode)) ? (row.mode as Preferences["mode"]) : "system",
    ornament: ORNAMENTS.has(String(row.ornament)) ? (row.ornament as Preferences["ornament"]) : "off",
    avatar: typeof row.avatar === "string" && row.avatar ? row.avatar : null,
    daily_quote: row.daily_quote !== false,
  };
}

/**
 * Preferensi tampilan untuk root layout. Tidak pernah redirect: halaman publik
 * memakai default, dan tabel yang belum dimigrasikan juga jatuh ke default.
 */
export const getPreferencesOptional = cache(async (): Promise<Preferences> => {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const userId = data?.claims?.sub;
    if (!userId) return DEFAULT_PREFERENCES;
    const { data: row, error } = await supabase
      .from("user_preferences")
      .select("theme, mode, ornament, avatar, daily_quote")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) return DEFAULT_PREFERENCES;
    return normalize(row as Record<string, unknown> | null);
  } catch {
    return DEFAULT_PREFERENCES;
  }
});

/** Untuk halaman yang sudah login dan butuh preferensi (sama dengan root layout). */
export async function getPreferences(): Promise<Preferences> {
  return getPreferencesOptional();
}
