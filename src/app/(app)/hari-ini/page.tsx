import type { Metadata } from "next";
import Link from "next/link";
import { Lock } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, loadLogs, loadPlan, requireActiveCycle, requireUser } from "@/lib/data";
import { decryptOpt } from "@/lib/crypto";
import { WEEKDAY_SHORT } from "@/lib/constants";
import { editableDates } from "@/lib/progress";
import { cycleWeek, formatDate, isoWeekday, itemsForDate, todayIn, WEEKS } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { loadRecommendations } from "@/lib/recommendations";
import { localParts } from "@/lib/time";
import { RecommendationItem } from "@/components/recommendations";
import { Checklist, type ChecklistItem } from "./checklist";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Hari ini" };

export default async function TodayPage({ searchParams }: PageProps<"/hari-ini">) {
  const cycle = await requireActiveCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const start = cycle.start_date;
  const currentWeek = cycleWeek(start, today);

  if (currentWeek < 1) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Hari ini" />
        <EmptyState
          text={`Siklusmu dimulai Senin, ${formatDate(start, true)}. Checklist harian muncul di hari itu.`}
          action={
            <Button asChild variant="outline">
              <Link href="/rencana">Tinjau rencana</Link>
            </Button>
          }
        />
      </div>
    );
  }

  if (currentWeek > WEEKS) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Hari ini" />
        <EmptyState
          text="Dua belas minggu sudah selesai. Ini minggu ke-13: waktunya meninjau hasil dan menyusun siklus berikutnya."
          action={
            <Button asChild>
              <Link href="/skor">Lihat skor 12 minggu</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const editable = editableDates(start, today);
  const { tanggal } = await searchParams;
  const date = typeof tanggal === "string" && editable.includes(tanggal) ? tanggal : today;

  const plan = await loadPlan(supabase, cycle.id);
  const logs = await loadLogs(supabase, plan.tactics.map((t) => t.id));
  const [{ data: noteRow }, recs] = await Promise.all([
    supabase.from("daily_notes").select("note").eq("cycle_id", cycle.id).eq("note_date", date).maybeSingle(),
    loadRecommendations({ supabase, cycle, plan, logs, timezone: profile.timezone, today }),
  ]);
  // Di halaman ini hanya saran yang menyangkut hari ini, paling penting saja.
  const todayHint = date === today ? recs.insights.find((i) => i.id === "overdue" || i.id === "upcoming" || i.id === "vision") : undefined;

  const goalTitle = new Map(plan.goals.map((g) => [g.id, g.title]));
  const goalOrder = new Map(plan.goals.map((g, i) => [g.id, i]));
  const items: ChecklistItem[] = itemsForDate(plan.tactics, logs, start, date)
    .sort((a, b) => (goalOrder.get(a.goal_id) ?? 0) - (goalOrder.get(b.goal_id) ?? 0) || a.sort_order - b.sort_order)
    .map((t) => ({
      id: t.id,
      title: t.title,
      goal: goalTitle.get(t.goal_id) ?? "Target",
      evidence_type: t.evidence_type,
      count_target: t.count_target,
      due_label: t.schedule_type === "due_week" ? `Tenggat: akhir minggu ke-${t.due_week}` : null,
      usual: recs.usual.get(t.id) ?? null,
    }));

  const dayLogs = Object.fromEntries(
    logs
      .filter((l) => l.log_date === date)
      .map((l) => [
        l.tactic_id,
        { done: l.done, count: l.count, note: l.note, completedMinutes: l.completed_at ? localParts(l.completed_at, profile.timezone).minutes : null },
      ]),
  );

  return (
    <div className="grid gap-6">
      <PageHeader
        title={date === today ? "Hari ini" : formatDate(date)}
        description={`Minggu ${currentWeek} dari ${WEEKS} · ${formatDate(date, true)}`}
      />

      <nav aria-label="Pilih tanggal" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
        {editable.map((d) => (
          <Link
            key={d}
            href={d === today ? "/hari-ini" : `/hari-ini?tanggal=${d}`}
            aria-current={d === date ? "date" : undefined}
            className={cn(
              "flex min-w-14 flex-col items-center rounded-lg border px-2 py-1.5 text-xs",
              d === date ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
            )}
          >
            <span>{WEEKDAY_SHORT[isoWeekday(d) - 1]}</span>
            <span className="text-sm font-semibold tabular">{Number(d.slice(8))}</span>
          </Link>
        ))}
      </nav>
      <p className="-mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock className="size-3" aria-hidden /> Hari dari minggu yang sudah lewat terkunci agar skor tetap jujur.
      </p>

      {todayHint ? (
        <RecommendationItem as="div" insight={{ ...todayHint, href: todayHint.href === "#visi" ? "/dashboard#visi" : todayHint.href === "/hari-ini" ? undefined : todayHint.href }} />
      ) : null}

      {items.length ? (
        <Checklist
          key={date}
          date={date}
          items={items}
          initialLogs={dayLogs}
          initialNote={decryptOpt(noteRow?.note)}
          isToday={date === today}
          timezone={profile.timezone}
          nowMinutes={recs.now}
        />
      ) : (
        <EmptyState text="Tidak ada taktik yang terjadwal di tanggal ini." />
      )}
    </div>
  );
}
