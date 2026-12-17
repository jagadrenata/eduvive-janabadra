"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { depositWindow, withdrawalWindow } from "@/lib/commitment";
import { MIN_STAKE } from "@/lib/constants";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { createSnapTransaction, getTransactionStatus, isMidtransConfigured, isSettledStatus } from "@/lib/midtrans";
import { createAdminClient } from "@/lib/supabase/server";
import { isoWeekday } from "@/lib/schedule";
import { localParts } from "@/lib/time";

export type WithdrawalActionState = { ok?: boolean; error?: string; message?: string };

export type StakeActionState = {
  ok?: boolean;
  error?: string;
  message?: string;
  settled?: boolean;
  expired?: boolean;
  redirectUrl?: string;
};

// ---------------------------------------------------------------------------
// Penarikan saldo (/dompet)
// ---------------------------------------------------------------------------

const withdrawalSchema = z.object({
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
  const parsed = withdrawalSchema.safeParse({ amount: formData.get("amount"), destination: formData.get("destination") });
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

// ---------------------------------------------------------------------------
// Setoran taruhan dan Midtrans Snap (/dompet)
// ---------------------------------------------------------------------------

const amountSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Nominal harus bilangan bulat rupiah tanpa titik atau koma.")
  .transform((v) => Number(v))
  .refine((n) => Number.isSafeInteger(n) && n >= MIN_STAKE, `Nominal taruhan minimal Rp${MIN_STAKE.toLocaleString("id-ID")}.`)
  .refine((n) => n <= 2_000_000_000, "Nominal taruhan terlalu besar.");

async function appUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

async function maintenanceBlock(timezone: string): Promise<string | null> {
  const now = localParts(Date.now(), timezone);
  const check = depositWindow(isoWeekday(now.date), now.minutes);
  return check.allowed ? null : check.reason;
}

type PendingStake = {
  id: string;
  amount: number;
  status: string;
  midtrans_order_id: string | null;
  redirect_url: string | null;
};

/** RPC settle_stake hanya untuk service_role; dipanggil setelah Midtrans terverifikasi server-side. */
async function settleVerified(orderId: string, amount: number) {
  const admin = createAdminClient();
  const { error } = await admin.rpc("settle_stake", { p_order_id: orderId, p_paid_amount: amount });
  return !error;
}

export async function createStake(_: StakeActionState, formData: FormData): Promise<StakeActionState> {
  const parsedAmount = amountSchema.safeParse(String(formData.get("amount") ?? ""));
  if (!parsedAmount.success) return { error: parsedAmount.error.issues[0].message };
  const amount = parsedAmount.data;

  if (!isMidtransConfigured()) {
    return { error: "Pembayaran Midtrans belum dikonfigurasi. Hubungi admin untuk mengatur MIDTRANS_SERVER_KEY." };
  }

  const { supabase, userId, email } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle) return { error: "Belum ada rencana. Mulai dari langkah Visi." };
  if (cycle.status === "active") return { ok: true, message: "Siklus sudah aktif." };
  if (!cycle.commitment_signed_at) return { error: "Tandatangani surat komitmen dulu sebelum menyetor taruhan." };
  if (cycle.stake_required === false) return { error: "Siklus ini tidak membutuhkan taruhan." };

  const blocked = await maintenanceBlock(profile.timezone);
  if (blocked) return { error: blocked };

  const { data: existing, error: existingError } = await supabase
    .from("stakes")
    .select("id, amount, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .maybeSingle<PendingStake>();
  if (existingError) {
    return {
      error:
        existingError.code === "42P01" || existingError.code === "PGRST205"
          ? "Tabel taruhan belum ada. Jalankan migrasi commitment di Supabase."
          : "Status taruhan gagal dibaca. Coba lagi.",
    };
  }
  if (existing && existing.status !== "pending") return { ok: true, message: "Taruhan sudah dibayar." };
  if (existing?.redirect_url && Number(existing.amount) === amount) {
    return { ok: true, redirectUrl: existing.redirect_url };
  }
  if (existing && Number(existing.amount) !== amount) {
    return { error: `Masih ada pembayaran menunggu untuk nominal Rp${Number(existing.amount).toLocaleString("id-ID")}. Selesaikan atau buat ulang dari halaman menunggu.` };
  }

  const orderId = existing?.midtrans_order_id ?? `STAKE-${crypto.randomUUID()}`;
  const finishUrl = `${await appUrl()}/dompet`;

  if (!existing) {
    const { error: insertError } = await supabase.from("stakes").insert({
      cycle_id: cycle.id,
      amount,
      status: "pending",
      midtrans_order_id: orderId,
    });
    if (insertError) {
      if (insertError.code === "23505") return { error: "Sudah ada taruhan untuk siklus ini. Muat ulang halaman." };
      return { error: "Taruhan gagal dibuat. Coba lagi." };
    }
  }

  const snap = await createSnapTransaction({
    orderId,
    amount,
    email,
    name: cycle.commitment_name ?? profile.full_name,
    finishUrl,
  });
  if (!snap.ok) {
    if (!existing) await supabase.from("stakes").delete().eq("cycle_id", cycle.id).eq("status", "pending");
    return { error: snap.error };
  }

  const { error: updateError } = await supabase
    .from("stakes")
    .update({ snap_token: snap.data.token, redirect_url: snap.data.redirect_url })
    .eq("cycle_id", cycle.id)
    .eq("status", "pending")
    .eq("user_id", userId);
  if (updateError) return { error: "Tautan pembayaran gagal disimpan. Coba lagi." };
  revalidatePath("/dompet");
  return { ok: true, redirectUrl: snap.data.redirect_url, message: "Transaksi Midtrans dibuat." };
}

/** Cek status pembayaran langsung ke Midtrans; bila lunas, settle_stake mengaktifkan siklus. */
export async function checkStakePayment(): Promise<StakeActionState> {
  const { supabase } = await requireUser();
  const cycle = await getCurrentCycle();
  if (!cycle) return { error: "Belum ada rencana." };
  if (cycle.status === "active") return { ok: true, settled: true, message: "Siklus sudah aktif." };

  const { data: stake } = await supabase
    .from("stakes")
    .select("id, amount, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .maybeSingle<PendingStake>();
  if (!stake) return { error: "Belum ada transaksi taruhan." };
  if (stake.status !== "pending" || !stake.midtrans_order_id) {
    return { ok: true, settled: true, message: "Pembayaran sudah diterima." };
  }
  if (!isMidtransConfigured()) return { error: "MIDTRANS_SERVER_KEY belum diset." };

  const remote = await getTransactionStatus(stake.midtrans_order_id);
  if (!remote.ok) return { error: remote.error };

  if (isSettledStatus(remote.data)) {
    if (Number(remote.data.gross_amount) !== Number(stake.amount)) {
      return { error: "Nominal pembayaran Midtrans tidak sesuai dengan taruhan." };
    }
    const settled = await settleVerified(stake.midtrans_order_id, stake.amount);
    if (!settled) return { error: "Pembayaran terverifikasi tetapi gagal mengaktifkan siklus. Coba lagi." };
    revalidatePath("/", "layout");
    return { ok: true, settled: true, message: "Pembayaran terverifikasi. Siklusmu aktif." };
  }

  if (["expire", "cancel", "deny", "failure"].includes(remote.data.transaction_status ?? "")) {
    return { ok: false, expired: true, message: "Pembayaran sebelumnya kedaluwarsa atau dibatalkan. Kamu bisa membuat transaksi baru." };
  }
  return { ok: true, settled: false, message: "Pembayaran belum diterima Midtrans. Halaman akan memeriksa lagi." };
}

/** Buat tautan Snap untuk taruhan pending yang belum sempat mendapat URL (order id sama). */
export async function retryStakePayment(): Promise<StakeActionState> {
  if (!isMidtransConfigured()) return { error: "Pembayaran Midtrans belum dikonfigurasi." };
  const { supabase, email } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle) return { error: "Belum ada rencana." };
  if (cycle.status === "active") return { ok: true, settled: true };
  const blocked = await maintenanceBlock(profile.timezone);
  if (blocked) return { error: blocked };

  const { data: stake } = await supabase
    .from("stakes")
    .select("id, amount, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .maybeSingle<PendingStake>();
  if (!stake || stake.status !== "pending" || !stake.midtrans_order_id) return { error: "Tidak ada pembayaran menunggu." };
  if (stake.redirect_url) return { ok: true, redirectUrl: stake.redirect_url };

  const snap = await createSnapTransaction({
    orderId: stake.midtrans_order_id,
    amount: stake.amount,
    email,
    name: cycle.commitment_name ?? profile.full_name,
    finishUrl: `${await appUrl()}/dompet`,
  });
  if (!snap.ok) return { error: snap.error };
  const { error } = await supabase
    .from("stakes")
    .update({ snap_token: snap.data.token, redirect_url: snap.data.redirect_url })
    .eq("id", stake.id)
    .eq("status", "pending");
  if (error) return { error: "Tautan pembayaran gagal disimpan." };
  revalidatePath("/dompet");
  return { ok: true, redirectUrl: snap.data.redirect_url };
}

/** Ganti transaksi yang kedaluwarsa/dibatalkan dengan order id baru setelah status lama dipastikan tidak lunas. */
export async function restartStakePayment(): Promise<StakeActionState> {
  if (!isMidtransConfigured()) return { error: "Pembayaran Midtrans belum dikonfigurasi." };
  const { supabase, email } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle) return { error: "Belum ada rencana." };
  if (cycle.status === "active") return { ok: true, settled: true };
  const blocked = await maintenanceBlock(profile.timezone);
  if (blocked) return { error: blocked };

  const { data: stake } = await supabase
    .from("stakes")
    .select("id, amount, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .maybeSingle<PendingStake>();
  if (!stake || stake.status !== "pending") return { error: "Tidak ada pembayaran menunggu." };

  if (stake.midtrans_order_id) {
    const remote = await getTransactionStatus(stake.midtrans_order_id);
    if (remote.ok && isSettledStatus(remote.data)) {
      if (Number(remote.data.gross_amount) === Number(stake.amount) && (await settleVerified(stake.midtrans_order_id, stake.amount))) {
        revalidatePath("/", "layout");
        return { ok: true, settled: true, message: "Pembayaran terverifikasi. Siklusmu aktif." };
      }
      return { error: "Pembayaran sudah masuk tetapi verifikasi gagal. Hubungi admin." };
    }
    if (remote.ok && ["pending", "capture"].includes(remote.data.transaction_status ?? "")) {
      return { ok: false, redirectUrl: stake.redirect_url ?? undefined, message: "Pembayaran sebelumnya masih menunggu di Midtrans." };
    }
  }

  const orderId = `STAKE-${crypto.randomUUID()}`;
  const snap = await createSnapTransaction({
    orderId,
    amount: stake.amount,
    email,
    name: cycle.commitment_name ?? profile.full_name,
    finishUrl: `${await appUrl()}/dompet`,
  });
  if (!snap.ok) return { error: snap.error };

  const { error } = await supabase
    .from("stakes")
    .update({ midtrans_order_id: orderId, snap_token: snap.data.token, redirect_url: snap.data.redirect_url })
    .eq("id", stake.id)
    .eq("status", "pending");
  if (error) return { error: "Transaksi pembayaran baru gagal disimpan." };
  revalidatePath("/dompet");
  return { ok: true, redirectUrl: snap.data.redirect_url };
}
