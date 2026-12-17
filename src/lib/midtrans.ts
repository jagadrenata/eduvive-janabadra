import "server-only";
import { createHash } from "node:crypto";

const SNAP_SANDBOX = "https://app.sandbox.midtrans.com";
const SNAP_PRODUCTION = "https://app.midtrans.com";
const API_SANDBOX = "https://api.sandbox.midtrans.com";
const API_PRODUCTION = "https://api.midtrans.com";

export function isMidtransConfigured(): boolean {
  return Boolean(process.env.MIDTRANS_SERVER_KEY);
}

function snapBaseUrl() {
  return process.env.MIDTRANS_IS_PRODUCTION === "true" ? SNAP_PRODUCTION : SNAP_SANDBOX;
}

/** Endpoint status transaksi memakai host api.*, bukan host Snap app.*. */
function apiBaseUrl() {
  return process.env.MIDTRANS_IS_PRODUCTION === "true" ? API_PRODUCTION : API_SANDBOX;
}

function authHeader() {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) throw new Error("MIDTRANS_SERVER_KEY belum diset.");
  return `Basic ${Buffer.from(`${key}:`).toString("base64")}`;
}

export type SnapTransaction = { token: string; redirect_url: string };

/** Buat transaksi Snap dan kembalikan URL halaman pembayaran Midtrans. */
export async function createSnapTransaction(input: {
  orderId: string;
  amount: number;
  email: string;
  name: string;
  finishUrl: string;
}): Promise<{ ok: true; data: SnapTransaction } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${snapBaseUrl()}/snap/v1/transactions`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
        Authorization: authHeader(),
      },
      body: JSON.stringify({
        transaction_details: { order_id: input.orderId, gross_amount: input.amount },
        customer_details: { email: input.email, first_name: input.name || "Pengguna" },
        callbacks: { finish: input.finishUrl },
      }),
      cache: "no-store",
    });
    const data = (await response.json()) as Partial<SnapTransaction> & { error_messages?: string[] };
    if (!response.ok || !data.redirect_url) {
      return { ok: false, error: data.error_messages?.[0] ?? "Gagal membuat transaksi Midtrans." };
    }
    return { ok: true, data: { token: data.token ?? "", redirect_url: data.redirect_url } };
  } catch {
    return { ok: false, error: "Tidak bisa menghubungi Midtrans. Coba lagi." };
  }
}

export type MidtransStatus = {
  transaction_status?: string;
  fraud_status?: string;
  gross_amount?: string;
  order_id?: string;
  status_code?: string;
};

/** Cek status transaksi langsung ke Midtrans (server saja). */
export async function getTransactionStatus(orderId: string): Promise<{ ok: true; data: MidtransStatus } | { ok: false; error: string }> {
  try {
    const response = await fetch(`${apiBaseUrl()}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: { Accept: "application/json", Authorization: authHeader() },
      cache: "no-store",
    });
    const data = (await response.json()) as MidtransStatus;
    if (!response.ok) return { ok: false, error: "Status transaksi tidak bisa dibaca." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Tidak bisa menghubungi Midtrans." };
  }
}

export function isSettledStatus(status: MidtransStatus): boolean {
  if (status.transaction_status === "settlement") return true;
  return status.transaction_status === "capture" && (status.fraud_status === "accept" || !status.fraud_status);
}

export type MidtransNotification = {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  payment_type?: string;
  transaction_id?: string;
};

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Verifikasi signature webhook Midtrans: SHA512(order_id + status_code + gross_amount + server_key). */
export function verifyMidtransSignature(notification: MidtransNotification): boolean {
  const key = process.env.MIDTRANS_SERVER_KEY;
  if (!key) return false;
  const { order_id, status_code, gross_amount, signature_key } = notification;
  if (!order_id || !status_code || !gross_amount || !signature_key) return false;
  const expected = createHash("sha512").update(`${order_id}${status_code}${gross_amount}${key}`).digest("hex");
  return safeEqual(expected, signature_key.toLowerCase());
}

export function isNotificationSettled(notification: MidtransNotification): boolean {
  if (notification.transaction_status === "settlement") return true;
  return notification.transaction_status === "capture" && (notification.fraud_status === "accept" || !notification.fraud_status);
}
