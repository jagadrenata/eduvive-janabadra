import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, Users, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { withdrawalWindow } from "@/lib/commitment";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { isoWeekday, todayIn } from "@/lib/schedule";
import { currentLocalParts } from "@/lib/time";
import { ENTRY_LABEL, loadParticipants, loadWallet, rupiah } from "@/lib/wallet";
import { WithdrawalForm } from "./withdrawal-form";

export const instant = false;

export const metadata: Metadata = { title: "Dompet" };

type WithdrawalRow = {
  id: string;
  amount: number;
  status: "requested" | "processing" | "paid" | "rejected";
  destination_masked: string;
  reason: string | null;
  midtrans_ref: string | null;
  created_at: string;
  processed_at: string | null;
};

const WITHDRAWAL_STATUS: Record<WithdrawalRow["status"], string> = {
  requested: "Menunggu diproses",
  processing: "Sedang diproses",
  paid: "Selesai dibayar",
  rejected: "Ditolak",
};

function formatWhen(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default async function WalletPage() {
  const { supabase, userId } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle) redirect("/mulai/visi");
  if (cycle.status !== "active") {
    if (cycle.status === "draft" && cycle.commitment_signed_at && cycle.stake_required !== false) redirect("/taruhan");
    redirect("/mulai/visi");
  }

  const today = todayIn(profile.timezone);
  const local = currentLocalParts(profile.timezone);
  const windowCheck = withdrawalWindow(isoWeekday(today), local.minutes);

  const [wallet, participants, withdrawalsRes] = await Promise.all([
    loadWallet(supabase, userId, 100),
    loadParticipants(supabase),
    supabase
      .from("withdrawals")
      .select("id, amount, status, destination_masked, reason, midtrans_ref, created_at, processed_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const withdrawals = (withdrawalsRes.data ?? []) as WithdrawalRow[];
  const pendingTotal = withdrawals
    .filter((w) => w.status === "requested" || w.status === "processing")
    .reduce((sum, w) => sum + Number(w.amount), 0);
  const available = Math.max(0, wallet.balance - pendingTotal);

  return (
    <div className="grid gap-8">
      <PageHeader
        title="Dompet taruhan"
        description="Saldo sisa taruhan, mutasi yang bisa ditelusuri ke ledger, dan permintaan penarikan hari Minggu."
      />

      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="Ringkasan dompet">
        <div className="grid content-start gap-1 rounded-xl border bg-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Wallet className="size-3.5" aria-hidden /> Saldo pertaruhan tersisa
          </p>
          <p className="text-2xl font-semibold tabular">{rupiah(wallet.balance)}</p>
          <p className="text-xs text-muted-foreground">Jumlah seluruh baris buku besar (ledger).</p>
        </div>
        <div className="grid content-start gap-1 rounded-xl border bg-card p-4">
          <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Users className="size-3.5" aria-hidden /> Peserta taruhan aktif
          </p>
          <p className="text-2xl font-semibold tabular">{participants}</p>
          <p className="text-xs text-muted-foreground">Pengguna yang taruhannya sudah dibayar.</p>
        </div>
        <div className="grid content-start gap-1 rounded-xl border bg-card p-4">
          <p className="text-xs font-medium text-muted-foreground">Bisa ditarik sekarang</p>
          <p className="text-2xl font-semibold tabular">{rupiah(available)}</p>
          <p className="text-xs text-muted-foreground">
            {pendingTotal ? `${rupiah(pendingTotal)} sedang menunggu penarikan.` : "Tidak ada penarikan yang menunggu."}
          </p>
        </div>
      </section>

      <WithdrawalForm
        available={available}
        windowAllowed={windowCheck.allowed}
        windowReason={windowCheck.reason}
        timezone={profile.timezone}
      />

      <section className="grid gap-3" aria-labelledby="mutasi">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mutasi" className="font-semibold">
            Rincian mutasi dan kenapa saldo berubah
          </h2>
          <p className="text-xs text-muted-foreground">Klik satu baris untuk melihat detail ledger.</p>
        </div>
        {wallet.entries.length ? (
          <ul className="grid gap-2">
            {wallet.entries.map((entry) => {
              const positive = entry.amount > 0;
              const Icon = positive ? ArrowUpRight : ArrowDownRight;
              return (
                <li key={entry.id}>
                  <details className="group rounded-xl border bg-card open:bg-muted/30">
                    <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2 p-3 sm:px-4">
                      <span className="flex items-center gap-2 text-sm">
                        <Icon className={positive ? "size-4 text-success" : "size-4 text-destructive"} aria-hidden />
                        <span className="font-medium">{ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}</span>
                        <span className="text-muted-foreground">{formatWhen(entry.created_at)}</span>
                      </span>
                      <span className={`text-sm font-semibold tabular ${positive ? "text-success" : "text-destructive"}`}>
                        {positive ? "+" : "−"}
                        {rupiah(Math.abs(entry.amount))}
                      </span>
                    </summary>
                    <dl className="grid gap-2 border-t p-3 text-sm sm:grid-cols-2 sm:px-4">
                      <div>
                        <dt className="text-xs text-muted-foreground">Jenis mutasi</dt>
                        <dd>
                          {ENTRY_LABEL[entry.entry_type] ?? entry.entry_type} ({entry.entry_type})
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Nominal ledger</dt>
                        <dd className="tabular">
                          {positive ? "+" : "−"}
                          {rupiah(Math.abs(entry.amount))}
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">Keterangan</dt>
                        <dd>{entry.description || "–"}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">Referensi</dt>
                        <dd className="break-all font-mono text-xs">{entry.reference_id || "–"}</dd>
                      </div>
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            Belum ada mutasi. Setoran taruhan yang sudah dibayar akan muncul di sini sebagai baris ledger.
          </p>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="riwayat-penarikan">
        <h2 id="riwayat-penarikan" className="font-semibold">
          Riwayat permintaan penarikan
        </h2>
        {withdrawals.length ? (
          <div className="overflow-x-auto rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Tanggal</TableHead>
                  <TableHead scope="col" className="text-right">Nominal</TableHead>
                  <TableHead scope="col">Tujuan</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Catatan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {withdrawals.map((w) => (
                  <TableRow key={w.id}>
                    <TableCell className="whitespace-nowrap">{formatWhen(w.created_at)}</TableCell>
                    <TableCell className="text-right tabular">{rupiah(w.amount)}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{w.destination_masked}</TableCell>
                    <TableCell>
                      <span className="text-sm">{WITHDRAWAL_STATUS[w.status] ?? w.status}</span>
                      {w.processed_at ? <p className="text-xs text-muted-foreground">{formatWhen(w.processed_at)}</p> : null}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {w.status === "rejected" ? w.reason || "Ditolak admin." : w.midtrans_ref ? `Ref Midtrans: ${w.midtrans_ref}` : w.reason || "–"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">Belum ada permintaan penarikan.</p>
        )}
      </section>
    </div>
  );
}
