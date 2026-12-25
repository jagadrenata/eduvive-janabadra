import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = { name: string; email: string; avatarUrl: string | null } | null;

/**
 * Pengguna yang login (JWT diverifikasi), atau null. Tidak me-redirect,
 * jadi aman dipakai di halaman publik seperti beranda dan halaman auth.
 */
export const getSessionUser = cache(async (): Promise<SessionUser> => {
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  const email = (claims.email as string | undefined) ?? "";
  const metaName = ((claims.user_metadata as { full_name?: string } | undefined)?.full_name ?? "").trim();
  // Nama dan foto terbaru ada di profiles (bisa diubah di halaman Profil).
  const full = await supabase
    .from("profiles")
    .select("full_name, avatar_url")
    .eq("id", claims.sub)
    .maybeSingle<{ full_name: string; avatar_url?: string | null }>();
  let profile = full.data;
  if (full.error?.code === "42703") {
    const fallback = await supabase.from("profiles").select("full_name").eq("id", claims.sub).maybeSingle<{ full_name: string }>();
    profile = fallback.data ? { ...fallback.data, avatar_url: null } : null;
  }
  const name = profile?.full_name?.trim() || metaName || email;
  return { name, email, avatarUrl: profile?.avatar_url ?? null };
});
