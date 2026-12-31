# Eduvive — Gambaran Proyek

> **Persingkat target tahunanmu menjadi 12 minggu saja.**

Terakhir diperbarui: **30 Desember 2026**

Eduvive (Eduvive Janabadra) adalah aplikasi web progressive web app (PWA) berbahasa Indonesia untuk merencanakan dan mengeksekusi target dengan metode *The 12 Week Year*. Layanan dikelola **DigiKarta**, beralamat di Cibukan, Sumberadi, Mlati, Sleman, DIY, email **halo@digikarta.id**.

## Ringkasan

- **Pengguna:** pelajar, mahasiswa, dan pengguna umum di Indonesia.
- **Manfaat:** menggantikan spreadsheet terpisah untuk target, taktik, skor, refleksi, dan laporan mingguan.
- **Model layanan:** paket Free, Junior, dan Senior; pembayaran satu kali; EV Coin. Pembayaran paket adalah biaya layanan, bukan taruhan atau perjudian.

## Fitur utama

- **Akun:** email dan kata sandi minimal 8 karakter, verifikasi email, sesi aman, profil, zona waktu WIB/WITA/WIT, ekspor JSON, dan hapus akun.
- **Perencanaan 12 minggu:** onboarding 7 langkah, peta visi lima horizon, sembilan pertanyaan kepemilikan, target, taktik (harian, hari tertentu, bertenggat, atau periode minggu), tujuh metode penyelesaian, komitmen, dan tanda tangan.
- **Eksekusi:** halaman Hari ini, catatan, kotak hijau OK, mode offline/PWA dengan sinkronisasi, skor mingguan (hijau ≥ 85%, kuning 70–84%, merah < 70%), refleksi PPM, laporan akhir siklus, impor progres, cetak, kalender `.ics`, dan laporan baca-saja untuk partner.
- **Kolaborasi:** partner, obrolan realtime, pengingat, streak, grup PPM, kehadiran, dan persetujuan taktik untuk paket Junior/Senior. Berbagi skor harian bersifat statistik dan hanya terlihat bila kedua pihak mengaktifkan berbagi; ambang skor berfungsi sebagai pengingat, bukan penyembunyi skor.
- **Notifikasi dan tampilan:** pusat notifikasi, push FCM opsional, tema warna, mode terang/gelap/sistem, ornamen, avatar, kutipan harian, dan foto profil sesuai batas paket.
- **Dukungan dan admin:** Tiket Bantuan `/tiket`, panel admin untuk verifikasi pembayaran, EV Coin, penukaran, tiket, dan audit. Admin tidak membaca isi rencana pengguna.

## Paket dan EV Coin

| Paket | Harga | Accumulated coin | Fitur utama |
| --- | --- | --- | --- |
| Free | Rp0 | 0 | Fitur inti 12 minggu, 1 pengaturan tampilan |
| Junior | Rp90.000 | 90.000 | Partnership, mentoring dasar, 3 pengaturan tampilan |
| Senior | Rp180.000 | 180.000 | Semua fitur Junior, 6 pengaturan tampilan, pengingat cerdas harian, skor dan rekomendasi AI |

- Pembayaran melalui **Midtrans Snap**, dengan cadangan **QRIS statis** yang buktinya diverifikasi admin.
- **EV Coin** adalah poin layanan atas taktik selesai; total per siklus aktif tidak melebihi accumulated coin paket.
- Penukaran EV Coin menjadi rupiah (1 EV Coin = Rp1) hanya diajukan hari Minggu pukul 08.00–24.00 waktu pengguna, lalu diproses admin.

## Teknologi dan keamanan

- **Stack:** Next.js 16, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, Supabase (Auth, PostgreSQL/RLS, Realtime, Storage), Vercel, Midtrans, Firebase Cloud Messaging, dan GitHub Actions untuk cron.
- **Keamanan:** RLS aktif; kolom teks sensitif `[enc]` dienkripsi AES-256-GCM di server; bucket tiket, bukti pembayaran, dan file taktik bersifat privat; admin hanya mengakses metadata, data pembayaran, tiket, dan statistik agregat melalui RPC `admin_*`; tindakan admin dicatat di log audit.
- **Data pengguna:** ekspor data terdekripsi di `/profil/ekspor` dan hapus akun mandiri di `/profil`.

## Status dan dokumen terkait

Implementasi aktif memakai model **paket layanan + EV Coin**. `PRD.md` masih memuat deskripsi fase lama tentang model taruhan; tabel keuangan lama telah dihapus oleh migrasi `20261226000000_base_coin_occurrence_and_cleanup_legacy_finance.sql`.

- [`README.md`](./README.md) — cara menjalankan, mengatur, dan menguji proyek.
- [`PRD.md`](./PRD.md) — spesifikasi produk historis dan kebutuhan fungsional.
