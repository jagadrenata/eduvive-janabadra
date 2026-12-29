import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Info, ListChecks, ShieldAlert, Target } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getCurrentCycle, getProfile, loadPlan, requireUser } from "@/lib/data";
import { buildProgressImportTactics, progressImportExample, type ProgressImportTactic } from "@/lib/progress-import";
import { addDays, formatDate, todayIn } from "@/lib/schedule";
import { ProgressImportForm } from "./progress-import-form";

export const metadata: Metadata = { title: "Impor progres siklus" };

const SECTIONS = [
  {
    title: "# SIKLUS",
    body: "Wajib berisi tanggal mulai, contoh: mulai: 2026-11-09. Opsional: nama komitmen dan tindakan akuntabilitas.",
  },
  {
    title: "# PROGRES",
    body: "Format: T1.1 = 2026-11-09 | selesai | catatan: ... . Bisa beberapa tanggal dipisah koma, rentang s/d, status belum, status alur, atau jumlah: 3.",
  },
];

export default async function ImportProgressPage() {
  const [profile, cycle] = await Promise.all([getProfile(), getCurrentCycle()]);
  const today = todayIn(profile.timezone);
  const defaultStart = addDays(today, -(7 * 7));

  if (cycle?.status === "active") {
    return (
      <div className="grid gap-7">
        <PageHeader
          eyebrow="Mulai di tengah siklus"
          title="Impor progres siklus"
          description="Impor progres dipakai untuk memindahkan siklus 12 minggu yang sudah berjalan ke Eduvive."
        />
        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="impor-tidak-tersedia">
          <h2 id="impor-tidak-tersedia" className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="size-4 text-warning" aria-hidden /> Kamu sudah punya siklus aktif
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Impor hanya bisa dilakukan sebelum siklus aktif agar riwayat dan base coin siklus yang sedang berjalan tidak tertimpa. Lanjutkan
            mencatat progres siklusmu di halaman Hari ini; untuk mengubah progres sebelum hari ini, ajukan tiket agar admin membuka kuncinya
            sementara.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/hari-ini">Buka Hari ini</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/tiket?baru=1&terkait=progress">Ajukan perubahan progres</Link>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  const { supabase } = await requireUser();
  const plan = cycle ? await loadPlan(supabase, cycle.id) : null;
  const codedTactics = plan ? buildProgressImportTactics(plan.goals, plan.tactics) : [];
  const tacticOptions: ProgressImportTactic[] = codedTactics.map((tactic) => ({
    code: tactic.code,
    title: tactic.title,
    schedule_type: tactic.schedule_type,
    weekdays: tactic.weekdays,
    due_week: tactic.due_week,
    period_start_week: tactic.period_start_week,
    period_end_week: tactic.period_end_week,
    active_from: tactic.active_from,
    active_until: tactic.active_until,
    evidence_type: tactic.evidence_type,
    count_target: tactic.count_target,
  }));
  const planReady = Boolean(cycle && plan && plan.goals.length > 0 && tacticOptions.length > 0);
  const exampleText = planReady ? progressImportExample(defaultStart, tacticOptions, today) : "";

  if (!planReady) {
    return (
      <div className="grid gap-7">
        <PageHeader
          eyebrow="Mulai di tengah siklus"
          title="Impor progres siklus"
          description="Impor hanya untuk siklus dan progres. Visi, target, dan taktik disusun lebih dulu di Dashboard atau halaman Rencana."
        />
        <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="rencana-belum-siap">
          <h2 id="rencana-belum-siap" className="flex items-center gap-2 font-semibold">
            <Target className="size-4 text-primary" aria-hidden /> Rencana belum siap
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Tetapkan visi, target, dan taktik terlebih dahulu di Dashboard atau halaman Rencana. Setelah rencana punya minimal satu target dan
            satu taktik, kembali ke sini untuk memasukkan tanggal mulai siklus dan progres yang sudah terjadi.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard">Buka Dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/rencana/target">Susun target &amp; taktik</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/rencana/visi">Atur visi</Link>
            </Button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="grid gap-7">
      <PageHeader
        eyebrow="Mulai di tengah siklus"
        title="Impor progres siklus"
        description="Sudah menjalankan siklus 12 minggu di luar aplikasi? Masukkan tanggal mulai siklus dan progres yang sudah terjadi; visi, target, dan taktik memakai rencana yang sudah kamu susun."
      />

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          Impor hanya membawa tanggal mulai siklus dan log progres. Visi, target, dan taktik tidak diubah dari halaman ini. Progres sebelum hari
          ini bebas dimasukkan; setelah siklus aktif, perubahan progres historis perlu dikonfirmasi admin lewat tiket.
        </span>
      </p>

      {cycle && plan ? (
        <p className="flex items-start gap-3 rounded-2xl border border-primary/25 bg-primary/[0.045] p-3.5 text-sm leading-relaxed">
          <Target className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          <span>
            Memakai rencana yang sudah ada: <strong>{plan.visions.length} visi</strong>, <strong>{plan.goals.length} target</strong>, dan{" "}
            <strong>{plan.tactics.length} taktik</strong>.{" "}
            <Link href="/rencana/target" className="font-medium text-primary underline-offset-4 hover:underline">
              Ubah di halaman Rencana
            </Link>
            .
          </span>
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)] lg:items-start">
        <ProgressImportForm
          tactics={tacticOptions}
          exampleText={exampleText}
          today={today}
          defaultStart={defaultStart}
          exampleLabel="7 minggu lalu"
        />

        <aside className="grid gap-4">
          <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="bagian-format-impor">
            <h2 id="bagian-format-impor" className="flex items-center gap-2 font-semibold">
              <FileText className="size-4 text-primary" aria-hidden /> Bagian format impor teks
            </h2>
            <dl className="grid gap-3">
              {SECTIONS.map((section) => (
                <div key={section.title} className="grid gap-1">
                  <dt>
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-semibold text-foreground">{section.title}</code>
                  </dt>
                  <dd className="text-xs leading-relaxed text-muted-foreground">{section.body}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="grid gap-2.5 rounded-2xl border border-primary/25 bg-primary/[0.045] p-4 text-xs leading-relaxed sm:p-5" aria-labelledby="catatan-penting-impor">
            <h2 id="catatan-penting-impor" className="flex items-center gap-2 text-sm font-semibold">
              <ListChecks className="size-4 text-primary" aria-hidden /> Catatan penting
            </h2>
            <ul className="grid list-disc gap-1.5 pl-4 text-muted-foreground">
              <li>Tanggal mulai bisa dari 12 minggu lalu sampai hari ini.</li>
              <li>
                Mode isi cepat hanya menampilkan sel yang sesuai jadwal taktik. Sel kosong tidak diimpor; tandai selesai atau belum seperlunya.
              </li>
              <li>Progres sebelum hari ini bebas diisi atau diubah melalui impor; tanggal masa depan ditolak.</li>
              <li>Kode taktik seperti T1.1 mengikuti urutan target lalu taktik pada rencana yang sudah ada.</li>
              <li>Dalam rentang tanggal, hari yang tidak sesuai jadwal (misalnya taktik mingguan) dilewati otomatis.</li>
              <li>Status bawaan baris progres adalah selesai; tulis belum bila progresnya belum selesai.</li>
              <li>Semua metode penyelesaian dihitung 1 taktik; subtask tidak menambah base coin.</li>
            </ul>
          </section>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Contoh mode teks memakai tanggal mulai {formatDate(defaultStart, true)} (7 minggu lalu) dan memuat semua taktik rencana. Ganti isinya
            sebelum mengimpor.
          </p>
        </aside>
      </div>
    </div>
  );
}
