import type { Metadata } from "next";
import { Banknote, CircleDollarSign, Landmark, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireUser } from "@/lib/data";
import { rupiah } from "@/lib/wallet";
import { AdjustWalletForm, RunFinanceButton, WithdrawalActions } from "./finance-actions";

// Membaca data keuangan per permintaan; boleh menunggu server.
export const instant = false;

export const metadata: Metadata = { title: "Keuangan · Admin" };

type FinanceOverview = {
  wallets: number;
  total_deposits: number;
  total_forfeited: number;
  total_payouts: number;
  total_withdrawn: number;
  total_adjustments: number;
  total_balance: number;
  pending_withdrawals: number;
  pending_withdrawal_amount: number;
  stakes_paid: number;
  stakes_pending: number;
  last_run: {
    run_date: string;
    pool_amount: number;
    distributed_amount: number;
    status: string;
    finished_at: string | null;
  } | null;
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

type FinanceRun = {
  run_date: string;
  pool_amount: number;
  distributed_amount: number;
  status: string;
  finished_at: string | null;
};

type StakeRow = {
  email: string;
  amount: number;
  status: string;
  midtrans_order_id: string | null;
  paid_at: string | null;
  created_at: string;
};

const STAKE_STATUS: Record<string, string> = {
  pending: "Menunggu pembayaran",
  paid: "Dibayar",
  active: "Aktif",
  settled: "Selesai 12 minggu",
  cancelled: "Dibatalkan",
};

const WITHDRAWAL_STATUS: Record<WithdrawalRow["status"], string> = {
  requested: "Diminta",
  processing: "Diproses",
  paid: "Dibayar",
  rejected: "Ditolak",
};

const RUN_STATUS: Record<string, string> = { running: "Berjalan", completed: "Selesai", failed: "Gagal" };

function when(iso: string | null | undefined) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function day(date: string) {
  return new Date(`${date}T00:00:00+07:00`).toLocaleDateString("id-ID", { dateStyle: "medium" });
}

function Stat({ label, value, hint, icon: Icon }: { label: string; value: React.ReactNode; hint?: string; icon: typeof Wallet }) {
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
  const [overviewRes, queueRes, runsRes, stakesRes] = await Promise.all([
    supabase.rpc("admin_finance_overview"),
    supabase.rpc("admin_withdrawal_queue"),
    supabase.rpc("admin_finance_runs"),
    supabase.rpc("admin_stakes"),
  ]);
  const error = overviewRes.error ?? queueRes.error ?? runsRes.error ?? stakesRes.error;
  const overview = (overviewRes.data ?? null) as FinanceOverview | null;
  const queue = (queueRes.data ?? []) as WithdrawalRow[];
  const runs = (runsRes.data ?? []) as FinanceRun[];
  const stakes = (stakesRes.data ?? []) as StakeRow[];
  const pendingQueue = queue.filter((w) => w.status === "requested" || w.status === "processing").length;

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Ruang pengelola"
        title="Keuangan"
        description="Setoran, status taruhan, pool mingguan, antrean penarikan, dan koreksi saldo yang selalu masuk audit log. Isi rencana pengguna tidak pernah dimuat di sini."
      >
        <RunFinanceButton />
      </PageHeader>

      {error ? (
        <p role="alert" className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4 text-sm leading-relaxed text-destructive">
          Data keuangan gagal dimuat. Pastikan migrasi commitment sudah dijalankan di Supabase. {error.message}
        </p>
      ) : null}

      {overview ? (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Ringkasan keuangan">
          <Stat label="Saldo dompet (semua)" value={rupiah(overview.total_balance)} hint={`${overview.wallets} dompet · koreksi ${rupiah(overview.total_adjustments)}`} icon={Wallet} />
          <Stat label="Total setoran" value={rupiah(overview.total_deposits)} hint={`${overview.stakes_paid} taruhan aktif/dibayar`} icon={Banknote} />
          <Stat label="Total hangus" value={rupiah(overview.total_forfeited)} hint="Taktik tidak dieksekusi" icon={CircleDollarSign} />
          <Stat label="Total pool dibagikan" value={rupiah(overview.total_payouts)} hint={`${rupiah(overview.total_withdrawn)} sudah ditarik`} icon={Landmark} />
          <Stat label="Antrean penarikan" value={overview.pending_withdrawals} hint={`${rupiah(overview.pending_withdrawal_amount)} menunggu proses`} icon={Landmark} />
          <Stat label="Taruhan menunggu" value={overview.stakes_pending} hint="Belum terverifikasi Midtrans" icon={Banknote} />
          <Stat
            label="Pool pada run terakhir"
            value={overview.last_run ? rupiah(overview.last_run.pool_amount) : "–"}
            hint={overview.last_run ? `Dibagikan ${rupiah(overview.last_run.distributed_amount)} · ${RUN_STATUS[overview.last_run.status] ?? overview.last_run.status}` : "Belum ada finance_run"}
            icon={CircleDollarSign}
          />
          <Stat
            label="Tanggal run terakhir"
            value={overview.last_run ? day(overview.last_run.run_date) : "–"}
            hint={overview.last_run ? `Selesai ${when(overview.last_run.finished_at)}` : "Job Minggu belum tercatat"}
            icon={Landmark}
          />
        </section>
      ) : null}

      <section className="grid gap-3" aria-labelledby="antrean-penarikan">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="antrean-penarikan" className="section-title text-lg">
            Antrean penarikan ({pendingQueue} menunggu)
          </h2>
          <p className="text-xs text-muted-foreground">Rekonsiliasi nominal, order_id, dan status Midtrans sebelum menandai selesai. Setiap aksi tercatat di audit log.</p>
        </div>
        {queue.length ? (
          <>
          <ul className="grid gap-2.5 lg:hidden">
            {queue.map((w) => (
              <li key={w.id} className="surface grid gap-3 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid min-w-0 gap-0.5">
                    <p className="text-sm font-semibold tabular">{rupiah(w.amount)}</p>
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
                  <WithdrawalActions id={w.id} status={w.status} currentRef={w.midtrans_ref} amountLabel={rupiah(w.amount)} />
                </div>
              </li>
            ))}
          </ul>
          <div className="surface hidden overflow-x-auto rounded-2xl lg:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Pengguna</TableHead>
                  <TableHead scope="col" className="text-right">Nominal</TableHead>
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
                    <TableCell className="text-right font-medium tabular">{rupiah(w.amount)}</TableCell>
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
                      <WithdrawalActions id={w.id} status={w.status} currentRef={w.midtrans_ref} amountLabel={rupiah(w.amount)} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada permintaan penarikan.</p>
        )}
      </section>

      <AdjustWalletForm />

      <section className="grid gap-3" aria-labelledby="riwayat-run">
        <h2 id="riwayat-run" className="section-title text-lg">
          Riwayat finance_run
        </h2>
        {runs.length ? (
          <>
          <ul className="grid gap-2 sm:hidden">
            {runs.map((r) => (
              <li key={r.run_date} className="surface grid gap-2 rounded-2xl p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid gap-0.5">
                    <p className="font-semibold">{day(r.run_date)}</p>
                    <p className="text-xs text-muted-foreground">Selesai {when(r.finished_at)}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
                    {RUN_STATUS[r.status] ?? r.status}
                  </span>
                </div>
                <dl className="grid gap-1.5 border-t border-border/70 pt-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Pool</dt>
                    <dd className="font-medium tabular">{rupiah(Number(r.pool_amount))}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Dibagikan</dt>
                    <dd className="font-medium tabular">{rupiah(Number(r.distributed_amount))}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
          <div className="surface hidden overflow-x-auto rounded-2xl sm:block">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead scope="col">Tanggal run</TableHead>
                  <TableHead scope="col" className="text-right">Pool</TableHead>
                  <TableHead scope="col" className="text-right">Dibagikan</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Selesai</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runs.map((r) => (
                  <TableRow key={r.run_date}>
                    <TableCell className="whitespace-nowrap">{day(r.run_date)}</TableCell>
                    <TableCell className="text-right tabular">{rupiah(Number(r.pool_amount))}</TableCell>
                    <TableCell className="text-right tabular">{rupiah(Number(r.distributed_amount))}</TableCell>
                    <TableCell>{RUN_STATUS[r.status] ?? r.status}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(r.finished_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">Belum ada finance_run. Tekan Jalankan finance_run sekarang untuk memproses minggu yang sudah selesai.</p>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="daftar-taruhan">
        <h2 id="daftar-taruhan" className="section-title text-lg">
          Setoran dan status taruhan terbaru
        </h2>
        {stakes.length ? (
          <>
          <ul className="grid gap-2 lg:hidden">
            {stakes.map((s) => (
              <li key={`${s.email}-${s.midtrans_order_id ?? s.created_at}`} className="surface grid gap-2 rounded-2xl p-4 text-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid min-w-0 gap-0.5">
                    <p className="font-semibold tabular">{rupiah(Number(s.amount))}</p>
                    <p className="text-xs break-all text-muted-foreground">{s.email}</p>
                  </div>
                  <span className="shrink-0 rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[11px] font-semibold">
                    {STAKE_STATUS[s.status] ?? s.status}
                  </span>
                </div>
                <dl className="grid gap-1.5 border-t border-border/70 pt-2.5 text-xs">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Dibuat</dt>
                    <dd className="text-right">{when(s.created_at)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Dibayar</dt>
                    <dd className="text-right">{when(s.paid_at)}</dd>
                  </div>
                  {s.midtrans_order_id ? (
                    <div className="grid gap-0.5">
                      <dt className="text-muted-foreground">Order Midtrans</dt>
                      <dd className="font-mono break-all">{s.midtrans_order_id}</dd>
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
                  <TableHead scope="col" className="text-right">Nominal</TableHead>
                  <TableHead scope="col">Status</TableHead>
                  <TableHead scope="col">Order Midtrans</TableHead>
                  <TableHead scope="col">Dibuat</TableHead>
                  <TableHead scope="col">Dibayar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stakes.map((s) => (
                  <TableRow key={`${s.email}-${s.midtrans_order_id ?? s.created_at}`}>
                    <TableCell className="text-xs">{s.email}</TableCell>
                    <TableCell className="text-right tabular">{rupiah(Number(s.amount))}</TableCell>
                    <TableCell>{STAKE_STATUS[s.status] ?? s.status}</TableCell>
                    <TableCell className="max-w-60 break-all font-mono text-xs text-muted-foreground">{s.midtrans_order_id ?? "–"}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(s.created_at)}</TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{when(s.paid_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada taruhan tercatat.</p>
        )}
      </section>
    </div>
  );
}
