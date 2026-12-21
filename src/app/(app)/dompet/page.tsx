import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, CircleCheck, Handshake, Info, TrendingUp, Users, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { stakeTopupEffectiveWeek, withdrawalWindow } from "@/lib/commitment";
import { MIN_STAKE, STAKE_WEEKS } from "@/lib/constants";
import { getCurrentCycle, getProfile, requireUser } from "@/lib/data";
import { cycleWeek, isoWeekday, todayIn } from "@/lib/schedule";
import { currentLocalParts } from "@/lib/time";
import { ENTRY_LABEL, loadParticipants, loadWallet, rupiah } from "@/lib/wallet";
import { StakeTopupPanel, type StakeTopup } from "./stake-topup";
import { WithdrawalForm } from "./withdrawal-form";

export const instant = false;

export const metadata: Metadata = { title: "Dompet dan taruhan" };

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

const TERMS = [
  `Taruhan minimal Rp${MIN_STAKE.toLocaleString("id-ID")} untuk satu siklus ${STAKE_WEEKS} minggu; nominal harus bilangan bulat rupiah.`,
  "Nilai taruhan dibagi rata ke 12 minggu, lalu dibagi ke taktik yang terjadwal pada minggu tersebut.",
  "Taktik terjadwal yang tidak diselesaikan sampai batas pengisian dianggap hangus; nilainya berpindah ke pool redistribusi mingguan.",
  "Setiap Minggu pool dibagikan secara proporsional kepada pengguna aktif yang menyelesaikan taktik. Pengguna dengan nol taktik selesai tidak mendapat bagian.",
  "Tidak ada transfer antar-pengguna dan tidak ada cara mengambil uang pengguna lain selain bagian pool otomatis. Taruhan bukan perjudian dan bukan kompetisi.",
  "Penarikan hanya bisa diminta hari Minggu setelah pukul 08.00 waktu setempat, lalu diproses admin satu per satu lewat Midtrans.",
  "Hari Minggu 05.00–08.00 adalah maintenance: setoran dan penarikan ditolak, sedangkan eksekusi taktik tetap berjalan.",
  "Taruhan tidak bisa dibatalkan setelah minggu ke-1. Admin hanya dapat mengoreksi saldo dengan alasan wajib yang tercatat di audit log.",
];

function formatWhen(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function TaruhanDefinition() {
  return (
    <section className="grid gap-2.5 rounded-2xl border border-primary/25 bg-primary/[0.045] p-4 sm:p-5" aria-labelledby="pengertian-taruhan">
      <h2 id="pengertian-taruhan" className="flex items-center gap-2.5 font-semibold">
        <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
          <Info className="size-4" aria-hidden />
        </span>
        Pengertian taruhan
      </h2>
      <p className="text-sm leading-relaxed text-muted-foreground">
        Taruhan di Eduvive Janabadra <strong className="text-foreground">bukan perjudian</strong>, melainkan cara{" "}
        <strong className="text-foreground">bertaruh untuk melawan diri sendiri</strong>. Kamu menaruh uang sebagai komitmen untuk menjalankan rencana 12
        minggu; nilainya hangus sesuai taktik yang kamu jadwalkan tetapi tidak dikerjakan, bukan karena keberuntungan atau mengalahkan pengguna lain.
      </p>
    </section>
  );
}

export default async function WalletPage() {
  const { supabase, userId } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  // Pembayaran taruhan, surat komitmen, dan langkah onboarding ada di /dashboard.
  if (!cycle || cycle.status !== "active" || !cycle.start_date) redirect("/dashboard");

  // Mode siklus aktif: saldo pertaruhan, surat komitmen, mutasi, pembagian hasil, dan penarikan dana.
  const today = todayIn(profile.timezone);
  const local = currentLocalParts(profile.timezone);
  const windowCheck = withdrawalWindow(isoWeekday(today), local.minutes);

  const [wallet, participants, withdrawalsRes, topupsRes] = await Promise.all([
    loadWallet(supabase, userId, 100),
    loadParticipants(supabase),
    supabase
      .from("withdrawals")
      .select("id, amount, status, destination_masked, reason, midtrans_ref, created_at, processed_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase
      .from("stake_topups")
      .select("id, amount, effective_week, status, redirect_url, created_at")
      .eq("cycle_id", cycle.id)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const withdrawals = (withdrawalsRes.data ?? []) as WithdrawalRow[];
  const topups = (topupsRes.data ?? []) as StakeTopup[];
  const pendingTopup = topups.find((t) => t.status === "pending") ?? null;
  const topupEffectiveWeek = stakeTopupEffectiveWeek(cycleWeek(cycle.start_date, today));
  const pendingTotal = withdrawals
    .filter((w) => w.status === "requested" || w.status === "processing")
    .reduce((sum, w) => sum + Number(w.amount), 0);
  const available = Math.max(0, wallet.balance - pendingTotal);

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Komitmen finansial"
        title="Dompet taruhan"
        description="Surat komitmen, setoran, saldo pertaruhan, rincian mutasi, pembagian hasil, dan permintaan penarikan hari Minggu."
      />

      <TaruhanDefinition />

      <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3" aria-label="Ringkasan dompet">
        <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            <Wallet className="size-3.5" aria-hidden /> Saldo pertaruhan tersisa
          </p>
          <p className="text-2xl font-bold tracking-[-0.03em] tabular sm:text-[1.65rem]">{rupiah(wallet.balance)}</p>
          <p className="text-xs leading-snug text-muted-foreground">Jumlah seluruh baris buku besar (ledger).</p>
        </div>
        <div className="surface grid content-start gap-1.5 rounded-2xl p-4">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            <Users className="size-3.5" aria-hidden /> Peserta taruhan aktif
          </p>
          <p className="text-2xl font-bold tracking-[-0.03em] tabular sm:text-[1.65rem]">{participants}</p>
          <p className="text-xs leading-snug text-muted-foreground">Pengguna yang taruhannya sudah dibayar.</p>
        </div>
        <div className="surface grid content-start gap-1.5 rounded-2xl border-primary/25 p-4">
          <p className="text-[11px] font-semibold tracking-[0.06em] text-muted-foreground uppercase">Bisa ditarik sekarang</p>
          <p className="text-2xl font-bold tracking-[-0.03em] tabular sm:text-[1.65rem]">{rupiah(available)}</p>
          <p className="text-xs leading-snug text-muted-foreground">
            {pendingTotal ? `${rupiah(pendingTotal)} sedang menunggu penarikan.` : "Tidak ada penarikan yang menunggu."}
          </p>
        </div>
      </section>

      {cycle.commitment_signed_at ? (
        <details className="surface group rounded-2xl p-4 sm:p-5">
          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-2 font-semibold">
            <span className="flex items-center gap-2">
              <Handshake className="size-4 text-primary" aria-hidden /> Surat komitmen dan ketentuan taruhan
            </span>
            <span className="text-xs font-normal text-muted-foreground group-open:hidden">Buka</span>
            <span className="hidden text-xs font-normal text-muted-foreground group-open:inline">Tutup</span>
          </summary>
          <div className="mt-4 grid gap-3 border-t border-border/70 pt-4 text-sm leading-relaxed">
            <p className="text-muted-foreground">
              Ditandatangani oleh <strong className="text-foreground">{cycle.commitment_name}</strong> pada{" "}
              {new Date(cycle.commitment_signed_at).toLocaleString("id-ID", { timeZone: profile.timezone, dateStyle: "long", timeStyle: "short" })}.
            </p>
            {cycle.accountability_actions ? <p className="whitespace-pre-line rounded-xl bg-muted/50 p-3">{cycle.accountability_actions}</p> : null}
            <ul className="grid gap-1.5 text-muted-foreground">
              {TERMS.map((term) => (
                <li key={term} className="flex items-start gap-2">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                  <span>{term}</span>
                </li>
              ))}
            </ul>
          </div>
        </details>
      ) : null}

      <WithdrawalForm
        available={available}
        windowAllowed={windowCheck.allowed}
        windowReason={windowCheck.reason}
        timezone={profile.timezone}
      />

      <section className="grid gap-3" aria-labelledby="tambah-taruhan">
        <div className="grid gap-1.5">
          <h2 id="tambah-taruhan" className="section-title flex items-center gap-2.5 text-lg">
            <span className="grid size-8 place-items-center rounded-xl bg-primary/10 text-primary">
              <TrendingUp className="size-4" aria-hidden />
            </span>
            Tambah taruhan
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Setelah siklus dimulai kamu tetap bisa menambah taruhan. Tambahan yang dibayar hari ini baru berlaku mulai minggu berikutnya, lalu dibagi rata
            sampai minggu ke-12.
          </p>
        </div>
        <StakeTopupPanel effectiveWeek={topupEffectiveWeek} pending={pendingTopup} history={topups} />
      </section>

      <section id="mutasi" className="grid scroll-mt-24 gap-3" aria-labelledby="mutasi-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mutasi-heading" className="section-title text-lg">
            Rincian mutasi dan pembagian hasil
          </h2>
          <p className="text-xs text-muted-foreground">Ketuk satu baris untuk melihat detail ledger.</p>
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
                          <span className="font-semibold leading-snug text-pretty">{ENTRY_LABEL[entry.entry_type] ?? entry.entry_type}</span>
                          <span className="text-xs text-muted-foreground">{formatWhen(entry.created_at)}</span>
                        </span>
                      </span>
                      <span className={`shrink-0 text-sm font-bold tabular ${positive ? "text-success" : "text-destructive"}`}>
                        {positive ? "+" : "−"}
                        {rupiah(Math.abs(entry.amount))}
                      </span>
                    </summary>
                    <dl className="grid gap-3 border-t border-border p-3.5 text-sm sm:grid-cols-2 sm:px-4">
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
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm leading-relaxed text-muted-foreground">
            Belum ada mutasi. Setoran taruhan yang sudah dibayar akan muncul di sini sebagai baris ledger.
          </p>
        )}
      </section>

      <section className="grid gap-3" aria-labelledby="riwayat-penarikan">
        <h2 id="riwayat-penarikan" className="section-title text-lg">
          Riwayat permintaan penarikan
        </h2>
        {withdrawals.length ? (
          <>
          <ul className="grid gap-2 sm:hidden">
            {withdrawals.map((w) => (
              <li key={w.id} className="surface grid gap-2.5 rounded-2xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="grid gap-0.5">
                    <p className="text-sm font-semibold tabular">{rupiah(w.amount)}</p>
                    <p className="text-xs text-muted-foreground">{formatWhen(w.created_at)}</p>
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
                      <dd className="text-right">{formatWhen(w.processed_at)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between gap-3">
                    <dt className="shrink-0 text-muted-foreground">Catatan</dt>
                    <dd className="break-words text-right leading-relaxed">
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
          </>
        ) : (
          <p className="rounded-2xl border border-dashed border-border bg-muted/20 p-4 text-sm text-muted-foreground">Belum ada permintaan penarikan.</p>
        )}
      </section>
    </div>
  );
}
