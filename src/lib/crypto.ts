import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Enkripsi tingkat kolom (PRD F13).
 * Format: v1.<iv>.<tag>.<ciphertext>, semua base64url. AES-256-GCM, IV 12 byte acak.
 * Kunci hanya ada di environment server (DATA_ENCRYPTION_KEY), tidak di Supabase.
 */
const VERSION = "v1";

function loadKey(name: string): Buffer | null {
  const raw = process.env[name];
  if (!raw) return null;
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) {
    throw new Error(`${name} harus 32 byte dalam base64 (sekarang ${key.length} byte).`);
  }
  return key;
}

function currentKey(): Buffer {
  const key = loadKey("DATA_ENCRYPTION_KEY");
  if (!key) throw new Error("DATA_ENCRYPTION_KEY belum diset.");
  return key;
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", currentKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [VERSION, iv.toString("base64url"), tag.toString("base64url"), body.toString("base64url")].join(".");
}

function tryDecrypt(payload: string, key: Buffer): string {
  const [version, iv, tag, body] = payload.split(".");
  if (version !== VERSION || !iv || !tag || body === undefined) throw new Error("Format ciphertext tidak dikenal.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

export function decrypt(payload: string): string {
  try {
    return tryDecrypt(payload, currentKey());
  } catch (error) {
    // Selama rotasi kunci, data lama masih bisa dibaca dengan kunci sebelumnya.
    const previous = loadKey("DATA_ENCRYPTION_KEY_PREVIOUS");
    if (previous) return tryDecrypt(payload, previous);
    throw error;
  }
}

/** Untuk kolom opsional: string kosong disimpan sebagai null. */
export function encryptOpt(plain: string | null | undefined): string | null {
  const value = plain?.trim();
  return value ? encrypt(value) : null;
}

export function decryptOpt(payload: string | null | undefined): string {
  return payload ? decrypt(payload) : "";
}
