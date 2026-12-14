import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { AddGoalForm } from "../add-forms";

// Membaca searchParams per permintaan.
export const instant = false;

export const metadata: Metadata = { title: "Tambah target" };

export default async function AddGoalPage({ searchParams }: PageProps<"/rencana/tambah/target">) {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const [plan, { visi }] = await Promise.all([loadPlan(supabase, cycle.id), searchParams]);

  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader title="Tambah target" description="Target 12 minggu yang terukur. Langkah berikutnya: taktik pertamanya." />
      {plan.visions.length ? (
        <AddGoalForm visions={plan.visions.map((v) => ({ id: v.id, area: v.area }))} defaultVision={typeof visi === "string" ? visi : undefined} />
      ) : (
        <EmptyState
          text="Target harus mendukung satu visi. Tambahkan visi dulu."
          action={
            <Button asChild>
              <Link href="/rencana/tambah/visi">Tambah visi</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
