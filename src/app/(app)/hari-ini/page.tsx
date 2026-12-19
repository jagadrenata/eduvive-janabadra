import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Lock } from "lucide-react";
import { EmptyState, PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getProfile, loadLogs, loadPlan, requirePageCycle, requireUser } from "@/lib/data";
import { decryptOpt } from "@/lib/crypto";
import { WEEKDAY_SHORT } from "@/lib/constants";
import { cycleWeek, editableDates, formatDate, isoWeekday, itemsForDate, todayIn, WEEKS } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import { loadRecommendations } from "@/lib/recommendations";
import { formatClock, localParts } from "@/lib/time";
import { parseStartMinutes } from "@/lib/commitment";
import { RecommendationItem } from "@/components/recommendations";
import { Checklist, type ChecklistItem } from "./checklist";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Hari ini" };

export default async function TodayPage({ searchParams }: PageProps<"/hari-ini">) {
  const cycle = await requirePageCycle();
  const { supabase } = await requireUser();
  const profile = await getProfile();
  const today = todayIn(profile.timezone);
  const isPreview = cycle.status !== "active";
  const start = cycle.start_date ?? today;
  const currentWeek = cycleWeek(start, today);

  if (currentWeek < 1) {
    return (
      <div className="grid gap-6">
        <PageHeader title="Hari ini" />
        <EmptyState
          text={`Siklusmu dimulai ${formatDate(start, true)}. Checklist harian muncul mulai hari itu.`}
          action={
            <Button asChild variant="outline">
              <Link href="/rencana/target">Tinjau target</Link>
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
    loadRecommendations({ supabase, cycle: { ...cycle, start_date: start }, plan, logs, timezone: profile.timezone, today }),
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
      startMinutes: parseStartMinutes(t.start_time),
    }));

  const habitTop =
    currentWeek >= 2
      ? plan.tactics
          .filter((t) => recs.usual.has(t.id))
          .map((t) => ({ id: t.id, title: t.title, goal: goalTitle.get(t.goal_id) ?? "Target", minutes: recs.usual.get(t.id)! }))
          .sort((a, b) => a.minutes - b.minutes)
          .slice(0, 3)
      : [];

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
        description={`Minggu ${currentWeek} dari ${WEEKS} · ${formatDate(date, true)}${isPreview ? " · mode pratinjau" : ""}`}
      />

      {isPreview ? (
        <p role="status" className="flex items-start gap-2 rounded-lg border border-warning/50 bg-warning/10 p-3 text-sm">
          <Lock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>
            Mode pratinjau: checklist bisa dilihat, tetapi centang, catatan, dan jam selesai dinonaktifkan sampai komitmen ditandatangani dan taruhan
            aktif. Tidak ada log yang ditulis selama pratinjau.
          </span>
        </p>
      ) : null}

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

      {currentWeek >= 2 ? (
        <section className="grid gap-2 rounded-xl border bg-card p-4" aria-labelledby="pola-kebiasaan">
          <h2 id="pola-kebiasaan" className="flex items-center gap-2 font-semibold">
            <Clock className="size-4 text-primary" aria-hidden /> Pola kebiasaan &amp; jam yang disarankan (mulai minggu ke-2)
          </h2>
          <p className="text-xs text-muted-foreground">
            Dari rata-rata jam penyelesaian taktikmu 4 minggu terakhir. Statistik deterministik dari log sendiri, bukan AI generatif. Jam pada tiap taktik di bawah adalah hasil pemetaan ini.
          </p>
          {habitTop.length ? (
            <ul className="grid gap-2 sm:grid-cols-3">
              {habitTop.map((h) => (
                <li key={h.id} className="rounded-lg border bg-background/40 p-3 text-sm">
                  <p className="text-xs text-muted-foreground">{h.goal}</p>
                  <p className="font-medium">{h.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Biasanya selesai sekitar <strong className="text-foreground tabular">{formatClock(h.minutes)}</strong>
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Pola jam belum terbaca. Isi jam selesai taktik secara konsisten agar saran jam muncul.</p>
          )}
        </section>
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
          preview={isPreview}
        />
      ) : (
        <EmptyState text="Tidak ada taktik yang terjadwal di tanggal ini." />
      )}
    </div>
  );
}
