import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { decrypt, decryptOpt } from "@/lib/crypto";
import type { EvidenceType, LogEntry, ScheduleType, TacticRule } from "@/lib/schedule";
import { DEFAULT_COMPLETION_METHOD, type CompletionMethod, type WorkflowStatus } from "@/lib/completion";

export type Supabase = Awaited<ReturnType<typeof createClient>>;

export type Cycle = {
  id: string;
  status: "draft" | "active" | "review" | "archived";
  wizard_step: number;
  long_term_horizon: string;
  long_term_until: string | null;
  start_date: string | null;
  vision_review_frequency: "daily" | "weekly" | null;
  commitment_signed_at: string | null;
  rules_read_at?: string | null;
  accountability_actions: string | null;
  partner_name: string | null;
  partner_email: string | null;
  commitment_name: string | null;
  vision_started_at?: string | null;
  vision_fixed_at?: string | null;
  vision_free_text?: string | null;
  meeting_schedule?: string | null;
  meeting_link?: string | null;
  plan_edit_until?: string | null;
  progress_edit_until?: string | null;
};

export type Vision = { id: string; area: string; long_term_text: string; twelve_week_text: string; sort_order: number };

export type Goal = {
  id: string;
  vision_id: string | null;
  title: string;
  why_important: string;
  what_changes: string;
  metric_start: number | null;
  metric_target: number | null;
  metric_current: number | null;
  metric_unit: string | null;
  sort_order: number;
};

export type Tactic = TacticRule & {
  goal_id: string;
  title: string;
  sort_order: number;
  start_time?: string | null;
  completion_method: CompletionMethod;
  evidence_question: string;
  approver_id: string | null;
  period_start_week: number | null;
  period_end_week: number | null;
};

export type Plan = { visions: Vision[]; goals: Goal[]; tactics: Tactic[]; answers: Record<number, string> };

const CYCLE_COLUMNS =
  "id, status, wizard_step, long_term_horizon, long_term_until, start_date, vision_review_frequency, commitment_signed_at, rules_read_at, accountability_actions, partner_name, partner_email, commitment_name, vision_started_at, vision_fixed_at, vision_free_text, meeting_schedule, meeting_link, plan_edit_until, progress_edit_until";

/** Pengguna yang login (JWT diverifikasi), atau redirect ke /login. */
export const requireUser = cache(async () => {
  // Verifikasi JWT memakai jam sekarang: tandai sebagai data request-time.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/login");
  const role = (claims.app_metadata as { role?: string } | undefined)?.role;
  return { supabase, userId: claims.sub, email: (claims.email as string | undefined) ?? "", isAdmin: role === "admin" };
});

export const getProfile = cache(async () => {
  const { supabase, userId } = await requireUser();
  type ProfileRow = { full_name: string; timezone: string; avatar_url?: string | null };
  const full = await supabase
    .from("profiles")
    .select("full_name, timezone, avatar_url")
    .eq("id", userId)
    .maybeSingle<ProfileRow>();
  let data = full.data;
  // 42703 = kolom avatar_url belum ada (migrasi lama): baca kolom inti saja.
  if (full.error?.code === "42703") {
    const fallback = await supabase.from("profiles").select("full_name, timezone").eq("id", userId).maybeSingle<{ full_name: string; timezone: string }>();
    data = fallback.data ? { ...fallback.data, avatar_url: null } : null;
  }
  return { full_name: data?.full_name ?? "", timezone: data?.timezone ?? "Asia/Jakarta", avatar_url: data?.avatar_url ?? null };
});

function decryptCycle(row: Cycle): Cycle {
  return {
    ...row,
    accountability_actions: decryptOpt(row.accountability_actions),
    partner_name: decryptOpt(row.partner_name),
    partner_email: decryptOpt(row.partner_email),
    commitment_name: decryptOpt(row.commitment_name),
    vision_free_text: decryptOpt(row.vision_free_text),
    meeting_schedule: decryptOpt(row.meeting_schedule),
    meeting_link: decryptOpt(row.meeting_link),
  };
}

/** Siklus terbaru yang pernah dimulai (aktif, review, atau arsip), untuk laporan akhir. */
export async function getLatestStartedCycle(): Promise<(Cycle & { start_date: string }) | null> {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("cycles")
    .select(CYCLE_COLUMNS)
    .not("start_date", "is", null)
    .order("start_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<Cycle>();
  if (!data?.start_date) return null;
  return decryptCycle(data) as Cycle & { start_date: string };
}

/** Siklus aktif, atau draf bila belum ada yang aktif. */
export const getCurrentCycle = cache(async (): Promise<Cycle | null> => {
  const { supabase } = await requireUser();
  const { data } = await supabase
    .from("cycles")
    .select(CYCLE_COLUMNS)
    .in("status", ["active", "draft"])
    .order("status", { ascending: true }) // enum: draft < active → urutkan ulang di bawah
    .returns<Cycle[]>();
  if (!data?.length) return null;
  const active = data.find((c) => c.status === "active");
  return decryptCycle(active ?? data[0]);
});

/** Siklus aktif yang sudah dibayar; null bila belum ada atau masih draf/pratinjau. */
export async function getActiveCycle(): Promise<(Cycle & { start_date: string }) | null> {
  const cycle = await getCurrentCycle();
  if (!cycle || cycle.status !== "active" || !cycle.start_date) return null;
  return cycle as Cycle & { start_date: string };
}

/** Siklus aktif wajib untuk semua penulisan/aksi eksekusi. Melempar error agar Server Action bisa menampilkan pesan. */
export async function requireActiveCycle(): Promise<Cycle & { start_date: string }> {
  const cycle = await getActiveCycle();
  if (!cycle) {
    throw new Error("Siklus 12 minggu belum aktif. Selesaikan onboarding, baca cara main, pilih paket, dan tentukan tanggal mulai terlebih dahulu.");
  }
  return cycle;
}

/** Untuk halaman pratinjau: draf tetap boleh dibaca, tetapi bila belum ada siklus diarahkan ke dashboard. */
export async function requirePageCycle(): Promise<Cycle> {
  const cycle = await getCurrentCycle();
  if (!cycle) redirect("/dashboard");
  return cycle;
}

/**
 * Draf siklus untuk onboarding; dibuat bila belum ada.
 * Di-cache per request karena layout dan halaman onboarding memanggilnya bersamaan.
 */
export const getOrCreateDraft = cache(async (): Promise<Cycle> => {
  const { supabase } = await requireUser();
  const current = await getCurrentCycle();
  if (current) return current;
  const { data, error } = await supabase.from("cycles").insert({}).select(CYCLE_COLUMNS).single<Cycle>();
  if (data) return decryptCycle(data);
  // 23505: request lain (tab kedua, klik ganda) sudah membuat draf; pakai yang itu.
  if (error?.code === "23505") {
    const { data: existing } = await supabase.from("cycles").select(CYCLE_COLUMNS).eq("status", "draft").maybeSingle<Cycle>();
    if (existing) return decryptCycle(existing);
  }
  throw new Error("Gagal membuat draf rencana.");
});

type RawTacticRow = {
  id: string;
  goal_id: string;
  title: string;
  schedule_type: string;
  weekdays: number[] | null;
  due_week: number | null;
  start_time?: string | null;
  evidence_type: string;
  count_target: number | null;
  active_from: string | null;
  active_until: string | null;
  sort_order: number;
  period_start_week?: number | null;
  period_end_week?: number | null;
  completion_method?: string | null;
  evidence_question?: string | null;
  approver_id?: string | null;
};

export async function loadPlan(supabase: Supabase, cycleId: string): Promise<Plan> {
  const baseTacticColumns =
    "id, goal_id, title, schedule_type, weekdays, due_week, start_time, evidence_type, count_target, active_from, active_until, sort_order";
  const [visions, goals, tacticsFull, tacticsFallback, answers] = await Promise.all([
    supabase.from("visions").select("id, area, long_term_text, twelve_week_text, sort_order").eq("cycle_id", cycleId).order("sort_order"),
    supabase
      .from("goals")
      .select("id, vision_id, title, why_important, what_changes, metric_start, metric_target, metric_current, metric_unit, sort_order")
      .eq("cycle_id", cycleId)
      .order("sort_order"),
    supabase
      .from("tactics")
      .select(`${baseTacticColumns}, period_start_week, period_end_week, completion_method, evidence_question, approver_id`)
      .eq("cycle_id", cycleId)
      .order("sort_order"),
    supabase.from("tactics").select(baseTacticColumns).eq("cycle_id", cycleId).order("sort_order"),
    supabase.from("ownership_answers").select("question_no, answer").eq("cycle_id", cycleId),
  ]);

  // 42703 = kolom metode penyelesaian belum ada (migrasi belum dijalankan): pakai nilai boolean lama.
  const tacticsRes = tacticsFull.error?.code === "42703" ? tacticsFallback : tacticsFull;

  return {
    visions: (visions.data ?? []).map((v) => ({
      ...v,
      long_term_text: decryptOpt(v.long_term_text),
      twelve_week_text: decryptOpt(v.twelve_week_text),
    })),
    goals: (goals.data ?? []).map((g) => ({
      ...g,
      title: decrypt(g.title),
      why_important: decryptOpt(g.why_important),
      what_changes: decryptOpt(g.what_changes),
    })),
    tactics: ((tacticsRes.data ?? []) as RawTacticRow[]).map((t) => ({
      id: t.id,
      goal_id: t.goal_id,
      title: decrypt(t.title),
      schedule_type: t.schedule_type as ScheduleType,
      weekdays: t.weekdays,
      due_week: t.due_week,
      start_time: t.start_time ?? null,
      evidence_type: t.evidence_type as EvidenceType,
      count_target: t.count_target,
      active_from: t.active_from,
      active_until: t.active_until,
      period_start_week: t.period_start_week ?? null,
      period_end_week: t.period_end_week ?? null,
      sort_order: t.sort_order,
      completion_method: (t.completion_method ?? DEFAULT_COMPLETION_METHOD) as CompletionMethod,
      evidence_question: decryptOpt(t.evidence_question),
      approver_id: t.approver_id ?? null,
    })),
    answers: Object.fromEntries((answers.data ?? []).map((a) => [a.question_no, decryptOpt(a.answer)])),
  };
}

export type LogWithNote = LogEntry & {
  note: string;
  completed_at: string | null;
  workflow_status: WorkflowStatus | null;
};

export async function loadLogs(supabase: Supabase, tacticIds: string[]): Promise<LogWithNote[]> {
  if (!tacticIds.length) return [];
  type Row = {
    tactic_id: string;
    log_date: string;
    done: boolean;
    count: number;
    note: string | null;
    completed_at?: string | null;
    workflow_status?: string | null;
  };
  const full = await supabase
    .from("tactic_logs")
    .select("tactic_id, log_date, done, count, note, completed_at, workflow_status")
    .in("tactic_id", tacticIds);
  let rows = full.data as Row[] | null;
  // 42703 = kolom baru belum ada (migrasi belum dijalankan): fallback ke kolom inti.
  if (full.error?.code === "42703") {
    rows = (
      await supabase.from("tactic_logs").select("tactic_id, log_date, done, count, note").in("tactic_id", tacticIds)
    ).data as Row[] | null;
  }
  return (rows ?? []).map((l) => ({
    ...l,
    completed_at: l.completed_at ?? null,
    note: decryptOpt(l.note),
    workflow_status: (l.workflow_status ?? null) as WorkflowStatus | null,
  }));
}

export type MetricPoint = { value: number; recorded_at: string };

/** Riwayat perubahan metrik per target. Tabel belum ada (migrasi lama) → peta kosong. */
export async function loadMetricHistory(supabase: Supabase, goalIds: string[]): Promise<Map<string, MetricPoint[]>> {
  const map = new Map<string, MetricPoint[]>();
  if (!goalIds.length) return map;
  const { data, error } = await supabase
    .from("metric_history")
    .select("goal_id, value, recorded_at")
    .in("goal_id", goalIds)
    .order("recorded_at", { ascending: true });
  if (error) return map;
  for (const row of (data ?? []) as { goal_id: string; value: number | string; recorded_at: string }[]) {
    const list = map.get(row.goal_id) ?? [];
    list.push({ value: Number(row.value), recorded_at: row.recorded_at });
    map.set(row.goal_id, list);
  }
  return map;
}

/** Waktu pengguna membuka visi (untuk rekomendasi jam membaca visi). */
export async function loadVisionViews(supabase: Supabase, cycleId: string, sinceIso: string): Promise<string[]> {
  const { data } = await supabase.from("vision_views").select("viewed_at").eq("cycle_id", cycleId).gte("viewed_at", sinceIso).order("viewed_at");
  return (data ?? []).map((v) => v.viewed_at as string);
}
