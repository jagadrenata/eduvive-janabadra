import "server-only";
import { createSign } from "node:crypto";

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

function parseServiceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.FIREBASE_SERVICE_ACCOUNT;
  const b64 = process.env.FIREBASE_SERVICE_ACCOUNT_BASE64;
  let text = raw;
  if (!text && b64) {
    try {
      text = Buffer.from(b64, "base64").toString("utf8");
    } catch {
      return null;
    }
  }
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as Partial<ServiceAccount>;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return {
      project_id: parsed.project_id,
      client_email: parsed.client_email,
      private_key: parsed.private_key.replace(/\\n/g, "\n"),
    };
  } catch {
    return null;
  }
}

export function isFirebaseAdminConfigured(): boolean {
  return parseServiceAccount() !== null;
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

let cachedToken: { token: string; expiresAt: number; account: string } | null = null;

async function getAccessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.account === account.client_email && cachedToken.expiresAt > Date.now() + 60_000) {
    return cachedToken.token;
  }
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = base64url(signer.sign(account.private_key));
  const assertion = `${unsigned}.${signature}`;

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });
  const data = (await response.json()) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !data.access_token) {
    throw new Error(data.error_description || "Gagal mengambil token FCM.");
  }
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
    account: account.client_email,
  };
  return data.access_token;
}

export type PushSendResult = { ok: true } | { ok: false; error: string; invalidToken?: boolean };

/** Kirim satu notifikasi FCM HTTP v1 ke satu token perangkat (web/PWA, Android, iOS, desktop). */
export async function sendFcmNotification(input: {
  token: string;
  title: string;
  body: string;
  href?: string | null;
}): Promise<PushSendResult> {
  const account = parseServiceAccount();
  if (!account) return { ok: false, error: "Firebase Admin belum dikonfigurasi." };
  try {
    const accessToken = await getAccessToken(account);
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
    const link = input.href ? (input.href.startsWith("http") ? input.href : appUrl ? `${appUrl}${input.href}` : input.href) : appUrl;
    const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        message: {
          token: input.token,
          notification: { title: input.title, body: input.body },
          data: { href: input.href ?? "/notifikasi" },
          ...(link ? { webpush: { fcm_options: { link } } } : {}),
        },
      }),
      cache: "no-store",
    });
    const data = (await response.json()) as { error?: { code?: number; message?: string; status?: string } };
    if (!response.ok) {
      const status = data.error?.status;
      const invalidToken =
        status === "UNREGISTERED" ||
        status === "NOT_FOUND" ||
        data.error?.code === 404 ||
        (status === "INVALID_ARGUMENT" && /registration token|not a valid/i.test(data.error?.message ?? ""));
      return { ok: false, error: data.error?.message || "FCM menolak pengiriman.", invalidToken };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Pengiriman push gagal." };
  }
}
