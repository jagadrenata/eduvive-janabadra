import type { Metadata } from "next";
import Link from "next/link";
import { CloudOff, Printer } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, loadLogs, loadPlan, requirePageCycle, requireUser, type Tactic } from "@/lib/data";
import { TARGET_SCORE, remainingScheduledOccurrences } from "@/lib/schedule";
import { WEEKDAY_LABELS, horizonLabel } from "@/lib/constants";
import { completionMethodShort, usesManualEvidence } from "@/lib/completion";
import { allWeekScores } from "@/lib/progress";
import { loadUserPackage } from "@/lib/package-data";
import { baseCoinFromPool } from "@/lib/packages";
import { loadEvCoinRewardSummary } from "@/lib/wallet";
import { cycleWeek, formatDate, isActiveOn, isRecurringOn, todayIn, weekRange, WEEKS } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { PrintButton } from "./print-button";

// Membaca data dan searchParams per permintaan; halaman tetap ter-cache SW untuk dibuka offline (PRD F18, F19.5).
export const instant = false;

export const metadata: Metadata = { title: "Cetak lembar eksekusi" };

function evidenceLabel(t: Tactic) {
  if (!usesManualEvidence(t.completion_method)) return `Metode ${completionMethodShort(t.completion_method)}`;
  if (t.evidence_type === "count") return `Hitungan ${t.count_target ?? 1} kali`;
  if (t.evidence_type === "note") return "Bukti / catatan";
  return "Centang bila selesai";
}

export default async function PrintPage({ searchParams }: PageProps<"/cetak">) {
  const cycle = await requirePageCycle();
  const { supabase, userId, email } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const start = cycle.start_date ?? today;
  const currentWeek = Math.max(1, Math.min(WEEKS, cycleWeek(start, today)));

  const sp = await searchParams;
  const rawWeek = Array.isArray(sp.minggu) ? sp.minggu[0] : sp.minggu;
  const allWeeks = rawWeek === "semua";
  const parsedWeek = Number(rawWeek);
  const week = allWeeks ? currentWeek : Number.isInteger(parsedWeek) && parsedWeek >= 1 && parsedWeek <= WEEKS ? parsedWeek : currentWeek;
  const bw = (Array.isArray(sp.bw) ? sp.bw[0] : sp.bw) === "1";

  const [plan, userPackage, rewardSummary] = await Promise.all([
    loadPlan(supabase, cycle.id),
    loadUserPackage(supabase, userId),
    loadEvCoinRewardSummary(supabase, userId, cycle.id),
  ]);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const scores = allWeekScores(plan.tactics, logs, start, today);
  const remainingOccurrences = remainingScheduledOccurrences(plan.tactics, start, today, rewardSummary.rewardedKeys);
  const remainingPool = Math.max(0, userPackage.accumulatedCoin - rewardSummary.awardedCoin);
  const baseCoin = baseCoinFromPool(remainingPool, remainingOccurrences);

  const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
  const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
  const sortedTactics = [...plan.tactics].sort(
    (a, b) => (goalOrder.get(a.goal_id) ?? 0) - (goalOrder.get(b.goal_id) ?? 0) || a.sort_order - b.sort_order,
  );
  const weeks = allWeeks ? Array.from({ length: WEEKS }, (_, i) => i + 1) : [week];

  function href(next: { minggu?: number | "semua"; bw?: boolean }) {
    const params = new URLSearchParams();
    if (next.minggu === "semua") params.set("minggu", "semua");
    else if (next.minggu !== undefined) params.set("minggu", String(next.minggu));
    if (next.bw ?? bw) params.set("bw", "1");
    const qs = params.toString();
    return qs ? `/cetak?${qs}` : "/cetak";
  }

  return (
    <div className="grid gap-6">
      <div className="no-print grid gap-4">
        <PageHeader
          eyebrow="Lembar kerja fisik"
          title="Cetak lembar eksekusi"
          description={`Lembar A4 untuk ditempel di meja belajar. ${profile.full_name || email} · siklus mulai ${formatDate(start, true)}. Halaman ini tersimpan di cache offline setelah pernah dimuat.`}
        >
          <PrintButton />
        </PageHeader>

        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="pilih-cetak">
          <h2 id="pilih-cetak" className="section-title text-base">
            Pilih cakupan
          </h2>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Minggu yang dicetak">
            {Array.from({ length: WEEKS }, (_, i) => i + 1).map((w) => (
              <Button asChild key={w} size="sm" variant={!allWeeks && week === w ? "default" : "outline"} className="max-sm:h-10">
                <Link href={href({ minggu: w })} aria-current={!allWeeks && week === w ? "page" : undefined}>
                  Minggu {w}
                </Link>
              </Button>
            ))}
            <Button asChild size="sm" variant={allWeeks ? "default" : "outline"} className="max-sm:h-10">
              <Link href={href({ minggu: "semua" })} aria-current={allWeeks ? "page" : undefined}>
                12 minggu sekaligus
              </Link>
            </Button>
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button asChild size="sm" variant={bw ? "default" : "outline"} className="max-sm:h-10">
              <Link href={href({ bw: !bw })} aria-pressed={bw}>
                <Printer aria-hidden /> {bw ? "Hitam-putih aktif (hemat tinta)" : "Opsi hemat tinta (hitam-putih)"}
              </Link>
            </Button>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <CloudOff className="size-3.5" aria-hidden /> Lembar yang dipilih ikut tersimpan untuk dibuka offline. Isi manual lalu masukkan lewat halaman Hari ini (pengisian mundur).
            </p>
          </div>
        </section>
      </div>

      <div className={cn("grid gap-6", bw && "print-bw")}>
        {weeks.map((w) => {
          const range = weekRange(start, w);
          const score = scores.find((s) => s.week === w)?.score ?? null;
          const dueTactics = sortedTactics.filter(
            (t) => t.schedule_type === "due_week" && t.due_week === w && (isActiveOn(t, range.end, start) || isActiveOn(t, range.start, start)),
          );
          return (
            <article key={w} className="print-sheet" aria-label={`Lembar cetak minggu ${w}`}>
              <header className="print-head">
                <div className="grid gap-0.5">
                  <p className="print-kicker">Eduvive · Lembar eksekusi 12 Week Year</p>
                  <h2 className="text-lg font-bold">
                    Minggu {w} dari {WEEKS}
                  </h2>
                  <p>
                    {formatDate(range.start, true)} – {formatDate(range.end, true)}
                  </p>
                  <p className="print-meta">
                    Nama: {profile.full_name || email} · Siklus mulai {formatDate(start, true)} · Visi{" "}
                    {horizonLabel(cycle.long_term_horizon, cycle.long_term_until)}
                  </p>
                  <p className="print-meta">
                    Base coin per taktik selesai: {baseCoin.toLocaleString("id-ID")} EV Coin (sisa pool{" "}
                    {remainingPool.toLocaleString("id-ID")} EV Coin ÷ {remainingOccurrences} kemunculan tersisa di siklus)
                  </p>
                </div>
                <div className="print-score-box">
                  <p className="print-kicker">Skor minggu</p>
                  <p className="print-score-blank">____%</p>
                  <p className="print-meta">Target {TARGET_SCORE}%</p>
                  <p className="whitespace-nowrap">
                    <span aria-hidden>☐</span> tercapai <span aria-hidden>☐</span> belum
                  </p>
                </div>
              </header>

              {plan.visions.length ? (
                <p className="print-vision">
                  <strong>Visi 12 minggu:</strong> {plan.visions.map((v) => `${v.area}: ${v.twelve_week_text}`).join(" · ")}
                </p>
              ) : null}

              <div className="grid gap-1.5">
                {range.dates.map((date) => {
                  const dayItems = sortedTactics.filter((t) => isRecurringOn(t, date, start));
                  const weekday = WEEKDAY_LABELS.find((_, i) => i === (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) ?? "";
                  return (
                    <section key={date} className="print-day">
                      <p className="print-day-head">
                        <span>
                          {weekday}, {formatDate(date, true)}
                        </span>
                        <span className="print-meta">{dayItems.length} taktik</span>
                      </p>
                      <table className="print-table">
                        <thead>
                          <tr>
                            <th scope="col" className="print-check">
                              ✓
                            </th>
                            <th scope="col">Taktik dan target</th>
                            <th scope="col">Bukti / catatan</th>
                          </tr>
                        </thead>
                        <tbody>
                          {dayItems.length ? (
                            dayItems.map((t) => (
                              <tr key={t.id}>
                                <td className="print-check">
                                  <span aria-hidden />
                                </td>
                                <td>
                                  <strong>{t.title}</strong>
                                  <span className="print-meta">
                                    {" "}
                                    · {goalTitle.get(t.goal_id) ?? "Target"} · {evidenceLabel(t)}
                                    {baseCoin > 0 ? ` · +${baseCoin.toLocaleString("id-ID")} EV Coin` : ""}
                                  </span>
                                </td>
                                <td className="print-evidence">
                                  {t.evidence_type === "count" ? <span className="print-count">___ / {t.count_target ?? 1}</span> : null}
                                </td>
                              </tr>
                            ))
                          ) : (
                            <tr>
                              <td colSpan={3} className="print-empty">
                                Tidak ada taktik terjadwal.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </section>
                  );
                })}

                {dueTactics.length ? (
                  <section className="print-day">
                    <p className="print-day-head">
                      <span>Tenggat minggu ini (selesai kapan pun sebelum akhir minggu)</span>
                      <span className="print-meta">{dueTactics.length} taktik</span>
                    </p>
                    <table className="print-table">
                      <thead>
                        <tr>
                          <th scope="col" className="print-check">
                            ✓
                          </th>
                          <th scope="col">Taktik dan target</th>
                          <th scope="col">Tanggal selesai / bukti</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dueTactics.map((t) => (
                          <tr key={t.id}>
                            <td className="print-check">
                              <span aria-hidden />
                            </td>
                            <td>
                              <strong>{t.title}</strong>
                              <span className="print-meta">
                                {" "}
                                · {goalTitle.get(t.goal_id) ?? "Target"} · {evidenceLabel(t)}
                                {baseCoin > 0 ? ` · +${baseCoin.toLocaleString("id-ID")} EV Coin` : ""}
                              </span>
                            </td>
                            <td className="print-evidence">
                              {t.evidence_type === "count" ? <span className="print-count">___ / {t.count_target ?? 1}</span> : null}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ) : null}
              </div>

              <footer className="print-foot">
                <div className="print-score-line">
                  <span>
                    Rencana: <strong>____</strong> item
                  </span>
                  <span>
                    Selesai: <strong>____</strong> item
                  </span>
                  <span>
                    Skor: <strong>____</strong>%
                  </span>
                </div>
                <div className="print-notes">
                  <p className="print-kicker">Catatan evaluasi mingguan</p>
                  <span className="print-line" />
                  <span className="print-line" />
                </div>
                {score !== null ? <p className="print-meta">Tercatat di aplikasi: {score}%</p> : null}
              </footer>
            </article>
          );
        })}
      </div>
    </div>
  );
}
