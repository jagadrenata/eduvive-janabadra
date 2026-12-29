"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Loader2, Paperclip, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { removeTicketAttachment, uploadTicketAttachment } from "@/lib/ticket-upload";
import { TICKET_FILE_TYPES, TICKET_PRIORITIES, TICKET_PRIORITY_LABEL, type TicketPriority } from "@/lib/tickets";
import { createTicket, replyTicket } from "./actions";

const fieldClass =
  "h-11 w-full rounded-lg border border-input bg-card px-3 text-base shadow-[0_1px_2px_color-mix(in_oklch,var(--foreground)_4%,transparent)] transition-[border-color,box-shadow] outline-none hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25 md:h-10 md:text-sm";

function ErrorNote({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {text}
    </p>
  );
}

export function TicketCreateForm({
  userId,
  initialSubject = "",
  initialPriority = "sedang",
  contextLabel,
  relatedKind,
  relatedId,
}: {
  userId: string;
  initialSubject?: string;
  initialPriority?: TicketPriority;
  contextLabel?: string;
  relatedKind?: "target" | "taktik" | "progress";
  relatedId?: string;
}) {
  const router = useRouter();
  const [subject, setSubject] = useState(initialSubject);
  const [priority, setPriority] = useState<TicketPriority>(initialPriority);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      if (file) {
        const uploaded = await uploadTicketAttachment(userId, file);
        if (!uploaded.ok) {
          setError(uploaded.error);
          return;
        }
        attachmentPath = uploaded.path;
        attachmentName = uploaded.name;
      }
      const result = await createTicket({ subject, priority, body, attachmentPath, attachmentName, relatedKind, relatedId });
      if (!result.ok || !result.ticketId) {
        if (attachmentPath) await removeTicketAttachment(attachmentPath);
        setError(result.error ?? "Tiket gagal dikirim. Coba lagi.");
        return;
      }
      toast.success("Tiket terkirim. Admin akan membalas di halaman ini.");
      router.push(`/tiket/${result.ticketId}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="surface grid gap-4 rounded-2xl p-4 sm:p-5">
      {contextLabel ? (
        <p className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed">
          <span className="font-medium">Terkait:</span> {contextLabel}.{" "}
          {relatedKind === "progress"
            ? "Kamu tidak perlu menuliskan isi progres; admin hanya mengonfirmasi permintaan tanpa membaca detail perubahan."
            : "Jelaskan alasan yang kuat mengapa perubahan ini mendesak."}
        </p>
      ) : null}
      <div className="grid gap-1.5">
        <Label htmlFor="ticket-subject">Subjek</Label>
        <Input
          id="ticket-subject"
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={200}
          placeholder="Contoh: Kendala mengisi checklist"
          required
        />
      </div>
      <div className="grid gap-1.5 sm:max-w-xs">
        <Label htmlFor="ticket-priority">Prioritas</Label>
        <select
          id="ticket-priority"
          value={priority}
          onChange={(e) => setPriority(e.target.value as TicketPriority)}
          className={fieldClass}
        >
          {TICKET_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {TICKET_PRIORITY_LABEL[p]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ticket-body">Pesan / balasan</Label>
        <Textarea
          id="ticket-body"
          rows={5}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={4000}
          placeholder="Tulis kendala atau alasan permintaanmu secara jelas."
          required
        />
        <p className="text-xs text-muted-foreground">Minimal 10 karakter. Untuk permintaan perubahan target/taktik, jelaskan alasan yang kuat.</p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="ticket-file">Lampiran (opsional)</Label>
        <Input
          id="ticket-file"
          type="file"
          accept={TICKET_FILE_TYPES.join(",")}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Paperclip className="size-3.5" aria-hidden /> PDF, gambar, teks, Word, atau ZIP. Maksimal 5 MB.
        </p>
      </div>
      <ErrorNote text={error} />
      <Button type="submit" size="lg" className="justify-self-start max-sm:w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
        {pending ? "Mengirim…" : "Kirim tiket"}
      </Button>
    </form>
  );
}

export function TicketReplyForm({ ticketId, userId }: { ticketId: string; userId: string }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      let attachmentPath: string | null = null;
      let attachmentName: string | null = null;
      if (file) {
        const uploaded = await uploadTicketAttachment(userId, file);
        if (!uploaded.ok) {
          setError(uploaded.error);
          return;
        }
        attachmentPath = uploaded.path;
        attachmentName = uploaded.name;
      }
      const result = await replyTicket({ ticketId, body, attachmentPath, attachmentName });
      if (!result.ok) {
        if (attachmentPath) await removeTicketAttachment(attachmentPath);
        setError(result.error ?? "Balasan gagal dikirim. Coba lagi.");
        return;
      }
      toast.success("Balasan terkirim.");
      setBody("");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="surface grid gap-3 rounded-2xl p-4 sm:p-5">
      <div className="grid gap-1.5">
        <Label htmlFor={`ticket-reply-${ticketId}`}>Balas tiket</Label>
        <Textarea
          id={`ticket-reply-${ticketId}`}
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={4000}
          placeholder="Tambahkan informasi atau balasan untuk admin."
          required
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`ticket-reply-file-${ticketId}`}>Lampiran (opsional)</Label>
        <Input
          ref={fileInput}
          id={`ticket-reply-file-${ticketId}`}
          type="file"
          accept={TICKET_FILE_TYPES.join(",")}
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
      </div>
      <ErrorNote text={error} />
      <Button type="submit" size="lg" className="justify-self-start max-sm:w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
        {pending ? "Mengirim…" : "Kirim balasan"}
      </Button>
    </form>
  );
}
