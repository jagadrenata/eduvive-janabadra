import type { Metadata } from "next";
import Link from "next/link";
import { LifeBuoy, MessageSquare, Paperclip } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { decryptOpt } from "@/lib/crypto";
import { getCurrentCycle, loadPlan, requireUser } from "@/lib/data";
import { ticketPriorityLabel, ticketStatusLabel, type TicketPriority } from "@/lib/tickets";
import { TicketCreateForm } from "./ticket-client";

// Membaca params/searchParams per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Tiket bantuan" };

type TicketRow = {
  id: string;
  subject: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
};

const dateTime = (iso: string) => new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ baru?: string; terkait?: string }> }) {
  const { supabase, userId } = await requireUser();
  const sp = await searchParams;
  const terkait = typeof sp.terkait === "string" ? sp.terkait : "";

  let initialSubject = "";
  let initialPriority: TicketPriority = "sedang";
  let contextLabel: string | undefined;
  let relatedKind: "target" | "taktik" | "progress" | undefined;
  let relatedId: string | undefined;

  if (terkait === "progress") {
    initialSubject = "Permintaan perubahan progres";
    initialPriority = "tinggi";
    contextLabel = "Perubahan progres sebelum hari ini";
    relatedKind = "progress";
  }

  const relatedMatch = /^(target|taktik):([0-9a-fA-F-]{36})$/.exec(terkait);
  if (relatedMatch) {
    const [, kind, id] = relatedMatch;
    const cycle = await getCurrentCycle();
    if (cycle) {
      const plan = await loadPlan(supabase, cycle.id);
      if (kind === "target") {
        const goal = plan.goals.find((g) => g.id === id);
        if (goal) {
          initialSubject = `Permintaan ubah target: ${goal.title}`.slice(0, 200);
          initialPriority = "tinggi";
          contextLabel = `Target "${goal.title}"`;
          relatedKind = "target";
          relatedId = goal.id;
        }
      } else {
        const tactic = plan.tactics.find((t) => t.id === id);
        if (tactic) {
          initialSubject = `Permintaan ubah taktik: ${tactic.title}`.slice(0, 200);
          initialPriority = "tinggi";
          contextLabel = `Taktik "${tactic.title}"`;
          relatedKind = "taktik";
          relatedId = tactic.id;
        }
      }
    }
  }

  const { data, error } = await supabase
    .from("tickets")
    .select("id, subject, priority, status, created_at, updated_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  const tickets = ((data ?? []) as TicketRow[]).map((t) => ({ ...t, subject: decryptOpt(t.subject) }));
  const migrationMissing = error?.code === "42P01" || error?.code === "PGRST205" || error?.code === "PGRST202";

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Bantuan"
        title="Tiket bantuan"
        description="Kirim tiket jika ada kendala atau ingin mengajukan perubahan target, taktik, maupun progres historis setelah siklus dimulai. Admin akan membalas di halaman tiket."
      />

      <section className="grid gap-3" aria-labelledby="buat-tiket">
        <h2 id="buat-tiket" className="section-title flex items-center gap-2.5 text-lg">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <LifeBuoy className="size-4" aria-hidden />
          </span>
          Buat tiket baru
        </h2>
        <TicketCreateForm
          key={`${initialSubject}-${initialPriority}-${contextLabel ?? ""}-${relatedKind ?? ""}`}
          userId={userId}
          initialSubject={initialSubject}
          initialPriority={initialPriority}
          contextLabel={contextLabel}
          relatedKind={relatedKind}
          relatedId={relatedId}
        />
      </section>

      <section className="grid gap-3" aria-labelledby="daftar-tiket">
        <h2 id="daftar-tiket" className="section-title flex items-center gap-2.5 text-lg">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <MessageSquare className="size-4" aria-hidden />
          </span>
          Tiket kamu
        </h2>
        {migrationMissing ? (
          <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-3.5 text-sm text-destructive">
            Fitur tiket belum tersedia. Jalankan migrasi terbaru di Supabase.
          </p>
        ) : tickets.length ? (
          <>
          <ul className="grid gap-2 sm:hidden">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link href={`/tiket/${t.id}`} className="surface surface-hover grid gap-2.5 rounded-2xl p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/40">
                  <p className="font-semibold leading-snug text-pretty text-primary">{t.subject || "(tanpa subjek)"}</p>
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 font-medium">{ticketPriorityLabel(t.priority)}</span>
                    <span className="rounded-full border border-border bg-card px-2.5 py-1 font-medium">{ticketStatusLabel(t.status)}</span>
                    <span className="ml-auto text-muted-foreground">{dateTime(t.updated_at)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
          <div className="surface hidden overflow-x-auto rounded-2xl sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Subjek</TableHead>
                  <TableHead scope="col">Prioritas</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Diperbarui</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tickets.map((t) => (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Link href={`/tiket/${t.id}`} className="font-medium text-primary underline-offset-4 hover:underline">
                        {t.subject || "(tanpa subjek)"}
                      </Link>
                    </TableCell>
                    <TableCell>{ticketPriorityLabel(t.priority)}</TableCell>
                    <TableCell>{ticketStatusLabel(t.status)}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{dateTime(t.updated_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        ) : (
          <p className="flex items-center gap-2 rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">
            <Paperclip className="size-4 shrink-0" aria-hidden /> Belum ada tiket. Tiket yang kamu kirim akan muncul di sini.
          </p>
        )}
      </section>
    </div>
  );
}
