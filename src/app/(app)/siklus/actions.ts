"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionState } from "@/components/common";
import { getActiveCycle, getProfile, requireUser } from "@/lib/data";
import { cycleWeek, todayIn, WEEKS } from "@/lib/schedule";

type RawCycle = {
  long_term_horizon: string;
  long_term_until: string | null;
  vision_review_frequency: "daily" | "weekly" | null;
  accountability_actions: string | null;
  partner_name: string | null;
  partner_email: string | null;
  vision_free_text: string | null;
  meeting_schedule: string | null;
  meeting_link: string | null;
};

type RawAnswer = { question_no: number; answer: string | null };
type RawNode = { id: string; horizon: string; area: string; text: string | null; x: number; y: number; sort_order: number };
type RawLink = { id: string; from_node_id: string; to_node_id: string; label: string | null };
type RawVision = { id: string; area: string; long_term_text: string | null; twelve_week_text: string | null; sort_order: number };
type RawGoal = {
  id: string;
  vision_id: string | null;
  title: string;
  why_important: string | null;
  what_changes: string | null;
  metric_start: number | null;
  metric_target: number | null;
  metric_unit: string | null;
  sort_order: number;
};
type RawTactic = {
  id: string;
  goal_id: string;
  title: string;
  schedule_type: string;
  weekdays: number[] | null;
  due_week: number | null;
  start_time: string | null;
  evidence_type: string;
  count_target: number | null;
  sort_order: number;
};

async function archiveCycle(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], cycleId: string, userId: string) {
  return supabase.from("cycles").update({ status: "archived" }).eq("id", cycleId).eq("user_id", userId).eq("status", "active");
}

/**
 * Laporan akhir siklus (minggu ke-13): arsipkan siklus, mulai siklus baru kosong,
 * atau salin rencana (visi, kepemilikan, target, taktik) ke draf siklus berikutnya.
 */
export async function manageCycle(_: ActionState, formData: FormData): Promise<ActionState> {
  const mode = String(formData.get("mode") ?? "");
  if (mode !== "archive" && mode !== "empty" && mode !== "copy") return { error: "Aksi siklus tidak dikenal." };

  const cycle = await getActiveCycle();
  if (!cycle) return { error: "Tidak ada siklus aktif yang bisa diarsipkan." };
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  if (cycleWeek(cycle.start_date, today) <= WEEKS) {
    return { error: `Laporan akhir baru bisa dipakai setelah 12 minggu selesai (sekarang minggu ke-${Math.max(1, cycleWeek(cycle.start_date, today))}).` };
  }

  const { supabase, userId } = await requireUser();

  if (mode === "archive" || mode === "empty") {
    const { error } = await archiveCycle(supabase, cycle.id, userId);
    if (error) return { error: "Siklus gagal diarsipkan. Coba lagi." };
    revalidatePath("/", "layout");
    redirect(mode === "empty" ? "/dashboard?langkah=visi" : "/dashboard");
  }

  // Mode salin: buat draf baru lebih dulu agar siklus lama tetap aktif bila penyalinan gagal.
  const newCycleId = randomUUID();
  const oldCycleId = cycle.id;
  const { data: oldCycle, error: oldError } = await supabase
    .from("cycles")
    .select("long_term_horizon, long_term_until, vision_review_frequency, accountability_actions, partner_name, partner_email, vision_free_text, meeting_schedule, meeting_link")
    .eq("id", oldCycleId)
    .eq("user_id", userId)
    .maybeSingle<RawCycle>();
  if (oldError || !oldCycle) return { error: "Data siklus lama tidak terbaca." };

  const { error: createError } = await supabase.from("cycles").insert({
    id: newCycleId,
    user_id: userId,
    status: "draft",
    wizard_step: 1,
    long_term_horizon: oldCycle.long_term_horizon,
    long_term_until: oldCycle.long_term_until,
    vision_review_frequency: oldCycle.vision_review_frequency,
    accountability_actions: oldCycle.accountability_actions,
    partner_name: oldCycle.partner_name,
    partner_email: oldCycle.partner_email,
    vision_free_text: oldCycle.vision_free_text,
    meeting_schedule: oldCycle.meeting_schedule,
    meeting_link: oldCycle.meeting_link,
  });
  if (createError) {
    if (createError.code === "23505") return { error: "Masih ada draf siklus lain. Buka Dashboard untuk melanjutkannya." };
    return { error: "Draf siklus baru gagal dibuat. Coba lagi." };
  }

  try {
    const [answersRes, nodesRes, linksRes, visionsRes, goalsRes, tacticsRes] = await Promise.all([
      supabase.from("ownership_answers").select("question_no, answer").eq("cycle_id", oldCycleId),
      supabase.from("vision_nodes").select("id, horizon, area, text, x, y, sort_order").eq("cycle_id", oldCycleId).order("sort_order"),
      supabase.from("vision_links").select("id, from_node_id, to_node_id, label").eq("cycle_id", oldCycleId),
      supabase.from("visions").select("id, area, long_term_text, twelve_week_text, sort_order").eq("cycle_id", oldCycleId).order("sort_order"),
      supabase
        .from("goals")
        .select("id, vision_id, title, why_important, what_changes, metric_start, metric_target, metric_unit, sort_order")
        .eq("cycle_id", oldCycleId)
        .order("sort_order"),
      supabase
        .from("tactics")
        .select("id, goal_id, title, schedule_type, weekdays, due_week, start_time, evidence_type, count_target, sort_order")
        .eq("cycle_id", oldCycleId)
        .order("sort_order"),
    ]);
    const firstError = [answersRes, nodesRes, linksRes, visionsRes, goalsRes, tacticsRes].find((r) => r.error)?.error;
    if (firstError) throw new Error(firstError.message);

    const nodeMap = new Map<string, string>();
    const newNodes = ((nodesRes.data ?? []) as RawNode[]).map((n) => {
      const id = randomUUID();
      nodeMap.set(n.id, id);
      return { id, cycle_id: newCycleId, user_id: userId, horizon: n.horizon, area: n.area, text: n.text, x: n.x, y: n.y, sort_order: n.sort_order };
    });

    const visionMap = new Map<string, string>();
    const newVisions = ((visionsRes.data ?? []) as RawVision[]).map((v) => {
      // Baris visions untuk node 12w memakai id node yang sama agar tautan tetap konsisten.
      const id = nodeMap.get(v.id) ?? randomUUID();
      visionMap.set(v.id, id);
      return {
        id,
        cycle_id: newCycleId,
        user_id: userId,
        area: v.area,
        long_term_text: v.long_term_text,
        twelve_week_text: v.twelve_week_text,
        sort_order: v.sort_order,
      };
    });

    const newLinks = ((linksRes.data ?? []) as RawLink[])
      .map((l) => {
        const from = nodeMap.get(l.from_node_id);
        const to = nodeMap.get(l.to_node_id);
        if (!from || !to) return null;
        return { id: randomUUID(), cycle_id: newCycleId, user_id: userId, from_node_id: from, to_node_id: to, label: l.label };
      })
      .filter((l): l is NonNullable<typeof l> => l !== null);

    const goalMap = new Map<string, string>();
    const newGoals = ((goalsRes.data ?? []) as RawGoal[]).map((g) => {
      const id = randomUUID();
      goalMap.set(g.id, id);
      return {
        id,
        cycle_id: newCycleId,
        user_id: userId,
        vision_id: g.vision_id ? (visionMap.get(g.vision_id) ?? null) : null,
        title: g.title,
        why_important: g.why_important,
        what_changes: g.what_changes,
        metric_start: g.metric_start,
        metric_target: g.metric_target,
        metric_current: g.metric_start,
        metric_unit: g.metric_unit,
        sort_order: g.sort_order,
      };
    });

    const newTactics = ((tacticsRes.data ?? []) as RawTactic[])
      .filter((t) => goalMap.has(t.goal_id))
      .map((t) => ({
        id: randomUUID(),
        cycle_id: newCycleId,
        user_id: userId,
        goal_id: goalMap.get(t.goal_id)!,
        title: t.title,
        schedule_type: t.schedule_type,
        weekdays: t.weekdays,
        due_week: t.due_week,
        start_time: t.start_time,
        evidence_type: t.evidence_type,
        count_target: t.count_target,
        sort_order: t.sort_order,
      }));

    const newAnswers = ((answersRes.data ?? []) as RawAnswer[]).map((a) => ({
      cycle_id: newCycleId,
      user_id: userId,
      question_no: a.question_no,
      answer: a.answer,
    }));

    const batches: [string, unknown[]][] = [
      ["vision_nodes", newNodes],
      ["visions", newVisions],
      ["vision_links", newLinks],
      ["ownership_answers", newAnswers],
      ["goals", newGoals],
      ["tactics", newTactics],
    ];
    for (const [table, rows] of batches) {
      if (!rows.length) continue;
      const { error } = await supabase.from(table).insert(rows);
      if (error) throw new Error(error.message);
    }

    const canResume = newVisions.length > 0 && newGoals.length > 0 && newTactics.length > 0;
    const { error: stepError } = await supabase
      .from("cycles")
      .update({ wizard_step: canResume ? 4 : 1 })
      .eq("id", newCycleId)
      .eq("user_id", userId);
    if (stepError) throw new Error(stepError.message);

    const { error: archiveError } = await archiveCycle(supabase, oldCycleId, userId);
    if (archiveError) throw new Error(archiveError.message);
  } catch {
    // Bersihkan draf setengah jadi; siklus lama tetap aktif dan utuh.
    await supabase.from("cycles").delete().eq("id", newCycleId).eq("user_id", userId).eq("status", "draft");
    return { error: "Rencana gagal disalin ke siklus baru. Siklus lama belum diubah; coba lagi." };
  }

  revalidatePath("/", "layout");
  redirect("/dashboard?langkah=komitmen");
}
