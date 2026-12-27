"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Circle,
  CircleAlert,
  Clock,
  FileText,
  History,
  Image as ImageIcon,
  ListChecks,
  Loader2,
  ShieldCheck,
  UserCheck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import {
  activityDescription,
  completionMethodLabel,
  fileSizeLabel,
  subtaskProgress,
  type ApprovalInbox,
  type ApprovalQueueItem,
  type ApprovalStatus,
} from "@/lib/completion";
import { decideApproval } from "./actions";

export function ApprovalQueue({ inbox, timezone }: { inbox: ApprovalInbox; timezone: string }) {
  if (inbox.unavailable) {
    return (
      <p role="status" className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
        <CircleAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
        <span>Fitur persetujuan belum aktif di database. Jalankan migrasi terbaru di Supabase.</span>
      </p>
    );
  }

  const pendingIncoming = inbox.incoming.filter((item) => item.status === "pending");
  const decidedIncoming = inbox.incoming.filter((item) => item.status !== "pending");
  const outgoingPending = inbox.outgoing.filter((item) => item.status === "pending");
  const outgoingDecided = inbox.outgoing.filter((item) => item.status !== "pending");

  return (
    <div className="grid gap-8">
      <section className="grid gap-3" aria-labelledby="perlu-ditinjau">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="perlu-ditinjau" className="section-title flex items-center gap-2 text-base sm:text-lg">
            <UserCheck className="size-4 text-primary" aria-hidden /> Perlu ditinjau
          </h2>
          <span className="text-xs text-muted-foreground tabular">{pendingIncoming.length} menunggu</span>
        </div>
        {pendingIncoming.length ? (
          <ul className="grid gap-3">
            {pendingIncoming.map((item) => (
              <li key={item.id}>
                <ApprovalCard item={item} perspective="incoming" timezone={timezone} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Tidak ada pengajuan yang menunggu keputusanmu saat ini.
          </p>
        )}
      </section>

      {decidedIncoming.length ? (
        <section className="grid gap-3" aria-labelledby="riwayat-masuk">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="riwayat-masuk" className="section-title text-base sm:text-lg">
              Riwayat yang kamu putuskan
            </h2>
            <span className="text-xs text-muted-foreground tabular">{decidedIncoming.length} permintaan</span>
          </div>
          <ul className="grid gap-3">
            {decidedIncoming.map((item) => (
              <li key={item.id}>
                <ApprovalCard item={item} perspective="incoming" timezone={timezone} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="pengajuan-saya">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="pengajuan-saya" className="section-title text-base sm:text-lg">
            Pengajuan saya
          </h2>
          <span className="text-xs text-muted-foreground tabular">
            {outgoingPending.length} menunggu · {outgoingDecided.length} selesai
          </span>
        </div>
        {inbox.outgoing.length ? (
          <ul className="grid gap-3">
            {[...outgoingPending, ...outgoingDecided].map((item) => (
              <li key={item.id}>
                <ApprovalCard item={item} perspective="outgoing" timezone={timezone} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Belum ada pengajuan persetujuan. Taktik dengan metode persetujuan bisa diajukan dari halaman{" "}
            <a href="/hari-ini" className="text-primary underline-offset-4 hover:underline">
              Hari ini
            </a>
            .
          </p>
        )}
      </section>
    </div>
  );
}

function ApprovalCard({
  item,
  perspective,
  timezone,
}: {
  item: ApprovalQueueItem;
  perspective: "incoming" | "outgoing";
  timezone: string;
}) {
  const progress = subtaskProgress(item.subtasks);
  const isIncoming = perspective === "incoming";

  return (
    <article className="surface grid gap-3 rounded-2xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="grid min-w-0 gap-0.5">
          <p className="text-xs font-medium leading-relaxed text-muted-foreground">{item.goal_title}</p>
          <h3 className="text-[0.9375rem] font-semibold leading-snug text-pretty">{item.tactic_title}</h3>
        </div>
        <StatusBadge status={item.status} />
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs leading-relaxed text-muted-foreground">
        <span>{isIncoming ? `Diajukan oleh ${item.requester_name}` : `Untuk verifikator ${item.approver_name}`}</span>
        <span aria-hidden>·</span>
        <span>Tanggal taktik {formatDateOnly(item.log_date)}</span>
        <span aria-hidden>·</span>
        <span>Metode {completionMethodLabel(item.completion_method)}</span>
      </div>

      {item.note ? (
        <p className="rounded-xl border border-border bg-muted/25 p-3 text-sm leading-relaxed">
          <span className="block text-[11px] font-medium text-muted-foreground">Catatan pengaju</span>
          {item.note}
        </p>
      ) : null}

      {item.log?.note ? (
        <p className="rounded-xl border border-border bg-muted/25 p-3 text-sm leading-relaxed">
          <span className="block text-[11px] font-medium text-muted-foreground">Catatan eksekusi</span>
          {item.log.note}
        </p>
      ) : null}

      {item.evidence_question ? (
        <p className="text-xs leading-relaxed text-muted-foreground">
          Pertanyaan bukti: <span className="font-medium text-foreground">{item.evidence_question}</span>
        </p>
      ) : null}

      {item.subtasks.length ? (
        <div className="grid gap-1.5">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <ListChecks className="size-3.5" aria-hidden /> Subtask {progress.completed}/{progress.total} ({progress.percent}%)
          </p>
          <ul className="grid gap-1">
            {item.subtasks.map((subtask) => (
              <li key={subtask.id} className="flex items-start gap-2 text-sm leading-snug">
                {subtask.done ? (
                  <Check className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
                ) : (
                  <Circle className="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <span className={cn(subtask.done && "text-muted-foreground line-through decoration-1")}>
                  {subtask.title}
                  <span className="sr-only">{subtask.done ? " (selesai)" : " (belum selesai)"}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {item.files.length ? (
        <div className="grid gap-1.5">
          <p className="text-xs font-medium text-muted-foreground">Bukti / lampiran</p>
          <ul className="grid gap-2">
            {item.files.map((file) => (
              <li key={file.id} className="flex items-start gap-2.5 rounded-xl border border-border bg-card p-2.5">
                {file.mime_type?.startsWith("image/") && file.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URL sementara untuk bukti
                  <img
                    src={file.url}
                    alt=""
                    aria-hidden
                    className="size-12 shrink-0 rounded-lg border border-border object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="grid size-12 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground" aria-hidden>
                    {file.kind === "photo_evidence" ? <ImageIcon className="size-5" /> : <FileText className="size-5" />}
                  </span>
                )}
                <div className="min-w-0 flex-1 grid gap-0.5">
                  <p className="truncate text-sm font-medium">{file.file_name}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {fileSizeLabel(file.size_bytes)}
                    {file.url ? (
                      <>
                        {" · "}
                        <a href={file.url} target="_blank" rel="noopener noreferrer" className="text-primary underline-offset-4 hover:underline">
                          Buka
                        </a>
                      </>
                    ) : null}
                  </p>
                  {file.answer ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      Jawaban: <span className="text-foreground">{file.answer}</span>
                    </p>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {item.activities.length ? (
        <details className="text-xs text-muted-foreground">
          <summary className="flex cursor-pointer items-center gap-1.5 py-1 underline-offset-4 hover:text-foreground hover:underline">
            <History className="size-3.5" aria-hidden /> Jejak aktivitas ({item.activities.length})
          </summary>
          <ol className="mt-2 grid gap-1.5">
            {item.activities.slice(0, 8).map((activity) => (
              <li key={activity.id} className="flex items-start justify-between gap-3 rounded-lg bg-muted/25 px-2.5 py-1.5 leading-relaxed">
                <span className="text-foreground">{activityDescription(activity)}</span>
                <time className="shrink-0 tabular" dateTime={activity.created_at}>
                  {formatDateTime(activity.created_at, timezone)}
                </time>
              </li>
            ))}
          </ol>
        </details>
      ) : null}

      {item.review_note || item.decided_at ? (
        <div className="rounded-xl border border-border bg-muted/25 p-3 text-sm leading-relaxed">
          <p className="text-[11px] font-medium text-muted-foreground">Catatan verifikasi</p>
          {item.review_note ? <p>{item.review_note}</p> : <p className="text-muted-foreground">Tanpa catatan tambahan.</p>}
          {item.decided_at ? (
            <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Clock className="size-3" aria-hidden /> Diputuskan {formatDateTime(item.decided_at, timezone)}
            </p>
          ) : null}
        </div>
      ) : null}

      {isIncoming && item.status === "pending" ? <DecisionForm approvalId={item.id} /> : null}
    </article>
  );
}

function DecisionForm({ approvalId }: { approvalId: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  async function decide(approve: boolean) {
    if (busy) return;
    if (!approve && !note.trim()) {
      setError("Tulis alasan penolakan terlebih dahulu.");
      return;
    }
    setError(null);
    setBusy(approve ? "approve" : "reject");
    try {
      const result = await decideApproval({ approval_id: approvalId, approve, note: note.trim() || undefined });
      if (!result.ok) {
        setError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(approve ? "Taktik disetujui." : "Penolakan tersimpan.");
      router.refresh();
    } catch {
      const message = "Keputusan gagal disimpan. Coba lagi.";
      setError(message);
      toast.error(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-2.5 border-t border-border/70 pt-3">
      <div className="grid gap-1.5">
        <Label htmlFor={`review-${approvalId}`}>Catatan verifikasi</Label>
        <Textarea
          id={`review-${approvalId}`}
          rows={2}
          maxLength={1000}
          value={note}
          disabled={busy !== null}
          onChange={(event) => {
            setNote(event.target.value);
            if (error) setError(null);
          }}
          placeholder="Wajib diisi bila menolak; opsional bila menyetujui."
          aria-invalid={error ? true : undefined}
        />
        <p className="text-xs leading-relaxed text-muted-foreground">Alasan penolakan wajib ditulis agar pengaju bisa memperbaiki.</p>
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => void decide(true)} disabled={busy !== null} className="max-sm:flex-1">
          {busy === "approve" ? <Loader2 className="animate-spin" aria-hidden /> : <Check aria-hidden />}
          {busy === "approve" ? "Menyimpan…" : "Setujui"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void decide(false)}
          disabled={busy !== null || !note.trim()}
          className="border-destructive/40 text-destructive hover:bg-destructive/10 max-sm:flex-1"
        >
          {busy === "reject" ? <Loader2 className="animate-spin" aria-hidden /> : <X aria-hidden />}
          {busy === "reject" ? "Menyimpan…" : "Tolak"}
        </Button>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: ApprovalStatus }) {
  const config: Record<ApprovalStatus, { label: string; className: string; icon: typeof ShieldCheck }> = {
    pending: { label: "Menunggu", className: "border-warning/50 bg-warning/10 text-foreground", icon: Clock },
    approved: { label: "Disetujui", className: "border-success/45 bg-success/10 text-foreground", icon: ShieldCheck },
    rejected: { label: "Ditolak", className: "border-destructive/40 bg-destructive/10 text-foreground", icon: X },
    cancelled: { label: "Dibatalkan", className: "border-border bg-muted/40 text-muted-foreground", icon: Circle },
  };
  const { label, className, icon: Icon } = config[status];
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold", className)}>
      <Icon className="size-3" aria-hidden />
      {label}
    </span>
  );
}

function formatDateOnly(date: string): string {
  try {
    return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
      new Date(`${date}T12:00:00Z`),
    );
  } catch {
    return date;
  }
}

function formatDateTime(iso: string, timezone: string): string {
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
