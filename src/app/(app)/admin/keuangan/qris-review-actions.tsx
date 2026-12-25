"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { reviewPackagePaymentAction } from "./actions";

export function QrisReviewActions({
  id,
  canApprove,
}: {
  id: string;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"approve" | "reject" | null>(null);
  const [reason, setReason] = useState("");

  function submit(approve: boolean) {
    if (!approve && reason.trim().length < 3) {
      toast.error("Tulis alasan penolakan minimal 3 karakter.");
      return;
    }
    startTransition(async () => {
      const result = await reviewPackagePaymentAction({ paymentId: id, approve, reason });
      if (result.ok) {
        toast.success(result.message ?? (approve ? "Pembayaran QRIS disetujui." : "Pembayaran QRIS ditolak."));
        setMode(null);
        setReason("");
        router.refresh();
      } else {
        toast.error(result.error ?? "Status pembayaran QRIS gagal diperbarui.");
      }
    });
  }

  if (mode) {
    return (
      <form
        className="grid w-full gap-2.5 rounded-xl border border-border bg-muted/30 p-3 text-left"
        onSubmit={(event) => {
          event.preventDefault();
          submit(mode === "approve");
        }}
      >
        <div className="grid gap-1">
          <Label htmlFor={`qris-note-${id}`} className="text-xs">
            {mode === "reject" ? "Alasan penolakan (wajib)" : "Catatan persetujuan (opsional)"}
          </Label>
          <Textarea
            id={`qris-note-${id}`}
            rows={2}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={500}
            required={mode === "reject"}
            placeholder={mode === "reject" ? "Contoh: nominal tidak sesuai atau bukti tidak jelas" : "Contoh: mutasi masuk sudah dicek"}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button
            type="submit"
            size="sm"
            className="max-sm:h-10"
            variant={mode === "reject" ? "destructive" : "default"}
            disabled={pending}
          >
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : mode === "approve" ? <Check aria-hidden /> : <X aria-hidden />}
            {mode === "approve" ? "Setujui dan aktifkan paket" : "Tolak bukti"}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="max-sm:h-10" disabled={pending} onClick={() => setMode(null)}>
            Batal
          </Button>
        </div>
      </form>
    );
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      <Button
        type="button"
        size="sm"
        className="max-sm:h-10"
        disabled={pending || !canApprove}
        title={canApprove ? undefined : "Pengguna belum mengunggah bukti pembayaran"}
        onClick={() => {
          setReason("");
          setMode("approve");
        }}
      >
        <Check aria-hidden /> Setujui
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="max-sm:h-10"
        disabled={pending}
        onClick={() => {
          setReason("");
          setMode("reject");
        }}
      >
        <X aria-hidden /> Tolak
      </Button>
    </div>
  );
}
