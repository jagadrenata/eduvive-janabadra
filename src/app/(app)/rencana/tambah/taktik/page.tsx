import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, FormMessage, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { cycleWeek, todayIn, WEEKS } from "@/lib/schedule";
import { AddTacticForm } from "../add-forms";

// Membaca searchParams per permintaan.
export const instant = false;

export const metadata: Metadata = { title: "Tambah taktik" };

export default async function AddTacticPage({ searchParams }: PageProps<"/rencana/tambah/taktik">) {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const [plan, profile, params] = await Promise.all([loadPlan(supabase, cycle.id), getProfile(), searchParams]);
  const week = cycleWeek(cycle.start_date, todayIn(profile.timezone));
  const target = typeof params.target === "string" ? params.target : undefined;

  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader title="Tambah taktik" description="Tindakan harian atau mingguan yang membuat targetmu tercapai." />
      {params.baru === "1" ? <FormMessage state={{ message: "Target tersimpan. Sekarang tambahkan taktik pertamanya." }} /> : null}
      {week > WEEKS ? (
        <EmptyState text="Siklus 12 minggu sudah selesai. Taktik baru masuk ke siklus berikutnya." />
      ) : plan.goals.length ? (
        <AddTacticForm goals={plan.goals.map((g) => ({ id: g.id, title: g.title }))} defaultGoal={target} firstWeek={Math.max(1, week)} startsToday={week >= 1} />
      ) : (
        <EmptyState
          text="Taktik harus melayani satu target. Tambahkan target dulu."
          action={
            <Button asChild>
              <Link href="/rencana/tambah/target">Tambah target</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
