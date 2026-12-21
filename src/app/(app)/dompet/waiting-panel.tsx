"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Clock, ExternalLink, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { OfflineNotice, useOnline } from "@/components/online";
import { checkStakePayment, restartStakePayment, retryStakePayment, type StakeActionState } from "./actions";

function rupiah(value: number) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

export function WaitingPanel({ amount, orderId, redirectUrl }: { amount: number; orderId: string; redirectUrl: string | null }) {
  const router = useRouter();
  const online = useOnline();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState("Menunggu pembayaran");

  function handleResult(result: StakeActionState) {
    if (result.settled) {
      toast.success(result.message ?? "Pembayaran terverifikasi.");
      router.push("/dashboard?mulai=1");
      router.refresh();
      return;
    }
    if (result.redirectUrl) {
      window.location.assign(result.redirectUrl);
      return;
    }
    if (result.expired) {
      setStatus(result.message ?? "Pembayaran kedaluwarsa.");
      toast.error(result.message ?? "Pembayaran kedaluwarsa.");
      return;
    }
    if (result.error) {
      toast.error(result.error);
      return;
    }
    if (result.message) {
      setStatus(result.message);
    }
  }

  function check() {
    startTransition(async () => handleResult(await checkStakePayment()));
  }

  useEffect(() => {
    if (!online) return;
    const timer = window.setInterval(() => {
      void checkStakePayment().then((result) => {
        if (result.settled) handleResult(result);
        else if (result.expired) handleResult(result);
      });
    }, 7000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  return (
    <section className="surface grid gap-4 rounded-2xl border-warning/40 p-4 sm:p-5" aria-labelledby="menunggu-pembayaran">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-warning/15 text-warning">
          <Clock className="size-5" aria-hidden />
        </span>
        <div className="grid gap-1">
          <h2 id="menunggu-pembayaran" className="section-title text-lg">
            Menunggu pembayaran taruhan
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Selesaikan pembayaran <strong>{rupiah(amount)}</strong> di Midtrans. Setelah pembayaran terverifikasi, siklus 12 minggumu aktif otomatis dan
            kamu langsung masuk ke aplikasi.
          </p>
        </div>
      </div>

      <dl className="grid gap-3 rounded-xl border border-border bg-background/60 p-3.5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Nominal</dt>
          <dd className="mt-0.5 font-semibold tabular">{rupiah(amount)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Nomor pesanan</dt>
          <dd className="mt-0.5 font-mono text-xs break-all">{orderId}</dd>
        </div>
      </dl>

      <p role="status" className="text-sm text-muted-foreground">
        {status}
      </p>
      <OfflineNotice action="Memeriksa pembayaran" />

      <div className="grid gap-2 sm:flex sm:flex-wrap">
        {redirectUrl ? (
          <Button asChild size="lg" className="max-sm:w-full">
            <a href={redirectUrl}>
              <ExternalLink aria-hidden /> Lanjutkan pembayaran di Midtrans
            </a>
          </Button>
        ) : (
          <Button
            type="button"
            size="lg"
            className="max-sm:w-full"
            disabled={pending || !online}
            onClick={() => startTransition(async () => handleResult(await retryStakePayment()))}
          >
            <ExternalLink aria-hidden /> Buat transaksi pembayaran
          </Button>
        )}
        <Button type="button" variant="outline" size="lg" className="max-sm:w-full" disabled={pending || !online} onClick={check}>
          <RefreshCw className={pending ? "animate-spin" : undefined} aria-hidden /> Cek status pembayaran
        </Button>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="max-sm:w-full"
          disabled={pending || !online}
          onClick={() => startTransition(async () => handleResult(await restartStakePayment()))}
        >
          <RotateCcw aria-hidden /> Buat ulang transaksi
        </Button>
      </div>
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" aria-hidden />
        Webhook Midtrans memverifikasi pembayaran di server. Kamu tidak perlu mengirim bukti transfer manual.
      </p>
    </section>
  );
}
