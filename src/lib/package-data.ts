import "server-only";
import { getPackageDef, type PackageCode, type PackageDef } from "@/lib/packages";
import type { Supabase } from "@/lib/data";

export type UserPackage = PackageDef & {
  startedAt: string | null;
  hasPackageRow: boolean;
};

/**
 * Paket efektif pengguna. Baris user_packages bisa belum ada untuk pengguna Free;
 * dalam hal itu paket Free berlaku otomatis.
 */
export async function loadUserPackage(supabase: Supabase, userId: string): Promise<UserPackage> {
  const { data, error } = await supabase
    .from("user_packages")
    .select("package_code, accumulated_coin, started_at")
    .eq("user_id", userId)
    .maybeSingle<{ package_code: PackageCode; accumulated_coin: number; started_at: string | null }>();

  if (error || !data) {
    return { ...getPackageDef("free"), startedAt: null, hasPackageRow: false };
  }
  const def = getPackageDef(data.package_code);
  return {
    ...def,
    accumulatedCoin: Number(data.accumulated_coin) || def.accumulatedCoin,
    startedAt: data.started_at ?? null,
    hasPackageRow: true,
  };
}

export async function loadUserPackageCode(supabase: Supabase, userId: string): Promise<PackageCode> {
  return (await loadUserPackage(supabase, userId)).code;
}
