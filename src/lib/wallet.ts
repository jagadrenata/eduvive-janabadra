import "server-only";
import { greenLevel } from "@/lib/commitment";
import type { Supabase } from "@/lib/data";

export type EvCoinEntryType = "tactic_reward" | "withdrawal" | "adjustment" | "bonus" | "package_grant";

export type EvCoinEntry = {
  id: number;
  entry_type: EvCoinEntryType;
  amount: number;
  description: string;
  reference_id: string | null;
  tactic_id: string | null;
  cycle_id: string | null;
  created_at: string;
};

export type EvCoinWalletSummary = { balance: number; entries: EvCoinEntry[] };

export type EvCoinWithdrawal = {
  id: string;
  amount: number;
  status: "requested" | "processing" | "paid" | "rejected";
  destination_masked: string;
  reason: string | null;
  midtrans_ref: string | null;
  created_at: string;
  processed_at: string | null;
};

/** Saldo dan mutasi EV Coin pengguna. Null-safe bila migrasi EV Coin belum dijalankan. */
export async function loadEvCoinWallet(supabase: Supabase, userId: string, limit = 40): Promise<EvCoinWalletSummary> {
  const { data: wallet, error } = await supabase
    .from("ev_coin_wallets")
    .select("balance")
    .eq("user_id", userId)
    .maybeSingle<{ balance: number }>();
  if (error) return { balance: 0, entries: [] };
  const { data: entries } = await supabase
    .from("ev_coin_ledger")
    .select("id, entry_type, amount, description, reference_id, tactic_id, cycle_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return { balance: Number(wallet?.balance) || 0, entries: (entries ?? []) as EvCoinEntry[] };
}

export async function loadEvCoinWithdrawals(supabase: Supabase, userId: string, limit = 20): Promise<EvCoinWithdrawal[]> {
  const { data, error } = await supabase
    .from("ev_coin_withdrawals")
    .select("id, amount, status, destination_masked, reason, midtrans_ref, created_at, processed_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) return [];
  return (data ?? []) as EvCoinWithdrawal[];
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

export const EV_COIN_ENTRY_LABEL: Record<EvCoinEntryType, string> = {
  tactic_reward: "EV Coin taktik selesai",
  withdrawal: "Penukaran EV Coin",
  adjustment: "Koreksi admin",
  bonus: "Bonus EV Coin",
  package_grant: "Paket diberikan admin",
};

export const EV_COIN_WITHDRAWAL_STATUS: Record<EvCoinWithdrawal["status"], string> = {
  requested: "Menunggu diproses",
  processing: "Sedang diproses",
  paid: "Selesai ditukar",
  rejected: "Ditolak",
};

export type EvCoinRewardSummary = { awardedCoin: number; rewardedKeys: string[] };

/** Total reward taktik yang sudah diberikan pada satu siklus (dasar sisa pool base coin). */
export async function loadEvCoinRewardSummary(
  supabase: Supabase,
  userId: string,
  cycleId: string,
): Promise<EvCoinRewardSummary> {
  const { data, error } = await supabase
    .from("ev_coin_ledger")
    .select("amount, idempotency_key")
    .eq("user_id", userId)
    .eq("cycle_id", cycleId)
    .eq("entry_type", "tactic_reward");
  if (error || !data) return { awardedCoin: 0, rewardedKeys: [] };
  let awardedCoin = 0;
  const rewardedKeys: string[] = [];
  for (const row of data as { amount: number; idempotency_key: string | null }[]) {
    const amount = Number(row.amount) || 0;
    if (amount > 0) awardedCoin += amount;
    if (row.idempotency_key) rewardedKeys.push(row.idempotency_key);
  }
  return { awardedCoin, rewardedKeys };
}
