"use client";

import { getBrowserClient } from "@/lib/supabase/client";
import { PAYMENT_PROOF_BUCKET, validatePaymentProof } from "@/lib/payment-proof";

export type UploadedPaymentProof = { ok: true; path: string; name: string } | { ok: false; error: string };

/** Unggah bukti pembayaran QRIS langsung ke bucket privat di folder pengguna sendiri. */
export async function uploadPaymentProof(userId: string, file: File): Promise<UploadedPaymentProof> {
  const invalid = validatePaymentProof(file);
  if (invalid) return { ok: false, error: invalid };

  const extension = file.name.split(".").pop()?.replace(/[^A-Za-z0-9]/g, "").slice(0, 8) || "img";
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const supabase = getBrowserClient();
  const { error } = await supabase.storage.from(PAYMENT_PROOF_BUCKET).upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) return { ok: false, error: "Bukti pembayaran gagal diunggah. Coba lagi." };
  return { ok: true, path, name: file.name.slice(0, 200) || "bukti-pembayaran" };
}

export async function removePaymentProof(path: string): Promise<void> {
  try {
    await getBrowserClient().storage.from(PAYMENT_PROOF_BUCKET).remove([path]);
  } catch {
    // Pembersihan bukti gagal bukan masalah fatal.
  }
}
