"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, CreditCard, ExternalLink, Loader2, RefreshCw, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { OfflineNotice, useOnline } from "@/components/online";
import { topupWeeklyAmount } from "@/lib/commitment";
import { MIN_TOPUP } from "@/lib/constants";
import { checkStakeTopupPayment, createStakeTopup, type StakeActionState } from "./actions";

export type StakeTopup = {
  id: string;
  amount: number;
  effective_week: number;
  status: string;
  redirect_url: string | null;
  created_at: string;
};

const STATUS_LABEL: Record<string, string> = {
  pending: "Menunggu pembayaran",
  paid: "Sudah dibayar",
  cancelled: "Dibatalkan",
};

function rupiah(value: number) {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

export function StakeTopupPanel({
  effectiveWeek,
  pending,
  history,
}: {
  effectiveWeek: number | null;
  pending: StakeTopup | null;
  history: StakeTopup[];
}) {
  const router = useRouter();
  const online = useOnline();
  const [state, action, actionPending] = useActionState(createStakeTopup, {} as StakeActionState);
  const [amount, setAmount] = useState(String(MIN_TOPUP));
  const [pendingAction, startTransition] = useTransition();
  const [status, setStatus] = useState<string | null>(null);

  useEffect(() => {
    if (state.redirectUrl) {
      window.location.assign(state.redirectUrl);
    }
  }, [state.redirectUrl]);

  useEffect(() => {
    if (state.error && !actionPending) toast.error(state.error);
  }, [state, actionPending]);

  function check() {
    if (!pending) return;
    startTransition(async () => {
      const result = await checkStakeTopupPayment(pending.id);
      if (result.settled) {
        toast.success(result.message ?? "Pembayaran terverifikasi.");
        router.refresh();
        return;
      }
      if (result.expired) {
        toast.error(result.message ?? "Pembayaran kedaluwarsa.");
        router.refresh();
        return;
      }
      if (result.error) {
        toast.error(result.error);
        return;
      }
      if (result.message) setStatus(result.message);
    });
  }

  const numeric = /^\d+$/.test(amount.trim()) ? Number(amount) : NaN;
  const weekly = Number.isSafeInteger(numeric) && effectiveWeek !== null ? topupWeeklyAmount(numeric, effectiveWeek, effectiveWeek) : null;

  return (
    <div className="grid gap-4">
      {pending ? (
        <section className="grid gap-3 rounded-xl border border-warning/50 bg-warning/10 p-4" aria-labelledby="topup-menunggu">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
            <div className="grid gap-1">
              <h3 id="topup-menunggu" className="font-medium">
                Tambahan taruhan menunggu pembayaran
              </h3>
              <p className="text-sm text-muted-foreground">
                {rupiah(pending.amount)} · berlaku mulai minggu ke-{pending.effective_week}. Selesaikan pembayaran di Midtrans, lalu tekan cek status.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {pending.redirect_url ? (
              <Button asChild size="sm">
                <a href={pending.redirect_url}>
                  <ExternalLink aria-hidden /> Lanjutkan pembayaran
                </a>
              </Button>
            ) : null}
            <Button type="button" variant="outline" size="sm" disabled={pendingAction || !online} onClick={check}>
              <RefreshCw className={pendingAction ? "animate-spin" : undefined} aria-hidden /> Cek status pembayaran
            </Button>
          </div>
          {status ? (
            <p role="status" className="text-xs text-muted-foreground">
              {status}
            </p>
          ) : null}
        </section>
      ) : effectiveWeek === null ? (
        <div className="grid gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <p className="flex items-center gap-2">
            <TrendingUp className="size-4" aria-hidden /> Tambahan taruhan sudah ditutup karena siklus berada di minggu ke-12. Tidak ada minggu tersisa untuk
            pembagian tambahan.
          </p>
        </div>
      ) : (
        <form action={action} className="grid gap-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="grid max-w-sm gap-1.5">
            <Label htmlFor="topup-amount">Nominal tambahan taruhan (rupiah)</Label>
            <Input
              id="topup-amount"
              name="amount"
              type="number"
              inputMode="numeric"
              min={MIN_TOPUP}
              step={1}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              aria-describedby="topup-hint"
            />
            <p id="topup-hint" className="text-xs text-muted-foreground">
              Minimal Rp{MIN_TOPUP.toLocaleString("id-ID")}. Karena siklus sudah berjalan, tambahan ini berlaku mulai{" "}
              <strong className="text-foreground">minggu ke-{effectiveWeek ?? "-"}</strong> dan dibagi rata sampai minggu ke-12.
              {weekly !== null ? ` Porsi minggu ke-${effectiveWeek} sekitar Rp${weekly.toLocaleString("id-ID")}.` : ""}
            </p>
          </div>
          <OfflineNotice action="Tambahan taruhan" />
          <FormMessage state={state} />
          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button type="submit" size="lg" disabled={actionPending || !online}>
              {actionPending ? <Loader2 className="animate-spin" aria-hidden /> : <CreditCard aria-hidden />}
              {actionPending ? "Membuat transaksi…" : "Bayar tambahan taruhan"}
            </Button>
            <p className="text-xs text-muted-foreground">Pembayaran diproses Midtrans Snap dan tercatat di ledger dompet.</p>
          </div>
        </form>
      )}

      {history.length ? (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full text-sm">
            <caption className="sr-only">Riwayat tambahan taruhan</caption>
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="px-3 py-2 font-medium">Tanggal</th>
                <th scope="col" className="px-3 py-2 text-right font-medium">Nominal</th>
                <th scope="col" className="px-3 py-2 font-medium">Mulai berlaku</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((t) => (
                <tr key={t.id} className="border-b last:border-0">
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-muted-foreground">
                    {new Date(t.created_at).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
                  </td>
                  <td className="px-3 py-2 text-right tabular">{rupiah(t.amount)}</td>
                  <td className="px-3 py-2">Minggu ke-{t.effective_week}</td>
                  <td className="px-3 py-2">{STATUS_LABEL[t.status] ?? t.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
