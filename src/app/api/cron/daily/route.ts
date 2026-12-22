import { todayIn } from "@/lib/schedule";
import { createServiceClient } from "@/lib/supabase/server";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Job harian (Authorization: Bearer CRON_SECRET):
 * - rekonsiliasi EV Coin untuk taktik selesai yang terlewat (idempoten per taktik),
 * - pengingat cerdas untuk pengguna paket Senior,
 * - catatan tanggal run.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET belum diset." }, { status: 500 });
  if (!authorized(request)) return Response.json({ ok: false, error: "Tidak berwenang." }, { status: 401 });
  const dateParam = new URL(request.url).searchParams.get("date");
  const runDate = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIn("Asia/Jakarta");
  const service = createServiceClient();

  const { data: coinData, error: coinError } = await service.rpc("run_evcoin_distribution", { p_run_date: runDate });
  if (coinError) {
    const missing = coinError.code === "42883" || coinError.code === "42P01" || coinError.code === "PGRST205";
    if (missing) return Response.json({ ok: true, skipped: true, reason: "Migrasi EV Coin belum dijalankan." });
    return Response.json({ ok: false, error: coinError.message || "Distribusi EV Coin gagal." }, { status: 500 });
  }

  const { data: aiData, error: aiError } = await service.rpc("run_ai_reminders", { p_date: runDate });
  if (aiError) {
    const missing = aiError.code === "42883" || aiError.code === "42P01" || aiError.code === "PGRST205";
    if (missing) return Response.json({ ok: true, skipped: true, reason: "Migrasi pengingat AI belum dijalankan.", coin: coinData });
    return Response.json({ ok: false, error: aiError.message || "Pengingat AI gagal.", coin: coinData }, { status: 500 });
  }

  return Response.json({ ok: true, date: runDate, coin: coinData, ai: aiData });
}

export async function POST(request: Request) {
  return GET(request);
}
