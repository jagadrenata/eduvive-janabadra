/** Aturan unggah bukti pembayaran QRIS (aman untuk klien dan server). */

export const PAYMENT_PROOF_BUCKET = "payment-proofs";
export const MAX_PAYMENT_PROOF_BYTES = 5 * 1024 * 1024;
export const PAYMENT_PROOF_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

/** Ganti lewat NEXT_PUBLIC_QRIS_IMAGE_URL atau timpa public/qris-static.svg. */
export const QRIS_IMAGE_URL = process.env.NEXT_PUBLIC_QRIS_IMAGE_URL?.trim() || "/qris-static.svg";

export function validatePaymentProof(file: { size: number; type: string }): string | null {
  if (file.size <= 0) return "Pilih file bukti pembayaran terlebih dahulu.";
  if (file.size > MAX_PAYMENT_PROOF_BYTES) return "Ukuran bukti pembayaran maksimal 5 MB.";
  if (!PAYMENT_PROOF_TYPES.includes(file.type as (typeof PAYMENT_PROOF_TYPES)[number])) {
    return "Format bukti harus PNG, JPG, atau WebP.";
  }
  return null;
}
