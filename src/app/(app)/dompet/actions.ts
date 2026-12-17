"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withdrawalWindow } from "@/lib/commitment";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { isoWeekday } from "@/lib/schedule";
import { localParts } from "@/lib/time";

export type WithdrawalActionState = { ok?: boolean; error?: string; message?: string };

const schema = z.object({
  amount: z
    .string()
    .trim()
    .regex(/^\d+$/, "Nominal penarikan harus bilangan bulat rupiah.")
    .transform((v) => Number(v))
    .refine((n) => Number.isSafeInteger(n) && n > 0, "Nominal penarikan harus lebih dari 0."),
  destination: z.string().trim().min(3, "Isi tujuan penarikan (bank/e-wallet dan nomor).").max(160, "Tujuan penarikan terlalu panjang."),
});

function dbMessage(message: string | undefined, fallback: string) {
  const trimmed = (message ?? "").trim();
  return trimmed || fallback;
}

/** Permintaan withdraw (PRD F15.6): hanya Minggu setelah 08.00; RPC memeriksa ulang di server. */
export async function requestWithdrawal(_: WithdrawalActionState, formData: FormData): Promise<WithdrawalActionState> {
  const parsed = schema.safeParse({ amount: formData.get("amount"), destination: formData.get("destination") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { supabase } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle || cycle.status !== "active") return { error: "Dompet hanya tersedia setelah siklus aktif." };

  const local = localParts(Date.now(), profile.timezone);
  const windowCheck = withdrawalWindow(isoWeekday(local.date), local.minutes);
  if (!windowCheck.allowed) return { error: windowCheck.reason ?? "Penarikan belum bisa dilakukan sekarang." };

  const { data, error } = await supabase.rpc("request_withdrawal", {
    p_amount: parsed.data.amount,
    p_destination: parsed.data.destination,
  });
  if (error) return { error: dbMessage(error.message, "Permintaan penarikan gagal. Coba lagi.") };
  if (!data) return { error: "Permintaan penarikan gagal. Coba lagi." };

  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return { ok: true, message: "Permintaan penarikan tercatat. Admin akan memprosesnya satu per satu." };
}
