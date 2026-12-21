"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminReplyTicket } from "./actions";

export function AdminTicketReplyForm({ ticketId }: { ticketId: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await adminReplyTicket({ ticketId, body });
      if (!result.ok) {
        setError(result.error ?? "Balasan gagal dikirim. Coba lagi.");
        return;
      }
      toast.success(result.message ?? "Balasan admin terkirim.");
      setBody("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="surface grid gap-4 rounded-2xl p-4 sm:p-5">
      <div className="grid gap-1.5">
        <Label htmlFor={`admin-reply-${ticketId}`}>Balasan admin</Label>
        <Textarea
          id={`admin-reply-${ticketId}`}
          rows={4}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={4000}
          placeholder="Tulis balasan atau arahan untuk pengguna."
          required
        />
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
      <Button type="submit" size="lg" className="justify-self-start max-sm:w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Send aria-hidden />}
        {pending ? "Mengirim…" : "Kirim balasan admin"}
      </Button>
    </form>
  );
}
