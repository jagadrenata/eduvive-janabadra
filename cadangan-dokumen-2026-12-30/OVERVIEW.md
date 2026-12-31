# Eduvive — Gambaran Proyek

> **Persingkat target tahunanmu menjadi 12 minggu saja.**

Terakhir diperbarui: **30 Desember 2026**

Eduvive (disebut juga **Eduvive Janabadra**) adalah aplikasi web progressive web app (PWA) untuk merencanakan dan mengeksekusi target dengan metode *The 12 Week Year* karya Brian P. Moran dan Michael Lennington. Layanan ditujukan untuk pelajar, mahasiswa, dan pengguna di Indonesia yang ingin memecah target tahunan menjadi siklus 12 minggu yang terukur.

Dokumen ini merangkum kondisi proyek berdasarkan implementasi di repositori. Untuk spesifikasi produk historis dan detail kebutuhan fungsional, lihat [`PRD.md`](./PRD.md); untuk cara menjalankan, lihat [`README.md`](./README.md).

| Aspek | Ringkasan |
| --- | --- |
| Nama produk | Eduvive / Eduvive Janabadra |
| Tagline | Persingkat target tahunanmu menjadi 12 minggu saja. |
| Pengguna utama | Pelajar SMK/SMA, mahasiswa, dan partner akuntabilitas |
| Model layanan | Paket Free, Junior, dan Senior; pembayaran satu kali; EV Coin |
| Platform | Web, PWA (installable), responsif mulai 360 px, mode offline |
| Bahasa | Indonesia |

## Masalah yang diselesaikan

- Taktik 12 minggu biasanya disalin manual ke banyak spreadsheet mingguan.
- Rumus skor rawan salah dan tidak konsisten antar-minggu.
- Tidak ada ringkasan tren 12 minggu, pengingat visi, atau laporan mingguan yang terstruktur.
- Catatan pribadi tersebar dan sulit dijaga privasinya.
- Pengguna sulit mempertahankan komitmen tanpa pertanggungjawaban dan umpan balik yang jelas.

Eduvive menyatukan visi, target, taktik, checklist harian, skor eksekusi, refleksi mingguan format PPM (*Pertemuan Pertanggungjawaban Mingguan*), partner akuntabilitas, dan laporan siklus dalam satu aplikasi.

## Alur utama

```mermaid
flowchart TD
  A[Registrasi & verifikasi email] --> B[Onboarding 7 langkah di Dashboard]
  B --> B1[Visi & peta jaringan 5 horizon]
  B --> B2[9 pertanyaan kepemilikan]
  B --> B3[Target, taktik, metode penyelesaian]
  B --> B4[Komitmen & tanda tangan]
  B --> B5[Baca cara main]
  B --> B6[Pilih paket Free/Junior/Senior]
  B --> B7[Tentukan hari mulai minggu ke-1]
  B7 --> C[Siklus 12 minggu aktif]
  C --> D[Eksekusi harian di Hari ini / offline]
  D --> E[Skor mingguan & refleksi PPM]
  E --> F{12 minggu selesai?}
  F -- belum --> D
  F -- ya --> G[Minggu ke-13: laporan akhir & siklus baru]
  C -. opsional .-> H[Partner, streak, obrolan, PPM, persetujuan]
  C -. opsional .-> I[EV Coin, dompet, penukaran hari Minggu]
```

## Fitur utama

### 1. Akun dan autentikasi
- Registrasi nama, email, dan password (minimal 8 karakter) dengan verifikasi email.
- Login, lupa password, reset password, dan logout.
- Sesi berbasis cookie HTTP-only melalui `@supabase/ssr`; proteksi route di `src/proxy.ts`.
- Profil: nama, zona waktu (WIB/WITA/WIT), foto profil, ekspor data JSON, dan hapus akun mandiri.

### 2. Onboarding 7 langkah
Seluruh langkah dirender di `/dashboard?langkah=...` dengan simpan draf otomatis:

1. **Visi** — peta jaringan node lima horizon (10 tahun, 5 tahun, 3 tahun, 1 tahun, 12 minggu) dalam mode teks atau kanvas interaktif (React Flow), beserta relasi bertipe.
2. **Kepemilikan** — sembilan pertanyaan reflektif dari buku, termasuk pilihan partner dan frekuensi meninjau visi.
3. **Target & Taktik** — target terukur (indikator awal/target/satuan), taktik dengan jadwal harian/mingguan/bertenggat/periode minggu, jam acuan, dan tujuh metode penyelesaian: centang, status/alur kerja, subtask, lampiran file, activity log, foto bukti, dan persetujuan partner.
4. **Komitmen** — tindakan pertanggungjawaban, tiga janji komitmen, dan tanda tangan nama.
5. **Cara Main** — aturan siklus, paket, EV Coin, penukaran hari Minggu, dan etika partnership.
6. **Paket** — pilih Free, Junior, atau Senior; pembayaran diverifikasi sebelum fitur berbayar aktif.
7. **Mulai** — pilih hari pertama minggu ke-1 dalam rentang satu minggu ke depan; tanggal mengunci siklus 12 minggu.

Siklus berstatus draf/pratinjau sebelum paket dan tanggal mulai ditetapkan; halaman aplikasi tetap dapat dijelajahi, tetapi pencatatan eksekusi dikunci di UI dan Server Action.

### 3. Eksekusi harian, offline, dan PWA
- Halaman **Hari ini** menampilkan taktik terjadwal per target, progres harian, catatan harian, dan modal harian berisi visi 12 minggu dengan tombol **OK**.
- Tombol **OK** mengisi kotak hijau gaya GitHub commit dengan level warna menurut waktu menekan (02.00–09.00, 09.00–12.00, 12.00–02.00).
- Dukungan PWA: manifest, service worker, cache halaman, antrean perubahan offline di IndexedDB, indikator sinkronisasi, dan halaman `/offline`.
- Catatan dan centang taktik tetap dapat dikerjakan saat offline lalu disinkronkan ketika koneksi kembali.

### 4. Skor, refleksi, dan siklus
- Skor eksekusi mingguan = taktik selesai ÷ taktik terjadwal × 100, dengan ambang target buku 85% (hijau ≥ 85%, kuning 70–84%, merah < 70%).
- Grafik skor 12 minggu dengan alternatif tabel untuk pembaca layar.
- Refleksi mingguan format PPM (niat minggu depan, teknik yang sukses, penyemangat) dengan draf otomatis di `localStorage`.
- Tautan laporan baca-saja untuk partner (`/laporan/[token]`) berisi skor dan refleksi, dapat dicabut, dan tidak memuat visi atau jawaban kepemilikan.
- **Laporan akhir siklus** di `/siklus` (minggu ke-13): rata-rata skor, minggu terbaik, streak, capaian indikator, arsip refleksi, arsipkan siklus, dan mulai siklus baru.
- **Impor progres** di `/impor` untuk memindahkan siklus yang sudah berjalan dari luar aplikasi sebelum siklus aktif.
- **Cetak** lembar A4 di `/cetak` dan unduh kalender `.ics` di `/kalender`.

### 5. Paket layanan dan EV Coin
| Paket | Harga | Accumulated coin | Fitur utama |
| --- | --- | --- | --- |
| Free | Rp0 | 0 | Visi, target, taktik, checklist harian, skor, tampilan dasar (1 pengaturan) |
| Junior | Rp90.000 | 90.000 EV Coin | Semua Free + partnership, mentoring dasar admin, 3 pengaturan tampilan |
| Senior | Rp180.000 | 180.000 EV Coin | Semua Junior + 6 pengaturan tampilan, pengingat cerdas harian, skor & rekomendasi cerdas |

- Pembayaran paket adalah **biaya layanan platform**, bukan taruhan, perjudian, atau permainan keberuntungan.
- Pembayaran diproses melalui **Midtrans Snap**; bila Midtrans belum dikonfigurasi atau gagal, tersedia fallback **QRIS statis** dengan unggah bukti screenshot yang diverifikasi admin di Admin → Keuangan.
- Paket aktif otomatis setelah pembayaran terverifikasi (webhook/status Midtrans atau persetujuan bukti QRIS).
- **EV Coin** adalah poin layanan yang bertambah saat taktik selesai pada siklus aktif. Base coin satu kemunculan taktik dihitung dari sisa accumulated coin dibagi sisa kemunculan terjadwal; total earned tidak pernah melebihi accumulated coin.
- Penukaran EV Coin menjadi rupiah (kurs 1 EV Coin = Rp1) hanya dapat diminta hari **Minggu 08.00–24.00 waktu pengguna**, diproses admin satu per satu melalui Midtrans, dengan buku besar (`ev_coin_ledger`) dan catatan audit.
- Detail aturan ada di [`KETENTUAN_LAYANAN.md`](./KETENTUAN_LAYANAN.md).

### 6. Partner, PPM, dan persetujuan
- Koneksi partner melalui email (paket Junior/Senior): permintaan, terima/tolak, obrolan realtime, pengingat, dan streak harian bersama.
- Berbagi skor harian timbal balik bersifat **statistik saja** (tanggal, jumlah terjadwal, selesai, persentase) dan hanya terlihat bila kedua pihak mengaktifkan berbagi; judul target/taktik, catatan, visi, dan refleksi tidak pernah dibagikan.
- Grup PPM, jadwal pertemuan mingguan, kehadiran (`hadir`, `izin`, `tidak_hadir`), tautan pertemuan opsional, dan pengingat antaranggota.
- Halaman **Persetujuan** (`/persetujuan`) untuk memverifikasi taktik bermetode persetujuan dari partner.

### 7. Notifikasi dan personalisasi
- Pusat notifikasi di `/notifikasi` untuk pesan partner, pengingat, streak, paket, dan EV Coin.
- Notifikasi push web/PWA/Android/iOS/desktop melalui **Firebase Cloud Messaging** (opsional, memerlukan izin pengguna).
- Tema warna, mode terang/gelap/sistem, ornamen datar, avatar karakter, foto profil, dan kutipan harian di `/pengaturan/tampilan`; batas kustomisasi mengikuti paket.

### 8. Tiket bantuan dan admin
- Pengguna membuat tiket bantuan di `/tiket` dengan prioritas, balasan thread, dan lampiran opsional (maksimal 5 MB) di bucket privat `ticket-attachments`.
- Admin mengelola ringkasan agregat, metadata pengguna, keuangan (paket, EV Coin, antrean penukaran, verifikasi QRIS), tiket bantuan, dan audit log di `/admin`.
- Admin **tidak dapat membaca isi rencana pengguna** (visi, target, taktik, catatan, refleksi). Admin hanya melihat metadata, data pembayaran, tiket yang dikirim pengguna, dan agregat statistik. Setiap tindakan admin wajib beralasan dan tercatat di `admin_audit_logs`.

## Arsitektur dan teknologi

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components), React 19, TypeScript strict |
| UI | Tailwind CSS v4, shadcn/ui (Radix), lucide-react, Sonner |
| Validasi | Zod di Server Action |
| Auth & database | Supabase Auth, PostgreSQL, Row Level Security, Realtime, Storage |
| Enkripsi | AES-256-GCM tingkat kolom dengan `node:crypto` (`src/lib/crypto.ts`) |
| Pembayaran | Midtrans Snap + fallback QRIS statis |
| Push | Firebase Cloud Messaging (web & server) |
| Hosting | Vercel + Vercel Analytics |
| Offline | Service worker, Cache API, IndexedDB |
| Penjadwalan | Route cron `/api/cron/daily` dan `/api/cron/push` dipanggil GitHub Actions |

Pembacaan data menggunakan React Server Components; penulisan melalui Server Actions dan fungsi SQL `security definer`. Handler internal utama: `/auth/callback`, `/profil/ekspor`, `/api/midtrans/webhook`, `/api/cron/daily`, dan `/api/cron/push`.

## Keamanan dan privasi

- RLS aktif di seluruh tabel; kebijakan memakai `auth.uid()` dan kepemilikan/keanggotaan.
- Kolom konten sensitif (visi, target, taktik, catatan, refleksi, pesan partner, tiket, data PPM, dll.) dienkripsi AES-256-GCM di server **sebelum** ditulis ke database; kunci (`DATA_ENCRYPTION_KEY`) hanya ada di environment server, tidak di Supabase.
- Rotasi kunci didukung lewat `DATA_ENCRYPTION_KEY_PREVIOUS`.
- Admin membaca agregat lewat RPC `admin_*`; tidak ada kebijakan RLS yang memberi admin akses ke tabel konten.
- Bucket penyimpanan: `avatars` publik (foto profil), sedangkan `ticket-attachments`, `tactic-files`, dan `payment-proofs` privat.
- Pengguna dapat mengunduh seluruh datanya dalam JSON terdekripsi di `/profil/ekspor` dan menghapus akun beserta datanya di `/profil`.
- Detail lengkap ada di [`KEBIJAKAN_PRIVASI.md`](./KEBIJAKAN_PRIVASI.md).

## Struktur repositori (ringkas)

```text
src/
  app/
    page.tsx                     landing publik
    (auth)/                      login, register, lupa password
    auth/                        callback email & reset password
    (app)/                       dashboard, hari-ini, rencana/*, skor, siklus,
                                 partner, persetujuan, dompet, paket, tiket,
                                 notifikasi, impor, cetak, kalender, profil,
                                 pengaturan/tampilan, admin/*
    api/midtrans/webhook/        webhook pembayaran paket
    api/cron/                    rekonsiliasi EV Coin, pengingat, antrean push
    laporan/[token]/             laporan baca-saja untuk partner
  components/                    komponen UI, PWA, notifikasi, paket, peta visi
  lib/                           logika murni & akses data: schedule, progress,
                                 packages, wallet, completion, crypto, midtrans,
                                 firebase, partner, vision-map, tickets, dll.
  proxy.ts                       proteksi route & peran admin
public/sw.js                     service worker offline & notifikasi
supabase/migrations/             skema, RLS, RPC, trigger, realtime, storage, cron
```

## Menjalankan dan menguji

Ringkasan perintah (detail di [`README.md`](./README.md)):

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | Pemeriksaan tipe |
| `npm test` | Tes unit logika jadwal, skor, paket, commitment, dll. |
| `npm run test:e2e` | Tes E2E Playwright (termasuk axe) |

Langkah awal: buat project Supabase, jalankan seluruh migrasi di `supabase/migrations/` berurutan, atur URL Auth, salin `.env.example` ke `.env.local`, isi variabel Supabase, `DATA_ENCRYPTION_KEY`, Midtrans, QRIS, Firebase, dan `CRON_SECRET`. Untuk menjadikan akun admin, set `raw_app_meta_data.role = "admin"` di `auth.users` lalu login ulang.

## Status dan catatan

- Implementasi mencakup fitur inti 12 Week Year, peta visi, eksekusi harian, skor & refleksi PPM, laporan siklus, paket & EV Coin, partner & PPM, notifikasi push, offline/PWA, cetak, impor progres, tiket bantuan, dan panel admin.
- PRD masih memuat deskripsi fase lama tentang **model taruhan uang** (F15–F20). Implementasi aktif telah menggantinya dengan **paket layanan dan EV Coin**; tabel keuangan taruhan lama dihapus oleh migrasi `20261226000000_base_coin_occurrence_and_cleanup_legacy_finance.sql`.
- Migrasi terbaru perlu diterapkan di Supabase sebelum fitur terkait dipakai. Beberapa fitur bergantung pada konfigurasi layanan eksternal (Midtrans, QRIS, Firebase, cron).
- Dokumen legal di repositori ini adalah dokumen operasional dan sebaiknya ditinjau penasihat hukum sebelum rilis komersial skala luas.

## Dokumen terkait

- [`README.md`](./README.md) — cara menjalankan, deploy, dan skrip.
- [`PRD.md`](./PRD.md) — spesifikasi produk dan kebutuhan fungsional.
- [`SYARAT_DAN_KETENTUAN.md`](./SYARAT_DAN_KETENTUAN.md) — syarat dan ketentuan umum penggunaan layanan.
- [`KETENTUAN_LAYANAN.md`](./KETENTUAN_LAYANAN.md) — ketentuan paket, pembayaran, dan EV Coin.
- [`KEBIJAKAN_PRIVASI.md`](./KEBIJAKAN_PRIVASI.md) — kebijakan privasi dan perlindungan data pribadi.
