"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile, requireUser } from "@/lib/data";
import { evCoinWithdrawalWindow } from "@/lib/packages";
import { isoWeekday } from "@/lib/schedule";
import { localParts } from "@/lib/time";

export type WithdrawalActionState = { ok?: boolean; error?: string; message?: string };

function dbMessage(message: string | undefined, fallback: string) {
  const trimmed = (message ?? "").trim();
  return trimmed || fallback;
}

const withdrawalSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(/^\d+$/, "Nominal penukaran harus bilangan bulat EV Coin.")
    .transform((v) => Number(v))
    .refine((n) => Number.isSafeInteger(n) && n > 0, "Nominal penukaran harus lebih dari 0."),
  destination: z.string().trim().min(3, "Isi tujuan penukaran (bank/e-wallet dan nomor).").max(160, "Tujuan penukaran terlalu panjang."),
});

/**
 * Permintaan penukaran EV Coin menjadi rupiah: hanya hari Minggu pukul
 * 08.00–24.00 waktu pengguna. RPC memeriksa ulang batas waktu di server.
 */
export async function requestEvCoinWithdrawal(_: WithdrawalActionState, formData: FormData): Promise<WithdrawalActionState> {
  const parsed = withdrawalSchema.safeParse({
    amount: formData.get("amount"),
    destination: formData.get("destination"),
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase } = await requireUser();
  const profile = await getProfile();
  const local = localParts(Date.now(), profile.timezone);
  const windowCheck = evCoinWithdrawalWindow(isoWeekday(local.date), local.minutes);
  if (!windowCheck.allowed) return { error: windowCheck.reason ?? "Penukaran EV Coin belum bisa dilakukan sekarang." };

  const { data, error } = await supabase.rpc("request_evcoin_withdrawal", {
    p_amount: parsed.data.amount,
    p_destination: parsed.data.destination,
  });
  if (error) return { error: dbMessage(error.message, "Permintaan penukaran EV Coin gagal. Coba lagi.") };
  if (!data) return { error: "Permintaan penukaran EV Coin gagal. Coba lagi." };

  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return { ok: true, message: "Permintaan penukaran EV Coin tercatat. Admin akan memprosesnya satu per satu." };
}
