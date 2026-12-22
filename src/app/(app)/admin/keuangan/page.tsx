import type { Metadata } from "next";
import { Banknote, CircleDollarSign, Coins, CreditCard, Gift, Landmark, Package, Users } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/data";
import { PACKAGE_CATALOG, formatEvCoin } from "@/lib/packages";
import { rupiah } from "@/lib/wallet";
import { AdjustEvCoinForm, GrantPackageForm, RunDistributionButton, WithdrawalActions } from "./finance-actions";

// Membaca data keuangan per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Keuangan · Admin" };

type EvCoinOverview = {
  users_with_package: number;
  free_users: number;
  junior_users: number;
  senior_users: number;
  total_package_revenue: number;
  package_payments_paid: number;
  package_payments_pending: number;
  coin_circulation: number;
  total_rewards: number;
  total_withdrawn: number;
  total_adjustments: number;
  pending_withdrawals: number;
  pending_withdrawal_amount: number;
  last_distribution: { at: string | null } | null;
};

type WithdrawalRow = {
  id: string;
  email: string;
  amount: number;
  status: "requested" | "processing" | "paid" | "rejected";
  destination_masked: string;
  midtrans_ref: string | null;
  reason: string | null;
  created_at: string;
  processed_at: string | null;
};

type PackagePaymentRow = {
  id: string;
  email: string;
  package_code: "free" | "junior" | "senior";
  amount: number;
  status: "pending" | "paid" | "expired" | "cancelled";
  midtrans_order_id: string | null;
  paid_at: string | null;
  created_at: string;
};

const WITHDRAWAL_STATUS: Record<WithdrawalRow["status"], string> = {
  requested: "Diminta",
  processing: "Diproses",
  paid: "Sudah ditukar",
  rejected: "Ditolak",
};

const PAYMENT_STATUS: Record<PackagePaymentRow["status"], string> = {
  pending: "Menunggu pembayaran",
  paid: "Lunas",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

function when(iso: string | null | undefined) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function Stat({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint?: string; icon: typeof Package }) {
  return (
    <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
        <Icon className="size-3.5" aria-hidden /> {label}
      </p>
      <p className="text-xl font-bold tracking-[-0.02em] tabular">{value}</p>
      {hint ? <p className="text-xs leading-snug text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export default async function AdminFinancePage() {
  const { supabase } = await requireUser();
  const [overviewRes, queueRes, paymentsRes] = await Promise.all([
    supabase.rpc("admin_evcoin_overview"),
    supabase.rpc("admin_evcoin_withdrawals"),
    supabase.rpc("admin_package_payments"),
  ]);
  const error = overviewRes.error ?? queueRes.error ?? paymentsRes.error;
  const overview = (overviewRes.data ?? null) as EvCoinOverview | null;
  const queue = (queueRes.data ?? []) as WithdrawalRow[];
  const payments = (paymentsRes.data ?? []) as PackagePaymentRow[];
  const pendingQueue = queue.filter((w) => w.status === "requested" || w.status === "processing").length;

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Ruang pengelola"
        title="Keuangan dan EV Coin"
        description="Pendapatan biaya layanan paket, peredaran dan koreksi EV Coin, antrean penukaran hari Minggu, serta pemberian paket. Isi rencana pengguna tidak pernah dimuat di sini."
      >
        <RunDistributionButton />
      </PageHeader>

      {error ? (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-destructive">
          Data keuangan gagal dimuat. Pastikan migrasi paket dan EV Coin sudah dijalankan di Supabase. {error.message}
        </p>
      ) : null}

      {overview ? (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan keuangan dan EV Coin">
          <Stat
            label="Pendapatan paket"
            value={rupiah(overview.total_package_revenue)}
            hint={`${overview.package_payments_paid} pembayaran lunas · ${overview.package_payments_pending} menunggu`}
            icon={Banknote}
          />
          <Stat
            label="Peredaran EV Coin"
            value={formatEvCoin(overview.coin_circulation)}
            hint={`Perolehan taktik ${overview.total_rewards.toLocaleString("id-ID")} · sudah ditukar ${overview.total_withdrawn.toLocaleString("id-ID")}`}
            icon={Coins}
          />
          <Stat
            label="Koreksi EV Coin"
            value={formatEvCoin(overview.total_adjustments)}
            hint="Total koreksi admin tercatat di ledger"
            icon={CircleDollarSign}
          />
          <Stat
            label="Antrean penukaran"
            value={overview.pending_withdrawals}
            hint={`${formatEvCoin(overview.pending_withdrawal_amount)} menunggu proses`}
            icon={Landmark}
          />
          <Stat label="Pengguna paket" value={overview.users_with_package} hint={`${overview.free_users} Free · ${overview.junior_users} Junior · ${overview.senior_users} Senior`} icon={Users} />
          <Stat
            label="Pembayaran paket"
            value={overview.package_payments_paid}
            hint={`${overview.package_payments_pending} transaksi masih menunggu Midtrans`}
            icon={CreditCard}
          />
          <Stat
            label="Total EV Coin dari taktik"
            value={overview.total_rewards.toLocaleString("id-ID")}
            hint="EV Coin yang diberikan dari taktik selesai"
            icon={Gift}
          />
          <Stat
            label="Distribusi terakhir"
            value={overview.last_distribution?.at ? when(overview.last_distribution.at) : "–"}
            hint="Rekonsiliasi EV Coin terakhir"
            icon={Package}
          />
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="antrean-penukaran">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="antrean-penukaran" className="section-title text-lg">
            Antrean penukaran EV Coin ({pendingQueue} menunggu)
          </h2>
          <p className="text-xs text-muted-foreground">
            Penukaran hanya bisa diminta Minggu 08.00–24.00 waktu pengguna. Rekonsiliasi nominal dan referensi Midtrans sebelum menandai selesai.
          </p>
        </div>
        {queue.length ? (
          <>
            <ul className="grid gap-2.5 lg:hidden">
              {queue.map((w) => (
                <li key={w.id} className="surface grid gap-3 rounded-2xl p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid min-w-0 gap-0.5">
                      <p className="text-sm font-semibold tabular">{formatEvCoin(w.amount)}</p>
                      <p className="text-xs text-muted-foreground">{rupiah(w.amount)}</p>
                      <p className="text-xs break-all text-muted-foreground">{w.email}</p>
                      <p className="text-xs text-muted-foreground">{when(w.created_at)}</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
                      {WITHDRAWAL_STATUS[w.status] ?? w.status}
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
                        <dd className="text-right">{when(w.processed_at)}</dd>
                      </div>
                    ) : null}
                    {w.midtrans_ref ? (
                      <div className="grid gap-0.5">
                        <dt className="text-muted-foreground">Ref Midtrans</dt>
                        <dd className="font-mono break-all">{w.midtrans_ref}</dd>
                      </div>
                    ) : null}
                    {w.reason ? (
                      <div className="grid gap-0.5">
                        <dt className="text-muted-foreground">Catatan</dt>
                        <dd className="leading-relaxed break-words">{w.reason}</dd>
                      </div>
                    ) : null}
                  </dl>
                  <div className="border-t border-border/70 pt-3">
                    <WithdrawalActions id={w.id} status={w.status} currentRef={w.midtrans_ref} amountLabel={formatEvCoin(w.amount)} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="surface hidden overflow-x-auto rounded-2xl lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Pengguna</TableHead>
                    <TableHead scope="col" className="text-right">EV Coin</TableHead>
                    <TableHead scope="col">Tujuan</TableHead>
                    <TableHead scope="col">Status</TableHead>
                    <TableHead scope="col">Waktu</TableHead>
                    <TableHead scope="col">Ref / catatan</TableHead>
                    <TableHead scope="col">
                      <span className="sr-only">Aksi</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {queue.map((w) => (
                    <TableRow key={w.id}>
                      <TableCell className="text-xs">{w.email}</TableCell>
                      <TableCell className="text-right font-medium tabular">
                        {w.amount.toLocaleString("id-ID")}
                        <span className="block text-xs font-normal text-muted-foreground">{rupiah(w.amount)}</span>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">{w.destination_masked}</TableCell>
                      <TableCell>
                        <span className="text-sm">{WITHDRAWAL_STATUS[w.status] ?? w.status}</span>
                        {w.processed_at ? <p className="text-xs text-muted-foreground">{when(w.processed_at)}</p> : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(w.created_at)}</TableCell>
                      <TableCell className="max-w-52 text-xs text-muted-foreground">
                        {w.midtrans_ref ? <span className="break-all font-mono">Ref: {w.midtrans_ref}</span> : null}
                        {w.reason ? <p className="break-words">{w.reason}</p> : null}
                        {!w.midtrans_ref && !w.reason ? "–" : null}
                      </TableCell>
                      <TableCell>
                        <WithdrawalActions id={w.id} status={w.status} currentRef={w.midtrans_ref} amountLabel={formatEvCoin(w.amount)} />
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

      <GrantPackageForm />
      <AdjustEvCoinForm />

      <section className="grid gap-3" aria-labelledby="pembayaran-paket">
        <h2 id="pembayaran-paket" className="section-title text-lg">
          Pembayaran paket terbaru
        </h2>
        <p className="text-xs text-muted-foreground">
          Semua pembayaran paket merupakan biaya layanan platform untuk fasilitas Eduvive. Paket aktif setelah Midtrans terverifikasi.
        </p>
        {payments.length ? (
          <>
            <ul className="grid gap-2 lg:hidden">
              {payments.map((p) => (
                <li key={p.id} className="surface grid gap-2 rounded-2xl p-4 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div className="grid min-w-0 gap-0.5">
                      <p className="font-semibold tabular">{rupiah(p.amount)}</p>
                      <p className="text-xs text-muted-foreground">Paket {PACKAGE_CATALOG[p.package_code]?.name ?? p.package_code}</p>
                      <p className="text-xs break-all text-muted-foreground">{p.email}</p>
                    </div>
                    <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
                      {PAYMENT_STATUS[p.status] ?? p.status}
                    </span>
                  </div>
                  <dl className="grid gap-1.5 border-t border-border/70 pt-2.5 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Dibuat</dt>
                      <dd className="text-right">{when(p.created_at)}</dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-muted-foreground">Dibayar</dt>
                      <dd className="text-right">{when(p.paid_at)}</dd>
                    </div>
                    {p.midtrans_order_id ? (
                      <div className="grid gap-0.5">
                        <dt className="text-muted-foreground">Order Midtrans</dt>
                        <dd className="font-mono break-all">{p.midtrans_order_id}</dd>
                      </div>
                    ) : null}
                  </dl>
                </li>
              ))}
            </ul>
            <div className="surface hidden overflow-x-auto rounded-2xl lg:block">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead scope="col">Pengguna</TableHead>
                    <TableHead scope="col">Paket</TableHead>
                    <TableHead scope="col" className="text-right">Nominal</TableHead>
                    <TableHead scope="col">Status</TableHead>
                    <TableHead scope="col">Order Midtrans</TableHead>
                    <TableHead scope="col">Dibuat</TableHead>
                    <TableHead scope="col">Dibayar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="text-xs">{p.email}</TableCell>
                      <TableCell>{PACKAGE_CATALOG[p.package_code]?.name ?? p.package_code}</TableCell>
                      <TableCell className="text-right tabular">{rupiah(p.amount)}</TableCell>
                      <TableCell>{PAYMENT_STATUS[p.status] ?? p.status}</TableCell>
                      <TableCell className="max-w-60 font-mono text-xs break-all text-muted-foreground">{p.midtrans_order_id ?? "–"}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(p.created_at)}</TableCell>
                      <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(p.paid_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada pembayaran paket tercatat.</p>
        )}
      </section>
    </div>
  );
}
