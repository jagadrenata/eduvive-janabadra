import type { Metadata } from "next";
import { requireUser } from "@/lib/data";

export const metadata: Metadata = { title: "Admin" };

type Stats = {
  total_users: number;
  verified_users: number;
  active_cycles: number;
  committed_users: number;
  active_today: number;
  avg_score: number | null;
  score_good: number;
  score_mid: number;
  score_low: number;
  reviews_submitted: number;
};

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: string }) {
  return (
    <div className="grid gap-1 rounded-xl border bg-card p-4">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-2xl font-semibold tabular">{value}</p>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "–");

export default async function AdminOverview() {
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("admin_stats");
  if (error || !data) return <p role="alert" className="text-sm text-destructive">Statistik gagal dimuat.</p>;
  const s = data as Stats;
  const reviewsTotal = s.score_good + s.score_mid + s.score_low;
  const rows = [
    { label: "≥ 85% (sesuai target)", value: s.score_good, className: "bg-success" },
    { label: "70–84% (hampir)", value: s.score_mid, className: "bg-warning" },
    { label: "< 70% (perlu perbaikan)", value: s.score_low, className: "bg-destructive" },
  ];

  return (
    <div className="grid gap-6">
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3" aria-label="Statistik">
        <Stat label="Total pengguna" value={s.total_users} hint={`${s.verified_users} terverifikasi`} />
        <Stat label="Wizard selesai" value={pct(s.committed_users, s.verified_users)} hint={`${s.committed_users} pengguna menandatangani komitmen`} />
        <Stat label="Siklus aktif" value={s.active_cycles} />
        <Stat label="Aktif 24 jam terakhir" value={s.active_today} hint="Mengisi checklist" />
        <Stat label="Rata-rata skor eksekusi" value={s.avg_score !== null ? `${s.avg_score}%` : "–"} hint="Dari refleksi mingguan" />
        <Stat label="Refleksi terkirim" value={s.reviews_submitted} />
      </section>

      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="distribusi">
        <h2 id="distribusi" className="font-semibold">
          Distribusi skor mingguan
        </h2>
        {reviewsTotal ? (
          <ul className="grid gap-3">
            {rows.map((r) => (
              <li key={r.label} className="grid gap-1">
                <div className="flex justify-between text-sm">
                  <span>{r.label}</span>
                  <span className="tabular text-muted-foreground">
                    {r.value} minggu · {pct(r.value, reviewsTotal)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted">
                  <div className={`h-2 rounded-full ${r.className}`} style={{ width: pct(r.value, reviewsTotal) }} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Belum ada refleksi mingguan.</p>
        )}
      </section>
    </div>
  );
}
