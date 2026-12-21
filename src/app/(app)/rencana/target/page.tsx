import type { Metadata } from "next";
import Link from "next/link";
import { Eye, Info, Printer, ShieldAlert, Ticket } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { isPlanLocked, stakeWeeklyAmount } from "@/lib/commitment";
import { getProfile, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { addDays, cycleWeek, formatDate, nextWeekStart, todayIn, weekRange, weeklyLoad } from "@/lib/schedule";
import { PlanManager } from "./plan-manager";

export const metadata: Metadata = { title: "Target dan taktik" };

export default async function PlanTargetsPage() {
  const cycle = await requirePageCycle();
  const { supabase } = await requireUser();
  const [plan, profile] = await Promise.all([loadPlan(supabase, cycle.id), getProfile()]);
  const today = todayIn(profile.timezone);
  const start = cycle.start_date;
  const week = start ? cycleWeek(start, today) : 0;
  const locked = isPlanLocked(start, today);
  const nextWeek = start ? nextWeekStart(start, today) : addDays(today, 7);
  const nextWeekEnd = addDays(nextWeek, 6);
  const nextWeekRange = start ? weekRange(start, Math.min(12, Math.max(1, week + 1))) : null;
  const isPreview = cycle.status !== "active";

  const nextWeekTactics = plan.tactics.filter((t) => {
    if (t.active_from && t.active_from > (nextWeekRange?.end ?? nextWeekEnd)) return false;
    if (t.active_until && t.active_until < (nextWeekRange?.start ?? nextWeek)) return false;
    return true;
  });
  const nextWeekLoad = weeklyLoad(nextWeekTactics);

  const { data: stake } = await supabase
    .from("stakes")
    .select("amount, status")
    .eq("cycle_id", cycle.id)
    .eq("status", "paid")
    .maybeSingle<{ amount: number; status: string }>();

  const targetWeek = Math.min(12, Math.max(1, week >= 1 ? week + 1 : 1));
  const weeklyStake = stake ? stakeWeeklyAmount(Number(stake.amount), targetWeek) : 0;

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
              <Link href="/tiket?baru=1">
                <Ticket aria-hidden /> Kirim tiket perubahan
              </Link>
            </Button>
          ) : null}
        </div>
      </PageHeader>

      {locked ? (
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
          <span>Mode pratinjau: rencana bisa dilihat sebelum taruhan aktif. Target dan taktik mengikuti langkah onboarding di Dashboard.</span>
        </p>
      ) : null}

      <PlanManager
        visions={plan.visions}
        goals={plan.goals}
        tactics={plan.tactics}
        today={today}
        nextWeekStart={nextWeek}
        weeklyStake={weeklyStake}
        nextWeekLoad={nextWeekLoad}
        locked={locked}
      />
    </div>
  );
}
