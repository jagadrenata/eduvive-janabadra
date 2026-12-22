import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function env(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} belum diset. Lihat .env.example.`);
  return value;
}

/** Klien atas nama pengguna yang login; semua query tunduk pada RLS. */
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Dipanggil dari Server Component: sesi disegarkan oleh proxy.ts.
        }
      },
    },
  });
}

/**
 * Klien service role untuk integrasi tepercaya tanpa sesi pengguna: webhook Midtrans,
 * settlement paket, dan cron push/EV Coin/pengingat. Jangan pernah dipakai untuk
 * membaca konten pengguna di halaman admin.
 */
export function createServiceClient() {
  return createSupabaseClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Klien service role khusus Auth Admin API (ban, hapus akun) dan tautan laporan partner.
 * Halaman admin membaca data lewat fungsi SQL admin_*, bukan tabel konten.
 */
export function createAdminClient() {
  return createServiceClient();
}
