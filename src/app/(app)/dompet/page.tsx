import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDownRight, ArrowUpRight, BadgeCheck, CircleCheck, Handshake, Info, Network, ShieldCheck, TrendingUp, Users, Wallet } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { stakeTopupEffectiveWeek, stakeWeeklyAmount, withdrawalWindow } from "@/lib/commitment";
import { MIN_STAKE, STAKE_WEEKS, horizonLabel } from "@/lib/constants";
import { getCurrentCycle, getProfile, loadPlan, requireUser } from "@/lib/data";
import { cycleWeek, formatDate, isoWeekday, todayIn, weeklyLoad } from "@/lib/schedule";
import { currentLocalParts } from "@/lib/time";
import { ENTRY_LABEL, loadParticipants, loadWallet, rupiah } from "@/lib/wallet";
import { StakeForm } from "./stake-form";
import { StakeTopupPanel, type StakeTopup } from "./stake-topup";
import { WaitingPanel } from "./waiting-panel";
import { WithdrawalForm } from "./withdrawal-form";

export const instant = false;

export const metadata: Metadata = { title: "Dompet dan taruhan" };

type Stake = { amount: number; status: string; midtrans_order_id: string | null; redirect_url: string | null };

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

const RIGHTS = [
  "Satu dompet per pengguna; saldo selalu bisa ditelusuri ke baris buku besar (ledger).",
  "Data visi, target, taktik, dan catatan dienkripsi di database; admin hanya melihat metadata keuangan.",
  "Kamu bisa mengekspor data atau menghapus akun beserta seluruh datanya dari halaman Profil.",
  "Laporan mitra bersifat baca-saja dan tautannya bisa dicabut kapan saja.",
];

function formatWhen(iso: string | null) {
  if (!iso) return "–";
  return new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" });
}

function TaruhanDefinition() {
  return (
    <section className="grid gap-2 rounded-xl border border-primary/30 bg-primary/5 p-4 sm:p-5" aria-labelledby="pengertian-taruhan">
      <h2 id="pengertian-taruhan" className="flex items-center gap-2 font-semibold">
        <Info className="size-5 text-primary" aria-hidden /> Pengertian taruhan
      </h2>
      <p className="text-sm text-muted-foreground">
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
  if (!cycle) redirect("/mulai/visi");

  // Mode pra-aktivasi: surat komitmen & pembayaran setoran taruhan (sebelumnya di /taruhan).
  if (cycle.status !== "active") {
    if (!(cycle.status === "draft" && cycle.commitment_signed_at && cycle.stake_required !== false)) {
      redirect("/mulai/visi");
    }

    const [plan, stakeRes] = await Promise.all([
      loadPlan(supabase, cycle.id),
      supabase.from("stakes").select("amount, status, midtrans_order_id, redirect_url").eq("cycle_id", cycle.id).maybeSingle<Stake>(),
    ]);
    const stake = stakeRes.data;

    if (stake?.status === "pending") {
      return (
        <div className="grid max-w-3xl gap-6">
          <PageHeader title="Pembayaran taruhan" description="Satu langkah lagi sebelum siklus 12 minggumu aktif." />
          <TaruhanDefinition />
          <WaitingPanel amount={Number(stake.amount)} orderId={stake.midtrans_order_id ?? "–"} redirectUrl={stake.redirect_url} />
          <p className="text-xs text-muted-foreground">
            Jika kamu sudah membayar tetapi halaman belum berubah, tekan <strong>Cek status pembayaran</strong>. Kamu juga bisa membuka halaman ini lagi
            nanti; pembayaran tetap diproses oleh webhook Midtrans.
          </p>
        </div>
      );
    }

    const firstWeek = stakeWeeklyAmount(MIN_STAKE, 1);

    return (
      <div className="grid max-w-3xl gap-8">
        <PageHeader
          title="Dompet, surat komitmen, dan taruhan"
          description={`${formatDate(cycle.start_date!, true)} selama ${STAKE_WEEKS} minggu · ${plan.goals.length} target · ${plan.tactics.length} taktik · ${weeklyLoad(plan.tactics)} item per minggu`}
        >
          <Button asChild variant="outline" size="sm">
            <Link href="/mulai/visi">
              <Network aria-hidden /> Lihat visi & peta
            </Link>
          </Button>
        </PageHeader>

        <TaruhanDefinition />

        <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="surat-komitmen">
          <div className="flex items-center gap-2">
            <Handshake className="size-5 text-primary" aria-hidden />
            <h2 id="surat-komitmen" className="font-semibold">
              Surat komitmenmu
            </h2>
          </div>
          <p className="text-sm text-muted-foreground">
            Ditandatangani oleh <strong className="text-foreground">{cycle.commitment_name}</strong>
            {cycle.commitment_signed_at
              ? ` pada ${new Date(cycle.commitment_signed_at).toLocaleString("id-ID", { timeZone: profile.timezone, dateStyle: "long", timeStyle: "short" })}`
              : ""}
            .
          </p>
          {cycle.accountability_actions ? <p className="whitespace-pre-line rounded-lg bg-muted/60 p-3 text-sm">{cycle.accountability_actions}</p> : null}
          <div className="grid gap-2">
            <h3 className="text-sm font-medium">Visi 12 minggu ({horizonLabel(cycle.long_term_horizon, cycle.long_term_until)})</h3>
            <ul className="grid gap-2 text-sm">
              {plan.visions.map((v) => (
                <li key={v.id} className="rounded-lg border p-3">
                  <p className="font-medium">{v.area}</p>
                  <p className="text-muted-foreground">12 minggu: {v.twelve_week_text}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="grid gap-3" aria-labelledby="ketentuan">
          <h2 id="ketentuan" className="flex items-center gap-2 font-semibold">
            <Info className="size-5 text-primary" aria-hidden /> Ketentuan biaya dan taruhan
          </h2>
          <ul className="grid gap-2 rounded-xl border bg-card p-4 text-sm sm:p-5">
            {TERMS.map((term) => (
              <li key={term} className="flex items-start gap-2">
                <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                <span>{term}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-3" aria-labelledby="hak">
          <h2 id="hak" className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="size-5 text-primary" aria-hidden /> Syarat dan hak pengguna
          </h2>
          <ul className="grid gap-2 rounded-xl border bg-card p-4 text-sm sm:p-5">
            {RIGHTS.map((right) => (
              <li key={right} className="flex items-start gap-2">
                <BadgeCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                <span>{right}</span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">
            Contoh pembagian: taruhan minimal Rp{MIN_STAKE.toLocaleString("id-ID")} dibagi ke {STAKE_WEEKS} minggu, sekitar Rp{firstWeek.toLocaleString("id-ID")}{" "}
            per minggu sebelum dibagi ke taktik terjadwal.
          </p>
        </section>

        <section className="grid gap-3" aria-labelledby="setoran">
          <h2 id="setoran" className="font-semibold">
            Pilih nominal dan bayar taruhan
          </h2>
          <StakeForm />
          <p className="text-xs text-muted-foreground">
            Setelah Midtrans mengonfirmasi pembayaran lewat webhook terverifikasi, status taruhan menjadi <strong>paid</strong>, rencana menjadi{" "}
            <strong>active</strong>, dan kamu langsung diarahkan ke dashboard.
          </p>
        </section>
      </div>
    );
  }

  if (!cycle.start_date) redirect("/mulai/visi");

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
    <div className="grid gap-8">
      <PageHeader
        title="Dompet taruhan"
        description="Surat komitmen, setoran, saldo pertaruhan, rincian mutasi, pembagian hasil, dan permintaan penarikan hari Minggu."
      />

      <TaruhanDefinition />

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

      {cycle.commitment_signed_at ? (
        <details className="rounded-xl border bg-card p-4 sm:p-5">
          <summary className="flex cursor-pointer items-center gap-2 font-medium">
            <Handshake className="size-4 text-primary" aria-hidden /> Surat komitmen dan ketentuan taruhan
          </summary>
          <div className="mt-4 grid gap-3 text-sm">
            <p className="text-muted-foreground">
              Ditandatangani oleh <strong className="text-foreground">{cycle.commitment_name}</strong> pada{" "}
              {new Date(cycle.commitment_signed_at).toLocaleString("id-ID", { timeZone: profile.timezone, dateStyle: "long", timeStyle: "short" })}.
            </p>
            {cycle.accountability_actions ? <p className="whitespace-pre-line rounded-lg bg-muted/60 p-3">{cycle.accountability_actions}</p> : null}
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
        <div className="grid gap-1">
          <h2 id="tambah-taruhan" className="flex items-center gap-2 font-semibold">
            <TrendingUp className="size-5 text-primary" aria-hidden /> Tambah taruhan
          </h2>
          <p className="text-sm text-muted-foreground">
            Setelah siklus dimulai kamu tetap bisa menambah taruhan. Tambahan yang dibayar hari ini baru berlaku mulai minggu berikutnya, lalu dibagi rata
            sampai minggu ke-12.
          </p>
        </div>
        <StakeTopupPanel effectiveWeek={topupEffectiveWeek} pending={pendingTopup} history={topups} />
      </section>

      <section className="grid gap-3" aria-labelledby="mutasi">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mutasi" className="font-semibold">
            Rincian mutasi dan pembagian hasil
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
