"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { useActionState, useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleCheck, Clock, CreditCard, ExternalLink, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormMessage } from "@/components/common";
import { QrisPaymentPanel } from "@/components/qris-payment-panel";
import { PACKAGE_CATALOG, packageFeatureList, packageRank, type PackageCode, type PackagePaymentState, type PendingPackagePayment } from "@/lib/packages";
import { cn } from "@/lib/utils";
import { createPackagePayment, checkPackagePayment } from "@/app/(app)/paket/actions";
import { completePackageStep } from "@/app/(app)/dashboard/onboarding/actions";

function formatRupiah(value: number) {
  return `Rp${value.toLocaleString("id-ID")}`;
}

export function PackagePurchase({
  currentCode,
  pendingPayment,
  source,
  freeCard,
  userId,
  reselect = false,
}: {
  currentCode: PackageCode;
  pendingPayment: PendingPackagePayment | null;
  source: "onboarding" | "dompet" | "paket";
  freeCard?: ReactNode;
  userId: string;
  /** Saat masih onboarding, paket aktif/bawahan bisa dipilih ulang untuk melanjutkan. */
  reselect?: boolean;
}) {
  const router = useRouter();
  const [state, action, purchasePending] = useActionState<PackagePaymentState, FormData>(createPackagePayment, {});
  const [continueState, continueAction, continuePending] = useActionState(completePackageStep, {});
  const [checking, startChecking] = useTransition();
  const redirecting = Boolean(state.redirectUrl);

  useEffect(() => {
    if (state.redirectUrl) window.location.assign(state.redirectUrl);
  }, [state.redirectUrl]);

  useEffect(() => {
    if (!state.createdQris) return;
    if (state.message) toast.success(state.message);
    router.refresh();
  }, [state, router]);

  const pendingDef = pendingPayment ? PACKAGE_CATALOG[pendingPayment.package_code] : null;

  function checkNow() {
    startChecking(async () => {
      const result = await checkPackagePayment();
      if (result.error) toast.error(result.error);
      else if (result.settled) {
        toast.success(result.message ?? "Pembayaran paket terverifikasi.");
        router.refresh();
      } else if (result.expired) {
        toast.error(result.message ?? "Pembayaran kedaluwarsa.");
        router.refresh();
      } else if (result.message) toast.message(result.message);
      else router.refresh();
    });
  }

  useEffect(() => {
    if (!pendingPayment) return;
    if (pendingPayment.payment_method === "qris_static" && !pendingPayment.qris_submitted_at) return;
    const timer = window.setInterval(() => {
      void checkPackagePayment().then((result) => {
        if (result.settled) {
          toast.success(result.message ?? "Pembayaran paket terverifikasi.");
          router.refresh();
        } else if (result.expired) {
          toast.error(result.message ?? "Pembayaran kedaluwarsa.");
          router.refresh();
        }
      });
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pendingPayment, router]);

  const paid = [PACKAGE_CATALOG.junior, PACKAGE_CATALOG.senior];

  return (
    <div className="grid gap-5">
      {pendingPayment && pendingDef ? (
        pendingPayment.payment_method === "qris_static" ? (
          <QrisPaymentPanel payment={pendingPayment} userId={userId} />
        ) : (
          <section className="surface grid gap-3 rounded-2xl border-primary/30 p-4 sm:p-5" aria-labelledby="pembayaran-paket-menunggu">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="grid gap-1">
                <h2 id="pembayaran-paket-menunggu" className="flex items-center gap-2 font-semibold">
                  <Clock className="size-4 text-primary" aria-hidden /> Pembayaran paket {pendingDef.name} menunggu
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Selesaikan pembayaran {formatRupiah(pendingPayment.amount)} di Midtrans. Paket aktif otomatis setelah pembayaran terverifikasi.
                </p>
              </div>
              <Badge variant="outline" className="tabular">{formatRupiah(pendingPayment.amount)}</Badge>
            </div>
            <dl className="grid gap-1 text-xs text-muted-foreground">
              <div className="flex flex-wrap justify-between gap-2">
                <dt>Order ID</dt>
                <dd className="font-mono break-all">{pendingPayment.midtrans_order_id ?? "–"}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
              {pendingPayment.redirect_url ? (
                <Button asChild className="max-sm:w-full">
                  <a href={pendingPayment.redirect_url}>
                    <ExternalLink aria-hidden /> Buka halaman pembayaran
                  </a>
                </Button>
              ) : null}
              <Button type="button" variant="outline" className="max-sm:w-full" disabled={checking} onClick={checkNow}>
                {checking ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                {checking ? "Memeriksa…" : "Cek status sekarang"}
              </Button>
            </div>
          </section>
        )
      ) : null}

      <div className="grid gap-3 md:grid-cols-3">
        {freeCard}
        {paid.map((def) => {
          const current = currentCode === def.code;
          const included = packageRank(def.code) < packageRank(currentCode);
          const isPendingThis = pendingPayment?.package_code === def.code;
          const continueWithCurrent = reselect && (current || included);
          const disabled = purchasePending || continuePending || redirecting || Boolean(pendingPayment) || (!reselect && (current || included));
          const currentName = PACKAGE_CATALOG[currentCode].name;
          return (
            <article
              key={def.code}
              className={cn(
                "surface grid content-start gap-4 rounded-2xl p-4 sm:p-5",
                current && "border-primary/50 bg-primary/[0.035]",
              )}
              aria-labelledby={`paket-${def.code}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="grid gap-1">
                  <h2 id={`paket-${def.code}`} className="section-title text-xl">
                    {def.name}
                  </h2>
                  <p className="text-sm leading-relaxed text-muted-foreground">{def.tagline}</p>
                </div>
                {current ? (
                  <Badge className="shrink-0">
                    <CircleCheck aria-hidden /> Aktif
                  </Badge>
                ) : null}
              </div>
              <div className="grid gap-0.5">
                <p className="text-2xl font-bold tracking-[-0.03em] tabular">{formatRupiah(def.price)}</p>
                <p className="text-xs text-muted-foreground">
                  Accumulated coin {def.accumulatedCoin.toLocaleString("id-ID")} EV Coin · biaya layanan platform
                </p>
              </div>
              <ul className="grid gap-2 text-sm">
                {packageFeatureList(def).map((feature) => (
                  <li key={feature} className="flex items-start gap-2 leading-snug">
                    <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
              <form action={continueWithCurrent ? continueAction : action} className="grid gap-2">
                {!continueWithCurrent ? (
                  <>
                    <input type="hidden" name="package_code" value={def.code} />
                    <input type="hidden" name="source" value={source} />
                  </>
                ) : null}
                <Button type="submit" className="max-sm:w-full" variant={current ? "outline" : "default"} disabled={disabled}>
                  {purchasePending || continuePending ? (
                    <Loader2 className="animate-spin" aria-hidden />
                  ) : current ? (
                    <CircleCheck aria-hidden />
                  ) : (
                    <CreditCard aria-hidden />
                  )}
                  {continueWithCurrent
                    ? `Lanjut dengan paket ${currentName}`
                    : current
                      ? "Paket aktif"
                      : included
                        ? "Termasuk paket aktif"
                        : isPendingThis
                          ? pendingPayment?.payment_method === "qris_static"
                            ? "Menunggu verifikasi QRIS"
                            : "Menunggu pembayaran"
                          : pendingPayment
                            ? "Selesaikan pembayaran lain"
                            : `Pilih paket ${def.name}`}
                </Button>
              </form>
            </article>
          );
        })}
      </div>

      {state.error ? <FormMessage state={state} /> : null}
      {state.ok && !state.redirectUrl && !state.createdQris && state.message ? <FormMessage state={state} /> : null}
      {continueState.error || continueState.message ? <FormMessage state={continueState} /> : null}
      <p className="text-xs leading-relaxed text-muted-foreground">
        Pembayaran paket sepenuhnya menjadi biaya layanan Eduvive. Tidak ada taruhan atau hadiah berbasis keberuntungan.{" "}
        <Link href="/dashboard?langkah=cara-main" className="underline-offset-4 hover:underline">
          Baca cara main
        </Link>
        .
      </p>
    </div>
  );
}
