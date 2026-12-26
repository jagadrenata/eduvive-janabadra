"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/common";
import { getCurrentCycle, getProfile, requireUser, type Supabase } from "@/lib/data";
import { createSnapTransaction, getTransactionStatus, isMidtransConfigured, isSettledStatus } from "@/lib/midtrans";
import { loadUserPackage } from "@/lib/package-data";
import { getPackageDef, packageRank, type PackageDef, type PackagePaymentState, type PendingPackagePayment } from "@/lib/packages";
import { PAYMENT_PROOF_BUCKET } from "@/lib/payment-proof";
import { createServiceClient } from "@/lib/supabase/server";

const PENDING_PAYMENT_COLUMNS =
  "id, package_code, amount, midtrans_order_id, redirect_url, payment_method, proof_path, proof_name, qris_submitted_at, created_at";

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
  if (error.code === "PGRST202") {
    return "Fitur QRIS statis belum tersedia. Jalankan migrasi terbaru di Supabase.";
  }
  return error.message || fallback;
}

async function latestPendingPayment(supabase: Supabase, userId: string): Promise<PendingPackagePayment | null> {
  const { data } = await supabase
    .from("package_payments")
    .select(PENDING_PAYMENT_COLUMNS)
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PendingPackagePayment>();
  return data ?? null;
}

type LatestQrisPayment = {
  status: "pending" | "paid" | "expired" | "cancelled";
  review_note: string | null;
};

async function latestQrisPayment(supabase: Supabase, userId: string): Promise<LatestQrisPayment | null> {
  const { data } = await supabase
    .from("package_payments")
    .select("status, review_note")
    .eq("user_id", userId)
    .eq("payment_method", "qris_static")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<LatestQrisPayment>();
  return data ?? null;
}

const purchaseSchema = z.object({
  package_code: z.enum(["junior", "senior"], "Pilih paket Junior atau Senior."),
  source: z.enum(["onboarding", "dompet", "paket"]).default("paket"),
});

async function createQrisPayment(
  supabase: Supabase,
  userId: string,
  def: PackageDef,
  prefix = "",
): Promise<PackagePaymentState> {
  const { error } = await supabase.from("package_payments").insert({
    user_id: userId,
    package_code: def.code,
    amount: def.price,
    status: "pending",
    payment_method: "qris_static",
  });
  if (error) return { error: messageFor(error, "Pembayaran QRIS gagal dibuat. Coba lagi.") };

  revalidatePath("/paket");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  return {
    ok: true,
    createdQris: true,
    message: `${prefix}Pembayaran QRIS paket ${def.name} dibuat. Bayar sesuai nominal lalu unggah bukti screenshot.`,
  };
}

/**
 * Buat pembayaran paket: Midtrans Snap bila tersedia, atau fallback QRIS statis
 * saat Midtrans belum dikonfigurasi maupun gagal membuat transaksi.
 */
export async function createPackagePayment(_: PackagePaymentState, formData: FormData): Promise<PackagePaymentState> {
  const parsed = purchaseSchema.safeParse({
    package_code: formData.get("package_code"),
    source: formData.get("source") ?? "paket",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const def = getPackageDef(parsed.data.package_code);
  const { supabase, userId, email } = await requireUser();
  const [profile, current, cycle] = await Promise.all([getProfile(), loadUserPackage(supabase, userId), getCurrentCycle()]);
  if (current.code === def.code) return { ok: true, message: `Paket ${def.name} sudah aktif.` };
  if (packageRank(def.code) < packageRank(current.code)) {
    return { error: `Paketmu saat ini ${current.name} lebih tinggi dari ${def.name}. Pilih paket yang setara atau lebih tinggi.` };
  }

  const existing = await latestPendingPayment(supabase, userId);
  if (existing) {
    if (existing.package_code === def.code) {
      if (existing.payment_method === "qris_static") {
        return { ok: true, message: "Pembayaran QRIS paket ini masih menunggu. Unggah atau cek bukti pembayaran." };
      }
      if (existing.redirect_url) {
        return { ok: true, redirectUrl: existing.redirect_url, message: "Melanjutkan pembayaran paket yang menunggu." };
      }
      if (existing.midtrans_order_id) {
        // Pending tanpa URL jarang terjadi; bersihkan agar transaksi baru bisa dibuat.
        await supabase.from("package_payments").delete().eq("id", existing.id).eq("user_id", userId).eq("status", "pending");
      } else {
        return { ok: true, message: "Pembayaran paket masih menunggu. Cek statusnya terlebih dahulu." };
      }
    } else {
      const other = getPackageDef(existing.package_code);
      const suffix = existing.payment_method === "qris_static" ? " Cek atau batalkan pembayaran QRIS tersebut terlebih dahulu." : "";
      return { error: `Masih ada pembayaran paket ${other.name} yang menunggu. Selesaikan atau cek statusnya dulu.${suffix}` };
    }
  }

  if (!isMidtransConfigured()) {
    return createQrisPayment(supabase, userId, def);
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
  if (!snap.ok) {
    return createQrisPayment(
      supabase,
      userId,
      def,
      `Midtrans gagal diproses (${snap.error}). Pembayaran dialihkan ke QRIS statis. `,
    );
  }

  const { error: insertError } = await supabase.from("package_payments").insert({
    user_id: userId,
    package_code: def.code,
    amount: def.price,
    status: "pending",
    payment_method: "midtrans",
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

/** Cek status pembayaran paket pending; QRIS menunggu keputusan admin, Midtrans dicek langsung. */
export async function checkPackagePayment(): Promise<PackagePaymentState> {
  const { supabase, userId } = await requireUser();
  const payment = await latestPendingPayment(supabase, userId);

  if (payment?.payment_method === "qris_static") {
    return {
      ok: true,
      settled: false,
      message: payment.qris_submitted_at
        ? "Bukti pembayaran QRIS sedang ditinjau admin."
        : "Pembayaran QRIS menunggu. Bayar lalu unggah bukti screenshot.",
    };
  }

  if (!payment) {
    const latestQris = await latestQrisPayment(supabase, userId);
    if (latestQris?.status === "paid") {
      return { ok: true, settled: true, message: "Pembayaran QRIS disetujui admin. Paket sudah aktif." };
    }
    if (latestQris?.status === "cancelled") {
      return {
        ok: false,
        expired: true,
        message: `Pembayaran QRIS ditolak admin${latestQris.review_note ? `: ${latestQris.review_note}` : ""}. Silakan buat pembayaran ulang.`,
      };
    }
    return { ok: true, message: "Tidak ada pembayaran paket yang menunggu." };
  }

  if (!isMidtransConfigured()) return { error: "MIDTRANS_SERVER_KEY belum diset." };
  if (!payment.midtrans_order_id) return { ok: true, message: "Tidak ada pembayaran paket yang menunggu." };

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
    revalidatePath("/dashboard");
    revalidatePath("/rencana/target");
    revalidatePath("/hari-ini");
    revalidatePath("/cetak");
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

const proofSchema = z.object({
  paymentId: z.uuid("Pembayaran tidak valid."),
  proofPath: z.string().trim().min(1, "Bukti pembayaran belum diunggah.").max(300),
  proofName: z.string().trim().max(200).optional().default("bukti-pembayaran"),
});

/** Catat bukti pembayaran QRIS yang sudah diunggah ke bucket privat. */
export async function submitPackageProofAction(input: z.input<typeof proofSchema>): Promise<ActionState> {
  const parsed = proofSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { supabase, userId } = await requireUser();

  const { data: existing } = await supabase
    .from("package_payments")
    .select("proof_path")
    .eq("id", parsed.data.paymentId)
    .eq("user_id", userId)
    .maybeSingle<{ proof_path: string | null }>();

  const { error } = await supabase.rpc("submit_package_payment_proof", {
    p_payment_id: parsed.data.paymentId,
    p_proof_path: parsed.data.proofPath,
    p_proof_name: parsed.data.proofName,
  });
  if (error) return { error: messageFor(error, "Bukti pembayaran gagal dikirim. Coba lagi.") };

  if (existing?.proof_path && existing.proof_path !== parsed.data.proofPath) {
    await supabase.storage.from(PAYMENT_PROOF_BUCKET).remove([existing.proof_path]);
  }

  revalidatePath("/paket");
  revalidatePath("/dompet");
  revalidatePath("/dashboard");
  revalidatePath("/admin/keuangan");
  return { ok: true, message: "Bukti pembayaran terkirim. Admin akan memverifikasi pembayaranmu." };
}
