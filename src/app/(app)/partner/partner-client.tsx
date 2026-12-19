"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import {
  BellRing,
  CalendarClock,
  Check,
  CircleAlert,
  ExternalLink,
  Handshake,
  MessageCircle,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage, type ActionState } from "@/components/common";
import { WEEKDAY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/schedule";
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
  closeness_score: number;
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
  "h-10 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30";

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
    <form ref={formRef} action={action} className="grid max-w-xl gap-3 rounded-xl border bg-card p-4 sm:p-5">
      <div className="grid gap-1.5">
        <Label htmlFor="partner-email">Email teman atau mentor</Label>
        <div className="flex flex-wrap gap-2">
          <Input id="partner-email" name="email" type="email" required placeholder="nama@contoh.id" className="max-w-xs" aria-describedby="partner-email-hint" />
          <Button type="submit" disabled={pending}>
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
    <div className="grid gap-3 rounded-lg border bg-background/50 p-3">
      <fieldset className="grid gap-2">
        <legend className="flex items-center gap-2 text-sm font-medium">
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
            className="max-w-28"
            aria-describedby={`min-score-hint-${connection.id}`}
          />
          <p id={`min-score-hint-${connection.id}`} className="text-xs text-muted-foreground">
            Saran: 60–70% agar partner tahu kapan perlu mengingatkanmu.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" size="sm" disabled={pending} onClick={() => run(() => updatePartnerSharing(connection.id, share, numericMin))}>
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
        <p role="status" className="flex items-center gap-1.5 rounded-md border border-success/40 bg-success/10 px-2.5 py-1.5 text-xs">
          <Check className="size-3.5 text-success" aria-hidden /> Berbagi timbal balik aktif. Kalian bisa saling melihat skor harian.
        </p>
      ) : (
        <p className="flex items-start gap-1.5 rounded-md border border-warning/50 bg-warning/10 px-2.5 py-1.5 text-xs">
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
    <div className="grid gap-2 rounded-lg border bg-background/50 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h4 className="text-sm font-medium">Skor harian {connection.full_name || "partner"} (7 hari terakhir)</h4>
        <span className="text-xs text-muted-foreground">Batas pengingat partner: {connection.their_min_daily_score}%</span>
      </div>
      {belowThreshold ? (
        <p role="status" className="flex items-start gap-1.5 rounded-md border border-warning/50 bg-warning/10 px-2.5 py-1.5 text-xs">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" aria-hidden />
          Ada hari dengan skor di bawah batas {connection.their_min_daily_score}%. Saatnya kirim pengingat atau semangat!
        </p>
      ) : null}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[28rem] text-sm">
            <caption className="sr-only">Skor eksekusi harian partner</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 pr-3 font-medium">Tanggal</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Selesai</th>
                <th scope="col" className="py-1.5 pr-3 text-right font-medium">Terjadwal</th>
                <th scope="col" className="py-1.5 font-medium">Skor</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const low = r.score !== null && r.score < connection.their_min_daily_score;
                return (
                  <tr key={r.score_date} className="border-b last:border-0">
                    <td className="py-1.5 pr-3 text-muted-foreground">{formatDate(r.score_date, true)}</td>
                    <td className="py-1.5 pr-3 text-right tabular">{r.completed}</td>
                    <td className="py-1.5 pr-3 text-right tabular">{r.planned}</td>
                    <td className="py-1.5">
                      {r.score === null ? (
                        <span className="text-xs text-muted-foreground">Tidak ada taktik terjadwal</span>
                      ) : (
                        <span className={cn("inline-flex items-center gap-1.5 tabular", low ? "font-semibold text-destructive" : "text-foreground")}>
                          {r.score}%{low ? <span className="text-xs font-normal">(di bawah batas)</span> : null}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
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
    <div className="grid gap-3 rounded-lg border bg-background/50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-medium">
          <MessageCircle className="size-4 text-primary" aria-hidden /> Obrolan dengan {connection.full_name || "partner"}
          {connection.unread_count > 0 ? <Badge variant="destructive">{connection.unread_count} belum dibaca</Badge> : null}
        </h4>
        {connection.unread_count > 0 ? (
          <Button type="button" variant="outline" size="sm" disabled={markPending} onClick={() => runMark(() => markPartnerMessagesRead(connection.id))}>
            {markPending ? "Menandai…" : "Tandai sudah dibaca"}
          </Button>
        ) : null}
      </div>

      {own.length ? (
        <ol className="grid max-h-72 gap-2 overflow-y-auto rounded-md bg-card p-2" aria-label={`Riwayat obrolan dengan ${connection.full_name || "partner"}`}>
          {own.map((m) => {
            const mine = m.sender_id === currentUserId;
            return (
              <li key={m.id} className={cn("flex flex-col gap-0.5", mine ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-lg px-3 py-2 text-sm whitespace-pre-wrap",
                    mine ? "bg-primary text-primary-foreground" : "border bg-muted/50",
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
          <Button type="submit" size="sm" disabled={pending}>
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
    <div className="grid gap-3 rounded-lg border bg-background/50 p-3">
      <h4 className="flex items-center gap-2 text-sm font-medium">
        <BellRing className="size-4 text-primary" aria-hidden /> Pengingat
        {connection.pending_reminders > 0 ? <Badge variant="destructive">{connection.pending_reminders} menunggu</Badge> : null}
      </h4>

      {incoming.length ? (
        <ul className="grid gap-2">
          {incoming.slice(0, 5).map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 rounded-md border bg-card p-2.5 text-sm">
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
          <Button type="submit" size="sm" variant="outline" disabled={pending}>
            <BellRing aria-hidden /> {pending ? "Mengirim…" : "Kirim pengingat"}
          </Button>
        </div>
      </form>
    </div>
  );
}

function PartnerCard({
  connection,
  scores,
  messages,
  currentUserId,
}: {
  connection: PartnerConnectionView;
  scores: PartnerDailyScore[];
  messages: PartnerMessageView[];
  currentUserId: string;
}) {
  return (
    <article className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby={`partner-${connection.id}`}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={connection.full_name} url={connection.avatar_url} />
          <div className="grid gap-0.5">
            <h3 id={`partner-${connection.id}`} className="font-semibold">
              {connection.full_name || "Partner Eduvive"}
            </h3>
            <p className="text-xs text-muted-foreground">Terhubung sejak {formatWhen(connection.created_at)}</p>
          </div>
        </div>
        <Badge variant="outline">Kedekatan {connection.closeness_score}/100</Badge>
      </header>

      <div className="grid gap-1.5">
        <Progress value={connection.closeness_score} aria-label={`Skor kedekatan ${connection.closeness_score} dari 100`} className="h-2" />
        <p className="text-xs text-muted-foreground">
          Kedekatan tumbuh dari obrolan, pengingat, kehadiran PPM, dan grup bersama dalam 30 hari terakhir.
        </p>
      </div>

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
    <form ref={formRef} action={action} className="grid max-w-2xl gap-3 rounded-xl border bg-card p-4 sm:p-5">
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
        <Button type="submit" disabled={pending}>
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
    <form ref={formRef} action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="group_id" value={group.id} />
      <div className="grid gap-1.5">
        <Label htmlFor={selectId}>Tambah partner ke grup</Label>
        <select id={selectId} name="user_id" className={cn(inputClass, "max-w-56")} required disabled={pending}>
          {availablePartners.map((p) => (
            <option key={p.other_id} value={p.other_id}>
              {p.full_name || "Partner Eduvive"}
            </option>
          ))}
        </select>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>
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
    <form ref={formRef} action={action} className="grid gap-3 rounded-lg border border-dashed bg-background/40 p-3">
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
        <Button type="submit" size="sm" disabled={pending}>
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
    <li className="grid gap-3 rounded-lg border bg-background/50 p-3">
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
          <Button asChild size="sm" variant="outline">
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
}: {
  connections: PartnerConnectionView[];
  groups: PartnerGroupView[];
  messages: PartnerMessageView[];
  dailyScores: PartnerDailyScore[];
  meetings: PartnerMeetingView[];
  currentUserId: string;
}) {
  const accepted = connections.filter((c) => c.status === "accepted");
  const incoming = connections.filter((c) => c.status === "pending" && c.direction === "incoming");
  const outgoing = connections.filter((c) => c.status === "pending" && c.direction === "outgoing");

  return (
    <div className="grid gap-10">
      <section className="grid gap-4" aria-labelledby="tambah-partner">
        <div className="grid gap-1">
          <h2 id="tambah-partner" className="text-xl font-semibold">
            Tambah partner akuntabilitas
          </h2>
          <p className="text-sm text-muted-foreground">
            Partner membantu kamu tetap konsisten lewat obrolan, pengingat, dan PPM mingguan. Terhubunglah dengan teman atau mentor yang kamu percaya.
          </p>
        </div>
        <AddPartnerForm />
      </section>

      {incoming.length ? (
        <section className="grid gap-3" aria-labelledby="permintaan-masuk">
          <h2 id="permintaan-masuk" className="text-xl font-semibold">
            Permintaan partner masuk
          </h2>
          {incoming.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4">
              <div className="flex items-center gap-3">
                <Avatar name={c.full_name} url={c.avatar_url} />
                <div>
                  <p className="font-medium">{c.full_name || "Pengguna Eduvive"}</p>
                  <p className="text-xs text-muted-foreground">Ingin terhubung sebagai partner akuntabilitas.</p>
                </div>
              </div>
              <RequesterActions connection={c} />
            </div>
          ))}
        </section>
      ) : null}

      {outgoing.length ? (
        <section className="grid gap-3" aria-labelledby="menunggu-jawaban">
          <h2 id="menunggu-jawaban" className="text-xl font-semibold">
            Menunggu jawaban partner
          </h2>
          <ul className="grid gap-2">
            {outgoing.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-4">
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
          <h2 id="partner-terhubung" className="text-xl font-semibold">
            Partner terhubung
          </h2>
          <p className="text-sm text-muted-foreground">
            Skor kedekatan dihitung dari interaksi timbal balik: obrolan, pengingat, kehadiran PPM, dan grup bersama.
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
              />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Belum ada partner terhubung. Tambahkan lewat email di atas.</p>
        )}
      </section>

      <section className="grid gap-5" aria-labelledby="grup-ppm">
        <div className="grid gap-1">
          <h2 id="grup-ppm" className="text-xl font-semibold">
            Grup dan jadwal PPM mingguan
          </h2>
          <p className="text-sm text-muted-foreground">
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
                <article key={group.id} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby={`group-${group.id}`}>
                  <header className="flex flex-wrap items-start justify-between gap-2">
                    <div className="grid gap-1">
                      <h3 id={`group-${group.id}`} className="font-semibold">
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
                        <li key={m.user_id} className="flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs">
                          <Avatar name={m.full_name} url={m.avatar_url} />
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
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Belum ada grup PPM. Buat grup, tambahkan partner, lalu atur jadwal mingguan.
          </p>
        )}
      </section>
    </div>
  );
}
