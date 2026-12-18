"use client";

import { getBrowserClient } from "@/lib/supabase/client";
import { MAX_TICKET_FILE_BYTES, TICKET_FILE_TYPES } from "@/lib/tickets";

export type UploadedAttachment = { ok: true; path: string; name: string } | { ok: false; error: string };

/** Unggah lampiran tiket langsung ke bucket privat di folder pengguna sendiri. */
export async function uploadTicketAttachment(userId: string, file: File): Promise<UploadedAttachment> {
  if (file.size > MAX_TICKET_FILE_BYTES) {
    return { ok: false, error: "Ukuran lampiran maksimal 5 MB." };
  }
  if (file.type && !TICKET_FILE_TYPES.includes(file.type)) {
    return { ok: false, error: "Jenis file tidak didukung. Pakai PDF, gambar, teks, Word, atau ZIP." };
  }
  const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "lampiran";
  const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
  const supabase = getBrowserClient();
  const { error } = await supabase.storage.from("ticket-attachments").upload(path, file, {
    contentType: file.type || undefined,
    upsert: false,
  });
  if (error) return { ok: false, error: "Lampiran gagal diunggah. Coba lagi." };
  return { ok: true, path, name: file.name.slice(0, 200) };
}

export async function removeTicketAttachment(path: string): Promise<void> {
  try {
    await getBrowserClient().storage.from("ticket-attachments").remove([path]);
  } catch {
    // Pembersihan lampiran gagal bukan masalah fatal.
  }
}
