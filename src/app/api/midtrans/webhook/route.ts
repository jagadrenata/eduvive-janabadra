import { getTransactionStatus, isNotificationSettled, isSettledStatus, verifyMidtransSignature, type MidtransNotification } from "@/lib/midtrans";
import { createAdminClient } from "@/lib/supabase/server";

/**
 * Webhook Midtrans tanpa sesi pengguna (PRD F15.2, F15.8).
 * Signature diverifikasi dengan MIDTRANS_SERVER_KEY, lalu status transaksi dicek ulang ke Midtrans.
 * settle_stake idempoten berdasarkan order_id sehingga notifikasi berulang tidak menggandakan mutasi.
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

  if (!isNotificationSettled(notification)) {
    // Pending/expire/cancel/deny tidak mengubah saldo atau status taruhan.
    return Response.json({ ok: true, ignored: true });
  }

  const admin = createAdminClient();
  const { data: stake, error: stakeError } = await admin
    .from("stakes")
    .select("id, amount, status")
    .eq("midtrans_order_id", notification.order_id)
    .maybeSingle<{ id: string; amount: number; status: string }>();
  if (stakeError) {
    return Response.json({ ok: false, error: "Gagal membaca taruhan." }, { status: 500 });
  }

  let topup: { id: string; amount: number; status: string } | null = null;
  if (!stake) {
    const { data: topupData, error: topupError } = await admin
      .from("stake_topups")
      .select("id, amount, status")
      .eq("midtrans_order_id", notification.order_id)
      .maybeSingle<{ id: string; amount: number; status: string }>();
    if (topupError && topupError.code !== "42P01" && topupError.code !== "PGRST205") {
      return Response.json({ ok: false, error: "Gagal membaca tambahan taruhan." }, { status: 500 });
    }
    topup = topupData;
  }

  const payment = stake ?? topup;
  if (!payment) {
    // Bukan pembayaran taruhan (misalnya notifikasi lain): abaikan dengan 200 agar Midtrans tidak mengulang.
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

  const { error: settleError } = stake
    ? await admin.rpc("settle_stake", {
        p_order_id: notification.order_id,
        p_paid_amount: paidAmount,
      })
    : await admin.rpc("settle_stake_topup", {
        p_order_id: notification.order_id,
        p_paid_amount: paidAmount,
      });
  if (settleError) {
    return Response.json({ ok: false, error: "Gagal menyelesaikan taruhan." }, { status: 500 });
  }
  return Response.json({ ok: true });
}
