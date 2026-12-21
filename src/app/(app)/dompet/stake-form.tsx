"use client";

import { useActionState, useEffect, useState } from "react";
import { CreditCard, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { OfflineNotice, useOnline } from "@/components/online";
import { MIN_STAKE } from "@/lib/constants";
import { createStake, type StakeActionState } from "./actions";

export function StakeForm() {
  const [state, action, pending] = useActionState(createStake, {} as StakeActionState);
  const online = useOnline();
  const [amount, setAmount] = useState(String(MIN_STAKE));

  useEffect(() => {
    if (state.redirectUrl) window.location.assign(state.redirectUrl);
  }, [state.redirectUrl]);

  useEffect(() => {
    if (state.error && !pending) toast.error(state.error);
  }, [state, pending]);

  const numeric = /^\d+$/.test(amount.trim()) ? Number(amount) : NaN;
  const weekly = Number.isSafeInteger(numeric) && numeric >= MIN_STAKE ? Math.floor(numeric / 12) : null;

  return (
    <form action={action} className="grid gap-5 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="grid max-w-sm gap-1.5">
        <Label htmlFor="amount">Nominal taruhan (rupiah)</Label>
        <Input
          id="amount"
          name="amount"
          type="number"
          inputMode="numeric"
          min={MIN_STAKE}
          step={1}
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          aria-describedby="amount-hint"
        />
        <p id="amount-hint" className="text-xs text-muted-foreground">
          Minimal Rp{MIN_STAKE.toLocaleString("id-ID")}, bilangan bulat rupiah. Satu taruhan untuk satu siklus 12 minggu.
          {weekly !== null ? ` Nilai mingguan sekitar Rp${weekly.toLocaleString("id-ID")}.` : ""}
        </p>
      </div>
      <OfflineNotice action="Setoran taruhan" />
      <FormMessage state={state} />
      <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-center">
        <Button type="submit" size="lg" className="max-sm:w-full" disabled={pending || !online}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <CreditCard aria-hidden />}
          {pending ? "Membuat transaksi…" : `Bayar taruhan via Midtrans`}
        </Button>
        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="size-3.5" aria-hidden /> Pembayaran diproses Midtrans Snap. Eduvive tidak menyimpan data kartu.
        </p>
      </div>
    </form>
  );
}
