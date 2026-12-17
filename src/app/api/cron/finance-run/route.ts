import { todayIn } from "@/lib/schedule";
import { createAdminClient } from "@/lib/supabase/server";

function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

/**
 * Job mingguan finance_run (PRD F15.5): dipanggil Vercel Cron tiap Minggu
 * dengan Authorization: Bearer CRON_SECRET. Idempoten per tanggal run.
 */
export async function GET(request: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ ok: false, error: "CRON_SECRET belum diset." }, { status: 500 });
  if (!authorized(request)) return Response.json({ ok: false, error: "Tidak berwenang." }, { status: 401 });
  const dateParam = new URL(request.url).searchParams.get("date");
  const runDate = dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : todayIn("Asia/Jakarta");
  const admin = createAdminClient();
  const { data, error } = await admin.rpc("run_finance", { p_run_date: runDate });
  if (error) return Response.json({ ok: false, error: error.message || "finance_run gagal." }, { status: 500 });
  return Response.json({ ok: true, run: data });
}

export async function POST(request: Request) {
  return GET(request);
}
