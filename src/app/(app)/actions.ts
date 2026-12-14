"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireActiveCycle, requireUser } from "@/lib/data";

/** Catat setiap kali visi dibuka (menjawab "seberapa sering melihat visi"). */
export async function logVisionView() {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  await supabase.from("vision_views").insert({ cycle_id: cycle.id });
  revalidatePath("/dashboard");
}

export async function updateMetric(goalId: string, value: number | null): Promise<{ ok: boolean; error?: string }> {
  if (!z.uuid().safeParse(goalId).success || (value !== null && !Number.isFinite(value))) return { ok: false, error: "Nilai tidak valid." };
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const { error } = await supabase.from("goals").update({ metric_current: value }).eq("id", goalId).eq("cycle_id", cycle.id);
  if (error) return { ok: false, error: "Gagal menyimpan nilai." };
  revalidatePath("/dashboard");
  return { ok: true };
}
