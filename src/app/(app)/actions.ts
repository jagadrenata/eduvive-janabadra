"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getActiveCycle, requireActiveCycle, requireUser } from "@/lib/data";

export type DailyCheckinResult = { ok: true; level: number; date: string; already: boolean } | { ok: false; error: string };

/**
 * Tombol OK modal harian mengisi kotak hijau hari ini.
 * Tingkat warna ditentukan server menurut jam lokal saat ditekan (02.00–09.00, 09.00–12.00, 12.00–02.00).
 */
export async function submitDailyCheckin(): Promise<DailyCheckinResult> {
  try {
    const cycle = await getActiveCycle();
    if (!cycle) return { ok: false, error: "Siklus belum aktif. Selesaikan onboarding dan tentukan tanggal mulai terlebih dahulu." };
    const { supabase } = await requireUser();
    const { data, error } = await supabase.rpc("daily_checkin");
    if (error) {
      return { ok: false, error: "Kotak hijau gagal diisi. Coba lagi sebentar lagi." };
    }
    const result = (data ?? null) as { date?: string; level?: number; already?: boolean } | null;
    revalidatePath("/dashboard");
    revalidatePath("/", "layout");
    return {
      ok: true,
      level: Math.min(3, Math.max(0, Number(result?.level) || 0)),
      date: result?.date ?? "",
      already: Boolean(result?.already),
    };
  } catch {
    return { ok: false, error: "Kotak hijau gagal diisi. Coba lagi sebentar lagi." };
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
  const { data: updated, error } = await supabase
    .from("goals")
    .update({ metric_current: value })
    .eq("id", goalId)
    .eq("cycle_id", cycle.id)
    .select("id")
    .maybeSingle();
  if (error || !updated) return { ok: false, error: "Gagal menyimpan nilai target." };
  revalidatePath("/dashboard");
  revalidatePath("/siklus");
  return { ok: true };
}
