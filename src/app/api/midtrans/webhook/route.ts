import { getTransactionStatus, isNotificationSettled, isSettledStatus, verifyMidtransSignature, type MidtransNotification } from "@/lib/midtrans";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * Webhook Midtrans tanpa sesi pengguna.
 * Signature diverifikasi dengan MIDTRANS_SERVER_KEY, lalu status transaksi dicek ulang ke Midtrans.
 * settle_package_payment idempoten berdasarkan order_id sehingga notifikasi berulang tidak menggandakan paket.
 * Pembayaran paket adalah biaya layanan platform, bukan taruhan atau hadiah.
 */
export async function POST(request: Request) {
  let notification: MidtransNotification;
  try {
    notification = (await request.json()) as MidtransNotification;
  } catch {
    return Response.json({ ok: false, error: "Payload tidak valid." }, { status: 400 });
  }

  if (!verifyMidtransSignature(notification)) {
    return Response.json({ ok: false, error: "Signature tidak valid." }, { status: 401 });
  }
  if (!notification.order_id) {
    return Response.json({ ok: false, error: "order_id wajib ada." }, { status: 400 });
  }

  const service = createServiceClient();
  const { data: payment, error: paymentError } = await service
    .from("package_payments")
    .select("id, amount, status, package_code")
    .eq("midtrans_order_id", notification.order_id)
    .maybeSingle<{ id: string; amount: number; status: string; package_code: string }>();
  if (paymentError) {
    if (paymentError.code === "42P01" || paymentError.code === "PGRST205") {
      return Response.json({ ok: true, ignored: true });
    }
    return Response.json({ ok: false, error: "Gagal membaca pembayaran paket." }, { status: 500 });
  }
  if (!payment) {
    // Bukan pembayaran paket (misalnya notifikasi lain): abaikan dengan 200 agar Midtrans tidak mengulang.
    return Response.json({ ok: true, ignored: true });
  }
  if (payment.status === "paid") {
    return Response.json({ ok: true, already: true });
  }

  const status = notification.transaction_status;
  if (!isNotificationSettled(notification)) {
    if (payment.status === "pending" && ["expire", "cancel", "deny", "failure"].includes(status ?? "")) {
      await service
        .from("package_payments")
        .update({ status: status === "expire" ? "expired" : "cancelled" })
        .eq("id", payment.id)
        .eq("status", "pending");
    }
    return Response.json({ ok: true, ignored: true });
  }

  // Konfirmasi ulang status di Midtrans, bukan hanya percaya payload webhook.
  const remote = await getTransactionStatus(notification.order_id);
  if (!remote.ok || !isSettledStatus(remote.data)) {
    return Response.json({ ok: true, ignored: true });
  }
  const paidAmount = Number(remote.data.gross_amount);
  if (!Number.isFinite(paidAmount) || paidAmount !== Number(payment.amount)) {
    return Response.json({ ok: false, error: "Nominal pembayaran tidak sesuai." }, { status: 400 });
  }

  const { error: settleError } = await service.rpc("settle_package_payment", {
    p_order_id: notification.order_id,
    p_paid_amount: paidAmount,
  });
  if (settleError) {
    return Response.json({ ok: false, error: "Gagal menyelesaikan pembayaran paket." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
