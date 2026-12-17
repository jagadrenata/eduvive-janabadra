"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getProfile, requireActiveCycle, requireUser } from "@/lib/data";
import { todayIn } from "@/lib/schedule";

/** Heartbeat pagi untuk kotak hijau (PRD F16.1). Dihitung di server (SQL security definer). */
export async function heartbeatCheckin(): Promise<{ ok: boolean; seconds?: number }> {
  try {
    const { supabase } = await requireUser();
    const profile = await getProfile();
    const today = todayIn(profile.timezone);
    const { data, error } = await supabase.rpc("heartbeat_checkin", { p_date: today });
    if (error) return { ok: false };
    return { ok: true, seconds: Number(data) || 0 };
  } catch {
    return { ok: false };
  }
}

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
