"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { depositWindow, stakeTopupEffectiveWeek, withdrawalWindow } from "@/lib/commitment";
import { MIN_STAKE, MIN_TOPUP } from "@/lib/constants";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { createSnapTransaction, getTransactionStatus, isMidtransConfigured, isSettledStatus } from "@/lib/midtrans";
import { createAdminClient } from "@/lib/supabase/server";
import { cycleWeek, isoWeekday, todayIn } from "@/lib/schedule";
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
  const finishUrl = `${await appUrl()}/dashboard`;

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
  revalidatePath("/dashboard");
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
    finishUrl: `${await appUrl()}/dashboard`,
  });
  if (!snap.ok) return { error: snap.error };
  const { error } = await supabase
    .from("stakes")
    .update({ snap_token: snap.data.token, redirect_url: snap.data.redirect_url })
    .eq("id", stake.id)
    .eq("status", "pending");
  if (error) return { error: "Tautan pembayaran gagal disimpan." };
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return { ok: true, redirectUrl: snap.data.redirect_url };
}

// ---------------------------------------------------------------------------
// Tambahan taruhan di tengah siklus: berlaku mulai minggu berikutnya.
// ---------------------------------------------------------------------------

const topupAmountSchema = z
  .string()
  .trim()
  .regex(/^\d+$/, "Nominal harus bilangan bulat rupiah tanpa titik atau koma.")
  .transform((v) => Number(v))
  .refine((n) => Number.isSafeInteger(n) && n >= MIN_TOPUP, `Tambahan taruhan minimal Rp${MIN_TOPUP.toLocaleString("id-ID")}.`)
  .refine((n) => n <= 2_000_000_000, "Nominal tambahan taruhan terlalu besar.");

type TopupRow = {
  id: string;
  amount: number;
  effective_week: number;
  status: string;
  midtrans_order_id: string | null;
  redirect_url: string | null;
};

export async function createStakeTopup(_: StakeActionState, formData: FormData): Promise<StakeActionState> {
  const parsedAmount = topupAmountSchema.safeParse(String(formData.get("amount") ?? ""));
  if (!parsedAmount.success) return { error: parsedAmount.error.issues[0].message };
  const amount = parsedAmount.data;

  if (!isMidtransConfigured()) {
    return { error: "Pembayaran Midtrans belum dikonfigurasi. Hubungi admin untuk mengatur MIDTRANS_SERVER_KEY." };
  }

  const { supabase, email } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle || cycle.status !== "active" || !cycle.start_date) {
    return { error: "Tambahan taruhan hanya tersedia setelah siklus aktif." };
  }

  const today = todayIn(profile.timezone);
  const effectiveWeek = stakeTopupEffectiveWeek(cycleWeek(cycle.start_date, today));
  if (effectiveWeek === null) {
    return { error: "Tambahan taruhan hanya bisa dibuat sampai minggu ke-11 agar berlaku mulai minggu berikutnya." };
  }

  const blocked = await maintenanceBlock(profile.timezone);
  if (blocked) return { error: blocked };

  const { data: pending, error: pendingError } = await supabase
    .from("stake_topups")
    .select("id, amount, effective_week, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<TopupRow>();
  if (pendingError) {
    if (pendingError.code === "42P01" || pendingError.code === "PGRST205") {
      return { error: "Fitur tambahan taruhan belum tersedia. Jalankan migrasi terbaru di Supabase." };
    }
    return { error: "Status tambahan taruhan gagal dibaca. Coba lagi." };
  }
  if (pending) {
    return {
      error: `Masih ada tambahan taruhan menunggu pembayaran Rp${Number(pending.amount).toLocaleString("id-ID")}. Selesaikan dulu pembayaran itu.`,
      redirectUrl: pending.redirect_url ?? undefined,
    };
  }

  const orderId = `TOPUP-${crypto.randomUUID()}`;
  const { data, error } = await supabase.rpc("create_stake_topup", { p_amount: amount, p_order_id: orderId });
  if (error || !data) {
    return {
      error:
        error?.code === "23505"
          ? "Masih ada tambahan taruhan menunggu pembayaran. Selesaikan dulu pembayaran itu."
          : dbMessage(error?.message, "Tambahan taruhan gagal dibuat. Coba lagi."),
    };
  }
  const topup = data as { id: string; effective_week: number; amount: number };

  const snap = await createSnapTransaction({
    orderId,
    amount,
    email,
    name: cycle.commitment_name ?? profile.full_name,
    finishUrl: `${await appUrl()}/dashboard`,
  });
  if (!snap.ok) {
    await supabase.rpc("cancel_stake_topup", { p_id: topup.id });
    return { error: snap.error };
  }

  const { error: attachError } = await supabase.rpc("attach_stake_topup_snap", {
    p_id: topup.id,
    p_token: snap.data.token,
    p_url: snap.data.redirect_url,
  });
  if (attachError) {
    await supabase.rpc("cancel_stake_topup", { p_id: topup.id });
    return { error: "Tautan pembayaran gagal disimpan. Coba lagi." };
  }

  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return {
    ok: true,
    redirectUrl: snap.data.redirect_url,
    message: `Tambahan taruhan Rp${amount.toLocaleString("id-ID")} berlaku mulai minggu ke-${topup.effective_week}.`,
  };
}

/** Cek status pembayaran tambahan taruhan langsung ke Midtrans. */
export async function checkStakeTopupPayment(topupId: string): Promise<StakeActionState> {
  if (!/^[0-9a-f-]{36}$/i.test(topupId)) return { error: "Tambahan taruhan tidak valid." };
  const { supabase } = await requireUser();
  const { data: topup } = await supabase
    .from("stake_topups")
    .select("id, amount, effective_week, status, midtrans_order_id, redirect_url")
    .eq("id", topupId)
    .maybeSingle<TopupRow>();
  if (!topup) return { error: "Tambahan taruhan tidak ditemukan." };
  if (topup.status === "paid") return { ok: true, settled: true, message: "Pembayaran tambahan taruhan sudah diterima." };
  if (topup.status !== "pending" || !topup.midtrans_order_id) {
    return { ok: false, expired: true, message: "Transaksi tambahan taruhan sudah tidak aktif." };
  }
  if (!isMidtransConfigured()) return { error: "MIDTRANS_SERVER_KEY belum diset." };

  const remote = await getTransactionStatus(topup.midtrans_order_id);
  if (!remote.ok) return { error: remote.error };

  if (isSettledStatus(remote.data)) {
    if (Number(remote.data.gross_amount) !== Number(topup.amount)) {
      return { error: "Nominal pembayaran Midtrans tidak sesuai dengan tambahan taruhan." };
    }
    const admin = createAdminClient();
    const { error } = await admin.rpc("settle_stake_topup", {
      p_order_id: topup.midtrans_order_id,
      p_paid_amount: Number(topup.amount),
    });
    if (error) return { error: "Pembayaran terverifikasi tetapi gagal mencatat tambahan taruhan. Coba lagi." };
    revalidatePath("/dompet");
    revalidatePath("/dashboard");
    return { ok: true, settled: true, message: "Pembayaran terverifikasi. Tambahan taruhan berlaku mulai minggu berikutnya." };
  }

  if (["expire", "cancel", "deny", "failure"].includes(remote.data.transaction_status ?? "")) {
    await supabase.rpc("cancel_stake_topup", { p_id: topup.id });
    revalidatePath("/dompet");
    return { ok: false, expired: true, message: "Pembayaran tambahan taruhan kedaluwarsa. Kamu bisa membuat transaksi baru." };
  }
  return { ok: true, settled: false, message: "Pembayaran tambahan taruhan belum diterima Midtrans." };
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
    finishUrl: `${await appUrl()}/dashboard`,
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
