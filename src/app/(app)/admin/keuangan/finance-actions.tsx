"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Coins, Gift, Loader2, Play, RotateCcw, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adjustEvCoinAction, grantPackageAction, processEvCoinWithdrawalAction, runEvCoinDistributionAction } from "./actions";

export function RunDistributionButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant="outline"
      className="max-sm:w-full"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await runEvCoinDistributionAction();
          if (result.ok) {
            toast.success(result.message ?? "Rekonsiliasi EV Coin selesai.");
            router.refresh();
          } else toast.error(result.error ?? "Rekonsiliasi EV Coin gagal.");
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Play aria-hidden />}
      {pending ? "Menjalankan…" : "Rekonsiliasi EV Coin sekarang"}
    </Button>
  );
}

export function WithdrawalActions({ id, status, currentRef, amountLabel }: {
  id: string;
  status: "requested" | "processing" | "paid" | "rejected";
  currentRef: string | null;
  amountLabel: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [mode, setMode] = useState<"paid" | "rejected" | null>(null);
  const [ref, setRef] = useState(currentRef ?? "");
  const [reason, setReason] = useState("");

  function run(payload: { status: "processing" | "paid" | "rejected"; reason?: string; ref?: string }) {
    if (payload.status === "rejected" && reason.trim().length < 3) {
      toast.error("Tulis alasan penolakan minimal 3 karakter.");
      return;
    }
    if (payload.status === "paid" && !ref.trim()) {
      toast.error("Isi referensi transaksi Midtrans.");
      return;
    }
    startTransition(async () => {
      const result = await processEvCoinWithdrawalAction({ id, status: payload.status, reason: payload.reason ?? "", ref: payload.ref ?? "" });
      if (result.ok) {
        toast.success(result.message ?? "Status penukaran diperbarui.");
        setMode(null);
        setReason("");
        router.refresh();
      } else toast.error(result.error ?? "Gagal memperbarui status.");
    });
  }

  if (mode) {
    return (
      <form
        className="grid w-full gap-2.5 rounded-xl border border-border bg-muted/30 p-3 text-left sm:min-w-56"
        onSubmit={(e) => {
          e.preventDefault();
          if (mode === "paid") run({ status: "paid", ref, reason });
          else run({ status: "rejected", reason });
        }}
      >
        {mode === "paid" ? (
          <div className="grid gap-1">
            <Label htmlFor={`ref-${id}`} className="text-xs">
              Referensi Midtrans {amountLabel}
            </Label>
            <Input id={`ref-${id}`} value={ref} onChange={(e) => setRef(e.target.value)} maxLength={160} placeholder="Contoh: midtrans payout id" required />
          </div>
        ) : null}
        <div className="grid gap-1">
          <Label htmlFor={`reason-${id}`} className="text-xs">
            {mode === "rejected" ? "Alasan penolakan (wajib)" : "Catatan (opsional)"}
          </Label>
          <Textarea
            id={`reason-${id}`}
            rows={2}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={500}
            required={mode === "rejected"}
            placeholder={mode === "rejected" ? "Contoh: tujuan tidak valid" : "Catatan proses"}
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Button type="submit" size="sm" className="max-sm:h-10" variant={mode === "rejected" ? "destructive" : "default"} disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden /> : mode === "paid" ? <Check aria-hidden /> : <X aria-hidden />}
            {mode === "paid" ? "Tandai selesai" : "Tolak"}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="max-sm:h-10" disabled={pending} onClick={() => setMode(null)}>
            Batal
          </Button>
        </div>
      </form>
    );
  }

  if (status === "paid") {
    return <p className="text-xs text-muted-foreground">{currentRef ? `Ref: ${currentRef}` : "Sudah ditukar."}</p>;
  }
  if (status === "rejected") {
    return <p className="text-xs text-muted-foreground">Ditolak.</p>;
  }

  return (
    <div className="flex flex-wrap gap-1.5">
      {status === "requested" ? (
        <Button type="button" size="sm" variant="outline" className="max-sm:h-10" disabled={pending} onClick={() => run({ status: "processing" })}>
          {pending ? <Loader2 className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />} Proses
        </Button>
      ) : null}
      <Button type="button" size="sm" className="max-sm:h-10" disabled={pending} onClick={() => setMode("paid")}>
        <Check aria-hidden /> Selesai
      </Button>
      <Button type="button" size="sm" variant="outline" className="max-sm:h-10" disabled={pending} onClick={() => setMode("rejected")}>
        <X aria-hidden /> Tolak
      </Button>
    </div>
  );
}

export function GrantPackageForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState("");
  const [packageCode, setPackageCode] = useState<"free" | "junior" | "senior">("junior");
  const [reason, setReason] = useState("");

  return (
    <form
      className="surface grid gap-4 rounded-2xl p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await grantPackageAction({ target, package_code: packageCode, reason });
          if (result.ok) {
            toast.success(result.message ?? "Paket pengguna diperbarui.");
            setTarget("");
            setReason("");
            router.refresh();
          } else toast.error(result.error ?? "Paket pengguna gagal diperbarui.");
        });
      }}
    >
      <div className="grid gap-1">
        <h2 className="section-title flex items-center gap-2 text-lg">
          <Gift className="size-4 text-primary" aria-hidden /> Beri atau ubah paket pengguna
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Platform memiliki kewenangan penuh atas distribusi paket dan EV Coin. Setiap pemberian paket tercatat di audit log.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="grant-target">Email atau UUID pengguna</Label>
          <Input id="grant-target" value={target} onChange={(e) => setTarget(e.target.value)} required maxLength={320} placeholder="nama@email.com" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="grant-package">Paket</Label>
          <select
            id="grant-package"
            value={packageCode}
            onChange={(e) => setPackageCode(e.target.value as "free" | "junior" | "senior")}
            className="h-11 w-full rounded-lg border border-input bg-card px-3 text-base outline-none transition-[border-color,box-shadow] hover:border-foreground/25 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/25"
          >
            <option value="free">Free (Rp0)</option>
            <option value="junior">Junior (Rp90.000)</option>
            <option value="senior">Senior (Rp180.000)</option>
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="grant-reason">Alasan (wajib)</Label>
          <Textarea id="grant-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} placeholder="Contoh: mentoring komunitas" />
        </div>
      </div>
      <Button type="submit" variant="outline" size="lg" className="max-sm:w-full sm:justify-self-start" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Gift aria-hidden />}
        Simpan paket pengguna
      </Button>
    </form>
  );
}

export function AdjustEvCoinForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [target, setTarget] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");

  return (
    <form
      className="surface grid gap-4 rounded-2xl p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        startTransition(async () => {
          const result = await adjustEvCoinAction({ target, amount, reason });
          if (result.ok) {
            toast.success(result.message ?? "Koreksi EV Coin tersimpan.");
            setTarget("");
            setAmount("");
            setReason("");
            router.refresh();
          } else toast.error(result.error ?? "Koreksi EV Coin gagal.");
        });
      }}
    >
      <div className="grid gap-1">
        <h2 className="section-title flex items-center gap-2 text-lg">
          <Coins className="size-4 text-primary" aria-hidden /> Koreksi saldo EV Coin beralasan
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Koreksi menambah atau mengurangi saldo dompet EV Coin lewat satu baris ledger <code>adjustment</code>, tanpa mengubah baris lain atau pool accumulated coin paket, dan selalu masuk audit log.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="adjust-target">Email atau UUID pengguna</Label>
          <Input id="adjust-target" value={target} onChange={(e) => setTarget(e.target.value)} required maxLength={320} placeholder="nama@email.com" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="adjust-amount">Nominal EV Coin (boleh negatif)</Label>
          <Input id="adjust-amount" type="number" step={1} value={amount} onChange={(e) => setAmount(e.target.value)} required placeholder="-1000" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="adjust-reason">Alasan (wajib)</Label>
          <Textarea id="adjust-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} required minLength={3} maxLength={500} placeholder="Contoh: koreksi bonus komunitas" />
        </div>
      </div>
      <Button type="submit" variant="outline" size="lg" className="max-sm:w-full sm:justify-self-start" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" aria-hidden /> : <Coins aria-hidden />}
        Simpan koreksi EV Coin
      </Button>
    </form>
  );
}
