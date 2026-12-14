import type { Metadata } from "next";
import { PageHeader } from "@/components/common";
import { loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { horizonLabel } from "@/lib/constants";
import { AddVisionForm } from "../add-forms";

export const metadata: Metadata = { title: "Tambah visi" };

export default async function AddVisionPage() {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);

  return (
    <div className="grid max-w-2xl gap-6">
      <PageHeader title="Tambah visi" description="Area hidup baru untuk siklus ini. Setelah itu, buat target yang mendukungnya." />
      <AddVisionForm usedAreas={plan.visions.map((v) => v.area)} horizonWords={horizonLabel(cycle.long_term_horizon, cycle.long_term_until).toLowerCase()} />
    </div>
  );
}
