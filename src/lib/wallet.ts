import "server-only";
import { greenLevel } from "@/lib/commitment";
import type { Supabase } from "@/lib/data";

export type WalletEntry = {
  id: number;
  entry_type: "deposit" | "forfeit" | "payout" | "withdrawal" | "adjustment";
  amount: number;
  description: string;
  reference_id: string | null;
  created_at: string;
};

export type WalletSummary = { balance: number; entries: WalletEntry[] };

/** Saldo dan mutasi dompet pengguna. Null bila tabel dompet belum dimigrasikan. */
export async function loadWallet(supabase: Supabase, userId: string, limit = 40): Promise<WalletSummary> {
  const { data: wallet, error } = await supabase.from("wallets").select("balance_cached").eq("user_id", userId).maybeSingle<{ balance_cached: number }>();
  if (error) return { balance: 0, entries: [] };
  const { data: entries } = await supabase
    .from("wallet_ledger")
    .select("id, entry_type, amount, description, reference_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return { balance: wallet?.balance_cached ?? 0, entries: (entries ?? []) as WalletEntry[] };
}

/** Jumlah peserta yang sudah membayar taruhan (RPC security definer). */
export async function loadParticipants(supabase: Supabase): Promise<number> {
  const { data, error } = await supabase.rpc("participants_count");
  if (error || data === null || data === undefined) return 0;
  return Number(data) || 0;
}

/** Tingkat kotak hijau (0-3) per tanggal dalam rentang. */
export async function loadCheckins(supabase: Supabase, userId: string, from: string, to: string): Promise<Map<string, number>> {
  const { data, error } = await supabase
    .from("checkins")
    .select("checkin_date, level")
    .eq("user_id", userId)
    .gte("checkin_date", from)
    .lte("checkin_date", to);
  if (!error) {
    return new Map((data ?? []).map((r) => [r.checkin_date as string, Number(r.level) || 0]));
  }
  // Sebelum migrasi kolom level ada: petakan detik aktif lama ke tingkat 0-3.
  if (error.code === "42703") {
    const legacy = await supabase
      .from("checkins")
      .select("checkin_date, active_seconds")
      .eq("user_id", userId)
      .gte("checkin_date", from)
      .lte("checkin_date", to);
    return new Map((legacy.data ?? []).map((r) => [r.checkin_date as string, greenLevel(Number(r.active_seconds) || 0)]));
  }
  return new Map();
}

export const rupiah = (value: number) => `Rp${Math.round(value).toLocaleString("id-ID")}`;

export const ENTRY_LABEL: Record<WalletEntry["entry_type"], string> = {
  deposit: "Setoran taruhan",
  forfeit: "Taktik tidak dieksekusi",
  payout: "Bagian dari pool",
  withdrawal: "Penarikan",
  adjustment: "Koreksi admin",
};
