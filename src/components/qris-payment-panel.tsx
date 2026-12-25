"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CircleAlert, CircleCheck, Clock, Loader2, QrCode, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PACKAGE_CATALOG, type PendingPackagePayment } from "@/lib/packages";
import { QRIS_IMAGE_URL, validatePaymentProof } from "@/lib/payment-proof";
import { removePaymentProof, uploadPaymentProof } from "@/lib/payment-proof-upload";
import { submitPackageProofAction } from "@/app/(app)/paket/actions";

function rupiah(value: number) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

function formatWhen(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export function QrisPaymentPanel({
  payment,
  userId,
}: {
  payment: PendingPackagePayment;
  userId: string;
}) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const def = PACKAGE_CATALOG[payment.package_code];
  const submitted = Boolean(payment.proof_path && payment.qris_submitted_at);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!file) {
      setError("Pilih file bukti pembayaran terlebih dahulu.");
      return;
    }
    const invalid = validatePaymentProof(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    startTransition(async () => {
      const uploaded = await uploadPaymentProof(userId, file);
      if (!uploaded.ok) {
        setError(uploaded.error);
        return;
      }
      const result = await submitPackageProofAction({
        paymentId: payment.id,
        proofPath: uploaded.path,
        proofName: uploaded.name,
      });
      if (!result.ok) {
        await removePaymentProof(uploaded.path);
        setError(result.error ?? "Bukti pembayaran gagal dikirim. Coba lagi.");
        return;
      }
      toast.success(result.message ?? "Bukti pembayaran terkirim.");
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      router.refresh();
    });
  }

  return (
    <section className="surface grid gap-4 rounded-2xl border-primary/30 p-4 sm:p-5" aria-labelledby="pembayaran-qris-menunggu">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 id="pembayaran-qris-menunggu" className="flex items-center gap-2 font-semibold">
            <QrCode className="size-4 text-primary" aria-hidden /> Pembayaran paket {def.name} via QRIS statis
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Midtrans belum tersedia untuk transaksi ini. Selesaikan pembayaran lewat QRIS di bawah, lalu unggah screenshot bukti bayar untuk diverifikasi admin.
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-xs font-semibold tabular">
          {rupiah(payment.amount)}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:items-start">
        <figure className="grid gap-2 rounded-xl border border-border bg-white p-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={QRIS_IMAGE_URL}
            alt={`Kode QRIS statis pembayaran paket ${def.name} sebesar ${rupiah(payment.amount)}`}
            width={320}
            height={320}
            className="aspect-square w-full rounded-lg object-contain"
          />
          <figcaption className="text-center text-xs leading-relaxed text-muted-foreground">
            QRIS statis atas nama Eduvive. Nominal dibayar tepat {rupiah(payment.amount)}.
          </figcaption>
        </figure>
        <ol className="grid list-decimal gap-2 pl-5 text-sm leading-relaxed marker:font-semibold marker:text-primary">
          <li>Buka aplikasi m-banking atau e-wallet yang mendukung QRIS.</li>
          <li>Pindai kode QRIS di samping, lalu periksa nama merchant Eduvive.</li>
          <li>Bayar tepat <strong className="tabular">{rupiah(payment.amount)}</strong> dan simpan screenshot bukti transaksi.</li>
          <li>Unggah screenshot tersebut melalui formulir di bawah ini.</li>
          <li>Admin memverifikasi bukti; paket {def.name} aktif otomatis setelah disetujui.</li>
        </ol>
      </div>

      {submitted ? (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-primary/25 bg-primary/[0.045] p-3 text-sm leading-relaxed">
          <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <div className="grid gap-0.5">
            <p className="font-medium">Bukti pembayaran sudah dikirim dan menunggu verifikasi admin.</p>
            <p className="text-xs text-muted-foreground">
              {payment.proof_name || "Bukti pembayaran"} · {formatWhen(payment.qris_submitted_at)}. Paket aktif otomatis setelah disetujui.
            </p>
          </div>
        </div>
      ) : (
        <p className="flex items-start gap-2 rounded-xl border border-border bg-muted/30 p-3 text-sm leading-relaxed text-muted-foreground">
          <Clock className="mt-0.5 size-4 shrink-0" aria-hidden /> Belum ada bukti pembayaran. Paket tetap menunggu sampai kamu mengunggah screenshot bukti bayar.
        </p>
      )}

      <form onSubmit={onSubmit} className="grid gap-3 rounded-xl border border-border bg-muted/20 p-3 sm:p-4" aria-labelledby="unggah-bukti-qris">
        <div className="grid gap-1.5">
          <h3 id="unggah-bukti-qris" className="text-sm font-semibold">
            {submitted ? "Ganti bukti pembayaran" : "Unggah bukti pembayaran"}
          </h3>
          <Label htmlFor={`payment-proof-${payment.id}`} className="text-xs text-muted-foreground">
            Screenshot bukti bayar (PNG, JPG, atau WebP; maksimal 5 MB)
          </Label>
          <Input
            ref={fileInput}
            id={`payment-proof-${payment.id}`}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(event) => {
              setFile(event.target.files?.[0] ?? null);
              setError(null);
            }}
            disabled={pending}
            aria-describedby={error ? `payment-proof-error-${payment.id}` : undefined}
            className="max-sm:min-h-11"
          />
          {file ? (
            <p className="text-xs text-muted-foreground">
              Dipilih: {file.name} ({Math.max(1, Math.round(file.size / 1024))} KB)
            </p>
          ) : null}
        </div>
        {error ? (
          <p
            id={`payment-proof-error-${payment.id}`}
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive"
          >
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
          </p>
        ) : null}
        <Button type="submit" className="max-sm:w-full sm:justify-self-start" disabled={pending || !file}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Upload aria-hidden />}
          {pending ? "Mengunggah…" : submitted ? "Kirim bukti pengganti" : "Kirim bukti pembayaran"}
        </Button>
      </form>
    </section>
  );
}
