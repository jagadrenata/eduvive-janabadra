"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  CircleDot,
  Clock,
  Coins,
  FileText,
  History,
  Image as ImageIcon,
  ListChecks,
  Loader2,
  Minus,
  Paperclip,
  Pencil,
  Plus,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CompletionGuide } from "@/components/completion-guide";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { EvidenceType } from "@/lib/schedule";
import {
  activityDescription,
  completionMethodShort,
  fileSizeLabel,
  subtaskProgress,
  usesManualEvidence,
  WORKFLOW_STATUSES,
  WORKFLOW_STATUS_LABEL,
  type ActivityItem,
  type ApprovalItem,
  type CompletionMethod,
  type SubtaskItem,
  type TacticFileItem,
  type TacticFileKind,
  type WorkflowStatus,
} from "@/lib/completion";
import { formatClock, localParts, parseClock, toTimeInput } from "@/lib/time";
import { useOnline } from "@/components/online";
import { enqueueOffline, newClientId, type QueuedMutation } from "@/lib/offline-queue";
import { removeTacticFileObject, uploadTacticFile } from "@/lib/tactic-upload";
import {
  addTacticFile,
  deleteTacticFile,
  saveDailyNote,
  setCompletionTime,
  setLog,
  setSubtaskLog,
  setTacticFileAnswer,
  setWorkflowStatus,
  submitTacticApproval,
} from "./actions";

export type ChecklistItem = {
  id: string;
  title: string;
  goal: string;
  evidence_type: EvidenceType;
  count_target: number | null;
  due_label: string | null;
  /** Jam biasa taktik ini diselesaikan (menit-dalam-hari), dari kebiasaan 4 minggu terakhir. */
  usual: number | null;
  /** Jam mulai taktik bila diisi di wizard (fallback saran jam). */
  startMinutes: number | null;
  completion_method: CompletionMethod;
  evidence_question: string;
  approver_id: string | null;
  subtasks: SubtaskItem[];
  files: TacticFileItem[];
  activities: ActivityItem[];
  approval: ApprovalItem | null;
};

type LogState = {
  done: boolean;
  count: number;
  note: string;
  completedMinutes: number | null;
  workflowStatus: WorkflowStatus | null;
};
const EMPTY: LogState = { done: false, count: 0, note: "", completedMinutes: null, workflowStatus: null };

export function Checklist({
  date,
  items,
  initialLogs,
  initialNote,
  isToday,
  timezone,
  nowMinutes,
  preview = false,
  baseCoin = 0,
  partners,
  userId,
}: {
  date: string;
  items: ChecklistItem[];
  initialLogs: Record<string, LogState>;
  initialNote: string;
  isToday: boolean;
  timezone: string;
  /** Base coin per taktik yang selesai, dihitung dari sisa pool ÷ sisa kemunculan terjadwal. */
  baseCoin?: number;
  /** Jam server saat halaman dirender, untuk menandai taktik yang lewat dari jam biasanya. */
  nowMinutes: number;
  /** Pratinjau belum berbayar: semua kontrol dinonaktifkan dan tidak ada log yang ditulis. */
  preview?: boolean;
  partners: { id: string; name: string }[];
  userId: string;
}) {
  const [logs, setLogs] = useState<Record<string, LogState>>(initialLogs);
  const [subtasks, setSubtasks] = useState<Record<string, SubtaskItem[]>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.subtasks])),
  );
  const [files, setFiles] = useState<Record<string, TacticFileItem[]>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.files])),
  );
  const [approvals, setApprovals] = useState<Record<string, ApprovalItem | null>>(() =>
    Object.fromEntries(items.map((item) => [item.id, item.approval])),
  );
  const [busy, setBusy] = useState<Record<string, boolean>>({});
  const [approvalNote, setApprovalNote] = useState<Record<string, string>>({});
  const [approvalApprover, setApprovalApprover] = useState<Record<string, string>>({});
  const [queued, setQueued] = useState<Set<string>>(new Set());
  const [, startTransition] = useTransition();
  const online = useOnline();
  const router = useRouter();

  useEffect(() => {
    const onSynced = () => {
      setQueued(new Set());
      router.refresh();
    };
    window.addEventListener("eduvive:synced", onSynced);
    return () => window.removeEventListener("eduvive:synced", onSynced);
  }, [router]);

  function markBusy(id: string, value: boolean) {
    setBusy((prev) => {
      if (value) return prev[id] ? prev : { ...prev, [id]: true };
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }

  function markQueued(id: string) {
    setQueued((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }

  function clearQueued(id: string) {
    setQueued((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  async function enqueueFromAction(id: string, mutation: QueuedMutation) {
    try {
      await enqueueOffline(mutation);
      markQueued(id);
      toast.info("Tersimpan offline. Perubahan menunggu sinkron.", { id: "checklist-save" });
      return true;
    } catch {
      toast.error("Gagal menyimpan offline. Coba lagi saat koneksi stabil.");
      return false;
    }
  }

  const doneCount = items.filter((i) => logs[i.id]?.done).length;
  const percent = items.length ? Math.round((doneCount / items.length) * 100) : 0;
  const groups = Array.from(new Set(items.map((i) => i.goal)));

  function save(item: ChecklistItem, patch: Partial<LogState>, payload: { done?: boolean; count?: number; note?: string }) {
    if (preview) return;
    const previous = logs[item.id];
    // Optimistic update: tampilkan perubahan dulu, kembalikan bila gagal.
    setLogs((l) => {
      const current = l[item.id] ?? EMPTY;
      const next = { ...current, ...patch };
      if (item.evidence_type === "count") next.done = next.count >= (item.count_target ?? 1);
      if (item.evidence_type === "note" && patch.note !== undefined) next.done = patch.note.trim().length > 0;
      // Jam selesai langsung tampil; server mengirim jam resminya sesudah tersimpan.
      if (next.done && !current.done) next.completedMinutes = isToday ? localParts(Date.now(), timezone).minutes : null;
      if (!next.done) next.completedMinutes = null;
      return { ...l, [item.id]: next };
    });
    const clientId = newClientId();
    const mutation: QueuedMutation = { kind: "log", payload: { tactic_id: item.id, date, ...payload, client_id: clientId } };
    if (!online) {
      // Mode offline (PRD F18.3-F18.4): simpan di antrean IndexedDB dengan client_id unik.
      startTransition(async () => {
        await enqueueFromAction(item.id, mutation);
      });
      return;
    }
    startTransition(async () => {
      try {
        const result = await setLog({ tactic_id: item.id, date, ...payload, client_id: clientId });
        if (!result.ok) {
          // Status online di browser bisa basi: bila jaringan putus, antrekan tanpa membuang perubahan.
          if (typeof navigator !== "undefined" && !navigator.onLine) {
            await enqueueFromAction(item.id, mutation);
            return;
          }
          setLogs((l) => ({ ...l, [item.id]: previous ?? EMPTY }));
          toast.error(result.error);
        } else {
          clearQueued(item.id);
          setLogs((l) => ({
            ...l,
            [item.id]: { ...(l[item.id] ?? EMPTY), done: result.done, count: result.count, completedMinutes: result.completedMinutes },
          }));
          // Ambil ulang base coin & jejak aktivitas terbaru dari server.
          if (result.done !== Boolean(previous?.done)) router.refresh();
          else if (item.completion_method === "activity_log") router.refresh();
          toast.success("Progres tersimpan.", { id: "checklist-save" });
        }
      } catch {
        // Server action gagal karena jaringan: simpan ke antrean dan pertahankan tampilan optimistis.
        await enqueueFromAction(item.id, mutation);
      }
    });
  }

  async function changeStatus(item: ChecklistItem, status: WorkflowStatus) {
    if (preview || busy[item.id]) return;
    const previous = logs[item.id] ?? EMPTY;
    setLogs((l) => ({
      ...l,
      [item.id]: {
        ...(l[item.id] ?? EMPTY),
        workflowStatus: status,
        done: status === "DONE",
        completedMinutes:
          status === "DONE" ? (previous.completedMinutes ?? (isToday ? localParts(Date.now(), timezone).minutes : null)) : null,
      },
    }));
    markBusy(item.id, true);
    try {
      const result = await setWorkflowStatus({ tactic_id: item.id, date, status });
      if (!result.ok) {
        setLogs((l) => ({ ...l, [item.id]: previous }));
        toast.error(result.error);
        return;
      }
      setLogs((l) => ({
        ...l,
        [item.id]: {
          ...(l[item.id] ?? EMPTY),
          workflowStatus: result.workflowStatus,
          done: result.done,
          completedMinutes: result.completedMinutes,
        },
      }));
      toast.success("Status tersimpan.", { id: "checklist-save" });
      router.refresh();
    } catch {
      setLogs((l) => ({ ...l, [item.id]: previous }));
      toast.error("Status gagal disimpan. Coba lagi.");
    } finally {
      markBusy(item.id, false);
    }
  }

  async function toggleSubtask(item: ChecklistItem, subtask: SubtaskItem) {
    if (preview || busy[item.id]) return;
    const previousSubtasks = subtasks[item.id] ?? [];
    const previousLog = logs[item.id] ?? EMPTY;
    const nextDone = !subtask.done;
    const optimistic = previousSubtasks.map((row) => (row.id === subtask.id ? { ...row, done: nextDone } : row));
    setSubtasks((s) => ({ ...s, [item.id]: optimistic }));
    const progress = subtaskProgress(optimistic);
    setLogs((l) => ({
      ...l,
      [item.id]: {
        ...(l[item.id] ?? EMPTY),
        done: progress.complete,
        completedMinutes: progress.complete
          ? (previousLog.completedMinutes ?? (isToday ? localParts(Date.now(), timezone).minutes : null))
          : null,
      },
    }));
    markBusy(item.id, true);
    try {
      const result = await setSubtaskLog({
        tactic_id: item.id,
        subtask_id: subtask.id,
        date,
        done: nextDone,
      });
      if (!result.ok) {
        setSubtasks((s) => ({ ...s, [item.id]: previousSubtasks }));
        setLogs((l) => ({ ...l, [item.id]: previousLog }));
        toast.error(result.error);
        return;
      }
      setLogs((l) => ({
        ...l,
        [item.id]: { ...(l[item.id] ?? EMPTY), done: result.done, completedMinutes: result.completedMinutes },
      }));
      toast.success(nextDone ? "Subtask selesai." : "Subtask dibuka lagi.", { id: "checklist-save" });
      router.refresh();
    } catch {
      setSubtasks((s) => ({ ...s, [item.id]: previousSubtasks }));
      setLogs((l) => ({ ...l, [item.id]: previousLog }));
      toast.error("Subtask gagal disimpan. Coba lagi.");
    } finally {
      markBusy(item.id, false);
    }
  }

  async function uploadFiles(item: ChecklistItem, fileList: File[], answer = "") {
    if (preview || busy[item.id] || !fileList.length) return;
    markBusy(item.id, true);
    const kind: TacticFileKind = item.completion_method === "photo_evidence" ? "photo_evidence" : "attachment";
    let uploaded = 0;
    let lastError: string | null = null;
    try {
      for (let index = 0; index < fileList.length; index++) {
        const file = fileList[index];
        const up = await uploadTacticFile(userId, file);
        if (!up.ok) {
          lastError = up.error;
          break;
        }
        try {
          const result = await addFileRecord(item, kind, up, index === 0 ? answer : "");
          if (!result.ok) {
            await removeTacticFileObject(up.path);
            lastError = result.error;
            break;
          }
          uploaded++;
          setFiles((f) => ({ ...f, [item.id]: [...(f[item.id] ?? []), result.file] }));
          setLogs((l) => ({
            ...l,
            [item.id]: { ...(l[item.id] ?? EMPTY), done: result.done, completedMinutes: result.completedMinutes },
          }));
        } catch {
          await removeTacticFileObject(up.path);
          lastError = "File gagal dicatat. Coba lagi.";
          break;
        }
      }
    } finally {
      markBusy(item.id, false);
    }
    if (lastError) toast.error(lastError);
    if (uploaded > 0) {
      toast.success(uploaded === 1 ? "File tersimpan." : `${uploaded} file tersimpan.`);
      router.refresh();
    }
  }

  async function addFileRecord(
    item: ChecklistItem,
    kind: TacticFileKind,
    up: { path: string; name: string; mimeType: string; sizeBytes: number },
    answer: string,
  ) {
    return addTacticFile({
      tactic_id: item.id,
      date,
      kind,
      storage_path: up.path,
      file_name: up.name,
      mime_type: up.mimeType || null,
      size_bytes: up.sizeBytes,
      answer: item.completion_method === "photo_evidence" && answer.trim() ? answer.trim() : undefined,
    });
  }

  async function removeFile(item: ChecklistItem, file: TacticFileItem) {
    if (preview || busy[item.id]) return;
    const previousFiles = files[item.id] ?? [];
    const previousLog = logs[item.id] ?? EMPTY;
    setFiles((f) => ({ ...f, [item.id]: previousFiles.filter((row) => row.id !== file.id) }));
    markBusy(item.id, true);
    try {
      const result = await deleteTacticFile(file.id);
      if (!result.ok) {
        setFiles((f) => ({ ...f, [item.id]: previousFiles }));
        toast.error(result.error);
        return;
      }
      setLogs((l) => ({
        ...l,
        [item.id]: { ...(l[item.id] ?? EMPTY), done: result.done, completedMinutes: result.completedMinutes },
      }));
      toast.success("File dihapus.");
      router.refresh();
    } catch {
      setFiles((f) => ({ ...f, [item.id]: previousFiles }));
      setLogs((l) => ({ ...l, [item.id]: previousLog }));
      toast.error("File gagal dihapus. Coba lagi.");
    } finally {
      markBusy(item.id, false);
    }
  }

  async function saveFileAnswer(item: ChecklistItem, file: TacticFileItem, answer: string) {
    if (preview) return;
    try {
      const result = await setTacticFileAnswer(file.id, answer);
      if (!result.ok) {
        toast.error(result.error ?? "Jawaban gagal disimpan.");
        return;
      }
      setFiles((f) => ({
        ...f,
        [item.id]: (f[item.id] ?? []).map((row) => (row.id === file.id ? { ...row, answer: answer.trim() } : row)),
      }));
      toast.success("Jawaban tersimpan.", { id: "checklist-save" });
    } catch {
      toast.error("Jawaban gagal disimpan. Coba lagi.");
    }
  }

  async function submitApproval(item: ChecklistItem) {
    if (preview || busy[item.id]) return;
    const defaultApprover = item.approver_id ?? (partners.length === 1 ? partners[0].id : "");
    const approverId = approvalApprover[item.id] ?? defaultApprover;
    if (!approverId) {
      toast.error("Pilih verifikator terlebih dahulu.");
      return;
    }
    const note = approvalNote[item.id] ?? "";
    markBusy(item.id, true);
    try {
      const result = await submitTacticApproval({
        tactic_id: item.id,
        date,
        approver_id: approverId,
        note: note.trim() || undefined,
      });
      if (!result.ok) {
        toast.error(result.error);
        return;
      }
      setApprovals((a) => ({
        ...a,
        [item.id]: {
          id: result.approval.id,
          log_date: date,
          requester_id: userId,
          approver_id: result.approval.approver_id,
          status: "pending",
          note: result.approval.note,
          review_note: "",
          created_at: new Date().toISOString(),
          decided_at: null,
        },
      }));
      setApprovalNote((n) => ({ ...n, [item.id]: "" }));
      toast.success("Pengajuan persetujuan dikirim ke verifikator.");
      router.refresh();
    } catch {
      toast.error("Pengajuan gagal dikirim. Coba lagi.");
    } finally {
      markBusy(item.id, false);
    }
  }

  return (
    <div className="grid gap-5">
      <div className="surface grid gap-3 rounded-2xl p-4 sm:p-5">
        <div className="flex items-end justify-between gap-3">
          <div className="grid gap-1">
            <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Kemajuan hari ini</p>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              <strong className="text-2xl font-bold tracking-[-0.03em] text-foreground tabular">{doneCount}</strong> dari{" "}
              <span className="font-medium text-foreground tabular">{items.length}</span> taktik selesai
            </p>
          </div>
          <div className="grid justify-items-end gap-0.5">
            <span className="text-2xl font-bold tracking-[-0.03em] tabular" aria-hidden>
              {percent}%
            </span>
            <span className="text-[11px] text-muted-foreground">{percent === 100 ? "Tuntas" : percent >= 50 ? "Seimbang" : "Mulai pelan"}</span>
          </div>
        </div>
        <Progress value={percent} aria-label={`Kemajuan hari ini ${percent} persen`} className="h-2" />
      </div>

      {groups.map((goal) => {
        const groupItems = items.filter((i) => i.goal === goal);
        const groupDone = groupItems.filter((i) => logs[i.id]?.done).length;
        return (
          <section key={goal} className="grid gap-2.5" aria-label={goal}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 px-0.5">
              <h2 className="text-sm font-semibold leading-snug text-foreground">{goal}</h2>
              <span className="text-xs text-muted-foreground tabular">
                {groupDone}/{groupItems.length} selesai
              </span>
            </div>
            <ul className="surface divide-y divide-border overflow-hidden rounded-2xl">
              {groupItems.map((item) => {
                const log = logs[item.id] ?? EMPTY;
                const method = item.completion_method;
                const manual = usesManualEvidence(method);
                const itemBusy = Boolean(busy[item.id]);
                const itemSubtasks = subtasks[item.id] ?? item.subtasks;
                const itemFiles = files[item.id] ?? item.files;
                const approval = approvals[item.id] ?? item.approval;
                const progress = subtaskProgress(itemSubtasks);
                const currentStatus: WorkflowStatus = log.workflowStatus ?? "TODO";

                return (
                  <li key={item.id} className="grid gap-3 p-4">
                    <div className="flex items-start gap-3">
                      {manual && item.evidence_type === "check" ? (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={log.done}
                          aria-label={item.title}
                          aria-disabled={preview || undefined}
                          disabled={preview}
                          onClick={() => save(item, { done: !log.done }, { done: !log.done })}
                          className={cn(
                            "grid size-11 shrink-0 place-items-center rounded-xl border-2 transition-[background-color,border-color,transform] duration-150 ease-out-soft active:scale-95 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60",
                            log.done
                              ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25"
                              : "border-input bg-card hover:border-primary/60",
                          )}
                        >
                          {log.done ? <Check className="size-5" strokeWidth={2.5} aria-hidden /> : null}
                        </button>
                      ) : (
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-11 shrink-0 place-items-center rounded-xl border-2",
                            log.done
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-dashed border-input bg-muted/30 text-muted-foreground",
                          )}
                        >
                          {log.done ? (
                            <Check className="size-5" strokeWidth={2.5} />
                          ) : !manual ? (
                            <MethodGlyph method={method} />
                          ) : null}
                        </span>
                      )}
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p
                          className={cn(
                            "text-[0.9375rem] font-medium leading-snug text-pretty",
                            log.done && "text-muted-foreground line-through decoration-1",
                          )}
                        >
                          {item.title}
                          {queued.has(item.id) ? (
                            <span className="ml-2 inline-flex items-center rounded-md border border-warning/50 bg-warning/10 px-1.5 py-0.5 align-middle text-[11px] font-normal text-foreground">
                              Belum tersinkron
                            </span>
                          ) : null}
                        </p>
                        {item.due_label ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.due_label}</p> : null}
                        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                          Metode: <span className="font-medium text-foreground">{completionMethodShort(method)}</span>
                          {method === "subtask" ? ` · ${progress.completed}/${progress.total} subtask` : null}
                          {method === "status" ? ` · ${WORKFLOW_STATUS_LABEL[currentStatus]}` : null}
                        </p>
                        {baseCoin > 0 ? (
                          <p className="mt-1 flex items-center gap-1.5 text-xs leading-relaxed text-muted-foreground">
                            <Coins className="size-3 shrink-0 text-primary" aria-hidden />
                            <span>
                              Base coin{" "}
                              <strong className="font-semibold text-foreground tabular">
                                +{baseCoin.toLocaleString("id-ID")} EV Coin
                              </strong>{" "}
                              saat selesai
                            </span>
                          </p>
                        ) : null}
                        <TimeLine
                          id={item.id}
                          done={log.done}
                          completedMinutes={log.completedMinutes}
                          usual={item.usual}
                          startMinutes={item.startMinutes}
                          late={isToday && item.usual !== null && nowMinutes >= item.usual + 45}
                          title={item.title}
                          preview={preview}
                          onSave={async (time) => {
                            const applyLocal = () =>
                              setLogs((l) => ({
                                ...l,
                                [item.id]: { ...(l[item.id] ?? EMPTY), completedMinutes: time === null ? null : parseClock(time) },
                              }));
                            const saveOffline = async () => {
                              try {
                                await enqueueOffline({ kind: "time", payload: { tacticId: item.id, date, time, client_id: newClientId() } });
                              } catch {
                                toast.error("Jam selesai gagal disimpan offline.");
                                return false;
                              }
                              applyLocal();
                              markQueued(item.id);
                              toast.info("Jam selesai disimpan offline. Akan disinkronkan saat online.");
                              return true;
                            };
                            if (!online) return saveOffline();
                            try {
                              const result = await setCompletionTime(item.id, date, time);
                              if (!result.ok) {
                                if (typeof navigator !== "undefined" && !navigator.onLine) return saveOffline();
                                toast.error(result.error);
                                return false;
                              }
                              clearQueued(item.id);
                              setLogs((l) => ({ ...l, [item.id]: { ...(l[item.id] ?? EMPTY), completedMinutes: result.completedMinutes } }));
                              toast.success("Jam selesai tersimpan.", { id: "checklist-save" });
                              return true;
                            } catch {
                              return saveOffline();
                            }
                          }}
                        />
                        {manual && item.evidence_type !== "check" ? (
                          <p className="sr-only" aria-live="polite">
                            {log.done ? "Selesai" : "Belum selesai"}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {manual && item.evidence_type === "count" ? (
                      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3 sm:pl-14">
                        <span className="text-xs font-medium text-muted-foreground">Hitungan selesai</span>
                        <div className="flex items-center gap-1.5" role="group" aria-label={`Hitungan ${item.title}`}>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-lg"
                            onClick={() => save(item, { count: Math.max(0, log.count - 1) }, { count: Math.max(0, log.count - 1) })}
                            disabled={preview || log.count === 0}
                            aria-label="Kurangi satu"
                          >
                            <Minus aria-hidden />
                          </Button>
                          <span className="min-w-12 text-center text-sm font-semibold tabular" aria-live="polite">
                            {log.count}/{item.count_target}
                          </span>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon-lg"
                            onClick={() => save(item, { count: log.count + 1 }, { count: log.count + 1 })}
                            aria-label="Tambah satu"
                            disabled={preview}
                          >
                            <Plus aria-hidden />
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {manual && item.evidence_type === "note" ? (
                      <NoteField
                        id={`note-${item.id}`}
                        label={`Catatan bukti untuk ${item.title}`}
                        initial={log.note}
                        preview={preview}
                        onSave={(note) => save(item, { note }, { note })}
                      />
                    ) : null}

                    {method === "status" ? (
                      <div className="grid gap-2 border-t border-border/60 pt-3 sm:pl-14">
                        <Label htmlFor={`status-${item.id}`} className="text-xs font-medium text-muted-foreground">
                          Status alur kerja
                        </Label>
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            id={`status-${item.id}`}
                            className="h-11 w-full max-w-56 rounded-lg border border-input bg-card px-3 text-base outline-none transition-colors hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60 md:h-10 md:text-sm"
                            value={currentStatus}
                            disabled={preview || itemBusy}
                            onChange={(event) => void changeStatus(item, event.target.value as WorkflowStatus)}
                          >
                            {WORKFLOW_STATUSES.map((status) => (
                              <option key={status} value={status}>
                                {WORKFLOW_STATUS_LABEL[status]}
                              </option>
                            ))}
                          </select>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium",
                              statusTone(currentStatus),
                            )}
                          >
                            <CircleDot className="size-3" aria-hidden />
                            {currentStatus}
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Taktik dihitung selesai hanya saat status <strong className="text-foreground">Selesai (DONE)</strong>.
                        </p>
                      </div>
                    ) : null}

                    {method === "subtask" ? (
                      <div className="grid gap-2.5 border-t border-border/60 pt-3 sm:pl-14">
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-xs font-medium text-muted-foreground">Progres subtask</span>
                          <span className="text-xs font-semibold tabular" aria-live="polite">
                            {progress.completed}/{progress.total} · {progress.percent}%
                          </span>
                        </div>
                        <Progress value={progress.percent} aria-label={`Progres subtask ${progress.percent} persen`} className="h-1.5" />
                        {itemSubtasks.length ? (
                          <ul className="grid gap-1.5">
                            {itemSubtasks.map((subtask) => (
                              <li key={subtask.id}>
                                <button
                                  type="button"
                                  role="checkbox"
                                  aria-checked={subtask.done}
                                  disabled={preview || itemBusy}
                                  onClick={() => void toggleSubtask(item, subtask)}
                                  className="flex min-h-11 w-full items-start gap-2.5 rounded-lg px-1.5 py-1.5 text-left text-sm transition-colors hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 md:min-h-10"
                                >
                                  <span
                                    aria-hidden
                                    className={cn(
                                      "mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border-2",
                                      subtask.done
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-input bg-card",
                                    )}
                                  >
                                    {subtask.done ? <Check className="size-3.5" strokeWidth={3} /> : null}
                                  </span>
                                  <span
                                    className={cn(
                                      "leading-snug text-pretty",
                                      subtask.done && "text-muted-foreground line-through decoration-1",
                                    )}
                                  >
                                    {subtask.title}
                                  </span>
                                </button>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="rounded-lg border border-dashed border-border bg-muted/20 p-3 text-xs leading-relaxed text-muted-foreground">
                            Belum ada subtask untuk taktik ini. Tambahkan daftarnya di halaman{" "}
                            <Link href="/rencana/target" className="text-primary underline-offset-4 hover:underline">
                              Target dan taktik
                            </Link>
                            .
                          </p>
                        )}
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Selesai hanya jika semua subtask (100%) dikerjakan. Base coin tetap 1 taktik, bukan per subtask.
                        </p>
                      </div>
                    ) : null}

                    {method === "attachment" || method === "photo_evidence" ? (
                      <MethodFiles
                        item={item}
                        files={itemFiles}
                        preview={preview}
                        busy={itemBusy}
                        onUpload={(fileList, answer) => void uploadFiles(item, fileList, answer)}
                        onDelete={(file) => void removeFile(item, file)}
                        onAnswer={(file, answer) => void saveFileAnswer(item, file, answer)}
                      />
                    ) : null}

                    {method === "approval" ? (
                      <ApprovalSection
                        item={item}
                        approval={approval}
                        partners={partners}
                        preview={preview}
                        busy={itemBusy}
                        approverId={approvalApprover[item.id] ?? item.approver_id ?? (partners.length === 1 ? partners[0].id : "")}
                        note={approvalNote[item.id] ?? ""}
                        timezone={timezone}
                        onApproverChange={(value) => setApprovalApprover((prev) => ({ ...prev, [item.id]: value }))}
                        onNoteChange={(value) => setApprovalNote((prev) => ({ ...prev, [item.id]: value }))}
                        onSubmit={() => void submitApproval(item)}
                      />
                    ) : null}

                    {method === "activity_log" ? <ActivityTimeline activities={item.activities} timezone={timezone} /> : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <details className="group">
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40 focus-visible:outline-none md:min-h-10">
          <ListChecks className="size-4 shrink-0 text-primary" aria-hidden />
          Tabel keputusan metode penyelesaian
        </summary>
        <div className="mt-3">
          <CompletionGuide headingLevel="h2" />
        </div>
      </details>

      {queued.size ? (
        <p role="status" className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed">
          {queued.size} perubahan di halaman ini menunggu sinkron. Tekan tombol sinkron di banner saat sudah online.
        </p>
      ) : null}

      <div className="surface grid gap-3 rounded-2xl p-4 sm:p-5">
        <DailyNote date={date} initial={initialNote} preview={preview} />
      </div>
    </div>
  );
}

function MethodGlyph({ method }: { method: CompletionMethod }) {
  const className = "size-4";
  switch (method) {
    case "status":
      return <CircleDot className={className} />;
    case "subtask":
      return <ListChecks className={className} />;
    case "attachment":
      return <Paperclip className={className} />;
    case "photo_evidence":
      return <Camera className={className} />;
    case "approval":
      return <UserCheck className={className} />;
    case "activity_log":
      return <History className={className} />;
    default:
      return <Check className={className} />;
  }
}

function statusTone(status: WorkflowStatus): string {
  switch (status) {
    case "DONE":
      return "border-success/45 bg-success/10 text-foreground";
    case "BLOCKED":
      return "border-destructive/40 bg-destructive/10 text-foreground";
    case "IN_REVIEW":
      return "border-warning/50 bg-warning/10 text-foreground";
    case "IN_PROGRESS":
      return "border-primary/40 bg-primary/10 text-foreground";
    default:
      return "border-border bg-muted/40 text-muted-foreground";
  }
}

function formatActivityTime(iso: string, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", {
      timeZone: timezone,
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

function ActivityTimeline({ activities, timezone }: { activities: ActivityItem[]; timezone: string }) {
  return (
    <div className="grid gap-2 border-t border-border/60 pt-3 sm:pl-14">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <History className="size-3.5" aria-hidden /> Jejak aktivitas
      </p>
      {activities.length ? (
        <ol className="grid gap-1.5">
          {activities.slice(0, 12).map((activity) => (
            <li key={activity.id} className="flex items-start justify-between gap-3 rounded-lg bg-muted/25 px-2.5 py-1.5 text-xs leading-relaxed">
              <span className="text-foreground">{activityDescription(activity)}</span>
              <time className="shrink-0 text-muted-foreground tabular" dateTime={activity.created_at}>
                {formatActivityTime(activity.created_at, timezone)}
              </time>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">Belum ada riwayat aktivitas untuk taktik ini.</p>
      )}
    </div>
  );
}

function MethodFiles({
  item,
  files,
  preview,
  busy,
  onUpload,
  onDelete,
  onAnswer,
}: {
  item: ChecklistItem;
  files: TacticFileItem[];
  preview: boolean;
  busy: boolean;
  onUpload: (files: File[], answer: string) => void;
  onDelete: (file: TacticFileItem) => void;
  onAnswer: (file: TacticFileItem, answer: string) => void;
}) {
  const isPhoto = item.completion_method === "photo_evidence";
  const [answer, setAnswer] = useState("");
  const accept = isPhoto ? "image/*,application/pdf" : "image/*,application/pdf,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

  return (
    <div className="grid gap-3 border-t border-border/60 pt-3 sm:pl-14">
      {isPhoto ? (
        <div className="grid gap-1.5">
          <Label htmlFor={`photo-answer-${item.id}`}>
            {item.evidence_question ? item.evidence_question : "Keterangan bukti (opsional)"}
          </Label>
          <Input
            id={`photo-answer-${item.id}`}
            value={answer}
            maxLength={1000}
            disabled={preview || busy}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder={item.evidence_question ? "Tulis jawaban singkat" : "Contoh: tugas yang dikerjakan?"}
          />
          {item.evidence_question ? (
            <p className="text-xs leading-relaxed text-muted-foreground">
              Jawaban disimpan bersama bukti yang kamu unggah.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <label
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-input bg-card px-3.5 text-sm font-medium transition-colors hover:bg-muted has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/40 md:min-h-10",
            (preview || busy) && "pointer-events-none opacity-60",
          )}
        >
          <input
            type="file"
            className="sr-only"
            multiple
            accept={accept}
            disabled={preview || busy}
            onChange={(event) => {
              const selected = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (!selected.length) return;
              onUpload(selected, answer);
              if (isPhoto) setAnswer("");
            }}
          />
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Upload className="size-4" aria-hidden />}
          {busy ? "Mengunggah…" : isPhoto ? "Unggah foto bukti" : "Unggah lampiran"}
        </label>
        <span className="text-xs leading-relaxed text-muted-foreground">Maks. 10 MB per file.</span>
      </div>

      {files.length ? (
        <ul className="grid gap-2">
          {files.map((file) => (
            <li key={file.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-2.5">
              {isPhoto && file.mime_type?.startsWith("image/") && file.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- signed URL sementara untuk foto bukti
                <img
                  src={file.url}
                  alt=""
                  aria-hidden
                  className="size-12 shrink-0 rounded-lg border border-border object-cover"
                  loading="lazy"
                />
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
                  {isPhoto ? <ImageIcon className="size-5" /> : <FileText className="size-5" />}
                </span>
              )}
              <div className="min-w-0 flex-1 grid gap-1">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{file.file_name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      {fileSizeLabel(file.size_bytes)}
                      {file.url ? (
                        <>
                          {" · "}
                          <a
                            href={file.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary underline-offset-4 hover:underline"
                          >
                            Buka
                          </a>
                        </>
                      ) : null}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-9 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => onDelete(file)}
                    disabled={preview || busy}
                    aria-label={`Hapus file ${file.file_name}`}
                  >
                    <Trash2 className="size-4" aria-hidden />
                  </Button>
                </div>
                {isPhoto ? (
                  <FileAnswerField file={file} preview={preview || busy} onSave={(value) => onAnswer(file, value)} />
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {isPhoto
            ? "Belum ada foto bukti. Taktik dihitung selesai setelah minimal satu bukti terunggah."
            : "Belum ada lampiran. Taktik dihitung selesai setelah minimal satu file terlampir."}
        </p>
      )}
    </div>
  );
}

function FileAnswerField({ file, preview, onSave }: { file: TacticFileItem; preview: boolean; onSave: (answer: string) => void }) {
  const [value, setValue] = useState(file.answer);
  return (
    <div className="grid gap-1">
      <Label htmlFor={`file-answer-${file.id}`} className="text-[11px] font-normal text-muted-foreground">
        Jawaban / keterangan
      </Label>
      <Input
        id={`file-answer-${file.id}`}
        value={value}
        maxLength={1000}
        disabled={preview}
        onChange={(event) => setValue(event.target.value)}
        onBlur={() => {
          if (value !== file.answer) onSave(value);
        }}
        placeholder="Tulis jawaban singkat"
        className="h-10 text-sm md:h-9"
      />
    </div>
  );
}

function ApprovalSection({
  item,
  approval,
  partners,
  preview,
  busy,
  approverId,
  note,
  timezone,
  onApproverChange,
  onNoteChange,
  onSubmit,
}: {
  item: ChecklistItem;
  approval: ApprovalItem | null;
  partners: { id: string; name: string }[];
  preview: boolean;
  busy: boolean;
  approverId: string;
  note: string;
  timezone: string;
  onApproverChange: (value: string) => void;
  onNoteChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const partnerName = (id: string) => partners.find((partner) => partner.id === id)?.name ?? "partner";
  const status = approval?.status ?? null;
  const canSubmit = !preview && !busy && status !== "approved" && status !== "pending";

  return (
    <div className="grid gap-2.5 border-t border-border/60 pt-3 sm:pl-14">
      {status === "approved" ? (
        <p className="flex items-start gap-2 rounded-xl border border-success/40 bg-success/10 p-3 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
          <span>
            Disetujui oleh <strong className="font-semibold">{partnerName(approval!.approver_id)}</strong>
            {approval?.decided_at ? ` · ${formatActivityTime(approval.decided_at, timezone)}` : ""}. Taktik resmi selesai.
            {approval?.review_note ? <span className="block text-xs text-muted-foreground">Catatan: {approval.review_note}</span> : null}
          </span>
        </p>
      ) : null}

      {status === "pending" ? (
        <p className="flex items-start gap-2 rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed">
          <UserCheck className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Menunggu verifikasi <strong className="font-semibold">{partnerName(approval!.approver_id)}</strong>. Taktik baru resmi selesai
            setelah disetujui di halaman <Link href="/persetujuan" className="text-primary underline-offset-4 hover:underline">Persetujuan</Link>.
            {approval?.note ? <span className="block text-xs text-muted-foreground">Catatan pengajuan: {approval.note}</span> : null}
          </span>
        </p>
      ) : null}

      {status === "rejected" ? (
        <p className="flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/5 p-3 text-sm leading-relaxed">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
          <span>
            Ditolak oleh <strong className="font-semibold">{partnerName(approval!.approver_id)}</strong>. Perbaiki lalu ajukan ulang.
            {approval?.review_note ? <span className="block text-xs text-muted-foreground">Alasan: {approval.review_note}</span> : null}
          </span>
        </p>
      ) : null}

      {status === "cancelled" ? (
        <p className="rounded-xl border border-border bg-muted/30 p-3 text-sm leading-relaxed text-muted-foreground">
          Pengajuan sebelumnya dibatalkan. Kamu bisa mengajukan ulang.
        </p>
      ) : null}

      {canSubmit ? (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor={`approver-${item.id}`} className="text-xs font-medium text-muted-foreground">
              Verifikator
            </Label>
            <select
              id={`approver-${item.id}`}
              className="h-11 w-full max-w-64 rounded-lg border border-input bg-card px-3 text-base outline-none transition-colors hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-60 md:h-10 md:text-sm"
              value={approverId}
              disabled={preview || busy}
              onChange={(event) => onApproverChange(event.target.value)}
            >
              <option value="">Pilih verifikator</option>
              {partners.map((partner) => (
                <option key={partner.id} value={partner.id}>
                  {partner.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`approval-note-${item.id}`} className="text-xs font-medium text-muted-foreground">
              Catatan untuk verifikator (opsional)
            </Label>
            <Textarea
              id={`approval-note-${item.id}`}
              rows={2}
              value={note}
              maxLength={1000}
              disabled={preview || busy}
              onChange={(event) => onNoteChange(event.target.value)}
              placeholder="Contoh: sudah selesai dikerjakan, mohon dicek."
            />
          </div>
          {partners.length ? (
            <Button type="button" onClick={onSubmit} disabled={!canSubmit || !approverId} className="justify-self-start max-sm:w-full">
              {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
              {busy ? "Mengirim…" : status === "rejected" ? "Ajukan ulang persetujuan" : "Ajukan persetujuan"}
            </Button>
          ) : (
            <p className="rounded-xl border border-dashed border-border bg-muted/20 p-3 text-sm leading-relaxed text-muted-foreground">
              Belum ada partner terhubung.{" "}
              <Link href="/partner" className="text-primary underline-offset-4 hover:underline">
                Hubungkan partner di halaman Partner &amp; PPM
              </Link>{" "}
              untuk memakai metode persetujuan.
            </p>
          )}
          <p className="text-xs leading-relaxed text-muted-foreground">
            Taktik baru dihitung selesai dan mendapat base coin setelah verifikator menyetujuinya.
          </p>
        </>
      ) : null}

      {status === "approved" ? null : (
        <p className="text-xs leading-relaxed text-muted-foreground">
          {preview
            ? "Mode pratinjau: pengajuan persetujuan dinonaktifkan."
            : "Metode persetujuan: kamu mengajukan, partner memverifikasi di halaman Persetujuan."}
        </p>
      )}
    </div>
  );
}

/** Baris jam di bawah judul taktik: jam selesai (bisa diubah) atau jam biasanya. */
function TimeLine({
  id,
  done,
  completedMinutes,
  usual,
  startMinutes,
  late,
  title,
  preview,
  onSave,
}: {
  id: string;
  preview: boolean;
  done: boolean;
  completedMinutes: number | null;
  usual: number | null;
  startMinutes: number | null;
  late: boolean;
  title: string;
  onSave: (time: string | null) => Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [pending, startTransition] = useTransition();

  if (preview) {
    if (done) {
      return (
        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="size-3" aria-hidden />
          {completedMinutes !== null ? <span className="tabular">Selesai pukul {formatClock(completedMinutes)}</span> : <span>Jam selesai belum diisi</span>}
        </p>
      );
    }
    if (usual === null && startMinutes === null) return null;
    return (
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3" aria-hidden />
        <span className="tabular">
          {usual !== null ? `Biasanya selesai sekitar ${formatClock(usual)}` : `Disarankan mulai sekitar ${formatClock(startMinutes!)}`}
        </span>
      </p>
    );
  }

  if (done && editing) {
    return (
      <form
        className="mt-1 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            if (await onSave(value || null)) setEditing(false);
          });
        }}
      >
        <label className="sr-only" htmlFor={`time-${id}`}>
          Jam selesai {title}
        </label>
        <Input id={`time-${id}`} type="time" className="h-10 w-32 md:h-9" value={value} onChange={(e) => setValue(e.target.value)} required autoFocus />
        <Button type="submit" size="sm" className="h-10 md:h-8" disabled={pending}>
          Simpan
        </Button>
        <Button type="button" size="sm" variant="ghost" className="h-10 md:h-8" onClick={() => setEditing(false)}>
          Batal
        </Button>
      </form>
    );
  }

  if (done) {
    return (
      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Clock className="size-3" aria-hidden />
        {completedMinutes !== null ? <span className="tabular">Selesai pukul {formatClock(completedMinutes)}</span> : <span>Jam selesai belum diisi</span>}
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded px-1 text-primary underline-offset-4 hover:underline"
          onClick={() => {
            setValue(completedMinutes !== null ? toTimeInput(completedMinutes) : usual !== null ? toTimeInput(usual) : "");
            setEditing(true);
          }}
          aria-label={completedMinutes !== null ? `Ubah jam selesai ${title}` : `Isi jam selesai ${title}`}
        >
          <Pencil className="size-3" aria-hidden />
          {completedMinutes !== null ? "Ubah" : "Isi jam"}
        </button>
      </p>
    );
  }

  if (usual === null && startMinutes === null) return null;
  return (
    <p className={cn("mt-0.5 flex items-center gap-1.5 text-xs", late ? "font-medium text-foreground" : "text-muted-foreground")}>
      <Clock className={cn("size-3", late && "text-warning")} aria-hidden />
      <span className="tabular">
        {usual !== null ? `Biasanya selesai sekitar ${formatClock(usual)}` : `Disarankan mulai sekitar ${formatClock(startMinutes!)}`}
        {late ? " · sudah lewat" : ""}
      </span>
    </p>
  );
}

function NoteField({ id, label, initial, preview, onSave }: { id: string; label: string; initial: string; preview: boolean; onSave: (note: string) => void }) {
  const [value, setValue] = useState(initial);
  return (
    <div className="grid gap-1.5 sm:pl-14">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Textarea
        id={id}
        rows={2}
        value={value}
        placeholder="Tulis buktinya, misalnya topik yang dipelajari."
        disabled={preview}
        onChange={(e) => setValue(e.target.value)}
        onBlur={() => !preview && value !== initial && onSave(value)}
      />
    </div>
  );
}

function DailyNote({ date, initial, preview }: { date: string; initial: string; preview: boolean }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [pending, startTransition] = useTransition();
  const online = useOnline();
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="daily-note">Catatan hari ini (opsional)</Label>
        <p className="text-xs leading-relaxed text-muted-foreground">Apa yang menghambat atau membantu hari ini? Catatan ini tidak memengaruhi skor.</p>
      </div>
      <Textarea id="daily-note" rows={3} value={value} onChange={(e) => setValue(e.target.value)} placeholder="Tulis apa yang menghambat atau membantu hari ini…" disabled={preview} />
      <Button
        type="button"
        variant="outline"
        className="justify-self-start max-sm:w-full"
        disabled={preview || pending || value === saved}
        aria-disabled={preview || undefined}
        onClick={() =>
          startTransition(async () => {
            if (preview) return;
            const saveOffline = async () => {
              try {
                await enqueueOffline({ kind: "dailyNote", payload: { date, note: value, client_id: newClientId() } });
                setSaved(value);
                toast.info("Catatan disimpan offline. Akan disinkronkan saat online.");
              } catch {
                toast.error("Catatan gagal disimpan offline.");
              }
            };
            if (!online) {
              await saveOffline();
              return;
            }
            try {
              const result = await saveDailyNote(date, value);
              if (result.ok) {
                setSaved(value);
                toast.success("Catatan tersimpan.");
              } else if (typeof navigator !== "undefined" && !navigator.onLine) {
                await saveOffline();
              } else {
                toast.error(result.error);
              }
            } catch {
              await saveOffline();
            }
          })
        }
      >
        Simpan catatan
      </Button>
    </>
  );
}
