import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Paperclip } from "lucide-react";
import { PageHeader } from "@/components/common";
import { decryptOpt } from "@/lib/crypto";
import { getProfile, requireUser } from "@/lib/data";
import { ticketPriorityLabel, ticketStatusLabel } from "@/lib/tickets";
import { AdminTicketReplyForm } from "../reply-form";
import { AdminPlanChangeReviewForm } from "../plan-change-form";

export const instant = false;

export const metadata: Metadata = { title: "Detail tiket · Admin" };

type AdminTicketDetail = {
  ticket: {
    id: string;
    email: string;
    subject: string;
    priority: string;
    status: string;
    created_at: string;
    updated_at: string;
    related_kind: "target" | "taktik" | "progress" | null;
    related_id: string | null;
    plan_change_status: "approved" | "rejected" | null;
    progress_change_status?: "approved" | "rejected" | null;
  };
  messages: {
    id: string;
    is_admin: boolean;
    body: string;
    attachment_path: string | null;
    attachment_name: string | null;
    created_at: string;
  }[];
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function formatWhen(iso: string, timezone: string) {
  return new Date(iso).toLocaleString("id-ID", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" });
}

export default async function AdminTicketDetailPage({ params }: PageProps<"/admin/tiket/[id]">) {
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  const { supabase } = await requireUser();
  const profile = await getProfile();

  const { data, error } = await supabase.rpc("admin_ticket_detail", { p_ticket: id });
  if (error?.code === "PGRST202") {
    return (
      <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
        Fitur tiket belum tersedia. Jalankan migrasi terbaru di Supabase.
      </p>
    );
  }
  if (error || !data) notFound();
  const detail = data as AdminTicketDetail;
  const ticket = { ...detail.ticket, subject: decryptOpt(detail.ticket.subject) };
  const messages = detail.messages.map((m) => ({ ...m, body: decryptOpt(m.body) }));

  const attachmentUrls = new Map<string, string>();
  await Promise.all(
    messages
      .filter((m) => m.attachment_path)
      .map(async (m) => {
        const path = m.attachment_path!;
        const { data: signed } = await supabase.storage.from("ticket-attachments").createSignedUrl(path, 3600);
        if (signed?.signedUrl) attachmentUrls.set(path, signed.signedUrl);
      }),
  );

  return (
    <div className="grid gap-6">
      <div className="grid gap-3">
        <Link href="/admin/tiket" className="inline-flex min-h-10 w-fit items-center gap-1.5 rounded-lg text-sm font-medium text-primary underline-offset-4 hover:underline">
          <ArrowLeft className="size-4" aria-hidden /> Kembali ke daftar tiket
        </Link>
        <PageHeader
          title={ticket.subject || "(tanpa subjek)"}
          description={`${ticket.email} · Prioritas ${ticketPriorityLabel(ticket.priority)} · Status ${ticketStatusLabel(ticket.status)} · Dibuat ${formatWhen(ticket.created_at, profile.timezone)}`}
        />
      </div>

      {detail.ticket.related_kind === "progress" ? (
        <section className="grid gap-3" aria-labelledby="perubahan-progres-admin">
          <h2 id="perubahan-progres-admin" className="section-title text-lg">
            Permintaan perubahan progres
          </h2>
          <p className="rounded-2xl border border-border bg-muted/30 p-3.5 text-sm leading-relaxed">
            Status tinjauan:{" "}
            <strong>
              {detail.ticket.progress_change_status === "approved"
                ? "disetujui (kunci edit progres dibuka 24 jam)"
                : detail.ticket.progress_change_status === "rejected"
                  ? "ditolak"
                  : "belum ditinjau"}
            </strong>
            . Admin tidak membaca isi progres; konfirmasi hanya membuka kunci edit sementara.
          </p>
          {detail.ticket.progress_change_status == null ? (
            <AdminPlanChangeReviewForm ticketId={ticket.id} kind="progress" />
          ) : null}
        </section>
      ) : detail.ticket.related_kind === "target" || detail.ticket.related_kind === "taktik" ? (
        <section className="grid gap-3" aria-labelledby="perubahan-rencana-admin">
          <h2 id="perubahan-rencana-admin" className="section-title text-lg">
            Permintaan perubahan rencana
          </h2>
          <p className="rounded-2xl border border-border bg-muted/30 p-3.5 text-sm leading-relaxed">
            Terkait {detail.ticket.related_kind === "target" ? "target" : "taktik"}{" "}
            <span className="font-mono text-xs break-all">{detail.ticket.related_id}</span>. Status tinjauan:{" "}
            <strong>
              {detail.ticket.plan_change_status === "approved"
                ? "disetujui (edit rencana dibuka 24 jam)"
                : detail.ticket.plan_change_status === "rejected"
                  ? "ditolak"
                  : "belum ditinjau"}
            </strong>
            .
          </p>
          {detail.ticket.plan_change_status === null ? <AdminPlanChangeReviewForm ticketId={ticket.id} /> : null}
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="percakapan-admin">
        <h2 id="percakapan-admin" className="section-title text-lg">
          Percakapan
        </h2>
        {messages.map((m) => (
          <article key={m.id} className={`grid gap-2.5 rounded-2xl border p-4 ${m.is_admin ? "border-primary/25 bg-primary/[0.045]" : "surface"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="font-medium text-foreground">{m.is_admin ? "Admin Eduvive" : "Pengguna"}</span>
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

      <section className="grid gap-3" aria-labelledby="balas-admin">
        <h2 id="balas-admin" className="section-title text-lg">
          Balas tiket
        </h2>
        <AdminTicketReplyForm ticketId={ticket.id} />
      </section>
    </div>
  );
}
