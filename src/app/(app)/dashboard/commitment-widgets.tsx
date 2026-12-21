"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, ChevronUp, Clock, Handshake, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FormMessage } from "@/components/common";
import { SubmitButton } from "@/components/form-controls";
import { SUGGESTED_MEETING_TEXT } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { saveMeetingNote, type MeetingActionState } from "./actions";

export type TodayTactic = {
  id: string;
  title: string;
  goal: string;
  done: boolean;
  timeLabel: string | null;
};

/** 3 taktik teratas hari ini + "dan lihat N lainnya" untuk sisanya (PRD F16.2-F16.3). */
export function TodayTopTactics({ items }: { items: TodayTactic[] }) {
  const [expanded, setExpanded] = useState(false);
  const top = items.slice(0, 3);
  const rest = items.slice(3);
  const shown = expanded ? items : top;
  return (
    <div className="grid gap-3">
      <ol className="grid gap-2">
        {shown.map((item, index) => (
          <li key={item.id} className={cn("flex items-start gap-3 rounded-xl border p-3 transition-colors sm:p-3.5", item.done ? "border-success/25 bg-success/[0.04]" : "border-border bg-background/60")}>
            <span
              className={cn(
                "grid size-8 shrink-0 place-items-center rounded-full border text-xs font-semibold tabular",
                item.done ? "border-success bg-success text-white" : "border-border bg-card text-muted-foreground",
              )}
              aria-hidden
            >
              {item.done ? <Check className="size-4" strokeWidth={2.5} /> : index + 1}
            </span>
            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium leading-snug text-pretty", item.done && "text-muted-foreground line-through decoration-1")}>{item.title}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{item.goal}</p>
              {item.timeLabel ? (
                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="size-3 shrink-0" aria-hidden /> {item.timeLabel}
                </p>
              ) : null}
            </div>
            <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", item.done ? "bg-success/10 text-success" : "bg-muted text-muted-foreground")}>
              {item.done ? "Selesai" : "Belum"}
            </span>
          </li>
        ))}
      </ol>
      {rest.length ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded}>
            {expanded ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
            {expanded ? "Sembunyikan daftar lainnya" : `dan lihat ${rest.length} lainnya`}
          </Button>
          {expanded ? (
            <Button asChild variant="ghost" size="sm" className="max-sm:h-10">
              <Link href="/hari-ini">Buka checklist lengkap</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Form opsional jadwal pertemuan pertanggungjawaban (PRD F16.8); kolom dienkripsi di server. */
export function MeetingNoteForm({ initialSchedule, initialLink }: { initialSchedule: string; initialLink: string }) {
  const [state, action] = useActionState(saveMeetingNote, {} as MeetingActionState);
  const [schedule, setSchedule] = useState(initialSchedule);
  const hasSaved = Boolean(initialSchedule || initialLink);
  return (
    <details open={!hasSaved} className="group rounded-xl border border-border bg-background/60 p-3.5">
      <summary className="flex min-h-8 cursor-pointer items-center gap-2 text-sm font-semibold">
        <Handshake className="size-4 text-primary" aria-hidden /> {hasSaved ? "Ubah jadwal pertemuan" : "Atur jadwal pertemuan (opsional)"}
      </summary>
      <form action={action} className="mt-3 grid gap-3">
        <div className="grid gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="meeting_schedule">Jadwal dan catatan pertemuan</Label>
            <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => setSchedule(SUGGESTED_MEETING_TEXT)}>
              Isi saran
            </Button>
          </div>
          <Textarea
            id="meeting_schedule"
            name="meeting_schedule"
            rows={2}
            maxLength={1000}
            value={schedule}
            onChange={(e) => setSchedule(e.target.value)}
            placeholder={SUGGESTED_MEETING_TEXT}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="meeting_link">Tautan pertemuan (opsional)</Label>
          <Input id="meeting_link" name="meeting_link" type="url" maxLength={500} defaultValue={initialLink} placeholder="https://meet.example.com/..." />
        </div>
        <FormMessage state={state.ok ? { message: state.message } : state.error ? { error: state.error } : undefined} />
        <SubmitButton className="justify-self-start max-sm:w-full" variant="outline" size="sm" pendingText="Menyimpan…">
          <Save aria-hidden /> Simpan pertemuan
        </SubmitButton>
      </form>
    </details>
  );
}
