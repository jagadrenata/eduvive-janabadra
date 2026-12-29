import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import { PageHeader } from "@/components/common";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, requireUser } from "@/lib/data";
import { ticketPriorityLabel, ticketStatusLabel } from "@/lib/tickets";
import { TicketReplyForm } from "../ticket-client";

export const instant = false;

export const metadata: Metadata = { title: "Detail tiket" };

type TicketRecord = {
  id: string;
  subject: string;
  priority: string;
  status: string;
  created_at: string;
  updated_at: string;
  related_kind?: "target" | "taktik" | "progress" | null;
  progress_change_status?: "approved" | "rejected" | null;
};

type TicketMessage = {
  id: string;
  is_admin: boolean;
  body: string;
  attachment_path: string | null;
  attachment_name: string | null;
  created_at: string;
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatWhen(iso: string, timezone: string) {
  return new Date(iso).toLocaleString("id-ID", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" });
}

export default async function TicketDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase, userId } = await requireUser();
  const profile = await getProfile();

  const ticketQuery = await supabase
    .from("tickets")
    .select("id, subject, priority, status, created_at, updated_at, related_kind, progress_change_status")
    .eq("id", id)
    .eq("user_id", userId)
    .maybeSingle<TicketRecord>();
  let ticketData = ticketQuery.data;
  let ticketError = ticketQuery.error;
  // 42703 = kolom permintaan progres belum ada (migrasi belum dijalankan): baca kolom inti saja.
  if (ticketError?.code === "42703") {
    const fallback = await supabase
      .from("tickets")
      .select("id, subject, priority, status, created_at, updated_at")
      .eq("id", id)
      .eq("user_id", userId)
      .maybeSingle<TicketRecord>();
    ticketData = fallback.data;
    ticketError = fallback.error;
  }
  if (ticketError?.code === "42P01" || ticketError?.code === "PGRST205") notFound();
  if (!ticketData) notFound();

  const { data: messageData } = await supabase
    .from("ticket_messages")
    .select("id, is_admin, body, attachment_path, attachment_name, created_at")
    .eq("ticket_id", id)
    .order("created_at");
  const messages = ((messageData ?? []) as TicketMessage[]).map((m) => ({ ...m, body: decryptOpt(m.body) }));

  const attachmentUrls = new Map<string, string>();
  await Promise.all(
    messages
      .filter((m) => m.attachment_path)
      .map(async (m) => {
        const path = m.attachment_path!;
        const { data } = await supabase.storage.from("ticket-attachments").createSignedUrl(path, 3600);
        if (data?.signedUrl) attachmentUrls.set(path, data.signedUrl);
      }),
  );

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <Link href="/tiket" className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Kembali ke daftar tiket
        </Link>
        <PageHeader
          title={decryptOpt(ticketData.subject) || "Tiket"}
          description={`Prioritas ${ticketPriorityLabel(ticketData.priority)} · Status ${ticketStatusLabel(ticketData.status)} · Dibuat ${formatWhen(ticketData.created_at, profile.timezone)}`}
        />
      </div>

      {ticketData.related_kind === "progress" ? (
        <section className="grid gap-2 rounded-2xl border border-border bg-muted/30 p-4 text-sm leading-relaxed" aria-labelledby="status-perubahan-progres">
          <h2 id="status-perubahan-progres" className="font-semibold">
            Permintaan perubahan progres
          </h2>
          <p className="text-muted-foreground">
            Status:{" "}
            <strong className="text-foreground">
              {ticketData.progress_change_status === "approved"
                ? "disetujui (edit progres dibuka 24 jam)"
                : ticketData.progress_change_status === "rejected"
                  ? "ditolak"
                  : "belum dikonfirmasi admin"}
            </strong>
            . Admin tidak membaca isi progres; admin hanya mengonfirmasi agar progres sebelum hari ini bisa diubah sementara. Setelah 24 jam, progres
            terkunci kembali.
          </p>
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="percakapan">
        <h2 id="percakapan" className="section-title text-lg">
          Percakapan
        </h2>
        {messages.map((m) => (
          <article
            key={m.id}
            className={`grid gap-2.5 rounded-2xl border p-4 ${m.is_admin ? "border-primary/25 bg-primary/[0.045]" : "surface"}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{m.is_admin ? "Admin Eduvive" : "Kamu"}</span>
              <span>{formatWhen(m.created_at, profile.timezone)}</span>
            </div>
            <p className="whitespace-pre-line text-sm leading-relaxed">{m.body}</p>
            {m.attachment_path ? (
              attachmentUrls.has(m.attachment_path) ? (
                <a
                  href={attachmentUrls.get(m.attachment_path)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-10 w-fit items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  <Paperclip className="size-4" aria-hidden /> {m.attachment_name || "Lampiran"}
                </a>
              ) : (
                <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Paperclip className="size-4" aria-hidden /> {m.attachment_name || "Lampiran"}
                </span>
              )
            ) : null}
          </article>
        ))}
      </section>

      <section className="grid gap-3" aria-labelledby="balas-tiket">
        <h2 id="balas-tiket" className="section-title text-lg">
          Tambah balasan
        </h2>
        <TicketReplyForm ticketId={id} userId={userId} />
      </section>
    </div>
  );
}
