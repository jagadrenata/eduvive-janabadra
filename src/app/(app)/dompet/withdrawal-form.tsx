"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Coins, Loader2, WalletCards } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FormMessage } from "@/components/common";
import { OfflineNotice, useOnline } from "@/components/online";
import { requestEvCoinWithdrawal, type WithdrawalActionState } from "./actions";

function rupiah(value: number) {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

export function WithdrawalForm({ available, windowAllowed, windowReason, timezone }: {
  available: number;
  windowAllowed: boolean;
  windowReason: string | null;
  timezone: string;
}) {
  const router = useRouter();
  const online = useOnline();
  const [destination, setDestination] = useState("");
  const [state, action, pending] = useActionState(async (prev: WithdrawalActionState, formData: FormData) => {
    const result = await requestEvCoinWithdrawal(prev, formData);
    if (result.ok && result.message) {
      toast.success(result.message);
      setDestination("");
      router.refresh();
    } else if (result.error) {
      toast.error(result.error);
    }
    return result;
  }, {} as WithdrawalActionState);

  const blocked = !online || !windowAllowed || available <= 0;

  return (
    <form action={action} className="surface grid gap-4 rounded-2xl p-4 sm:p-5">
      <div className="grid gap-1">
        <h2 className="section-title flex items-center gap-2 text-lg">
          <Coins className="size-4 text-primary" aria-hidden /> Tukar EV Coin menjadi rupiah
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Penukaran EV Coin hanya bisa diminta hari Minggu pukul 08.00–24.00 waktu pengguna ({timezone}), lalu diproses admin satu per satu lewat
          Midtrans. Kurs penukaran 1 EV Coin = Rp1.
        </p>
      </div>
      {!windowAllowed && windowReason ? (
        <p role="status" className="rounded-xl border border-warning/50 bg-warning/10 p-3 text-sm leading-relaxed">
          {windowReason}
        </p>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="withdraw-amount">Jumlah EV Coin</Label>
          <Input
            id="withdraw-amount"
            name="amount"
            type="number"
            inputMode="numeric"
            min={1}
            max={available}
            step={1}
            placeholder={available > 0 ? String(available) : "0"}
            required
            disabled={blocked}
          />
          <p className="text-xs text-muted-foreground">
            Tersedia untuk ditukar: {available.toLocaleString("id-ID")} EV Coin ({rupiah(available)}).
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="withdraw-destination">Tujuan (bank/e-wallet dan nomor)</Label>
          <Input
            id="withdraw-destination"
            name="destination"
            maxLength={160}
            placeholder="Contoh: BCA 1234567890 a.n. Nama"
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            required
            disabled={blocked}
          />
        </div>
      </div>
      <OfflineNotice action="Penukaran EV Coin" />
      <FormMessage state={state.ok ? { message: state.message } : state.error ? { error: state.error } : undefined} />
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        <Button type="submit" size="lg" className="max-sm:w-full" disabled={pending || blocked}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <WalletCards aria-hidden />}
          {pending ? "Mengirim permintaan…" : "Minta penukaran EV Coin"}
        </Button>
        <p className="text-xs text-muted-foreground">
          Saldo EV Coin berkurang setelah admin menandai penukaran selesai. Tidak ada transfer antar-pengguna.
        </p>
      </div>
    </form>
  );
}
