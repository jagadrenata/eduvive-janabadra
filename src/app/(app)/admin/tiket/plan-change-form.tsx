"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminReviewTicketPlanChange, adminReviewTicketProgressChange } from "./actions";

export function AdminPlanChangeReviewForm({
  ticketId,
  kind = "plan",
}: {
  ticketId: string;
  kind?: "plan" | "progress";
}) {
  const router = useRouter();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isProgress = kind === "progress";

  function review(approve: boolean) {
    setError(null);
    if (!approve && reason.trim().length < 3) {
      setError("Tulis alasan penolakan minimal 3 karakter.");
      return;
    }
    startTransition(async () => {
      const result = isProgress
        ? await adminReviewTicketProgressChange({ ticketId, approve, reason })
        : await adminReviewTicketPlanChange({ ticketId, approve, reason });
      if (!result.ok) {
        setError(result.error ?? (isProgress ? "Permintaan perubahan progres gagal ditinjau." : "Permintaan perubahan rencana gagal ditinjau."));
        return;
      }
      toast.success(result.message ?? (isProgress ? "Permintaan perubahan progres ditinjau." : "Permintaan perubahan rencana ditinjau."));
      setReason("");
      router.refresh();
    });
  }

  return (
    <div className="surface grid gap-3 rounded-2xl border-primary/25 p-4 sm:p-5">
      <div className="grid gap-1">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <ShieldCheck className="size-4 text-primary" aria-hidden />{" "}
          {isProgress ? "Konfirmasi permintaan perubahan progres" : "Tinjau permintaan perubahan rencana"}
        </h3>
        <p className="text-xs leading-relaxed text-muted-foreground">
          {isProgress
            ? "Admin tidak melihat isi progres. Menyetujui hanya membuka kunci edit progres historis pengguna selama 24 jam, lalu sistem menguncinya kembali otomatis. Pengguna menerima notifikasi."
            : "Menyetujui akan membuka edit target/taktik pengguna selama 24 jam, lalu base coin dihitung ulang otomatis dari sisa kemunculan terjadwal. Pengguna menerima notifikasi."}
        </p>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${kind}-reason-${ticketId}`}>Alasan penolakan (wajib bila menolak)</Label>
        <Textarea
          id={`${kind}-reason-${ticketId}`}
          rows={2}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          maxLength={500}
          placeholder={
            isProgress
              ? "Contoh: perubahan progres bisa dilakukan pada minggu berjalan."
              : "Contoh: ubah jadwal bisa dilakukan tanpa mengubah target."
          }
        />
      </div>
      {error ? (
        <p role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" className="max-sm:h-10" disabled={pending} onClick={() => review(true)}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <ShieldCheck aria-hidden />}
          {isProgress ? "Konfirmasi & buka kunci 24 jam" : "Setujui & buka edit 24 jam"}
        </Button>
        <Button type="button" size="sm" variant="outline" className="max-sm:h-10" disabled={pending} onClick={() => review(false)}>
          Tolak permintaan
        </Button>
      </div>
    </div>
  );
}
