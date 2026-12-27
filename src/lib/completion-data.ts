import "server-only";
import { decryptOpt } from "@/lib/crypto";
import type { Supabase } from "@/lib/data";
import {
  DEFAULT_COMPLETION_METHOD,
  isCompletionMethod,
  isWorkflowStatus,
  TACTIC_FILES_BUCKET,
  type ActivityItem,
  type ApprovalInbox,
  type ApprovalItem,
  type ApprovalQueueItem,
  type ApprovalStatus,
  type SubtaskItem,
  type TacticFileItem,
  type TacticFileKind,
} from "@/lib/completion";

export type PlanDetails = {
  subtasksByTactic: Record<string, SubtaskItem[]>;
  filesByTactic: Record<string, TacticFileItem[]>;
  activitiesByTactic: Record<string, ActivityItem[]>;
  approvalsByTactic: Record<string, ApprovalItem | null>;
};

export const EMPTY_PLAN_DETAILS: PlanDetails = {
  subtasksByTactic: {},
  filesByTactic: {},
  activitiesByTactic: {},
  approvalsByTactic: {},
};

export function isMissingCompletionFeature(error: { code?: string } | null | undefined): boolean {
  return (
    error?.code === "42P01" ||
    error?.code === "42703" ||
    error?.code === "PGRST204" ||
    error?.code === "PGRST205" ||
    error?.code === "42883"
  );
}

async function signedUrlMap(supabase: Supabase, paths: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const unique = [...new Set(paths.filter(Boolean))];
  if (!unique.length) return map;
  try {
    const { data, error } = await supabase.storage.from(TACTIC_FILES_BUCKET).createSignedUrls(unique, 3600);
    if (error || !data) return map;
    for (const item of data) {
      if (item.path && item.signedUrl) map.set(item.path, item.signedUrl);
    }
  } catch {
    // Bucket belum siap: file tetap tampil tanpa tautan unduh.
  }
  return map;
}

export async function loadSubtasksByTactic(supabase: Supabase, tacticIds: string[]): Promise<Record<string, string[]>> {
  if (!tacticIds.length) return {};
  const { data, error } = await supabase
    .from("tactic_subtasks")
    .select("tactic_id, title, sort_order")
    .in("tactic_id", tacticIds)
    .order("sort_order", { ascending: true });
  if (error) return {};
  const map: Record<string, string[]> = {};
  for (const row of (data ?? []) as { tactic_id: string; title: string | null; sort_order: number }[]) {
    const title = decryptOpt(row.title);
    if (!title) continue;
    (map[row.tactic_id] ??= []).push(title);
  }
  return map;
}

type RawSubtask = { id: string; tactic_id: string; title: string | null; sort_order: number };
type RawFile = {
  id: string;
  tactic_id: string;
  kind: string;
  storage_path: string;
  file_name: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  answer: string | null;
  created_at: string;
};
type RawActivity = {
  id: string;
  tactic_id: string;
  log_date: string | null;
  kind: string;
  from_value: string | null;
  to_value: string | null;
  actor_id: string | null;
  created_at: string;
};
type RawApproval = {
  id: string;
  tactic_id: string;
  log_date: string;
  requester_id: string;
  approver_id: string;
  status: string;
  note: string | null;
  review_note: string | null;
  created_at: string;
  decided_at: string | null;
};

function mapApproval(row: RawApproval): ApprovalItem {
  const status: ApprovalStatus =
    row.status === "approved" || row.status === "rejected" || row.status === "cancelled" ? row.status : "pending";
  return {
    id: row.id,
    log_date: row.log_date,
    requester_id: row.requester_id,
    approver_id: row.approver_id,
    status,
    note: decryptOpt(row.note),
    review_note: decryptOpt(row.review_note),
    created_at: row.created_at,
    decided_at: row.decided_at,
  };
}

function fileItem(row: RawFile, urls: Map<string, string>): TacticFileItem {
  return {
    id: row.id,
    kind: (row.kind === "photo_evidence" ? "photo_evidence" : "attachment") as TacticFileKind,
    file_name: decryptOpt(row.file_name) || "Lampiran",
    mime_type: row.mime_type,
    size_bytes: row.size_bytes,
    answer: decryptOpt(row.answer),
    url: urls.get(row.storage_path) ?? null,
    created_at: row.created_at,
  };
}

/** Detail taktik untuk satu tanggal: subtask, file, riwayat aktivitas, dan persetujuan. */
export async function loadPlanDetails(
  supabase: Supabase,
  tacticIds: string[],
  date: string,
  names: Record<string, string>,
): Promise<PlanDetails> {
  if (!tacticIds.length) return EMPTY_PLAN_DETAILS;

  const [subtasksRes, subtaskLogsRes, filesRes, activitiesRes, approvalsRes] = await Promise.all([
    supabase
      .from("tactic_subtasks")
      .select("id, tactic_id, title, sort_order")
      .in("tactic_id", tacticIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tactic_subtask_logs")
      .select("subtask_id, tactic_id, done")
      .in("tactic_id", tacticIds)
      .eq("log_date", date),
    supabase
      .from("tactic_files")
      .select("id, tactic_id, kind, storage_path, file_name, mime_type, size_bytes, answer, created_at")
      .in("tactic_id", tacticIds)
      .eq("log_date", date)
      .order("created_at", { ascending: true }),
    supabase
      .from("tactic_activities")
      .select("id, tactic_id, log_date, kind, from_value, to_value, actor_id, created_at")
      .in("tactic_id", tacticIds)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("tactic_approvals")
      .select("id, tactic_id, log_date, requester_id, approver_id, status, note, review_note, created_at, decided_at")
      .in("tactic_id", tacticIds)
      .eq("log_date", date)
      .order("created_at", { ascending: false }),
  ]);

  const doneSubtasks = new Set<string>();
  for (const row of (subtaskLogsRes.data ?? []) as { subtask_id: string; done: boolean }[]) {
    if (row.done) doneSubtasks.add(row.subtask_id);
  }

  const subtasksByTactic: Record<string, SubtaskItem[]> = {};
  for (const row of (subtasksRes.data ?? []) as RawSubtask[]) {
    const title = decryptOpt(row.title);
    if (!title) continue;
    (subtasksByTactic[row.tactic_id] ??= []).push({ id: row.id, title, done: doneSubtasks.has(row.id) });
  }

  const files = (filesRes.data ?? []) as RawFile[];
  const urls = await signedUrlMap(supabase, files.map((f) => f.storage_path));
  const filesByTactic: Record<string, TacticFileItem[]> = {};
  for (const row of files) {
    (filesByTactic[row.tactic_id] ??= []).push(fileItem(row, urls));
  }

  const activitiesByTactic: Record<string, ActivityItem[]> = {};
  for (const row of (activitiesRes.data ?? []) as RawActivity[]) {
    const list = (activitiesByTactic[row.tactic_id] ??= []);
    if (list.length >= 20) continue;
    list.push({
      id: row.id,
      log_date: row.log_date,
      kind: row.kind,
      from_value: row.from_value,
      to_value: row.to_value,
      actor_label: (row.actor_id && names[row.actor_id]) || "Pengguna",
      created_at: row.created_at,
    });
  }

  const approvalsByTactic: Record<string, ApprovalItem | null> = {};
  for (const row of (approvalsRes.data ?? []) as RawApproval[]) {
    if (row.tactic_id in approvalsByTactic) continue; // urut terbaru lebih dulu
    approvalsByTactic[row.tactic_id] = mapApproval(row);
  }

  return { subtasksByTactic, filesByTactic, activitiesByTactic, approvalsByTactic };
}

/** Kotak masuk verifikator dan kotak keluar pemilik untuk halaman Persetujuan. */
export async function loadApprovalInbox(supabase: Supabase, userId: string, names: Record<string, string>): Promise<ApprovalInbox> {
  const empty: ApprovalInbox = { incoming: [], outgoing: [], unavailable: false };
  const { data: approvalData, error: approvalError } = await supabase
    .from("tactic_approvals")
    .select("id, tactic_id, log_date, requester_id, approver_id, status, note, review_note, created_at, decided_at")
    .or(`requester_id.eq.${userId},approver_id.eq.${userId}`)
    .order("created_at", { ascending: false })
    .limit(100);
  if (approvalError) return { ...empty, unavailable: isMissingCompletionFeature(approvalError) };

  const approvals = (approvalData ?? []) as RawApproval[];
  if (!approvals.length) return empty;

  const tacticIds = [...new Set(approvals.map((a) => a.tactic_id))];
  const dates = [...new Set(approvals.map((a) => a.log_date))];

  const [tacticsRes, logsRes, subtasksRes, subtaskLogsRes, filesRes, activitiesRes] = await Promise.all([
    supabase
      .from("tactics")
      .select("id, goal_id, title, completion_method, evidence_question")
      .in("id", tacticIds),
    supabase
      .from("tactic_logs")
      .select("tactic_id, log_date, done, count, note, completed_at")
      .in("tactic_id", tacticIds)
      .in("log_date", dates),
    supabase
      .from("tactic_subtasks")
      .select("id, tactic_id, title, sort_order")
      .in("tactic_id", tacticIds)
      .order("sort_order", { ascending: true }),
    supabase
      .from("tactic_subtask_logs")
      .select("subtask_id, tactic_id, log_date, done")
      .in("tactic_id", tacticIds)
      .in("log_date", dates),
    supabase
      .from("tactic_files")
      .select("id, tactic_id, kind, storage_path, file_name, mime_type, size_bytes, answer, created_at, log_date")
      .in("tactic_id", tacticIds)
      .in("log_date", dates)
      .order("created_at", { ascending: true }),
    supabase
      .from("tactic_activities")
      .select("id, tactic_id, log_date, kind, from_value, to_value, actor_id, created_at")
      .in("tactic_id", tacticIds)
      .order("created_at", { ascending: false })
      .limit(600),
  ]);

  type TacticRow = {
    id: string;
    goal_id: string;
    title: string | null;
    completion_method: string | null;
    evidence_question: string | null;
  };
  const tacticRows = (tacticsRes.data ?? []) as TacticRow[];
  const tacticById = new Map(tacticRows.map((t) => [t.id, t]));
  const goalIds = [...new Set(tacticRows.map((t) => t.goal_id))];
  const goalTitleById = new Map<string, string>();
  if (goalIds.length) {
    const { data: goalRows } = await supabase.from("goals").select("id, title").in("id", goalIds);
    for (const row of (goalRows ?? []) as { id: string; title: string }[]) {
      goalTitleById.set(row.id, decryptOpt(row.title) || "Target");
    }
  }

  type LogRow = { tactic_id: string; log_date: string; done: boolean; count: number; note: string | null; completed_at: string | null };
  const logByKey = new Map<string, LogRow>();
  for (const row of (logsRes.data ?? []) as LogRow[]) {
    logByKey.set(`${row.tactic_id}|${row.log_date}`, row);
  }

  const doneSubtaskKey = new Set<string>();
  for (const row of (subtaskLogsRes.data ?? []) as { subtask_id: string; log_date: string; done: boolean }[]) {
    if (row.done) doneSubtaskKey.add(`${row.subtask_id}|${row.log_date}`);
  }

  const files = (filesRes.data ?? []) as (RawFile & { log_date: string })[];
  const urls = await signedUrlMap(supabase, files.map((f) => f.storage_path));
  const filesByKey = new Map<string, TacticFileItem[]>();
  for (const row of files) {
    const key = `${row.tactic_id}|${row.log_date}`;
    (filesByKey.get(key) ?? filesByKey.set(key, []).get(key)!).push(fileItem(row, urls));
  }

  const activitiesByTactic = new Map<string, ActivityItem[]>();
  for (const row of (activitiesRes.data ?? []) as RawActivity[]) {
    const list = activitiesByTactic.get(row.tactic_id) ?? [];
    if (list.length < 20) {
      list.push({
        id: row.id,
        log_date: row.log_date,
        kind: row.kind,
        from_value: row.from_value,
        to_value: row.to_value,
        actor_label: (row.actor_id && names[row.actor_id]) || "Pengguna",
        created_at: row.created_at,
      });
    }
    activitiesByTactic.set(row.tactic_id, list);
  }

  const items: ApprovalQueueItem[] = approvals.map((raw) => {
    const approval = mapApproval(raw);
    const tactic = tacticById.get(raw.tactic_id);
    const log = logByKey.get(`${raw.tactic_id}|${raw.log_date}`);
    const subtasks = ((subtasksRes.data ?? []) as RawSubtask[])
      .filter((row) => row.tactic_id === raw.tactic_id)
      .map((row) => ({
        id: row.id,
        title: decryptOpt(row.title),
        done: doneSubtaskKey.has(`${row.id}|${raw.log_date}`),
      }))
      .filter((row) => Boolean(row.title));
    return {
      ...approval,
      tactic_id: raw.tactic_id,
      tactic_title: decryptOpt(tactic?.title) || "Taktik",
      goal_title: tactic?.goal_id ? goalTitleById.get(tactic.goal_id) ?? "Target" : "Target",
      completion_method: isCompletionMethod(tactic?.completion_method) ? tactic.completion_method : DEFAULT_COMPLETION_METHOD,
      evidence_question: decryptOpt(tactic?.evidence_question),
      requester_name: names[raw.requester_id] ?? "Partner",
      approver_name: names[raw.approver_id] ?? "Partner",
      log: log
        ? {
            done: Boolean(log.done),
            count: Number(log.count) || 0,
            note: decryptOpt(log.note),
            completed_at: log.completed_at ?? null,
          }
        : null,
      subtasks,
      files: filesByKey.get(`${raw.tactic_id}|${raw.log_date}`) ?? [],
      activities: activitiesByTactic.get(raw.tactic_id) ?? [],
    };
  });

  return {
    incoming: items.filter((item) => item.approver_id === userId),
    outgoing: items.filter((item) => item.requester_id === userId),
    unavailable: false,
  };
}

/** Nama mitra yang namanya dikenal untuk label aktivitas & verifikator. */
export function actorNameMap(userId: string, partners: { id: string; name: string }[]): Record<string, string> {
  const names: Record<string, string> = { [userId]: "Kamu" };
  for (const partner of partners) names[partner.id] = partner.name;
  return names;
}

/** Workflow status dari baris log mentah (dipakai bila perlu tanpa loader penuh). */
export function parseWorkflowStatus(value: unknown) {
  return isWorkflowStatus(value) ? value : null;
}
