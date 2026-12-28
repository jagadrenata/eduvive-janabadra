import "server-only";
import { encrypt, encryptOpt } from "@/lib/crypto";
import { clearCycleSubtasks, insertSubtaskRows } from "@/lib/completion-server";
import type { Supabase } from "@/lib/data";
import { loadAcceptedPartners } from "@/lib/partners";
import { parsePlanText } from "@/lib/plan-text";
import { periodDateRange } from "@/lib/schedule";

export type PersistPlanTextResult =
  | { ok: true; goals: number; tactics: number }
  | { ok: false; error: string };

function completionColumnMessage(code?: string) {
  return code === "42703" || code === "PGRST204"
    ? "Fitur metode penyelesaian atau periode taktik belum aktif di database. Jalankan migrasi terbaru di Supabase."
    : null;
}

/**
 * Simpan target & taktik dari format teks ke siklus yang belum dimulai.
 * Dipakai mode teks di halaman Rencana dan langkah Target onboarding.
 */
export async function persistPlanText(
  supabase: Supabase,
  cycleId: string,
  value: string,
  options: { requireTacticPerGoal?: boolean } = {},
): Promise<PersistPlanTextResult> {
  if (typeof value !== "string" || value.length > 200_000) {
    return { ok: false, error: "Teks rencana maksimal 200.000 karakter." };
  }
  const parsed = parsePlanText(value);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  if (!parsed.goals.length) {
    return { ok: false, error: "Tulis minimal satu target, contoh: T1 = Menaikkan berat badan 6 kg | metrik: 60 -> 66 kg." };
  }
  if (parsed.goals.length > 50) return { ok: false, error: "Maksimal 50 target dalam satu siklus." };
  if (parsed.tactics.length > 300) return { ok: false, error: "Maksimal 300 taktik dalam satu siklus." };
  if (options.requireTacticPerGoal) {
    for (const goal of parsed.goals) {
      if (!parsed.tactics.some((tactic) => tactic.goalCode === goal.code)) {
        return { ok: false, error: `Target ${goal.code}: tulis minimal satu taktik untuk target ini.` };
      }
    }
  }

  const [{ data: visionData }, { data: existingGoalData }, { data: existingTacticData }, { data: cycleData }] = await Promise.all([
    supabase.from("visions").select("id, area").eq("cycle_id", cycleId).order("sort_order"),
    supabase.from("goals").select("id, vision_id").eq("cycle_id", cycleId).order("sort_order"),
    supabase.from("tactics").select("id, goal_id").eq("cycle_id", cycleId).order("sort_order"),
    supabase.from("cycles").select("start_date").eq("id", cycleId).maybeSingle<{ start_date: string | null }>(),
  ]);
  const cycleStart = cycleData?.start_date ?? null;

  const visions = (visionData ?? []) as { id: string; area: string | null }[];
  if (!visions.length) {
    return { ok: false, error: "Tambahkan minimal satu visi 12 minggu di halaman Visi sebelum menyimpan target." };
  }
  const visionByCode = new Map<string, string>();
  const visionCodes: string[] = [];
  for (const vision of visions) {
    const code = (vision.area ?? "").trim();
    if (!code) continue;
    visionByCode.set(code.toLowerCase(), vision.id);
    visionCodes.push(code);
  }

  const existingGoals = (existingGoalData ?? []) as { id: string; vision_id: string | null }[];
  const existingTacticsByGoal = new Map<string, string[]>();
  for (const tactic of (existingTacticData ?? []) as { id: string; goal_id: string }[]) {
    const list = existingTacticsByGoal.get(tactic.goal_id) ?? [];
    list.push(tactic.id);
    existingTacticsByGoal.set(tactic.goal_id, list);
  }

  const goalIdByCode = new Map<string, string>();
  const newGoalIds = new Set<string>();
  const goalRows: Record<string, unknown>[] = [];

  for (let index = 0; index < parsed.goals.length; index++) {
    const goal = parsed.goals[index];
    const existing = existingGoals[index];
    const id = existing?.id ?? crypto.randomUUID();
    let visionId = existing?.vision_id ?? visions[0]?.id ?? null;
    if (goal.visionCode) {
      const found = visionByCode.get(goal.visionCode.trim().toLowerCase());
      if (!found) {
        return {
          ok: false,
          error: `Target ${goal.code}: visi "${goal.visionCode}" tidak ditemukan. Kode visi yang tersedia: ${visionCodes.join(", ") || "(belum ada)"}.`,
        };
      }
      visionId = found;
    }
    if (!visionId) {
      return { ok: false, error: `Target ${goal.code}: hubungkan dengan visi 12 minggu terlebih dahulu.` };
    }
    goalIdByCode.set(goal.code, id);
    newGoalIds.add(id);
    goalRows.push({
      id,
      cycle_id: cycleId,
      vision_id: visionId,
      title: encrypt(goal.title),
      why_important: encryptOpt(goal.why_important),
      what_changes: encryptOpt(goal.what_changes),
      metric_start: goal.metric_target === null ? null : (goal.metric_start ?? 0),
      metric_target: goal.metric_target,
      metric_current: goal.metric_target === null ? null : (goal.metric_start ?? 0),
      metric_unit: goal.metric_unit || null,
      sort_order: index,
    });
  }

  const partnerByName = new Map<string, string>();
  const partnerNames: string[] = [];
  if (parsed.tactics.some((tactic) => tactic.approver)) {
    const partners = await loadAcceptedPartners(supabase);
    for (const partner of partners) {
      partnerByName.set(partner.name.trim().toLowerCase(), partner.id);
      partnerNames.push(partner.name);
    }
  }

  const newTacticIds = new Set<string>();
  const tacticRows: Record<string, unknown>[] = [];
  const subtasksToInsert: { tacticId: string; titles: string[] }[] = [];
  const usedByGoal = new Map<string, number>();

  for (let index = 0; index < parsed.tactics.length; index++) {
    const tactic = parsed.tactics[index];
    const goalId = goalIdByCode.get(tactic.goalCode);
    if (!goalId) {
      return { ok: false, error: `Taktik ${tactic.code} merujuk target ${tactic.goalCode} yang tidak ditemukan.` };
    }
    const existingList = existingTacticsByGoal.get(goalId) ?? [];
    const used = usedByGoal.get(goalId) ?? 0;
    usedByGoal.set(goalId, used + 1);
    const id = existingList[used] ?? crypto.randomUUID();
    newTacticIds.add(id);

    let approverId: string | null = null;
    if (tactic.approver) {
      const found = partnerByName.get(tactic.approver.trim().toLowerCase());
      if (!found) {
        const available = partnerNames.length ? partnerNames.join(", ") : "(belum ada partner terhubung)";
        return {
          ok: false,
          error: `Taktik ${tactic.code}: verifikator "${tactic.approver}" tidak ditemukan. Pilihan: ${available}. Hubungkan partner di halaman Partner & PPM terlebih dahulu.`,
        };
      }
      approverId = found;
    }

    const recurring = tactic.schedule_type !== "due_week";
    const periodStartWeek = recurring ? (tactic.period_start_week ?? 1) : null;
    const periodEndWeek = recurring ? (tactic.period_end_week ?? 12) : null;
    const periodDates =
      recurring && cycleStart && periodStartWeek && periodEndWeek
        ? periodDateRange(cycleStart, periodStartWeek, periodEndWeek)
        : null;
    tacticRows.push({
      id,
      goal_id: goalId,
      cycle_id: cycleId,
      title: encrypt(tactic.title),
      schedule_type: tactic.schedule_type,
      weekdays: tactic.schedule_type === "weekdays" ? [...new Set(tactic.weekdays)].sort() : null,
      due_week: tactic.schedule_type === "due_week" ? tactic.due_week : null,
      period_start_week: periodStartWeek,
      period_end_week: periodEndWeek,
      start_time: tactic.start_time,
      evidence_type: tactic.evidence_type,
      count_target: tactic.evidence_type === "count" ? tactic.count_target : null,
      completion_method: tactic.completion_method,
      evidence_question: tactic.completion_method === "photo_evidence" ? encryptOpt(tactic.evidence_question) : null,
      approver_id: approverId,
      active_from: periodDates?.start ?? null,
      active_until: periodDates?.end ?? null,
      sort_order: index,
    });
    if (tactic.completion_method === "subtask") {
      subtasksToInsert.push({ tacticId: id, titles: tactic.subtasks });
    }
  }

  const { error: goalError } = await supabase.from("goals").upsert(goalRows);
  if (goalError) return { ok: false, error: "Target gagal disimpan dari teks. Coba lagi." };

  const { error: tacticError } = await supabase.from("tactics").upsert(tacticRows);
  if (tacticError) {
    return {
      ok: false,
      error:
        completionColumnMessage(tacticError.code) ??
        (tacticError.code === "23514" ? "Periode taktik tidak valid. Pastikan minggu awal tidak melewati minggu akhir." : null) ??
        "Taktik gagal disimpan dari teks. Coba lagi.",
    };
  }

  let pruneTactics = supabase.from("tactics").delete().eq("cycle_id", cycleId);
  if (newTacticIds.size) pruneTactics = pruneTactics.not("id", "in", `(${[...newTacticIds].join(",")})`);
  const { error: pruneTacticError } = await pruneTactics;
  if (pruneTacticError) return { ok: false, error: "Taktik lama gagal dibersihkan." };

  let pruneGoals = supabase.from("goals").delete().eq("cycle_id", cycleId);
  if (newGoalIds.size) pruneGoals = pruneGoals.not("id", "in", `(${[...newGoalIds].join(",")})`);
  const { error: pruneGoalError } = await pruneGoals;
  if (pruneGoalError) return { ok: false, error: "Target lama gagal dibersihkan." };

  const clearSubtasks = await clearCycleSubtasks(supabase, cycleId);
  if (clearSubtasks.error) return { ok: false, error: clearSubtasks.error };
  for (const item of subtasksToInsert) {
    const inserted = await insertSubtaskRows(supabase, {
      cycleId,
      tacticId: item.tacticId,
      titles: item.titles,
    });
    if (inserted.error) return { ok: false, error: inserted.error };
  }

  return { ok: true, goals: parsed.goals.length, tactics: parsed.tactics.length };
}
