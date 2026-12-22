import { isFirebaseAdminConfigured, sendFcmNotification } from "@/lib/firebase-admin";
import { createServiceClient } from "@/lib/supabase/server";

type PushJob = {
  id: number;
  user_id: string;
  title: string;
  body: string;
  href: string | null;
  attempts: number;
};

type PushToken = { token: string };

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Kirim antrean push_jobs lewat Firebase Cloud Messaging HTTP v1.
 * Dipanggil cron (Authorization: Bearer CRON_SECRET). Token yang sudah tidak valid dibersihkan.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET belum diset." }, { status: 500 });
  if (!authorized(request)) return Response.json({ ok: false, error: "Tidak berwenang." }, { status: 401 });
  if (!isFirebaseAdminConfigured()) {
    return Response.json({ ok: false, error: "FIREBASE_SERVICE_ACCOUNT_JSON/BASE64 belum diset." }, { status: 500 });
  }

  const service = createServiceClient();
  const { data: jobs, error } = await service
    .from("push_jobs")
    .select("id, user_id, title, body, href, attempts")
    .is("sent_at", null)
    .order("created_at", { ascending: true })
    .limit(50);
  if (error) {
    const missing = error.code === "42P01" || error.code === "PGRST205";
    return Response.json({ ok: missing, skipped: missing, error: missing ? undefined : "Antrean push gagal dibaca." }, { status: missing ? 200 : 500 });
  }

  let sent = 0;
  let failed = 0;
  const list = (jobs ?? []) as PushJob[];
  for (const job of list) {
    const { data: tokenRows, error: tokenError } = await service
      .from("push_tokens")
      .select("token")
      .eq("user_id", job.user_id)
      .order("updated_at", { ascending: false })
      .limit(20);
    if (tokenError) {
      failed += 1;
      const attempts = job.attempts + 1;
      await service
        .from("push_jobs")
        .update({
          attempts,
          last_error: "Token perangkat gagal dibaca.",
          ...(attempts >= 3 ? { sent_at: new Date().toISOString() } : {}),
        })
        .eq("id", job.id);
      continue;
    }
    const tokens = (tokenRows ?? []) as PushToken[];
    if (!tokens.length) {
      await service
        .from("push_jobs")
        .update({ sent_at: new Date().toISOString(), last_error: "Pengguna belum mendaftarkan token notifikasi." })
        .eq("id", job.id);
      continue;
    }

    let success = 0;
    const errors: string[] = [];
    for (const { token } of tokens) {
      const result = await sendFcmNotification({ token, title: job.title, body: job.body, href: job.href });
      if (result.ok) {
        success += 1;
      } else {
        errors.push(result.error);
        if (result.invalidToken) {
          await service.from("push_tokens").delete().eq("token", token);
        }
      }
    }

    if (success > 0) {
      sent += 1;
      await service.from("push_jobs").update({ sent_at: new Date().toISOString(), last_error: null }).eq("id", job.id);
    } else {
      failed += 1;
      const attempts = job.attempts + 1;
      await service
        .from("push_jobs")
        .update({
          attempts,
          last_error: errors[0]?.slice(0, 500) || "Push gagal dikirim.",
          ...(attempts >= 3 ? { sent_at: new Date().toISOString() } : {}),
        })
        .eq("id", job.id);
    }
  }

  // Retensi: antrean yang sudah selesai dibersihkan setelah 30 hari agar tabel tidak membengkak.
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
  await service.from("push_jobs").delete().not("sent_at", "is", null).lt("sent_at", cutoff);

  return Response.json({ ok: true, processed: list.length, sent, failed });
}

export async function POST(request: Request) {
  return GET(request);
}
