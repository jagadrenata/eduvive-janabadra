"use client";

import { getBrowserClient } from "@/lib/supabase/client";
import { MAX_TACTIC_FILE_BYTES, TACTIC_FILE_MIME_TYPES, TACTIC_FILES_BUCKET } from "@/lib/completion";

export type UploadedTacticFile =
  | { ok: true; path: string; name: string; mimeType: string; sizeBytes: number }
  | { ok: false; error: string };

/** Unggah lampiran / bukti foto taktik langsung ke bucket privat di folder pengguna sendiri. */
export async function uploadTacticFile(userId: string, file: File): Promise<UploadedTacticFile> {
  if (file.size > MAX_TACTIC_FILE_BYTES) {
    return { ok: false, error: "Ukuran file maksimal 10 MB." };
  }
  if (file.size === 0) {
    return { ok: false, error: "File kosong tidak bisa diunggah." };
  }
  if (file.type && !(TACTIC_FILE_MIME_TYPES as readonly string[]).includes(file.type)) {
    return { ok: false, error: "Jenis file tidak didukung. Pakai gambar, PDF, teks, CSV, atau dokumen Office." };
  }
  const safeName = file.name.replace(/[^A-Za-z0-9._-]+/g, "_").slice(-80) || "lampiran";
  const path = `${userId}/${crypto.randomUUID()}-${safeName}`;
  try {
    const supabase = getBrowserClient();
    const { error } = await supabase.storage.from(TACTIC_FILES_BUCKET).upload(path, file, {
      contentType: file.type || undefined,
      upsert: false,
    });
    if (error) return { ok: false, error: "File gagal diunggah. Coba lagi." };
    return {
      ok: true,
      path,
      name: (file.name || safeName).slice(0, 200),
      mimeType: file.type || "",
      sizeBytes: file.size,
    };
  } catch {
    return { ok: false, error: "File gagal diunggah. Periksa koneksi lalu coba lagi." };
  }
}

export async function removeTacticFileObject(path: string): Promise<void> {
  try {
    await getBrowserClient().storage.from(TACTIC_FILES_BUCKET).remove([path]);
  } catch {
    // Pembersihan file gagal bukan masalah fatal.
  }
}
