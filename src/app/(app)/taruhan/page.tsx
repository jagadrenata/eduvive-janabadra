import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeCheck, CircleCheck, Handshake, Info, Network, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { MIN_STAKE, STAKE_WEEKS } from "@/lib/constants";
import { getCurrentCycle, getProfile, loadPlan, requireUser } from "@/lib/data";
import { horizonLabel } from "@/lib/constants";
import { formatDate, weeklyLoad } from "@/lib/schedule";
import { stakeWeeklyAmount } from "@/lib/commitment";
import { StakeForm } from "./stake-form";
import { WaitingPanel } from "./waiting-panel";

// Membaca sesi dan status taruhan per permintaan.
export const instant = false;

export const metadata: Metadata = { title: "Surat komitmen dan taruhan" };

type Stake = { amount: number; status: string; midtrans_order_id: string | null; redirect_url: string | null };

const TERMS = [
  `Taruhan minimal Rp${MIN_STAKE.toLocaleString("id-ID")} untuk satu siklus ${STAKE_WEEKS} minggu; nominal harus bilangan bulat rupiah.`,
  "Nilai taruhan dibagi rata ke 12 minggu, lalu dibagi ke taktik yang terjadwal pada minggu tersebut.",
  "Taktik terjadwal yang tidak diselesaikan sampai batas pengisian dianggap hangus; nilainya berpindah ke pool redistribusi mingguan.",
  "Setiap Minggu pool dibagikan secara proporsional kepada pengguna aktif yang menyelesaikan taktik. Pengguna dengan nol taktik selesai tidak mendapat bagian.",
  "Tidak ada transfer antar-pengguna dan tidak ada cara mengambil uang pengguna lain selain bagian pool otomatis. Taruhan bukan judi dan bukan kompetisi.",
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

export default async function StakePage() {
  const { supabase } = await requireUser();
  const [cycle, profile] = await Promise.all([getCurrentCycle(), getProfile()]);
  if (!cycle) redirect("/mulai/visi");
  if (cycle.status === "active") redirect("/dashboard");
  if (!cycle.commitment_signed_at) redirect("/mulai/komitmen");

  const plan = await loadPlan(supabase, cycle.id);
  const { data: stake } = await supabase
    .from("stakes")
    .select("amount, status, midtrans_order_id, redirect_url")
    .eq("cycle_id", cycle.id)
    .maybeSingle<Stake>();

  if (stake && stake.status !== "pending") redirect("/dashboard?mulai=1");

  if (stake?.status === "pending") {
    return (
      <div className="grid max-w-3xl gap-6">
        <PageHeader title="Pembayaran taruhan" description="Satu langkah lagi sebelum siklus 12 minggumu aktif." />
        <WaitingPanel amount={Number(stake.amount)} orderId={stake.midtrans_order_id ?? "–"} redirectUrl={stake.redirect_url} />
        <p className="text-xs text-muted-foreground">
          Jika kamu sudah membayar tetapi halaman belum berubah, tekan <strong>Cek status pembayaran</strong>. Kamu juga bisa membuka halaman ini lagi nanti;
          pembayaran tetap diproses oleh webhook Midtrans.
        </p>
      </div>
    );
  }

  const firstWeek = stakeWeeklyAmount(MIN_STAKE, 1);

  return (
    <div className="grid max-w-3xl gap-8">
      <PageHeader
        title="Surat komitmen dan taruhan"
        description={`${formatDate(cycle.start_date!, true)} selama ${STAKE_WEEKS} minggu · ${plan.goals.length} target · ${plan.tactics.length} taktik · ${weeklyLoad(plan.tactics)} item per minggu`}
      >
        <Button asChild variant="outline" size="sm">
          <Link href="/peta-visi">
            <Network aria-hidden /> Lihat peta visi
          </Link>
        </Button>
      </PageHeader>

      <section className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5" aria-labelledby="surat-komitmen">
        <div className="flex items-center gap-2">
          <Handshake className="size-5 text-primary" aria-hidden />
          <h2 id="surat-komitmen" className="font-semibold">
            Surat komitmenmu
          </h2>
        </div>
        <p className="text-sm text-muted-foreground">
          Ditandatangani oleh <strong className="text-foreground">{cycle.commitment_name}</strong>
          {cycle.commitment_signed_at ? ` pada ${new Date(cycle.commitment_signed_at).toLocaleString("id-ID", { timeZone: profile.timezone, dateStyle: "long", timeStyle: "short" })}` : ""}.
        </p>
        {cycle.accountability_actions ? <p className="whitespace-pre-line rounded-lg bg-muted/60 p-3 text-sm">{cycle.accountability_actions}</p> : null}
        <div className="grid gap-2">
          <h3 className="text-sm font-medium">Visi yang sudah fix ({horizonLabel(cycle.long_term_horizon, cycle.long_term_until)})</h3>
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
          Contoh pembagian: taruhan minimal Rp{MIN_STAKE.toLocaleString("id-ID")} dibagi ke {STAKE_WEEKS} minggu, sekitar Rp{firstWeek.toLocaleString("id-ID")} per
          minggu sebelum dibagi ke taktik terjadwal.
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
