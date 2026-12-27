import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Info, Printer, ShieldAlert, Ticket } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { isPlanEditGrantActive, isPlanEditable, isPlanLocked } from "@/lib/commitment";
import { loadSubtasksByTactic } from "@/lib/completion-data";
import { getProfile, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import { loadAcceptedPartners } from "@/lib/partners";
import { serializePlanText } from "@/lib/plan-text";
import { baseCoinFromPool } from "@/lib/packages";
import { addDays, cycleWeek, formatDate, nextWeekStart, remainingScheduledOccurrences, todayIn, weekRange, weeklyLoad } from "@/lib/schedule";
import { loadEvCoinRewardSummary } from "@/lib/wallet";
import { PlanManager } from "./plan-manager";

export const metadata: Metadata = { title: "Target dan taktik" };

export default async function PlanTargetsPage() {
  const cycle = await requirePageCycle();
  const { supabase, userId } = await requireUser();
  const [plan, profile, userPackage, rewardSummary] = await Promise.all([
    loadPlan(supabase, cycle.id),
    getProfile(),
    loadUserPackage(supabase, userId),
    loadEvCoinRewardSummary(supabase, userId, cycle.id),
  ]);
  const tacticIds = plan.tactics.map((tactic) => tactic.id);
  const [subtasksByTactic, partners] = await Promise.all([
    loadSubtasksByTactic(supabase, tacticIds),
    loadAcceptedPartners(supabase),
  ]);
  const partnerNames = Object.fromEntries(partners.map((partner) => [partner.id, partner.name]));
  const initialPlanText = serializePlanText({
    visions: plan.visions,
    goals: plan.goals,
    tactics: plan.tactics.map((tactic) => ({
      ...tactic,
      subtasks: (subtasksByTactic[tactic.id] ?? []).map((title) => ({ title })),
    })),
    partnerNames,
  });
  const today = todayIn(profile.timezone);
  const start = cycle.start_date;
  const week = start ? cycleWeek(start, today) : 0;
  const locked = !isPlanEditable(start, today, cycle.plan_edit_until);
  const grantActive = !locked && isPlanLocked(start, today) && isPlanEditGrantActive(cycle.plan_edit_until);
  const nextWeek = start ? nextWeekStart(start, today) : addDays(today, 7);
  const nextWeekEnd = addDays(nextWeek, 6);
  const nextWeekRange = start ? weekRange(start, Math.min(12, Math.max(1, week + 1))) : null;
  const isPreview = cycle.status !== "active";
  const textModeAllowed = !locked && (!start || today < start);
  const textModeReason = locked
    ? "Mode teks tidak tersedia karena rencana sudah dikunci. Gunakan mode daftar atau kirim tiket perubahan."
    : "Mode teks hanya bisa dipakai sebelum siklus dimulai agar riwayat tidak tertimpa.";

  const nextWeekTactics = plan.tactics.filter((t) => {
    if (t.active_from && t.active_from > (nextWeekRange?.end ?? nextWeekEnd)) return false;
    if (t.active_until && t.active_until < (nextWeekRange?.start ?? nextWeek)) return false;
    return true;
  });
  const nextWeekLoad = weeklyLoad(nextWeekTactics);
  const remainingOccurrences = remainingScheduledOccurrences(plan.tactics, start ?? today, rewardSummary.awardedOccurrences);
  const remainingPool = Math.max(0, userPackage.accumulatedCoin - rewardSummary.awardedCoin);
  const baseCoin = baseCoinFromPool(remainingPool, remainingOccurrences);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Rencana 12 minggu"
        title="Target dan taktik"
        description={`${start ? `Mulai ${formatDate(start, true)}` : "Tanggal mulai belum dipilih"} · ${plan.goals.length} target · ${nextWeekTactics.length} taktik · ${nextWeekLoad} item terjadwal per minggu${isPreview ? " · mode pratinjau" : ""}`}
      >
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/rencana/visi">
              <Eye aria-hidden /> Visi & peta
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/cetak">
              <Printer aria-hidden /> Cetak lembar A4
            </Link>
          </Button>
          {locked ? (
            <Button asChild variant="outline">
              <Link href={plan.goals[0] ? `/tiket?baru=1&terkait=target:${plan.goals[0].id}` : "/tiket?baru=1"}>
                <Ticket aria-hidden /> Kirim tiket perubahan
              </Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {grantActive ? (
        <p className="flex items-start gap-2 rounded-2xl border border-success/40 bg-success/10 p-3.5 text-sm leading-relaxed">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span>
            Admin menyetujui permintaan perubahanmu. Target dan taktik bisa diedit sementara sampai{" "}
            {cycle.plan_edit_until ? new Date(cycle.plan_edit_until).toLocaleString("id-ID", { timeZone: profile.timezone, dateStyle: "medium", timeStyle: "short" }) : "batas waktu"}. Base coin
            dihitung ulang otomatis setiap kali jumlah taktik berubah.
          </span>
        </p>
      ) : locked ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Siklus sudah dimulai, jadi target dan taktik dikunci agar rencana tetap fokus dan tidak berubah di tengah jalan. Jika ada perubahan
            mendesak, kirim tiket dengan alasan yang kuat; admin akan meninjau permintaanmu.
          </span>
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Kamu dapat membuat, mengedit, dan menghapus target maupun taktik di halaman ini sebelum siklus dimulai. Perubahan taktik diterapkan
            mulai minggu berikutnya dan nilai per taktik dihitung ulang sesuai alokasi terbaru.
          </span>
        </p>
      )}

      {isPreview ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>Mode pratinjau: rencana bisa dilihat sebelum siklus dimulai. Target dan taktik mengikuti langkah onboarding di Dashboard.</span>
        </p>
      ) : null}

      <PlanManager
        visions={plan.visions}
        goals={plan.goals}
        tactics={plan.tactics}
        today={today}
        nextWeekStart={nextWeek}
        baseCoin={baseCoin}
        accumulatedCoin={userPackage.accumulatedCoin}
        packageName={userPackage.name}
        remainingOccurrences={remainingOccurrences}
        remainingPool={remainingPool}
        nextWeekLoad={nextWeekLoad}
        locked={locked}
        subtasksByTactic={subtasksByTactic}
        partners={partners.map((partner) => ({ id: partner.id, name: partner.name }))}
        initialPlanText={initialPlanText}
        textModeAllowed={textModeAllowed}
        textModeReason={textModeReason}
      />
    </div>
  );
}
