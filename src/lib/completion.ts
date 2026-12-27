/**
 * Metode penyelesaian taktik dan aturan tampilannya.
 * Modul murni: dipakai halaman server, komponen klien, dan pengujian.
 * Apa pun metodenya, satu taktik tetap satu taktik dan satu base coin;
 * subtask/checklist tidak pernah menambah base coin.
 */

export const COMPLETION_METHODS = [
  "boolean",
  "status",
  "subtask",
  "attachment",
  "activity_log",
  "photo_evidence",
  "approval",
] as const;

export type CompletionMethod = (typeof COMPLETION_METHODS)[number];

export const DEFAULT_COMPLETION_METHOD: CompletionMethod = "boolean";

export const TACTIC_FILES_BUCKET = "tactic-files";
export const MAX_TACTIC_FILE_BYTES = 10 * 1024 * 1024;
export const TACTIC_FILE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "image/gif",
  "application/pdf",
  "text/plain",
  "text/csv",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
] as const;

export type CompletionMethodMeta = {
  value: CompletionMethod;
  label: string;
  short: string;
  /** Kolom "Mengukur selesai?" pada tabel keputusan. */
  measures: string;
  /** Kolom "Fungsi utama" pada tabel keputusan. */
  purpose: string;
  /** Penjelasan singkat untuk pemilih metode. */
  hint: string;
};

export const COMPLETION_METHOD_META: Record<CompletionMethod, CompletionMethodMeta> = {
  boolean: {
    value: "boolean",
    label: "Boolean (centang)",
    short: "Centang",
    measures: "Ya — selesai atau belum",
    purpose: "Menandai taktik selesai dengan satu centang dan mencatat jam penyelesaian.",
    hint: "Paling sederhana dan cepat. Cocok untuk kebiasaan harian yang jelas.",
  },
  status: {
    value: "status",
    label: "Status / alur kerja",
    short: "Status",
    measures: "Ya — jika status DONE",
    purpose: "Melacak tahapan pekerjaan: TODO, dikerjakan, terhambat, ditinjau, selesai.",
    hint: "Cocok untuk pekerjaan bertahap yang statusnya berubah-ubah.",
  },
  subtask: {
    value: "subtask",
    label: "Subtask / checklist",
    short: "Subtask",
    measures: "Ya — jika semua subtask selesai (100%)",
    purpose: "Memecah taktik menjadi langkah kecil dan menampilkan progres, misalnya 3/5 (60%).",
    hint: "Cocok untuk tugas besar. Progres dihitung dari subtask; base coin tetap 1 per taktik.",
  },
  attachment: {
    value: "attachment",
    label: "File / lampiran",
    short: "File",
    measures: "Ya — jika minimal satu file terlampir",
    purpose: "Menyimpan dokumen, gambar, atau hasil kerja sebagai rujukan bukti penyelesaian.",
    hint: "Cocok untuk pekerjaan yang menghasilkan file atau dokumen.",
  },
  activity_log: {
    value: "activity_log",
    label: "Activity log / jejak audit",
    short: "Jejak audit",
    measures: "Ya — lewat centang, dengan riwayat lengkap",
    purpose: "Mencatat siapa mengerjakan, kapan berubah, dan apa yang berubah sebagai riwayat yang bisa ditinjau.",
    hint: "Cocok saat kamu ingin melihat riwayat perubahan taktik secara rinci.",
  },
  photo_evidence: {
    value: "photo_evidence",
    label: "Foto / bukti",
    short: "Foto bukti",
    measures: "Ya — jika bukti foto terunggah",
    purpose: "Mewajibkan unggah foto atau dokumen pendukung, dengan pertanyaan buatan pengguna bila perlu.",
    hint: "Cocok untuk tugas lapangan, olahraga, atau pekerjaan yang perlu bukti visual.",
  },
  approval: {
    value: "approval",
    label: "Persetujuan / verifikasi",
    short: "Persetujuan",
    measures: "Ya — setelah disetujui orang lain",
    purpose: "Kamu menandai selesai, lalu partner memverifikasi di halaman Persetujuan sebelum resmi selesai.",
    hint: "Cocok untuk kerja tim, inspeksi, atau tugas yang wajib disetujui.",
  },
};

export const COMPLETION_DECISION_TABLE: { method: string; measures: string; purpose: string }[] = [
  {
    method: "Boolean (centang)",
    measures: COMPLETION_METHOD_META.boolean.measures,
    purpose: COMPLETION_METHOD_META.boolean.purpose,
  },
  {
    method: "Status / alur kerja",
    measures: COMPLETION_METHOD_META.status.measures,
    purpose: COMPLETION_METHOD_META.status.purpose,
  },
  {
    method: "Subtask / checklist",
    measures: COMPLETION_METHOD_META.subtask.measures,
    purpose: COMPLETION_METHOD_META.subtask.purpose,
  },
  {
    method: "File / lampiran",
    measures: COMPLETION_METHOD_META.attachment.measures,
    purpose: COMPLETION_METHOD_META.attachment.purpose,
  },
  {
    method: "Activity log / jejak audit",
    measures: COMPLETION_METHOD_META.activity_log.measures,
    purpose: COMPLETION_METHOD_META.activity_log.purpose,
  },
  {
    method: "Foto / bukti",
    measures: COMPLETION_METHOD_META.photo_evidence.measures,
    purpose: COMPLETION_METHOD_META.photo_evidence.purpose,
  },
  {
    method: "Persetujuan / verifikasi",
    measures: COMPLETION_METHOD_META.approval.measures,
    purpose: COMPLETION_METHOD_META.approval.purpose,
  },
];

export const COMPLETION_COMPLEXITY_WARNING =
  "Metode yang lebih kompleks (status, subtask, file, foto, dan persetujuan) lebih sulit dituntaskan tetapi mengukur keberhasilan lebih baik. Pilih yang paling jujur dan masih sanggup kamu jalankan setiap hari.";

export const COMPLETION_COIN_NOTE =
  "Apa pun metodenya, satu taktik tetap dihitung 1 taktik dan mendapat 1 base coin saat selesai. Subtask, file, dan bukti tidak menambah base coin.";

export function isCompletionMethod(value: unknown): value is CompletionMethod {
  return typeof value === "string" && (COMPLETION_METHODS as readonly string[]).includes(value);
}

export function completionMethodLabel(value: string | null | undefined): string {
  return isCompletionMethod(value) ? COMPLETION_METHOD_META[value].label : COMPLETION_METHOD_META.boolean.label;
}

export function completionMethodShort(value: string | null | undefined): string {
  return isCompletionMethod(value) ? COMPLETION_METHOD_META[value].short : COMPLETION_METHOD_META.boolean.short;
}

/** Metode yang menyelesaikan taktik lewat centang / bukti eksekusi lama (check, count, note). */
export function usesManualEvidence(method: CompletionMethod): boolean {
  return method === "boolean" || method === "activity_log";
}

export function fileKindForMethod(method: CompletionMethod): "attachment" | "photo_evidence" | null {
  if (method === "attachment") return "attachment";
  if (method === "photo_evidence") return "photo_evidence";
  return null;
}

// ---------------------------------------------------------------------------
// Status / alur kerja
// ---------------------------------------------------------------------------

export const WORKFLOW_STATUSES = ["TODO", "IN_PROGRESS", "BLOCKED", "IN_REVIEW", "DONE"] as const;
export type WorkflowStatus = (typeof WORKFLOW_STATUSES)[number];

export const WORKFLOW_STATUS_LABEL: Record<WorkflowStatus, string> = {
  TODO: "Belum mulai",
  IN_PROGRESS: "Dikerjakan",
  BLOCKED: "Terhambat",
  IN_REVIEW: "Ditinjau",
  DONE: "Selesai",
};

export function isWorkflowStatus(value: unknown): value is WorkflowStatus {
  return typeof value === "string" && (WORKFLOW_STATUSES as readonly string[]).includes(value);
}

export function workflowStatusLabel(value: string | null | undefined): string {
  return isWorkflowStatus(value) ? WORKFLOW_STATUS_LABEL[value] : WORKFLOW_STATUS_LABEL.TODO;
}

// ---------------------------------------------------------------------------
// Progres subtask
// ---------------------------------------------------------------------------

export type SubtaskProgress = { total: number; completed: number; percent: number; complete: boolean };

export function subtaskProgress(items: { done: boolean }[]): SubtaskProgress {
  const total = items.length;
  const completed = items.filter((item) => item.done).length;
  const percent = total ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent, complete: total > 0 && completed === total };
}

// ---------------------------------------------------------------------------
// Alias metode untuk format teks
// ---------------------------------------------------------------------------

const METHOD_ALIASES: Record<string, CompletionMethod> = {
  boolean: "boolean",
  centang: "boolean",
  cek: "boolean",
  check: "boolean",
  status: "status",
  alur: "status",
  "alur kerja": "status",
  "status / alur kerja": "status",
  workflow: "status",
  subtask: "subtask",
  checklist: "subtask",
  "sub-task": "subtask",
  attachment: "attachment",
  lampiran: "attachment",
  file: "attachment",
  activity_log: "activity_log",
  "activity log": "activity_log",
  aktivitas: "activity_log",
  "jejak audit": "activity_log",
  audit: "activity_log",
  photo_evidence: "photo_evidence",
  photo: "photo_evidence",
  foto: "photo_evidence",
  bukti: "photo_evidence",
  "foto bukti": "photo_evidence",
  approval: "approval",
  persetujuan: "approval",
  verifikasi: "approval",
};

export function parseCompletionMethod(value: string): CompletionMethod | null {
  const key = value.trim().toLowerCase().replace(/\s+/g, " ");
  return METHOD_ALIASES[key] ?? null;
}

// ---------------------------------------------------------------------------
// Ringkasan aktivitas
// ---------------------------------------------------------------------------

export type ActivityLike = {
  kind: string;
  from_value: string | null;
  to_value: string | null;
  actor_label: string;
};

export function activityDescription(activity: ActivityLike): string {
  const actor = activity.actor_label || "Pengguna";
  switch (activity.kind) {
    case "completed":
      return `${actor} menandai selesai`;
    case "uncompleted":
      return `${actor} membatalkan tanda selesai`;
    case "status_changed":
      return `${actor} mengubah status: ${workflowStatusLabel(activity.from_value)} → ${workflowStatusLabel(activity.to_value)}`;
    case "subtask_completed":
      return `${actor} menyelesaikan satu subtask`;
    case "subtask_uncompleted":
      return `${actor} membatalkan satu subtask`;
    case "file_uploaded":
      return `${actor} mengunggah lampiran`;
    case "file_removed":
      return `${actor} menghapus lampiran`;
    case "approval_submitted":
      return `${actor} mengajukan persetujuan`;
    case "approval_approved":
      return `${actor} menyetujui penyelesaian`;
    case "approval_rejected":
      return `${actor} menolak penyelesaian`;
    case "updated":
      return `${actor} memperbarui taktik`;
    default:
      return `${actor} memperbarui catatan aktivitas`;
  }
}

// ---------------------------------------------------------------------------
// Tipe tampilan bersama (dipakai server & klien)
// ---------------------------------------------------------------------------

export type SubtaskItem = { id: string; title: string; done: boolean };

export type TacticFileKind = "attachment" | "photo_evidence";

export type TacticFileItem = {
  id: string;
  kind: TacticFileKind;
  file_name: string;
  mime_type: string | null;
  size_bytes: number | null;
  answer: string;
  url: string | null;
  created_at: string;
};

export type ActivityItem = {
  id: string;
  log_date: string | null;
  kind: string;
  from_value: string | null;
  to_value: string | null;
  actor_label: string;
  created_at: string;
};

export type ApprovalStatus = "pending" | "approved" | "rejected" | "cancelled";

export type ApprovalItem = {
  id: string;
  log_date: string;
  requester_id: string;
  approver_id: string;
  status: ApprovalStatus;
  note: string;
  review_note: string;
  created_at: string;
  decided_at: string | null;
};

// ---------------------------------------------------------------------------
// Subtask: parsing dari textarea / teks
// ---------------------------------------------------------------------------

/** Pisahkan subtask dari textarea: satu per baris, atau titik koma. */
export function parseSubtaskLines(raw: string | null | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[\n;]+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function validateSubtaskTitles(titles: string[]): string | null {
  if (titles.length > 30) return "Maksimal 30 subtask per taktik.";
  if (titles.some((title) => title.length > 200)) return "Judul subtask maksimal 200 karakter.";
  return null;
}

export function subtaskTitlesToText(titles: string[]): string {
  return titles.join("\n");
}

export function fileSizeLabel(size: number | null | undefined): string {
  if (size === null || size === undefined || !Number.isFinite(size) || size < 0) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export type ApprovalQueueItem = {
  id: string;
  tactic_id: string;
  log_date: string;
  requester_id: string;
  approver_id: string;
  status: ApprovalStatus;
  note: string;
  review_note: string;
  created_at: string;
  decided_at: string | null;
  tactic_title: string;
  goal_title: string;
  completion_method: CompletionMethod;
  evidence_question: string;
  requester_name: string;
  approver_name: string;
  log: { done: boolean; count: number; note: string; completed_at: string | null } | null;
  subtasks: SubtaskItem[];
  files: TacticFileItem[];
  activities: ActivityItem[];
};

export type ApprovalInbox = {
  incoming: ApprovalQueueItem[];
  outgoing: ApprovalQueueItem[];
  unavailable: boolean;
};
