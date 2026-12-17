"use server";

import { revalidatePath } from "next/cache";
import { encryptOpt } from "@/lib/crypto";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { cycleWeek, todayIn, WEEKS, weekScore } from "@/lib/schedule";
import type { ActionState } from "@/components/common";

export async function saveReview(_: ActionState, formData: FormData): Promise<ActionState> {
  const week = Number(formData.get("week"));
  const cycle = await requireActiveCycle();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const current = cycleWeek(cycle.start_date, today);
  if (!Number.isInteger(week) || week < 1 || week > WEEKS + 1 || week > current) return { error: "Minggu ini belum bisa direfleksikan." };

  const field = (name: string) => String(formData.get(name) ?? "").slice(0, 4000);
  const intentions = field("intentions");
  if (!intentions.trim()) return { error: "Tulis minimal satu niat untuk minggu depan." };

  const { supabase } = await requireUser();
  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const score = week <= WEEKS ? weekScore(plan.tactics, logs, cycle.start_date, week, week === current ? today : undefined) : null;

  const { error } = await supabase.from("weekly_reviews").upsert({
    cycle_id: cycle.id,
    week_no: week,
    planned: score?.planned ?? null,
    completed: score?.completed ?? null,
    score: score?.score ?? null,
    intentions: encryptOpt(intentions),
    successful_techniques: encryptOpt(field("successful_techniques")),
    encouragement: encryptOpt(field("encouragement")),
    submitted_at: new Date().toISOString(),
  });
  if (error) return { error: "Refleksi gagal disimpan. Coba lagi." };
  revalidatePath("/dashboard");
  revalidatePath("/skor");
  return { ok: true, message: "Refleksi tersimpan. Skor minggu ini dibekukan pada saat ini." };
}
