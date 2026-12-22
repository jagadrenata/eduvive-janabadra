"use client";

import { useActionState, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  BellRing,
  CalendarClock,
  Check,
  CircleAlert,
  Copy,
  ExternalLink,
  Flame,
  Handshake,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage, type ActionState } from "@/components/common";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/schedule";
import {
  STREAK_MILESTONES,
  latestStreakMilestone,
  nextStreakMilestone,
  streakCelebrationKey,
  streakShareText,
} from "@/lib/streak";
import { cn } from "@/lib/utils";
import {
  acknowledgePartnerReminder,
  addPartner,
  addPpmGroupMember,
  createPpmGroup,
  deletePpmMeeting,
  markPartnerMessagesRead,
  remindGroupMeeting,
  respondPartnerRequest,
  schedulePpmMeeting,
  sendPartnerMessage,
  sendPartnerReminder,
  setPpmAttendance,
  updatePartnerSharing,
} from "./actions";

export type PartnerReminderView = {
  id: string;
  sender_id: string;
  kind: "checklist" | "skor" | "ppm" | "hadir";
  note: string;
  created_at: string;
  acknowledged_at: string | null;
};

export type PartnerConnectionView = {
  id: string;
  other_id: string;
  full_name: string;
  avatar_url: string | null;
  status: "pending" | "accepted" | "declined";
  direction: "incoming" | "outgoing";
  created_at: string;
  my_share: boolean;
  my_min_daily_score: number;
  their_share: boolean;
  their_min_daily_score: number;
  reciprocal: boolean;
  message_count_30d: number;
  unread_count: number;
  pending_reminders: number;
  reminders: PartnerReminderView[];
  streak: number;
  longest_streak: number;
  last_activity_date: string | null;
  last_activity_at: string | null;
};

export type PartnerDailyScore = {
  partner_id: string;
  score_date: string;
  planned: number;
  completed: number;
  score: number | null;
};

export type PartnerMessageView = {
  id: string;
  connection_id: string;
  sender_id: string;
  recipient_id: string;
  body: string;
  read_at: string | null;
  created_at: string;
};

export type PartnerGroupView = {
  id: string;
  owner_id: string;
  name: string;
  description: string;
  role: "owner" | "member";
  created_at: string;
  members: { user_id: string; role: string; full_name: string; avatar_url: string | null }[];
};

export type PartnerMeetingView = {
  id: string;
  group_id: string;
  day_of_week: number;
  start_time: string;
  duration_minutes: number;
  timezone: string;
  meet_link: string;
  note: string;
  created_at: string;
  occurrence_date: string;
  my_status: "hadir" | "izin" | "tidak_hadir" | null;
  present_count: number;
  excused_count: number;
  absent_count: number;
  member_count: number;
};

const inputClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] outline-none transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm dark:bg-input/30";

const REMINDER_LABEL: Record<PartnerReminderView["kind"], string> = {
  checklist: "Checklist harian",
  skor: "Skor harian",
  ppm: "Refleksi PPM",
  hadir: "Kehadiran PPM",
};

const ATTENDANCE_LABEL: Record<"hadir" | "izin" | "tidak_hadir", string> = {
  hadir: "Hadir",
  izin: "Izin",
  tidak_hadir: "Tidak hadir",
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function useActionRunner() {
  const [pending, startTransition] = useTransition();
  function run(task: () => Promise<ActionState>, onDone?: () => void) {
    startTransition(async () => {
      const result = await task();
      if (result.error) toast.error(result.error);
      else if (result.message) toast.success(result.message);
      onDone?.();
    });
  }
  return { pending, run };
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="size-9 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
      {(name || "?").trim().slice(0, 1).toUpperCase()}
    </span>
  );
}

function AddPartnerForm() {
  const [state, action, pending] = useActionState(addPartner, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);
  return (
    <form ref={formRef} action={action} className="surface grid w-full max-w-xl gap-3 rounded-2xl p-4 sm:p-5">
      <div className="grid gap-1.5">
        <Label htmlFor="partner-email">Email teman atau mentor</Label>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <Input id="partner-email" name="email" type="email" required placeholder="nama@contoh.id" className="w-full sm:max-w-xs" aria-describedby="partner-email-hint" />
          <Button type="submit" className="max-sm:w-full" disabled={pending}>
            <UserPlus aria-hidden /> {pending ? "Mengirim…" : "Tambah partner"}
          </Button>
        </div>
        <p id="partner-email-hint" className="text-xs text-muted-foreground">
          Permintaan harus diterima oleh orang tersebut sebelum kalian bisa saling melihat skor harian dan mengobrol.
        </p>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

function RequesterActions({ connection }: { connection: PartnerConnectionView }) {
  const { pending, run } = useActionRunner();
  const [mode, setMode] = useState<"idle" | "accept" | "decline">("idle");
  return (
    <div className="flex flex-wrap gap-2">
      <Button
        size="sm"
        disabled={pending}
        onClick={() => {
          setMode("accept");
          run(() => respondPartnerRequest(connection.id, true));
        }}
      >
        <Check aria-hidden /> {pending && mode === "accept" ? "Menerima…" : "Terima partner"}
      </Button>
      <Button
        size="sm"
        variant="outline"
        disabled={pending}
        onClick={() => {
          setMode("decline");
          run(() => respondPartnerRequest(connection.id, false));
        }}
      >
        <X aria-hidden /> {pending && mode === "decline" ? "Menolak…" : "Tolak"}
      </Button>
    </div>
  );
}

function SharingControls({ connection }: { connection: PartnerConnectionView }) {
  const [share, setShare] = useState(connection.my_share);
  const [minScore, setMinScore] = useState(String(connection.my_min_daily_score));
  const { pending, run } = useActionRunner();
  const numericMin = Math.min(100, Math.max(0, Number(minScore) || 0));

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5">
      <fieldset className="grid gap-2.5">
        <legend className="flex items-center gap-2 text-sm font-semibold">
          <Handshake className="size-4 text-primary" aria-hidden /> Berbagi skor harian (timbal balik)
        </legend>
        <div className="flex items-start gap-2">
          <Checkbox id={`share-${connection.id}`} checked={share} onCheckedChange={(value) => setShare(value === true)} />
          <Label htmlFor={`share-${connection.id}`} className="font-normal leading-snug">
            Bagikan statistik skor harianku ke {connection.full_name || "partner"}. Hanya jumlah terjadwal/selesai dan skor; judul taktik dan catatan tidak
            pernah dibagikan.
          </Label>
        </div>
        <div className="grid max-w-xs gap-1.5">
          <Label htmlFor={`min-score-${connection.id}`}>Ingatkan aku bila skor harianku di bawah (%)</Label>
          <Input
            id={`min-score-${connection.id}`}
            type="number"
            min={0}
            max={100}
            value={minScore}
            onChange={(e) => setMinScore(e.target.value)}
            className="h-11 w-28 md:h-10"
            aria-describedby={`min-score-hint-${connection.id}`}
          />
          <p id={`min-score-hint-${connection.id}`} className="text-xs text-muted-foreground">
            Saran: 60–70% agar partner tahu kapan perlu mengingatkanmu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" className="max-sm:h-10" disabled={pending} onClick={() => run(() => updatePartnerSharing(connection.id, share, numericMin))}>
            {pending ? "Menyimpan…" : "Simpan pengaturan berbagi"}
          </Button>
          <span className="text-xs text-muted-foreground">
            {connection.their_share
              ? `${connection.full_name || "Partner"} membagikan skor (batas di bawah ${connection.their_min_daily_score}%).`
              : `${connection.full_name || "Partner"} belum membagikan skornya.`}
          </span>
        </div>
      </fieldset>
      {connection.reciprocal ? (
        <p role="status" className="flex items-start gap-1.5 rounded-lg border border-success/40 bg-success/10 px-3 py-2 text-xs leading-relaxed">
          <Check className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden /> Berbagi timbal balik aktif. Kalian bisa saling melihat skor harian.
        </p>
      ) : (
        <p className="flex items-start gap-1.5 rounded-lg border border-warning/50 bg-warning/10 px-3 py-2 text-xs leading-relaxed">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          Skor harian baru terlihat setelah <strong>kalian berdua</strong> mengaktifkan berbagi.
        </p>
      )}
    </div>
  );
}

function DailyScores({ connection, scores }: { connection: PartnerConnectionView; scores: PartnerDailyScore[] }) {
  if (!connection.reciprocal) return null;
  const rows = scores
    .filter((s) => s.partner_id === connection.other_id)
    .sort((a, b) => (a.score_date < b.score_date ? 1 : -1))
    .slice(0, 7);
  const belowThreshold = rows.some((r) => r.score !== null && r.score < connection.their_min_daily_score);
  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-semibold">Skor harian {connection.full_name || "partner"} (7 hari terakhir)</h4>
        <span className="text-xs text-muted-foreground">Batas pengingat partner: {connection.their_min_daily_score}%</span>
      </div>
      {belowThreshold ? (
        <p role="status" className="flex items-start gap-1.5 rounded-lg border border-warning/50 bg-warning/10 px-3 py-2 text-xs leading-relaxed">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          Ada hari dengan skor di bawah batas {connection.their_min_daily_score}%. Saatnya kirim pengingat atau semangat!
        </p>
      ) : null}
      {rows.length ? (
        <ul className="grid gap-1.5" aria-label="Skor eksekusi harian partner">
          {rows.map((r) => {
            const low = r.score !== null && r.score < connection.their_min_daily_score;
            return (
              <li key={r.score_date} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-border bg-card px-3 py-2.5 text-sm">
                <div className="grid gap-0.5">
                  <span className="font-medium">{formatDate(r.score_date, true)}</span>
                  <span className="text-xs text-muted-foreground tabular">{r.completed} dari {r.planned} taktik selesai</span>
                </div>
                {r.score === null ? (
                  <span className="text-xs text-muted-foreground">Tidak ada taktik terjadwal</span>
                ) : (
                  <span className={cn("inline-flex flex-wrap items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold tabular", low ? "border-destructive/35 bg-destructive/8 text-destructive" : "border-success/35 bg-success/8 text-foreground")}>
                    {r.score}%{low ? <span className="font-normal">· di bawah batas</span> : null}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada data skor harian yang bisa ditampilkan.</p>
      )}
    </div>
  );
}

function MessageThread({
  connection,
  messages,
  currentUserId,
}: {
  connection: PartnerConnectionView;
  messages: PartnerMessageView[];
  currentUserId: string;
}) {
  const [state, action, pending] = useActionState(sendPartnerMessage, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const { pending: markPending, run: runMark } = useActionRunner();

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  const own = messages.filter((m) => m.connection_id === connection.id);

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          <MessageCircle className="size-4 text-primary" aria-hidden /> Obrolan dengan {connection.full_name || "partner"}
          {connection.unread_count > 0 ? <Badge variant="destructive">{connection.unread_count} belum dibaca</Badge> : null}
        </h4>
        {connection.unread_count > 0 ? (
          <Button type="button" variant="outline" size="sm" className="max-sm:h-10" disabled={markPending} onClick={() => runMark(() => markPartnerMessagesRead(connection.id))}>
            {markPending ? "Menandai…" : "Tandai sudah dibaca"}
          </Button>
        ) : null}
      </div>

      {own.length ? (
        <ol className="scrollbar-subtle grid max-h-80 gap-2.5 overflow-y-auto overscroll-contain rounded-xl border border-border bg-card p-2.5" aria-label={`Riwayat obrolan dengan ${connection.full_name || "partner"}`}>
          {own.map((m) => {
            const mine = m.sender_id === currentUserId;
            return (
              <li key={m.id} className={cn("flex flex-col gap-0.5", mine ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[88%] break-words rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed whitespace-pre-wrap",
                    mine ? "rounded-br-md bg-primary text-primary-foreground" : "rounded-bl-md border border-border bg-muted/50",
                  )}
                >
                  {m.body}
                </div>
                <span className="text-[11px] text-muted-foreground">
                  {mine ? "Kamu" : connection.full_name || "Partner"} · {formatWhen(m.created_at)}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">Belum ada pesan. Mulai dengan sapaan singkat atau tanyakan perkembangan minggu ini.</p>
      )}

      <form ref={formRef} action={action} className="grid gap-2">
        <input type="hidden" name="connection_id" value={connection.id} />
        <Label htmlFor={`message-${connection.id}`}>Tulis pesan</Label>
        <Textarea
          id={`message-${connection.id}`}
          name="body"
          rows={2}
          required
          maxLength={4000}
          placeholder="Hai, bagaimana eksekusi taktikmu hari ini?"
          disabled={pending}
        />
        <FormMessage state={state} />
        <div className="flex justify-end">
          <Button type="submit" size="sm" className="max-sm:h-10 max-sm:w-full" disabled={pending}>
            <Send aria-hidden /> {pending ? "Mengirim…" : "Kirim pesan"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function ReminderPanel({
  connection,
  currentUserId,
}: {
  connection: PartnerConnectionView;
  currentUserId: string;
}) {
  const [state, action, pending] = useActionState(sendPartnerReminder, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  const { pending: ackPending, run: runAck } = useActionRunner();

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  const incoming = connection.reminders.filter((r) => r.sender_id !== currentUserId);

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5">
      <h4 className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <BellRing className="size-4 text-primary" aria-hidden /> Pengingat
        {connection.pending_reminders > 0 ? <Badge variant="destructive">{connection.pending_reminders} menunggu</Badge> : null}
      </h4>

      {incoming.length ? (
        <ul className="grid gap-2">
          {incoming.slice(0, 5).map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-border bg-card p-3 text-sm">
              <div className="grid gap-0.5">
                <p className="font-medium">{REMINDER_LABEL[r.kind]}</p>
                {r.note ? <p className="text-muted-foreground">{r.note}</p> : null}
                <p className="text-[11px] text-muted-foreground">{formatWhen(r.created_at)}</p>
              </div>
              {r.acknowledged_at ? (
                <span className="text-xs text-muted-foreground">Sudah ditandai</span>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="max-sm:h-10"
                  disabled={ackPending}
                  onClick={() => runAck(() => acknowledgePartnerReminder(r.id))}
                >
                  {ackPending ? "Menandai…" : "Tandai dibaca"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : null}

      <form ref={formRef} action={action} className="grid gap-2">
        <input type="hidden" name="connection_id" value={connection.id} />
        <div className="grid gap-1.5 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor={`reminder-kind-${connection.id}`}>Jenis pengingat</Label>
            <select id={`reminder-kind-${connection.id}`} name="kind" className={inputClass} defaultValue="checklist" disabled={pending}>
              <option value="checklist">Checklist harian</option>
              <option value="skor">Skor harian</option>
              <option value="ppm">Refleksi PPM</option>
              <option value="hadir">Kehadiran PPM</option>
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`reminder-note-${connection.id}`}>Catatan (opsional)</Label>
            <Input id={`reminder-note-${connection.id}`} name="note" maxLength={500} placeholder="Ayo selesaikan taktikmu hari ini!" disabled={pending} />
          </div>
        </div>
        <FormMessage state={state} />
        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="outline" className="max-sm:h-10 max-sm:w-full" disabled={pending}>
            <BellRing aria-hidden /> {pending ? "Mengirim…" : "Kirim pengingat"}
          </Button>
        </div>
      </form>
    </div>
  );
}

const subscribeNoop = () => () => {};

function PartnerStreak({
  connection,
  currentUserName,
}: {
  connection: PartnerConnectionView;
  currentUserName: string;
}) {
  const milestone = latestStreakMilestone(connection.streak);
  const next = nextStreakMilestone(connection.streak);
  const celebrationKey = milestone ? streakCelebrationKey(connection.id, milestone) : null;
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false);
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const celebrationSeen = useSyncExternalStore(
    subscribeNoop,
    () => {
      if (!celebrationKey) return true;
      try {
        return Boolean(window.localStorage.getItem(celebrationKey));
      } catch {
        return true;
      }
    },
    () => true,
  );
  const shareText = streakShareText({
    name: currentUserName,
    partnerName: connection.full_name || "partner",
    streak: connection.streak,
    milestone: milestone ?? connection.streak,
  });
  const dialogOpen = open || (Boolean(celebrationKey) && !celebrationSeen && dismissedKey !== celebrationKey);

  function dismiss() {
    if (celebrationKey) {
      try {
        window.localStorage.setItem(celebrationKey, new Date().toISOString());
      } catch {
        // abaikan
      }
      setDismissedKey(celebrationKey);
    }
    setOpen(false);
  }

  async function share() {
    const nav = typeof navigator !== "undefined" ? navigator : null;
    if (nav && typeof nav.share === "function") {
      try {
        await nav.share({ title: `Streak ${milestone ?? connection.streak} hari`, text: shareText });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      if (!nav?.clipboard || typeof nav.clipboard.writeText !== "function") throw new Error("Clipboard tidak tersedia.");
      await nav.clipboard.writeText(shareText);
      setCopied(true);
      toast.success("Teks streak disalin. Tempel ke media sosial favoritmu.");
    } catch {
      toast.error("Gagal membagikan. Salin teks secara manual.");
    }
  }

  const progress = next ? Math.min(100, Math.round((connection.streak / next) * 100)) : 100;
  return (
    <div className="grid gap-2.5 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-semibold">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <Flame className="size-4" aria-hidden />
          </span>
          Streak {connection.streak} hari
        </span>
        <span className="text-xs text-muted-foreground tabular">
          Terpanjang {connection.longest_streak} hari
          {connection.last_activity_date ? ` · aktivitas terakhir ${formatDate(connection.last_activity_date, true)}` : ""}
        </span>
      </div>
      {next ? (
        <div className="grid gap-1.5">
          <Progress value={progress} aria-label={`Kemajuan streak menuju ${next} hari`} className="h-2" />
          <p className="text-xs text-muted-foreground">
            {next - connection.streak} hari lagi menuju streak {next} hari. Streak bertambah 1 setiap hari saat kalian berkirim obrolan atau pengingat.
          </p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Semua milestone streak sudah terlampaui. Pertahankan kebiasaan saling mengingatkan!</p>
      )}
      {milestone ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" className="max-sm:h-10" onClick={() => setOpen(true)}>
            <Share2 aria-hidden /> Bagikan streak {milestone} hari
          </Button>
          <span className="text-xs text-muted-foreground">Milestone: {STREAK_MILESTONES.join(", ")} hari</span>
        </div>
      ) : null}

      <Dialog
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) dismiss();
          else setOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-md" showCloseButton>
          <DialogHeader>
            <DialogTitle>Streak {milestone ?? connection.streak} hari!</DialogTitle>
            <DialogDescription>
              {currentUserName || "Kamu"} dan {connection.full_name || "partner"} menjaga ritme obrolan dan pengingat selama {milestone ?? connection.streak} hari berturut-turut.
            </DialogDescription>
          </DialogHeader>
          <div className="streak-celebrate-card grid justify-items-center gap-3 rounded-2xl border border-primary/30 bg-primary/5 p-5 text-center">
            <span className="grid size-20 place-items-center rounded-full border-2 border-primary bg-card text-primary">
              <Flame className="streak-flame size-10" aria-hidden />
            </span>
            <p className="text-4xl font-bold tracking-[-0.04em] tabular">{milestone ?? connection.streak}</p>
            <p className="text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">Hari beruntun</p>
            <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{shareText}</p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button type="button" className="max-sm:w-full sm:flex-1" onClick={() => void share()}>
              {copied ? <Copy aria-hidden /> : <Share2 aria-hidden />} {copied ? "Teks disalin" : "Bagikan ke media sosial"}
            </Button>
            <Button asChild type="button" variant="outline" className="max-sm:w-full">
              <a
                href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
                target="_blank"
                rel="noreferrer"
              >
                WhatsApp
              </a>
            </Button>
          </div>
          <Button type="button" variant="ghost" className="max-sm:w-full" onClick={dismiss}>
            Tutup
          </Button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function PartnerCard({
  connection,
  scores,
  messages,
  currentUserId,
  currentUserName,
}: {
  connection: PartnerConnectionView;
  scores: PartnerDailyScore[];
  messages: PartnerMessageView[];
  currentUserId: string;
  currentUserName: string;
}) {
  return (
    <article className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby={`partner-${connection.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={connection.full_name} url={connection.avatar_url} />
          <div className="grid gap-0.5">
            <h3 id={`partner-${connection.id}`} className="section-title text-lg">
              {connection.full_name || "Partner Eduvive"}
            </h3>
            <p className="text-xs text-muted-foreground">Terhubung sejak {formatWhen(connection.created_at)}</p>
          </div>
        </div>
        <Badge variant={connection.streak > 0 ? "default" : "outline"}>
          <Flame className="size-3" aria-hidden /> Streak {connection.streak} hari
        </Badge>
      </header>

      <PartnerStreak connection={connection} currentUserName={currentUserName} />

      <SharingControls connection={connection} />
      <DailyScores connection={connection} scores={scores} />
      <ReminderPanel connection={connection} currentUserId={currentUserId} />
      <MessageThread connection={connection} messages={messages} currentUserId={currentUserId} />
    </article>
  );
}

function CreateGroupForm() {
  const [state, action, pending] = useActionState(createPpmGroup, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="surface grid w-full max-w-2xl gap-3 rounded-2xl p-4 sm:p-5">
      <div className="grid gap-1.5">
        <Label htmlFor="group-name">Nama grup PPM</Label>
        <Input id="group-name" name="name" required maxLength={120} placeholder="PPM Belajar Bareng" disabled={pending} />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="group-description">Deskripsi (opsional)</Label>
        <Textarea id="group-description" name="description" rows={2} maxLength={1000} placeholder="Tujuan pertemuan mingguan, jam belajar bersama, atau kesepakatan grup." disabled={pending} />
      </div>
      <FormMessage state={state} />
      <div className="flex justify-end">
        <Button type="submit" className="max-sm:w-full" disabled={pending}>
          <Users aria-hidden /> {pending ? "Membuat…" : "Buat grup PPM"}
        </Button>
      </div>
    </form>
  );
}

function AddGroupMemberForm({
  group,
  availablePartners,
}: {
  group: PartnerGroupView;
  availablePartners: PartnerConnectionView[];
}) {
  const [state, action, pending] = useActionState(addPpmGroupMember, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  if (!availablePartners.length) return null;
  const selectId = `member-${group.id}`;
  return (
    <form ref={formRef} action={action} className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
      <input type="hidden" name="group_id" value={group.id} />
      <div className="grid gap-1.5 sm:w-auto">
        <Label htmlFor={selectId}>Tambah partner ke grup</Label>
        <select id={selectId} name="user_id" className={cn(inputClass, "sm:max-w-56")} required disabled={pending}>
          {availablePartners.map((p) => (
            <option key={p.other_id} value={p.other_id}>
              {p.full_name || "Partner Eduvive"}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" variant="outline" className="max-sm:w-full" disabled={pending}>
        <UserPlus aria-hidden /> {pending ? "Menambah…" : "Tambah anggota"}
      </Button>
      <FormMessage state={state} />
    </form>
  );
}

function ScheduleMeetingForm({ group }: { group: PartnerGroupView }) {
  const [state, action, pending] = useActionState(schedulePpmMeeting, {} as ActionState);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} action={action} className="grid gap-3 rounded-xl border border-dashed border-border bg-background/50 p-3.5">
      <input type="hidden" name="group_id" value={group.id} />
      <fieldset className="grid gap-3">
        <legend className="text-sm font-medium">Jadwalkan PPM mingguan</legend>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="grid gap-1.5">
            <Label htmlFor={`ppm-day-${group.id}`}>Hari</Label>
            <select id={`ppm-day-${group.id}`} name="day_of_week" className={inputClass} defaultValue={5} required disabled={pending}>
              {WEEKDAY_LABELS.map((label, i) => (
                <option key={label} value={i + 1}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`ppm-time-${group.id}`}>Jam mulai</Label>
            <Input id={`ppm-time-${group.id}`} name="start_time" type="time" defaultValue="19:30" required disabled={pending} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor={`ppm-duration-${group.id}`}>Durasi (menit)</Label>
            <Input id={`ppm-duration-${group.id}`} name="duration_minutes" type="number" min={15} max={480} defaultValue={60} required disabled={pending} />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`ppm-link-${group.id}`}>Tautan pertemuan (opsional)</Label>
          <Input id={`ppm-link-${group.id}`} name="meet_link" type="url" placeholder="https://meet.google.com/..." disabled={pending} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor={`ppm-note-${group.id}`}>Catatan (opsional)</Label>
          <Textarea id={`ppm-note-${group.id}`} name="note" rows={2} maxLength={1000} placeholder="Agenda atau kesepakatan grup" disabled={pending} />
        </div>
      </fieldset>
      <FormMessage state={state} />
      <div className="flex justify-end">
        <Button type="submit" size="sm" className="max-sm:h-10 max-sm:w-full" disabled={pending}>
          <CalendarClock aria-hidden /> {pending ? "Menyimpan…" : "Simpan jadwal PPM"}
        </Button>
      </div>
    </form>
  );
}

function MeetingItem({ meeting, canManage }: { meeting: PartnerMeetingView; canManage: boolean }) {
  const { pending, run } = useActionRunner();
  const [busy, setBusy] = useState<string | null>(null);

  function act(key: string, task: () => Promise<ActionState>) {
    setBusy(key);
    run(task, () => setBusy(null));
  }

  return (
    <li className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid gap-0.5">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            <CalendarClock className="size-4 text-primary" aria-hidden />
            Setiap {WEEKDAY_LABELS[meeting.day_of_week - 1]} pukul {meeting.start_time} · {meeting.duration_minutes} menit
          </p>
          <p className="text-xs text-muted-foreground">
            Pertemuan berikutnya {formatDate(meeting.occurrence_date, true)} · zona {meeting.timezone}
          </p>
        </div>
        <Badge variant={meeting.my_status === "hadir" ? "default" : meeting.my_status ? "secondary" : "outline"}>
          {meeting.my_status ? `Kehadiranmu: ${ATTENDANCE_LABEL[meeting.my_status]}` : "Belum ada status kehadiranmu"}
        </Badge>
      </div>

      <p className="text-xs text-muted-foreground">
        Hadir {meeting.present_count}/{meeting.member_count} anggota · Izin {meeting.excused_count} · Tidak hadir {meeting.absent_count}
      </p>

      {meeting.note ? <p className="whitespace-pre-line rounded-md bg-muted/50 p-2.5 text-sm">{meeting.note}</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        {meeting.meet_link ? (
          <Button asChild size="sm" variant="outline" className="max-sm:h-10">
            <a href={meeting.meet_link} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden /> Buka tautan pertemuan
            </a>
          </Button>
        ) : null}
        <div role="group" aria-label="Tandai kehadiran PPM" className="flex flex-wrap gap-1.5">
          {(["hadir", "izin", "tidak_hadir"] as const).map((status) => (
            <Button
              key={status}
              type="button"
              size="sm"
              className="max-sm:h-10"
              variant={meeting.my_status === status ? "default" : "outline"}
              aria-pressed={meeting.my_status === status}
              disabled={pending}
              onClick={() => act(status, () => setPpmAttendance(meeting.id, meeting.occurrence_date, status))}
            >
              {busy === status && pending ? "Menyimpan…" : ATTENDANCE_LABEL[status]}
            </Button>
          ))}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="max-sm:h-10"
          disabled={pending}
          onClick={() => act("remind", () => remindGroupMeeting(meeting.id, meeting.occurrence_date))}
        >
          <BellRing aria-hidden /> {busy === "remind" && pending ? "Mengirim…" : "Ingatkan partner di grup"}
        </Button>
        {canManage ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="max-sm:h-10 text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={pending}
            onClick={() => act("delete", () => deletePpmMeeting(meeting.id))}
          >
            <Trash2 aria-hidden /> {busy === "delete" && pending ? "Menghapus…" : "Hapus jadwal"}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

export function PartnerWorkspace({
  connections,
  groups,
  messages,
  dailyScores,
  meetings,
  currentUserId,
  currentUserName,
}: {
  connections: PartnerConnectionView[];
  groups: PartnerGroupView[];
  messages: PartnerMessageView[];
  dailyScores: PartnerDailyScore[];
  meetings: PartnerMeetingView[];
  currentUserId: string;
  currentUserName: string;
}) {
  const router = useRouter();
  const instanceId = useId();
  const [live, setLive] = useState(false);
  const accepted = connections.filter((c) => c.status === "accepted");
  const incoming = connections.filter((c) => c.status === "pending" && c.direction === "incoming");
  const outgoing = connections.filter((c) => c.status === "pending" && c.direction === "outgoing");

  useEffect(() => {
    let active = true;
    let remove: (() => void) | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void import("@/lib/supabase/client").then(({ getBrowserClient }) => {
      if (!active) return;
      try {
        const supabase = getBrowserClient();
        const tables = [
          "partner_connections",
          "partner_messages",
          "partner_reminders",
          "partner_streaks",
          "partner_sharing",
          "ppm_groups",
          "ppm_group_members",
          "ppm_meetings",
          "ppm_attendance",
        ] as const;
        const channel = supabase.channel(`partner-workspace:${currentUserId}:${instanceId}`);
        for (const table of tables) {
          channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
            if (timer) clearTimeout(timer);
            timer = setTimeout(() => router.refresh(), 250);
          });
        }
        channel.subscribe((status: string) => {
          if (active) setLive(status === "SUBSCRIBED");
        });
        remove = () => {
          if (timer) clearTimeout(timer);
          void supabase.removeChannel(channel);
        };
      } catch {
        // Realtime tidak tersedia: data tetap dimuat dari server.
      }
    });
    return () => {
      active = false;
      remove?.();
    };
  }, [currentUserId, instanceId, router]);

  return (
    <div className="grid gap-8">
      <p role="status" className="flex items-center gap-2 text-xs text-muted-foreground">
        <span aria-hidden className={cn("size-2 rounded-full", live ? "bg-success" : "bg-muted-foreground/40")} />
        {live ? "Realtime aktif: obrolan, pengingat, streak, dan jadwal PPM diperbarui otomatis." : "Menghubungkan pembaruan realtime…"}
      </p>
      <section className="grid gap-4" aria-labelledby="tambah-partner">
        <div className="grid gap-1.5">
          <h2 id="tambah-partner" className="section-title text-xl">
            Tambah partner akuntabilitas
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Partner membantu kamu tetap konsisten lewat obrolan, pengingat, dan PPM mingguan. Terhubunglah dengan teman atau mentor yang kamu percaya.
          </p>
        </div>
        <AddPartnerForm />
      </section>

      {incoming.length ? (
        <section className="grid gap-3" aria-labelledby="permintaan-masuk">
          <h2 id="permintaan-masuk" className="section-title text-xl">
            Permintaan partner masuk
          </h2>
          {incoming.map((c) => (
            <div key={c.id} className="surface flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Avatar name={c.full_name} url={c.avatar_url} />
                <div>
                  <p className="font-semibold">{c.full_name || "Pengguna Eduvive"}</p>
                  <p className="text-xs leading-relaxed text-muted-foreground">Ingin terhubung sebagai partner akuntabilitas.</p>
                </div>
              </div>
              <RequesterActions connection={c} />
            </div>
          ))}
        </section>
      ) : null}

      {outgoing.length ? (
        <section className="grid gap-3" aria-labelledby="menunggu-jawaban">
          <h2 id="menunggu-jawaban" className="section-title text-xl">
            Menunggu jawaban partner
          </h2>
          <ul className="grid gap-2">
            {outgoing.map((c) => (
              <li key={c.id} className="surface flex items-center justify-between gap-3 rounded-2xl p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={c.full_name} url={c.avatar_url} />
                  <span className="font-medium">{c.full_name || "Pengguna Eduvive"}</span>
                </div>
                <Badge variant="secondary">Menunggu jawaban</Badge>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-4" aria-labelledby="partner-terhubung">
        <div className="grid gap-1">
          <h2 id="partner-terhubung" className="section-title text-xl">
            Partner terhubung
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Streak partner bertambah 1 setiap hari saat kalian saling mengirim obrolan atau pengingat. Kehadiran PPM dan grup bersama tetap mendukung
            akuntabilitas kalian.
          </p>
        </div>
        {accepted.length ? (
          <div className="grid gap-5">
            {accepted.map((c) => (
              <PartnerCard
                key={c.id}
                connection={c}
                scores={dailyScores}
                messages={messages}
                currentUserId={currentUserId}
                currentUserName={currentUserName}
              />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada partner terhubung. Tambahkan lewat email di atas.</p>
        )}
      </section>

      <section className="grid gap-5" aria-labelledby="grup-ppm">
        <div className="grid gap-1">
          <h2 id="grup-ppm" className="section-title text-xl">
            Grup dan jadwal PPM mingguan
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Pertemuan Pertanggungjawaban Mingguan (PPM) berisi laporan individual, niat, dan teknik sukses. Atur jadwal tetap mingguan, catat kehadiran,
            dan ingatkan partner satu sama lain.
          </p>
        </div>
        <CreateGroupForm />
        {groups.length ? (
          <div className="grid gap-5">
            {groups.map((group) => {
              const memberIds = new Set(group.members.map((m) => m.user_id));
              const availablePartners = accepted.filter((c) => !memberIds.has(c.other_id));
              const groupMeetings = meetings.filter((m) => m.group_id === group.id);
              return (
                <article key={group.id} className="surface grid gap-5 rounded-2xl p-4 sm:p-5" aria-labelledby={`group-${group.id}`}>
                  <header className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
                    <div className="grid gap-1">
                      <h3 id={`group-${group.id}`} className="section-title text-lg">
                        {group.name}
                      </h3>
                      {group.description ? <p className="text-sm text-muted-foreground">{group.description}</p> : null}
                    </div>
                    <Badge variant="outline">{group.role === "owner" ? "Pemilik grup" : "Anggota"}</Badge>
                  </header>

                  <div className="grid gap-2">
                    <h4 className="text-sm font-medium">Anggota ({group.members.length})</h4>
                    <ul className="flex flex-wrap gap-2">
                      {group.members.map((m) => (
                        <li key={m.user_id} className="flex min-h-10 items-center gap-2 rounded-full border border-border bg-background/60 py-1 pr-3 pl-1 text-xs">
                          <span className="[&>span]:size-7 [&>img]:size-7">
                            <Avatar name={m.full_name} url={m.avatar_url} />
                          </span>
                          <span>{m.full_name || "Pengguna Eduvive"}</span>
                          {m.role === "owner" ? <span className="text-muted-foreground">· pemilik</span> : null}
                        </li>
                      ))}
                    </ul>
                    {group.role === "owner" ? <AddGroupMemberForm group={group} availablePartners={availablePartners} /> : null}
                  </div>

                  <div className="grid gap-3">
                    <h4 className="text-sm font-medium">Jadwal PPM mingguan</h4>
                    {groupMeetings.length ? (
                      <ul className="grid gap-3">
                        {groupMeetings.map((m) => (
                          <MeetingItem key={m.id} meeting={m} canManage={group.owner_id === currentUserId} />
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Belum ada jadwal PPM untuk grup ini. {group.role === "owner" ? "Pemilik grup dapat menambahkan jadwal di bawah." : "Tunggu pemilik grup menjadwalkan pertemuan."}
                      </p>
                    )}
                    {group.role === "owner" ? <ScheduleMeetingForm group={group} /> : null}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            Belum ada grup PPM. Buat grup, tambahkan partner, lalu atur jadwal mingguan.
          </p>
        )}
      </section>
    </div>
  );
}
