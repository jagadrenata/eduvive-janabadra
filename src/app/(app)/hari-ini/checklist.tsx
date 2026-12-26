"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock, Coins, Minus, Pencil, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type { EvidenceType } from "@/lib/schedule";
import { formatClock, localParts, parseClock, toTimeInput } from "@/lib/time";
import { Input } from "@/components/ui/input";
import { useOnline } from "@/components/online";
import { enqueueOffline, newClientId, type QueuedMutation } from "@/lib/offline-queue";
import { saveDailyNote, setCompletionTime, setLog } from "./actions";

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
};

type LogState = { done: boolean; count: number; note: string; completedMinutes: number | null };
const EMPTY: LogState = { done: false, count: 0, note: "", completedMinutes: null };

export function Checklist({ date, items, initialLogs, initialNote, isToday, timezone, nowMinutes, preview = false, baseCoin = 0 }: {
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
}) {
  const [logs, setLogs] = useState<Record<string, LogState>>(initialLogs);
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
          setLogs((l) => ({ ...l, [item.id]: { ...(l[item.id] ?? EMPTY), done: result.done, count: result.count, completedMinutes: result.completedMinutes } }));
          // Ambil ulang base coin terbaru dari server setelah status selesai berubah.
          if (result.done !== Boolean(previous?.done)) router.refresh();
          toast.success("Progres tersimpan.", { id: "checklist-save" });
        }
      } catch {
        // Server action gagal karena jaringan: simpan ke antrean dan pertahankan tampilan optimistis.
        await enqueueFromAction(item.id, mutation);
      }
    });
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
                return (
                  <li key={item.id} className="grid gap-3 p-4">
                    <div className="flex items-start gap-3">
                      {item.evidence_type === "check" ? (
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
                            log.done ? "border-primary bg-primary text-primary-foreground shadow-sm shadow-primary/25" : "border-input bg-card hover:border-primary/60",
                          )}
                        >
                          {log.done ? <Check className="size-5" strokeWidth={2.5} aria-hidden /> : null}
                        </button>
                      ) : (
                        <span
                          aria-hidden
                          className={cn(
                            "grid size-11 shrink-0 place-items-center rounded-xl border-2",
                            log.done ? "border-primary bg-primary text-primary-foreground" : "border-dashed border-input bg-muted/30 text-muted-foreground",
                          )}
                        >
                          {log.done ? <Check className="size-5" strokeWidth={2.5} /> : null}
                        </span>
                      )}
                      <div className="min-w-0 flex-1 pt-0.5">
                        <p className={cn("text-[0.9375rem] font-medium leading-snug text-pretty", log.done && "text-muted-foreground line-through decoration-1")}>
                          {item.title}
                          {queued.has(item.id) ? (
                            <span className="ml-2 inline-flex items-center rounded-md border border-warning/50 bg-warning/10 px-1.5 py-0.5 align-middle text-[11px] font-normal text-foreground">
                              Belum tersinkron
                            </span>
                          ) : null}
                        </p>
                        {item.due_label ? <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{item.due_label}</p> : null}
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
                        {item.evidence_type !== "check" ? (
                          <p className="sr-only" aria-live="polite">
                            {log.done ? "Selesai" : "Belum selesai"}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    {item.evidence_type === "count" ? (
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
                          <Button type="button" variant="outline" size="icon-lg" onClick={() => save(item, { count: log.count + 1 }, { count: log.count + 1 })} aria-label="Tambah satu" disabled={preview}>
                            <Plus aria-hidden />
                          </Button>
                        </div>
                      </div>
                    ) : null}

                    {item.evidence_type === "note" ? (
                      <NoteField
                        id={`note-${item.id}`}
                        label={`Catatan bukti untuk ${item.title}`}
                        initial={log.note}
                        preview={preview}
                        onSave={(note) => save(item, { note }, { note })}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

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

/** Baris jam di bawah judul taktik: jam selesai (bisa diubah) atau jam biasanya. */
function TimeLine({ id, done, completedMinutes, usual, startMinutes, late, title, preview, onSave }: {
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
