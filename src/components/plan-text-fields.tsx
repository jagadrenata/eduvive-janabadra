"use client";

import { useId, useMemo } from "react";
import { CircleAlert, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COMPLETION_METHOD_META, type CompletionMethod } from "@/lib/completion";
import { PLAN_TEXT_EXAMPLE_COMBINED, PLAN_TEXT_EXAMPLE_SEPARATE, parsePlanText } from "@/lib/plan-text";

const TARGET_PARAMETERS = [
  {
    name: "visi",
    requirement: "Opsional",
    values: "Kode atau nama area visi 12 minggu, mis. 12W.01. Jika kosong, memakai visi pertama atau visi target yang sudah ada.",
    example: "visi: 12W.01",
  },
  {
    name: "kenapa",
    requirement: "Opsional",
    values: "Teks bebas alasan target penting, maks. 4.000 karakter. Alias: alasan, why.",
    example: "kenapa: Badan lebih bugar",
  },
  {
    name: "berubah",
    requirement: "Opsional",
    values: "Teks bebas hal yang berbeda jika target tercapai, maks. 4.000 karakter. Alias: beda, perubahan, change.",
    example: "berubah: Lebih percaya diri",
  },
  {
    name: "metrik",
    requirement: "Opsional",
    values: "Angka awal lalu target dan satuan, atau hanya target dan satuan. Pemisah: ->, →, =>, s/d, atau -. Desimal boleh titik atau koma.",
    example: "metrik: 60 -> 66 kg",
  },
];

const TACTIC_PARAMETERS = [
  {
    name: "jadwal",
    requirement: "Opsional (default: harian)",
    values: "harian / daily / setiap hari; mingguan <hari> / weekdays <hari> (atau mingguan saja dengan field hari); atau tenggat N / minggu ke-N / due_week N (N = 1–12).",
    example: "jadwal: mingguan senin, kamis",
  },
  {
    name: "hari",
    requirement: "Opsional (untuk jadwal mingguan)",
    values: "senin, selasa, rabu, kamis, jumat, sabtu, minggu; boleh disingkat (sen, sel, rab, kam, jum, sab, min) atau angka 1–7 (Senin = 1). Pisahkan dengan koma atau spasi. Tidak bisa digabung dengan jadwal harian/tenggat.",
    example: "hari: senin, rabu, jumat",
  },
  {
    name: "tenggat",
    requirement: "Opsional (alternatif jadwal)",
    values: "Angka minggu 1–12. Tidak bisa digabung dengan jadwal harian/mingguan atau field hari.",
    example: "tenggat: 4",
  },
  {
    name: "periode",
    requirement: "Opsional (jadwal harian/mingguan)",
    values: "Rentang nomor minggu siklus 1–12 dengan format awal-akhir, mis. 2-6 atau 2 s/d 6. Satu angka berarti hanya minggu itu. Tidak bisa digabung dengan mulai/selesai atau jadwal tenggat.",
    example: "periode: 2-6",
  },
  {
    name: "mulai",
    requirement: "Opsional (alternatif periode)",
    values: "Angka minggu awal 1–12. Bila hanya mulai diisi, minggu akhir memakai 12. Tidak bisa digabung dengan field periode.",
    example: "mulai: 2",
  },
  {
    name: "selesai",
    requirement: "Opsional (alternatif periode)",
    values: "Angka minggu akhir 1–12. Bila hanya selesai diisi, minggu awal memakai 1. Tidak bisa digabung dengan field periode.",
    example: "selesai: 8",
  },
  {
    name: "waktu",
    requirement: "Opsional (acuan saja)",
    values: "Jam acuan format 24 jam HH:MM, mis. 07:30. Hanya mengurutkan agenda di Hari ini dan Dashboard, bukan batas waktu atau tenggat. Alias: jam, time, start_time.",
    example: "waktu: 07:30",
  },
  {
    name: "bukti",
    requirement: "Opsional (default: centang)",
    values: "centang / check / cek; catatan / note; atau hitung N / count N (N = 1–50). Terutama dipakai untuk metode boolean dan activity_log.",
    example: "bukti: hitung 5",
  },
  {
    name: "metode",
    requirement: "Opsional (default: boolean)",
    values: "Pilih salah satu nilai pada tabel Metode penyelesaian di bawah, mis. boolean, status, subtask, attachment, activity_log, photo_evidence, atau approval beserta alias Indonesianya.",
    example: "metode: subtask",
  },
  {
    name: "pertanyaan",
    requirement: "Opsional, hanya untuk metode photo_evidence",
    values: "Teks bebas pertanyaan bukti, maks. 300 karakter. Ditolak jika metode bukan photo_evidence.",
    example: "pertanyaan: Rute lari mana yang ditempuh?",
  },
  {
    name: "subtask",
    requirement: "Wajib untuk metode subtask",
    values: "Daftar judul subtask, pisahkan dengan tanda titik koma (;). Jumlah 1–30 subtask, tiap judul maks. 200 karakter. Ditolak jika metode bukan subtask.",
    example: "subtask: Sarapan; Makan siang; Makan malam",
  },
  {
    name: "verifikator",
    requirement: "Opsional, hanya untuk metode approval",
    values: "Nama partner yang sudah terhubung (tidak peka huruf besar/kecil), maks. 200 karakter. Ditolak jika metode bukan approval atau partner belum terhubung.",
    example: "verifikator: Budi Santoso",
  },
];

const METHOD_PARAMETERS: {
  method: CompletionMethod;
  values: string;
  extra: string;
  description: string;
}[] = [
  {
    method: "boolean",
    values: "boolean, centang, cek, check",
    extra: "bukti opsional",
    description: "Paling sederhana; selesai dengan satu centang.",
  },
  {
    method: "status",
    values: "status, alur, alur kerja, workflow",
    extra: "Tidak ada",
    description: "Status alur kerja diubah sampai DONE di halaman Hari ini.",
  },
  {
    method: "subtask",
    values: "subtask, checklist, sub-task",
    extra: "subtask wajib (pisahkan dengan ;)",
    description: "Selesai jika semua subtask sudah dicentang.",
  },
  {
    method: "attachment",
    values: "attachment, lampiran, file",
    extra: "Tidak ada",
    description: "Selesai jika minimal satu file dilampirkan.",
  },
  {
    method: "activity_log",
    values: "activity_log, activity log, aktivitas, jejak audit, audit",
    extra: "bukti opsional",
    description: "Centang selesai dengan riwayat perubahan lengkap.",
  },
  {
    method: "photo_evidence",
    values: "photo_evidence, photo, foto, bukti, foto bukti",
    extra: "pertanyaan opsional",
    description: "Selesai setelah bukti foto atau dokumen pendukung diunggah.",
  },
  {
    method: "approval",
    values: "approval, persetujuan, verifikasi",
    extra: "verifikator opsional",
    description: "Selesai setelah partner verifikator menyetujui.",
  },
];

export function PlanTextFields({
  value,
  onChange,
  error = null,
  footer,
  headingId = "mode-teks-target",
  textareaId,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  footer?: React.ReactNode;
  headingId?: string;
  textareaId?: string;
}) {
  const autoId = useId().replace(/:/g, "");
  const inputId = textareaId ?? `plan-text-${autoId}`;
  const helpId = `${inputId}-help`;
  const previewId = `${inputId}-preview`;
  const errorId = `${inputId}-error`;
  const preview = useMemo(() => parsePlanText(value), [value]);
  const describedBy = [helpId, previewId, error ? errorId : undefined].filter(Boolean).join(" ");

  return (
    <section className="surface grid gap-4 rounded-2xl p-4 sm:p-5" aria-labelledby={headingId}>
      <div className="grid gap-1">
        <h2 id={headingId} className="flex items-center gap-2 font-semibold">
          <FileText className="size-4 text-primary" aria-hidden /> Teks target &amp; taktik
        </h2>
        <p id={helpId} className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Tulis target dan taktik sekaligus dalam satu teks. Format ringkas gabungan memakai{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">T1 = judul target</code> dan{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">T1.1 = judul taktik</code>, dipisah tanda{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">|</code>. Kamu juga bisa memakai bagian{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs"># TARGET</code> dan{" "}
          <code className="rounded bg-muted px-1 py-0.5 text-xs"># TAKTIK</code> terpisah. Menyimpan teks akan mengganti daftar target dan taktik
          yang ada.
        </p>
        <ul className="grid gap-1 text-xs leading-relaxed text-muted-foreground sm:grid-cols-2">
          <li>
            <strong className="text-foreground">Target:</strong> visi, kenapa, berubah, metrik.
          </li>
          <li>
            <strong className="text-foreground">Taktik:</strong> jadwal, periode (mulai/selesai), waktu, bukti, metode, pertanyaan, subtask, verifikator.
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Isi contoh format teks">
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => onChange(PLAN_TEXT_EXAMPLE_COMBINED)}>
          Pakai contoh gabungan
        </Button>
        <Button type="button" variant="outline" size="sm" className="max-sm:h-10" onClick={() => onChange(PLAN_TEXT_EXAMPLE_SEPARATE)}>
          Pakai contoh terpisah
        </Button>
      </div>

      <Label htmlFor={inputId} className="sr-only">
        Teks target dan taktik
      </Label>
      <Textarea
        id={inputId}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={20}
        spellCheck={false}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className="font-mono text-xs leading-relaxed sm:text-sm"
        placeholder={PLAN_TEXT_EXAMPLE_COMBINED}
      />

      <p id={previewId} className="text-xs leading-relaxed text-muted-foreground" aria-live="polite">
        {value.trim()
          ? preview.ok
            ? `Terbaca: ${preview.goals.length} target dan ${preview.tactics.length} taktik.`
            : `Format belum valid — ${preview.error}`
          : "Belum ada teks. Pilih contoh atau tulis target dan taktikmu."}
      </p>

      {error ? (
        <p id={errorId} role="alert" className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-sm text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
        </p>
      ) : null}

      <details open className="rounded-xl border border-border bg-muted/20 p-3.5 text-sm">
        <summary className="cursor-pointer font-medium underline-offset-4 hover:underline">Panduan parameter &amp; nilai</summary>
        <div className="mt-3 grid gap-4">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Setiap field dipisahkan tanda <code className="rounded bg-muted px-1 py-0.5 text-xs">|</code> dengan format{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">nama_field: nilai</code>. Judul setelah tanda{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">=</code> wajib diisi, maksimal 200 karakter. Nama field tidak peka huruf
            besar/kecil dan tidak boleh ditulis dua kali.
          </p>

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">Parameter target</h3>
            <p className="text-xs text-muted-foreground">
              Ditulis pada baris <code className="rounded bg-muted px-1 py-0.5 text-xs">T1 = judul target | ...</code>
            </p>
            <div className="scrollbar-subtle overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[44rem] text-left text-xs">
                <caption className="sr-only">Daftar parameter target beserta nilai dan contohnya</caption>
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Parameter</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Wajib?</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Nilai yang diterima</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Contoh</th>
                  </tr>
                </thead>
                <tbody>
                  {TARGET_PARAMETERS.map((item) => (
                    <tr key={item.name} className="border-t border-border align-top">
                      <th scope="row" className="px-3 py-2 font-mono font-medium text-foreground">{item.name}</th>
                      <td className="px-3 py-2 text-muted-foreground">{item.requirement}</td>
                      <td className="px-3 py-2 leading-relaxed text-muted-foreground">{item.values}</td>
                      <td className="px-3 py-2 font-mono leading-relaxed text-foreground">{item.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">Parameter taktik</h3>
            <p className="text-xs text-muted-foreground">
              Ditulis pada baris <code className="rounded bg-muted px-1 py-0.5 text-xs">T1.1 = judul taktik | ...</code>.
            </p>
            <div className="scrollbar-subtle overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[52rem] text-left text-xs">
                <caption className="sr-only">Daftar parameter taktik beserta nilai dan contohnya</caption>
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Parameter</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Wajib?</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Nilai yang diterima</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Contoh</th>
                  </tr>
                </thead>
                <tbody>
                  {TACTIC_PARAMETERS.map((item) => (
                    <tr key={item.name} className="border-t border-border align-top">
                      <th scope="row" className="px-3 py-2 font-mono font-medium text-foreground">{item.name}</th>
                      <td className="px-3 py-2 text-muted-foreground">{item.requirement}</td>
                      <td className="px-3 py-2 leading-relaxed text-muted-foreground">{item.values}</td>
                      <td className="px-3 py-2 font-mono leading-relaxed text-foreground">{item.example}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-2">
            <h3 className="text-sm font-semibold">Metode penyelesaian: nilai &amp; field tambahan</h3>
            <p className="text-xs text-muted-foreground">
              Isi parameter <code className="rounded bg-muted px-1 py-0.5 text-xs">metode</code> dengan salah satu nilai atau alias berikut. Bila
              tidak ditulis, metode default adalah <code className="rounded bg-muted px-1 py-0.5 text-xs">boolean</code>.
            </p>
            <div className="scrollbar-subtle overflow-x-auto rounded-lg border border-border bg-card">
              <table className="w-full min-w-[50rem] text-left text-xs">
                <caption className="sr-only">Daftar nilai metode penyelesaian, alias, dan field tambahan</caption>
                <thead className="bg-muted/50 text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-semibold">Metode</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Nilai / alias yang diterima</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Field tambahan</th>
                    <th scope="col" className="px-3 py-2 font-semibold">Cara selesai</th>
                  </tr>
                </thead>
                <tbody>
                  {METHOD_PARAMETERS.map((item) => (
                    <tr key={item.method} className="border-t border-border align-top">
                      <th scope="row" className="px-3 py-2 font-medium text-foreground">
                        <span className="block font-mono">{item.method}</span>
                        <span className="mt-0.5 block text-[11px] font-normal text-muted-foreground">
                          {COMPLETION_METHOD_META[item.method].label}
                        </span>
                      </th>
                      <td className="px-3 py-2 font-mono leading-relaxed text-muted-foreground">{item.values}</td>
                      <td className="px-3 py-2 leading-relaxed text-muted-foreground">{item.extra}</td>
                      <td className="px-3 py-2 leading-relaxed text-muted-foreground">{item.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </details>

      {footer ? <div className="flex flex-wrap items-center gap-3">{footer}</div> : null}

      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh format gabungan</summary>
        <pre className="scrollbar-subtle mt-2 overflow-x-auto rounded-xl bg-muted p-3 text-xs text-foreground">{PLAN_TEXT_EXAMPLE_COMBINED}</pre>
      </details>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer underline-offset-4 hover:text-foreground hover:underline">Lihat contoh format terpisah</summary>
        <pre className="scrollbar-subtle mt-2 overflow-x-auto rounded-xl bg-muted p-3 text-xs text-foreground">{PLAN_TEXT_EXAMPLE_SEPARATE}</pre>
      </details>
    </section>
  );
}
