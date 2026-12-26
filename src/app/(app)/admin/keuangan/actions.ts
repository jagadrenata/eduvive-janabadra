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

const reviewPaymentSchema = z.object({
  paymentId: z.uuid("Pembayaran tidak valid."),
  approve: z.boolean(),
  reason: z.string().trim().max(500, "Catatan maksimal 500 karakter.").optional().default(""),
});

/** Setujui atau tolak bukti pembayaran QRIS statis; RPC mengaktifkan paket dan menulis audit log. */
export async function reviewPackagePaymentAction(input: z.input<typeof reviewPaymentSchema>): Promise<ActionState> {
  const parsed = reviewPaymentSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const { paymentId, approve, reason } = parsed.data;
  if (!approve && reason.length < 3) return { error: "Tulis alasan penolakan minimal 3 karakter." };

  const { data, error } = await supabase.rpc("admin_review_package_payment", {
    p_payment_id: paymentId,
    p_approve: approve,
    p_reason: reason || null,
  });
  if (error) {
    if (error.code === "PGRST202") {
      return { error: "Fitur verifikasi QRIS belum tersedia. Jalankan migrasi terbaru di Supabase." };
    }
    return { error: error.message || (approve ? "Pembayaran QRIS gagal disetujui." : "Pembayaran QRIS gagal ditolak.") };
  }

  revalidatePath("/admin/keuangan");
  revalidatePath("/paket");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  revalidatePath("/rencana/target");
  revalidatePath("/hari-ini");
  revalidatePath("/cetak");
  revalidatePath("/", "layout");

  const result = (data ?? {}) as { status?: string; package_code?: string; preserved?: boolean; already?: boolean };
  if (approve) {
    if (result.already) return { ok: true, message: "Pembayaran QRIS sudah disetujui sebelumnya." };
    return {
      ok: true,
      message: result.preserved
        ? `Pembayaran QRIS disetujui. Paket aktif pengguna tetap ${result.package_code ?? "yang lebih tinggi"}.`
        : `Pembayaran QRIS disetujui. Paket ${result.package_code ?? ""} diaktifkan untuk pengguna.`,
    };
  }
  return { ok: true, message: "Bukti pembayaran QRIS ditolak dan pengguna sudah diberi notifikasi." };
}

/** Proses antrean penukaran EV Coin satu per satu. Audit log ditulis di RPC process_evcoin_withdrawal. */
export async function processEvCoinWithdrawalAction(input: z.input<typeof processSchema>): Promise<ActionState> {
  const parsed = processSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const { id, status, reason, ref } = parsed.data;
  if (status === "rejected" && reason.length < 3) return { error: "Tulis alasan penolakan minimal 3 karakter." };
  if (status === "paid" && !ref) return { error: "Isi referensi transaksi Midtrans sebelum menandai selesai." };

  const { error } = await supabase.rpc("process_evcoin_withdrawal", {
    p_id: id,
    p_status: status,
    p_reason: reason || null,
    p_ref: status === "paid" ? ref : null,
  });
  if (error) return { error: error.message || "Status penukaran EV Coin gagal diperbarui." };
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  const label = { processing: "ditandai sedang diproses", paid: "ditandai selesai ditukar", rejected: "ditolak" }[status];
  return { ok: true, message: `Penukaran EV Coin ${label}.` };
}

/** Rekonsiliasi EV Coin untuk taktik selesai yang mungkin terlewat. */
export async function runEvCoinDistributionAction(): Promise<ActionState> {
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const date = todayIn("Asia/Jakarta");
  const { data, error } = await supabase.rpc("run_evcoin_distribution", { p_run_date: date });
  if (error) return { error: error.message || "Distribusi EV Coin gagal dijalankan." };
  const result = (data ?? {}) as { awarded?: number; run_date?: string };
  const awarded = Number(result.awarded) || 0;
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return {
    ok: true,
    message: `Rekonsiliasi EV Coin ${date} selesai: ${awarded} taktik baru mendapat EV Coin.`,
  };
}

type LookupUser = { id: string; email: string; package_code: string; accumulated_coin: number; coin_balance: number };

async function resolveTarget(
  supabase: Awaited<ReturnType<typeof requireUser>>["supabase"],
  target: string,
): Promise<{ user?: LookupUser; error?: string }> {
  const trimmed = target.trim();
  if (!trimmed) return { error: "Isi email atau UUID pengguna." };
  const { data, error } = await supabase.rpc("admin_package_user_lookup", { p_target: trimmed });
  if (error) return { error: error.message || "Pencarian pengguna gagal." };
  const user = (data ?? null) as LookupUser | null;
  if (!user?.id) return { error: "Pengguna dengan email atau UUID itu tidak ditemukan." };
  return { user };
}

const grantSchema = z.object({
  target: z.string().trim().min(1, "Isi email atau UUID pengguna.").max(320),
  package_code: z.enum(["free", "junior", "senior"], "Pilih paket Free, Junior, atau Senior."),
  reason: z.string().trim().min(3, "Tulis alasan pemberian paket minimal 3 karakter.").max(500),
});

/** Berikan/ubah paket pengguna oleh admin; distribusi EV Coin dan paket ada di kendali platform. */
export async function grantPackageAction(input: z.input<typeof grantSchema>): Promise<ActionState> {
  const parsed = grantSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const resolved = await resolveTarget(supabase, parsed.data.target);
  if (!resolved.user) return { error: resolved.error };

  const { error } = await supabase.rpc("admin_grant_package", {
    p_user_id: resolved.user.id,
    p_package_code: parsed.data.package_code,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: error.message || "Paket pengguna gagal diperbarui." };
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  revalidatePath("/paket");
  revalidatePath("/dashboard");
  revalidatePath("/rencana/target");
  revalidatePath("/hari-ini");
  revalidatePath("/cetak");
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: `Paket ${parsed.data.package_code} diberikan ke ${resolved.user.email || resolved.user.id}. Alasan tercatat di audit log.`,
  };
}

const adjustSchema = z.object({
  target: z.string().trim().min(1, "Isi email atau UUID pengguna.").max(320),
  amount: z
    .string()
    .trim()
    .regex(/^-?\d+$/, "Nominal koreksi harus bilangan bulat EV Coin (boleh negatif).")
    .transform((v) => Number(v))
    .refine((n) => Number.isSafeInteger(n) && n !== 0 && Math.abs(n) <= 2_000_000_000, "Nominal koreksi tidak boleh 0 dan harus dalam batas wajar."),
  reason: z.string().trim().min(3, "Tulis alasan koreksi minimal 3 karakter.").max(500),
});

/** Koreksi saldo EV Coin admin wajib beralasan; RPC adjust_evcoin menulis ledger dan audit log. */
export async function adjustEvCoinAction(input: z.input<typeof adjustSchema>): Promise<ActionState> {
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, isAdmin } = await requireUser();
  if (!isAdmin) return { error: "Hanya admin." };
  const resolved = await resolveTarget(supabase, parsed.data.target);
  if (!resolved.user) return { error: resolved.error };

  const { error } = await supabase.rpc("adjust_evcoin", {
    p_user_id: resolved.user.id,
    p_amount: parsed.data.amount,
    p_reason: parsed.data.reason,
  });
  if (error) return { error: error.message || "Koreksi EV Coin gagal disimpan." };
  revalidatePath("/admin/keuangan");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  revalidatePath("/rencana/target");
  revalidatePath("/hari-ini");
  revalidatePath("/cetak");
  return {
    ok: true,
    message: `Saldo EV Coin ${resolved.user.email || resolved.user.id} dikoreksi ${parsed.data.amount.toLocaleString("id-ID")} EV Coin. Alasan tercatat di audit log.`,
  };
}
