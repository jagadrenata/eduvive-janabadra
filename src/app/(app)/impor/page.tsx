import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, FileText, Info, ListChecks, ShieldAlert } from "lucide-react";
import { PageHeader } from "@/components/common";
import { Button } from "@/components/ui/button";
import { getCurrentCycle, getProfile } from "@/lib/data";
import { progressImportExample } from "@/lib/progress-import";
import { addDays, formatDate, todayIn } from "@/lib/schedule";
import { ProgressImportForm } from "./progress-import-form";

export const metadata: Metadata = { title: "Impor progres siklus" };

const SECTIONS = [
  {
    title: "# SIKLUS",
    body: "Wajib berisi tanggal mulai, contoh: mulai: 2026-11-09. Opsional: nama komitmen dan tindakan akuntabilitas.",
  },
  {
    title: "# VISI dan # RELASI VISI",
    body: "Tulis node visi dengan kode horizon, misalnya 12W.01 = visi 12 minggu. Relasi memakai 12W.01 <=> 1Y.01 lalu TYPE: DEVELOPMENT.",
  },
  {
    title: "# TARGET dan # TAKTIK",
    body: "Pakai format teks yang sama dengan halaman Rencana. Bisa juga digabung dalam # TARGET & TAKTIK dengan baris T1 dan T1.1.",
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
  const exampleText = progressImportExample(defaultStart);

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
            mencatat progres siklusmu di halaman Hari ini atau pilih paket layanan di halaman Paket.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button asChild>
              <Link href="/dashboard">Buka dashboard</Link>
            </Button>
            <Button asChild variant="outline">
              <Link href="/paket">Paket layanan</Link>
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
        description="Sudah menjalankan siklus 12 minggu di luar aplikasi? Masukkan visi, target, taktik, dan progres yang sudah terjadi, lalu lanjutkan di Eduvive."
      />

      <p className="flex items-start gap-2 rounded-2xl border border-border bg-muted/40 p-3.5 text-sm leading-relaxed text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <span>
          Impor akan mengaktifkan siklus dengan tanggal mulai dari bagian <code className="rounded bg-muted px-1 py-0.5 text-xs"># SIKLUS</code>.
          Progres lampau disimpan sebagai riwayat; base coin dihitung dari sisa kemunculan taktik mulai hari ini sampai akhir siklus.
        </span>
      </p>

      {cycle && cycle.wizard_step > 1 ? (
        <p className="flex items-start gap-2 rounded-2xl border border-warning/50 bg-warning/10 p-3.5 text-sm leading-relaxed">
          <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
          <span>Kamu punya rencana draf yang belum aktif. Impor ini akan mengganti visi, target, dan taktik draf tersebut dengan isi format impor.</span>
        </p>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] lg:items-start">
        <ProgressImportForm exampleText={exampleText} today={today} exampleLabel="7 minggu lalu" />

        <aside className="grid gap-4">
          <section className="surface grid gap-3 rounded-2xl p-4 sm:p-5" aria-labelledby="bagian-format-impor">
            <h2 id="bagian-format-impor" className="flex items-center gap-2 font-semibold">
              <FileText className="size-4 text-primary" aria-hidden /> Bagian format impor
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
              <li>Tanggal progres tidak boleh di masa depan dan harus sesuai jadwal taktik.</li>
              <li>Dalam rentang tanggal, hari yang tidak sesuai jadwal (misalnya taktik mingguan) dilewati otomatis.</li>
              <li>Status bawaan baris progres adalah selesai; tulis belum bila progresnya belum selesai.</li>
              <li>Semua metode penyelesaian dihitung 1 taktik; subtask tidak menambah base coin.</li>
            </ul>
          </section>

          <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
            <CalendarClock className="mt-0.5 size-3.5 shrink-0 text-primary" aria-hidden />
            Contoh siap pakai memakai tanggal mulai {formatDate(defaultStart, true)} (7 minggu lalu). Ganti isinya sebelum mengimpor.
          </p>
        </aside>
      </div>
    </div>
  );
}
