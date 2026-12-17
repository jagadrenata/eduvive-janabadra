"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/data";
import { todayIn } from "@/lib/schedule";
import type { ActionState } from "@/components/common";

const processSchema = z.object({
  id: z.uuid(),
  status: z.enum(["processing", "paid", "rejected"]),
  reason: z.string().trim().max(500).optional().default(""),
  ref: z.string().trim().max(160).optional().default(""),
});

/** Proses antrean penarikan satu per satu (PRD F20.2). Audit log ditulis di RPC process_withdrawal. */
export async function processWithdrawalAction(input: z.input<typeof processSchema>): Promise<ActionState> {
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const { id, status, reason, ref } = parsed.data;
  if (status === "rejected" && reason.length < 3) return { error: "Tulis alasan penolakan minimal 3 karakter." };
  if (status === "paid" && !ref) return { error: "Isi referensi transaksi Midtrans sebelum menandai selesai." };

  const { error } = await supabase.rpc("process_withdrawal", {
    p_id: id,
    p_status: status,
    p_reason: reason || null,
    p_ref: status === "paid" ? ref : null,
  });
  if (error) return { error: error.message || "Status penarikan gagal diperbarui." };
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  const label = { processing: "ditandai sedang diproses", paid: "ditandai selesai dibayar", rejected: "ditolak" }[status];
  return { ok: true, message: `Penarikan ${label}.` };
}

/** Jalankan finance_run manual bila job Minggu gagal (PRD F20.1). */
export async function runFinanceAction(): Promise<ActionState> {
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const date = todayIn("Asia/Jakarta");
  const { data, error } = await supabase.rpc("run_finance", { p_run_date: date });
  if (error) return { error: error.message || "finance_run gagal dijalankan." };
  const result = (data ?? {}) as { pool?: number; distributed?: number; status?: string };
  const pool = Number(result.pool) || 0;
  const distributed = Number(result.distributed) || 0;

  // Jejak audit manual untuk tombol jalankan job (aksi admin lain tercatat di RPC masing-masing).
  await supabase.from("admin_audit_logs").insert({
    action: "finance_run",
    reason: `Menjalankan finance_run ${date}: pool Rp${pool.toLocaleString("id-ID")}, dibagikan Rp${distributed.toLocaleString("id-ID")}.`,
  });
  revalidatePath("/admin/keuangan");
  return {
    ok: true,
    message: `finance_run ${date} selesai: pool Rp${pool.toLocaleString("id-ID")}, dibagikan Rp${distributed.toLocaleString("id-ID")}.`,
  };
}

const adjustSchema = z.object({
  target: z.string().trim().min(1, "Isi email atau UUID pengguna.").max(320),
  amount: z
    .string()
    .trim()
    .regex(/^-?\d+$/, "Nominal koreksi harus bilangan bulat rupiah (boleh negatif).")
    .transform((v) => Number(v))
    .refine((n) => Number.isSafeInteger(n) && n !== 0 && Math.abs(n) <= 2_000_000_000, "Nominal koreksi tidak boleh 0 dan harus dalam batas wajar."),
  reason: z.string().trim().min(3, "Tulis alasan koreksi minimal 3 karakter.").max(500),
});

/** Koreksi saldo admin wajib beralasan; RPC adjust_wallet menulis ledger `adjustment` + audit log (PRD F20.3). */
export async function adjustWalletAction(input: z.input<typeof adjustSchema>): Promise<ActionState> {
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };

  let targetId: string | null = null;
  const target = parsed.data.target;
  if (z.uuid().safeParse(target).success) {
    targetId = target;
  } else {
    const { data, error } = await supabase.rpc("admin_user_overview", { p_search: target });
    if (error) return { error: "Pencarian pengguna gagal." };
    const rows = (data ?? []) as { id: string; email: string }[];
    const found = rows.find((r) => r.email?.toLowerCase() === target.toLowerCase());
    if (!found) return { error: "Pengguna dengan email itu tidak ditemukan. Gunakan email lengkap atau UUID." };
    targetId = found.id;
  }

  const { error } = await supabase.rpc("adjust_wallet", {
    p_user_id: targetId,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: error.message || "Koreksi saldo gagal disimpan." };
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  return { ok: true, message: `Saldo pengguna dikoreksi Rp${parsed.data.amount.toLocaleString("id-ID")}. Alasan tercatat di audit log.` };
}
