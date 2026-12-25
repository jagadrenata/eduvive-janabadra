import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo, ScoreBadge } from "@/components/common";
import { WeekChart } from "@/components/week-chart";
import { decryptOpt } from "@/lib/crypto";
import { average, allWeekScores } from "@/lib/progress";
import { cycleWeek, formatDate, todayIn, WEEKS, type EvidenceType, type ScheduleType, type TacticRule } from "@/lib/schedule";
import { createAdminClient } from "@/lib/supabase/server";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = {
  title: "Laporan mingguan",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

/**
 * Laporan baca-saja untuk partner akuntabilitas (PRD F9.4).
 * Dibaca di server dengan service role, hanya berisi skor dan refleksi PPM.
 * Visi, jawaban kepemilikan, judul target/taktik, dan catatan harian TIDAK pernah dimuat.
 */
export default async function PartnerReport({ params }: PageProps<"/laporan/[token]">) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) notFound();

  const db = createAdminClient();
  const { data: link } = await db.from("share_links").select("cycle_id, user_id").eq("token", token).is("revoked_at", null).maybeSingle();
  if (!link) notFound();

  const [{ data: cycle }, { data: profile }, { data: tactics }, { data: reviews }] = await Promise.all([
    db.from("cycles").select("start_date, status").eq("id", link.cycle_id).maybeSingle(),
    db.from("profiles").select("full_name, timezone").eq("id", link.user_id).maybeSingle(),
    db
      .from("tactics")
      .select("id, schedule_type, weekdays, due_week, evidence_type, count_target, active_from, active_until")
      .eq("cycle_id", link.cycle_id),
    db
      .from("weekly_reviews")
      .select("week_no, intentions, successful_techniques, encouragement, submitted_at")
      .eq("cycle_id", link.cycle_id)
      .not("submitted_at", "is", null)
      .order("week_no", { ascending: false }),
  ]);
  if (!cycle?.start_date || cycle.status === "draft") notFound();

  const rules: TacticRule[] = (tactics ?? []).map((t) => ({
    ...t,
    schedule_type: t.schedule_type as ScheduleType,
    evidence_type: t.evidence_type as EvidenceType,
  }));
  const { data: logs } = rules.length
    ? await db.from("tactic_logs").select("tactic_id, log_date, done, count").in("tactic_id", rules.map((t) => t.id))
    : { data: [] };

  const today = todayIn(profile?.timezone ?? "Asia/Jakarta");
  const current = Math.min(cycleWeek(cycle.start_date, today), WEEKS + 1);
  const scores = allWeekScores(rules, logs ?? [], cycle.start_date, today);
  const name = profile?.full_name || "Pengguna Eduvive";

  return (
    <div className="mx-auto grid w-full max-w-3xl gap-7 px-4 py-8 sm:gap-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Logo />
        <p className="rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground">Laporan baca-saja untuk partner</p>
      </header>

      <section className="grid gap-1.5">
        <p className="text-[11px] font-semibold tracking-[0.12em] text-primary uppercase">Laporan akuntabilitas</p>
        <h1 className="display-title text-2xl text-balance sm:text-3xl">Laporan 12 minggu {name}</h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          Mulai {formatDate(cycle.start_date, true)} ·{" "}
          {current > WEEKS ? "12 minggu selesai" : current < 1 ? "belum dimulai" : `sekarang minggu ${current} dari ${WEEKS}`}
        </p>
      </section>

      <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby="skor">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="skor" className="section-title text-lg">
            Skor eksekusi
          </h2>
          <p className="text-sm">
            Rata-rata: <ScoreBadge score={average(scores)} />
          </p>
        </div>
        <WeekChart scores={scores} currentWeek={current} titleId="report-week-chart" />
      </section>

      <section className="grid gap-4" aria-labelledby="refleksi">
        <h2 id="refleksi" className="section-title text-lg">
          Refleksi mingguan
        </h2>
        {reviews?.length ? (
          reviews.map((r) => (
            <article key={r.week_no} className="surface grid gap-3 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Minggu {r.week_no}</h3>
                {r.week_no <= WEEKS ? <ScoreBadge score={scores[r.week_no - 1]?.score ?? null} /> : null}
              </div>
              <dl className="grid gap-3 text-sm">
                {[
                  ["Niat minggu depan", r.intentions],
                  ["Teknik yang berhasil", r.successful_techniques],
                  ["Penyemangat", r.encouragement],
                ].map(([label, value]) => {
                  const text = decryptOpt(value);
                  return text ? (
                    <div key={label} className="grid gap-0.5">
                      <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">{label}</dt>
                      <dd className="whitespace-pre-line leading-relaxed">{text}</dd>
                    </div>
                  ) : null;
                })}
              </dl>
            </article>
          ))
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada refleksi mingguan yang dikirim.</p>
        )}
      </section>

      <footer className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
        Visi dan catatan pribadi tidak ditampilkan. Pemilik laporan bisa mencabut tautan ini kapan saja.
      </footer>
    </div>
  );
}
