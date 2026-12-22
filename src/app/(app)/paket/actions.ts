"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentCycle, getProfile, requireUser, type Supabase } from "@/lib/data";
import { createSnapTransaction, getTransactionStatus, isMidtransConfigured, isSettledStatus } from "@/lib/midtrans";
import { loadUserPackage } from "@/lib/package-data";
import { getPackageDef, packageRank, type PackagePaymentState, type PendingPackagePayment } from "@/lib/packages";
import { createServiceClient } from "@/lib/supabase/server";

async function appUrl() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return h.get("origin") ?? `https://${h.get("host")}`;
}

function messageFor(error: { message?: string; code?: string } | null | undefined, fallback: string) {
  if (!error) return fallback;
  if (error.code === "42P01" || error.code === "PGRST205") {
    return "Tabel paket belum tersedia. Jalankan migrasi paket dan EV Coin di Supabase.";
  }
  return error.message || fallback;
}

async function latestPendingPayment(supabase: Supabase, userId: string): Promise<PendingPackagePayment | null> {
  const { data } = await supabase
    .from("package_payments")
    .select("id, package_code, amount, midtrans_order_id, redirect_url, created_at")
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PendingPackagePayment>();
  return data ?? null;
}

const purchaseSchema = z.object({
  package_code: z.enum(["junior", "senior"], "Pilih paket Junior atau Senior."),
  source: z.enum(["onboarding", "dompet", "paket"]).default("paket"),
});

/** Buat pembayaran paket lewat Midtrans Snap; pembayaran adalah biaya layanan platform. */
export async function createPackagePayment(_: PackagePaymentState, formData: FormData): Promise<PackagePaymentState> {
  const parsed = purchaseSchema.safeParse({
    package_code: formData.get("package_code"),
    source: formData.get("source") ?? "paket",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  if (!isMidtransConfigured()) {
    return { error: "Pembayaran Midtrans belum dikonfigurasi. Hubungi admin untuk mengatur MIDTRANS_SERVER_KEY." };
  }

  const def = getPackageDef(parsed.data.package_code);
  const { supabase, userId, email } = await requireUser();
  const [profile, current, cycle] = await Promise.all([getProfile(), loadUserPackage(supabase, userId), getCurrentCycle()]);
  if (current.code === def.code) return { ok: true, message: `Paket ${def.name} sudah aktif.` };
  if (packageRank(def.code) < packageRank(current.code)) {
    return { error: `Paketmu saat ini ${current.name} lebih tinggi dari ${def.name}. Pilih paket yang setara atau lebih tinggi.` };
  }

  const existing = await latestPendingPayment(supabase, userId);
  if (existing) {
    if (existing.package_code === def.code && existing.redirect_url) {
      return { ok: true, redirectUrl: existing.redirect_url, message: "Melanjutkan pembayaran paket yang menunggu." };
    }
    if (existing.package_code === def.code && existing.midtrans_order_id) {
      // Pending tanpa URL jarang terjadi; bersihkan agar transaksi baru bisa dibuat.
      await supabase.from("package_payments").delete().eq("id", existing.id).eq("user_id", userId).eq("status", "pending");
    } else {
      const other = getPackageDef(existing.package_code);
      return { error: `Masih ada pembayaran paket ${other.name} yang menunggu. Selesaikan atau cek statusnya dulu.` };
    }
  }

  const finishPath =
    parsed.data.source === "onboarding"
      ? "/dashboard?langkah=paket"
      : parsed.data.source === "dompet"
        ? "/dompet?paket=cek"
        : "/paket?paket=cek";
  const orderId = `PKG-${crypto.randomUUID()}`;
  const snap = await createSnapTransaction({
    orderId,
    amount: def.price,
    email,
    name: profile.full_name || cycle?.commitment_name || "Pengguna",
    finishUrl: `${await appUrl()}${finishPath}`,
  });
  if (!snap.ok) return { error: snap.error };

  const { error: insertError } = await supabase.from("package_payments").insert({
    user_id: userId,
    package_code: def.code,
    amount: def.price,
    status: "pending",
    midtrans_order_id: orderId,
    snap_token: snap.data.token,
    redirect_url: snap.data.redirect_url,
  });
  if (insertError) return { error: messageFor(insertError, "Pembayaran paket gagal dibuat. Coba lagi.") };

  revalidatePath("/paket");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return { ok: true, redirectUrl: snap.data.redirect_url, message: "Transaksi Midtrans dibuat." };
}

/** Cek status pembayaran paket pending langsung ke Midtrans; bila lunas, aktifkan paket. */
export async function checkPackagePayment(): Promise<PackagePaymentState> {
  if (!isMidtransConfigured()) return { error: "MIDTRANS_SERVER_KEY belum diset." };
  const { supabase, userId } = await requireUser();
  const payment = await latestPendingPayment(supabase, userId);
  if (!payment || !payment.midtrans_order_id) return { ok: true, message: "Tidak ada pembayaran paket yang menunggu." };

  const remote = await getTransactionStatus(payment.midtrans_order_id);
  if (!remote.ok) return { error: remote.error };

  if (isSettledStatus(remote.data)) {
    if (Number(remote.data.gross_amount) !== Number(payment.amount)) {
      return { error: "Nominal pembayaran Midtrans tidak sesuai dengan harga paket." };
    }
    const service = createServiceClient();
    const { data: settled, error } = await service.rpc("settle_package_payment", {
      p_order_id: payment.midtrans_order_id,
      p_paid_amount: Number(payment.amount),
    });
    if (error) return { error: messageFor(error, "Pembayaran terverifikasi tetapi paket gagal diaktifkan. Coba lagi.") };
    revalidatePath("/", "layout");
    revalidatePath("/paket");
    revalidatePath("/dompet");
    const settledInfo = (settled ?? {}) as { package_code?: string; preserved?: boolean };
    const def = getPackageDef(payment.package_code);
    const activeDef = getPackageDef(typeof settledInfo.package_code === "string" ? settledInfo.package_code : payment.package_code);
    return {
      ok: true,
      settled: true,
      message: settledInfo.preserved
        ? `Pembayaran terverifikasi. Paket ${activeDef.name} tetap aktif; pembayaran paket ${def.name} tercatat sebagai biaya layanan.`
        : `Pembayaran terverifikasi. Paket ${activeDef.name} aktif.`,
    };
  }

  if (["expire", "cancel", "deny", "failure"].includes(remote.data.transaction_status ?? "")) {
    await supabase.from("package_payments").delete().eq("id", payment.id).eq("user_id", userId).eq("status", "pending");
    revalidatePath("/paket");
    revalidatePath("/dompet");
    revalidatePath("/dashboard");
    return { ok: false, expired: true, message: "Pembayaran paket kedaluwarsa atau dibatalkan. Silakan buat transaksi baru." };
  }
  return { ok: true, settled: false, message: "Pembayaran paket belum diterima Midtrans. Halaman akan memeriksa lagi." };
}
