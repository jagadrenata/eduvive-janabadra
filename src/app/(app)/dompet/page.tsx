import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Coins, Info, Package, ScrollText } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PackagePurchase } from "@/components/package-purchase";
import { getCurrentCycle, getProfile, loadPlan, requireUser } from "@/lib/data";
import { loadUserPackage } from "@/lib/package-data";
import { baseCoinFromPool, evCoinWithdrawalWindow, formatEvCoin, type PendingPackagePayment } from "@/lib/packages";
import { isoWeekday, remainingScheduledOccurrences, todayIn } from "@/lib/schedule";
import { currentLocalParts } from "@/lib/time";
import {
  EV_COIN_ENTRY_LABEL,
  EV_COIN_WITHDRAWAL_STATUS,
  loadEvCoinRewardSummary,
  loadEvCoinWallet,
  loadEvCoinWithdrawals,
  rupiah,
} from "@/lib/wallet";
import { WithdrawalForm } from "./withdrawal-form";

export const instant = false;

export const metadata: Metadata = { title: "Dompet EV Coin" };

const TERMS = [
  "EV Coin diterbitkan dan dikendalikan sepenuhnya oleh platform Eduvive.",
  "Base coin satu taktik = sisa accumulated coin dibagi sisa kemunculan taktik terjadwal mulai hari ini sampai akhir siklus (kemunculan lampau dan yang sudah selesai diabaikan). Menyelesaikan taktik memberi base coin; taktik yang tidak dieksekusi tidak memberi base coin, dan total earned tidak pernah melebihi accumulated coin.",
  "Pembayaran paket sepenuhnya menjadi biaya layanan platform untuk fasilitas Eduvive, bukan taruhan, perjudian, atau hadiah berbasis keberuntungan.",
  "Penukaran EV Coin menjadi rupiah hanya bisa diminta hari Minggu pukul 08.00–24.00 waktu setempat, dengan kurs 1 EV Coin = Rp1.",
  "Admin dapat memberi koreksi atau bonus EV Coin dengan alasan yang tercatat di audit log.",
];

function formatWhen(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

export default async function WalletPage({ searchParams }: PageProps<"/dompet">) {
  const { cek } = await searchParams;
  const { supabase, userId } = await requireUser();
  const [cycle, profile, userPackage, wallet, withdrawals] = await Promise.all([
    getCurrentCycle(),
    getProfile(),
    loadUserPackage(supabase, userId),
    loadEvCoinWallet(supabase, userId, 100),
    loadEvCoinWithdrawals(supabase, userId, 20),
  ]);

  const pendingPaymentRes = await supabase
    .from("package_payments")
    .select("id, package_code, amount, midtrans_order_id, redirect_url, payment_method, proof_path, proof_name, qris_submitted_at, created_at")
    .eq("user_id", userId)
    .eq("status", "pending")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<PendingPackagePayment>();
  const pendingPayment = pendingPaymentRes.data ?? null;

  let remainingOccurrences = 0;
  let awardedCoin = 0;
  if (cycle?.status === "active" && cycle.start_date) {
    const [plan, rewardSummary] = await Promise.all([
      loadPlan(supabase, cycle.id),
      loadEvCoinRewardSummary(supabase, userId, cycle.id),
    ]);
    const today = todayIn(profile.timezone);
    remainingOccurrences = remainingScheduledOccurrences(plan.tactics, cycle.start_date, today, rewardSummary.rewardedKeys);
    awardedCoin = rewardSummary.awardedCoin;
  }
  const remainingPool = Math.max(0, userPackage.accumulatedCoin - awardedCoin);
  const baseCoin = baseCoinFromPool(remainingPool, remainingOccurrences);

  const local = currentLocalParts(profile.timezone);
  const windowCheck = evCoinWithdrawalWindow(isoWeekday(local.date), local.minutes);
  const pendingTotal = withdrawals
    .filter((w) => w.status === "requested" || w.status === "processing")
    .reduce((sum, w) => sum + Number(w.amount), 0);
  const available = Math.max(0, wallet.balance - pendingTotal);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Paket dan EV Coin"
        title="Dompet EV Coin"
        description="Kelola paket layanan, lihat saldo dan mutasi EV Coin, serta tukar EV Coin menjadi rupiah setiap Minggu pukul 08.00–24.00."
      />

      {cek ? (
        <p role="status" className="rounded-2xl border border-primary/30 bg-primary/[0.045] p-3.5 text-sm leading-relaxed">
          Pembayaran paket sedang diverifikasi. Tekan <strong>Cek status sekarang</strong> di bagian paket atau muat ulang halaman ini setelah pembayaran selesai.
        </p>
      ) : null}

      <section className="grid gap-2.5 rounded-2xl border border-primary/25 bg-primary/[0.045] p-4 sm:p-5" aria-labelledby="pengertian-evcoin">
        <h2 id="pengertian-evcoin" className="flex items-center gap-2.5 font-semibold">
          <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
            <Info className="size-4" aria-hidden />
          </span>
          Apa itu EV Coin?
        </h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          EV Coin adalah poin layanan Eduvive yang diberikan saat kamu menyelesaikan taktik. Pembayaran paket adalah{" "}
          <strong className="text-foreground">biaya layanan platform</strong> untuk fasilitas Eduvive, bukan perjudian, taruhan, atau permainan hadiah.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3" aria-label="Ringkasan dompet EV Coin">
        <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            <Coins className="size-3.5" aria-hidden /> Saldo EV Coin
          </p>
          <p className="text-2xl font-bold tracking-[-0.03em] tabular sm:text-[1.65rem]">{formatEvCoin(wallet.balance)}</p>
          <p className="text-xs leading-snug text-muted-foreground">Setara {rupiah(wallet.balance)} saat ditukar.</p>
        </div>
        <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            <Package className="size-3.5" aria-hidden /> Paket aktif
          </p>
          <p className="text-2xl font-bold tracking-[-0.03em] sm:text-[1.65rem]">{userPackage.name}</p>
          <p className="text-xs leading-snug text-muted-foreground">
            Accumulated coin {userPackage.accumulatedCoin.toLocaleString("id-ID")} EV Coin
            {remainingOccurrences > 0 && remainingPool > 0
              ? ` · base coin ${baseCoin.toLocaleString("id-ID")} per taktik (${remainingOccurrences} kemunculan tersisa)`
              : userPackage.accumulatedCoin > 0 && cycle?.status === "active"
                ? " · seluruh accumulated coin sudah dibagikan pada siklus ini"
                : remainingOccurrences > 0
                  ? " · paket ini belum memiliki accumulated coin"
                  : " · berlaku mulai siklus aktif"}
          </p>
        </div>
        <div className="surface grid content-start gap-1.5 rounded-2xl border-primary/25 p-4">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Bisa ditukar sekarang</p>
          <p className="text-2xl font-bold tracking-[-0.03em] tabular sm:text-[1.65rem]">{formatEvCoin(available)}</p>
          <p className="text-xs leading-snug text-muted-foreground">
            {pendingTotal ? `${pendingTotal.toLocaleString("id-ID")} EV Coin sedang menunggu penukaran.` : "Tidak ada penukaran yang menunggu."}
          </p>
        </div>
      </section>

      <section id="paket" className="grid gap-4 scroll-mt-24" aria-labelledby="paket-heading">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div className="grid gap-1">
            <h2 id="paket-heading" className="section-title text-lg">
              Pilih atau upgrade paket layanan
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Paket Junior dan Senior membuka partnership, mentoring, pengaturan tampilan, dan fitur AI. Pembayaran diproses Midtrans, dengan QRIS statis sebagai cadangan bila Midtrans belum tersedia.
            </p>
          </div>
          <Badge variant="outline" className="shrink-0">
            Paket saat ini: {userPackage.name}
          </Badge>
        </div>
        <PackagePurchase userId={userId} currentCode={userPackage.code} pendingPayment={pendingPayment} source="dompet" />
      </section>

      <details className="surface group rounded-2xl p-4 sm:p-5">
        <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
          <span className="flex items-center gap-2">
            <ScrollText className="size-4 text-primary" aria-hidden /> Ketentuan paket dan EV Coin
          </span>
          <span className="text-xs font-normal text-muted-foreground group-open:hidden">Buka</span>
          <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">Tutup</span>
        </summary>
        <ul className="mt-4 grid gap-2 border-t border-border/70 pt-4 text-sm leading-relaxed text-muted-foreground">
          {TERMS.map((term) => (
            <li key={term} className="flex items-start gap-2">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
              <span>{term}</span>
            </li>
          ))}
        </ul>
        <Link href="/paket" className="mt-4 inline-flex min-h-9 items-center text-xs font-semibold text-primary underline-offset-4 hover:underline">
          Buka halaman paket lengkap
        </Link>
      </details>

      <WithdrawalForm
        available={available}
        windowAllowed={windowCheck.allowed}
        windowReason={windowCheck.reason}
        timezone={profile.timezone}
      />

      <section id="mutasi" className="grid scroll-mt-24 gap-3" aria-labelledby="mutasi-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mutasi-heading" className="section-title text-lg">
            Mutasi EV Coin
          </h2>
          <p className="text-xs text-muted-foreground">Ketuk satu baris untuk melihat detail.</p>
        </div>
        {wallet.entries.length ? (
          <ul className="grid gap-2">
            {wallet.entries.map((entry) => {
              const positive = entry.amount > 0;
              const Icon = positive ? ArrowUpRight : ArrowDownRight;
              return (
                <li key={entry.id}>
                  <details className="surface group rounded-2xl open:bg-muted/25">
                    <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 p-3.5 sm:px-4">
                      <span className="flex min-w-0 items-start gap-2.5 text-sm">
                        <span className={positive ? "mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-success/10 text-success" : "mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive"}>
                          <Icon className="size-3.5" aria-hidden />
                        </span>
                        <span className="grid min-w-0 gap-0.5">
                          <span className="font-semibold leading-snug text-pretty">{EV_COIN_ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}</span>
                          <span className="text-xs text-muted-foreground">{formatWhen(entry.created_at)}</span>
                        </span>
                      </span>
                      <span className={`shrink-0 text-sm font-bold tabular ${positive ? "text-success" : "text-destructive"}`}>
                        {positive ? "+" : "−"}
                        {Math.abs(entry.amount).toLocaleString("id-ID")} EV Coin
                      </span>
                    </summary>
                    <dl className="grid gap-3 border-t border-border/70 px-3.5 py-3 text-sm sm:grid-cols-2 sm:px-4">
                      <div>
                        <dt className="text-xs text-muted-foreground">Jenis</dt>
                        <dd>{EV_COIN_ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}</dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">Jumlah</dt>
                        <dd className="tabular">
                          {positive ? "+" : "−"}
                          {Math.abs(entry.amount).toLocaleString("id-ID")} EV Coin
                        </dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">Keterangan</dt>
                        <dd>{entry.description || "–"}</dd>
                      </div>
                      <div className="sm:col-span-2">
                        <dt className="text-xs text-muted-foreground">Referensi</dt>
                        <dd className="font-mono text-xs break-all">{entry.reference_id || "–"}</dd>
                      </div>
                    </dl>
                  </details>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">
            Belum ada mutasi EV Coin. Selesaikan taktik untuk mendapatkan base coin sesuai paketmu.
          </p>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="riwayat-penukaran">
        <h2 id="riwayat-penukaran" className="section-title text-lg">
          Riwayat penukaran EV Coin
        </h2>
        {withdrawals.length ? (
          <>
            <ul className="grid gap-2 sm:hidden">
              {withdrawals.map((w) => (
                <li key={w.id} className="surface grid gap-2.5 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid gap-0.5">
                      <p className="text-sm font-semibold tabular">{w.amount.toLocaleString("id-ID")} EV Coin</p>
                      <p className="text-xs text-muted-foreground">{rupiah(w.amount)} · {formatWhen(w.created_at)}</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
                      {EV_COIN_WITHDRAWAL_STATUS[w.status] ?? w.status}
                    </span>
                  </div>
                  <dl className="grid gap-1.5 border-t border-border/70 pt-2.5 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Tujuan</dt>
                      <dd className="text-right font-medium">{w.destination_masked}</dd>
                    </div>
                    {w.processed_at ? (
                      <div className="flex justify-between gap-3">
                        <dt className="text-muted-foreground">Diproses</dt>
                        <dd className="text-right">{formatWhen(w.processed_at)}</dd>
                      </div>
                    ) : null}
                    <div className="flex justify-between gap-3">
                      <dt className="shrink-0 text-muted-foreground">Catatan</dt>
                      <dd className="text-right leading-relaxed break-words">
                        {w.status === "rejected" ? w.reason || "Ditolak admin." : w.midtrans_ref ? `Ref Midtrans: ${w.midtrans_ref}` : w.reason || "–"}
                      </dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ul>
            <div className="surface hidden overflow-hidden rounded-2xl sm:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Tanggal</TableHead>
                    <TableHead scope="col" className="text-right">EV Coin</TableHead>
                    <TableHead scope="col">Tujuan</TableHead>
                    <TableHead scope="col">Status</TableHead>
                    <TableHead scope="col">Catatan</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {withdrawals.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="whitespace-nowrap">{formatWhen(w.created_at)}</TableCell>
                      <TableCell className="text-right tabular">{w.amount.toLocaleString("id-ID")}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{w.destination_masked}</TableCell>
                      <TableCell>
                        <span className="text-sm">{EV_COIN_WITHDRAWAL_STATUS[w.status] ?? w.status}</span>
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
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada permintaan penukaran EV Coin.</p>
        )}
      </section>
    </div>
  );
}
