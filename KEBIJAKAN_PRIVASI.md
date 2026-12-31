# Kebijakan Privasi

**Eduvive — Perlindungan Data Pribadi Pengguna**

Terakhir diperbarui: **30 Desember 2026**

## 1. Pengelola dan Ruang Lingkup

**DigiKarta** adalah pengendali data pribadi untuk Layanan Eduvive. Kebijakan ini berlaku untuk situs/aplikasi, fitur partner/PPM, Dompet EV Coin, Tiket, ekspor data, dan laporan `/laporan/[token]`. Kebijakan ini tidak berlaku untuk layanan pihak ketiga (Supabase, Midtrans, Vercel, Firebase, atau tautan eksternal) yang memiliki kebijakan sendiri. Dengan memakai Layanan, Anda memahami pemrosesan ini; jika tidak setuju, jangan gunakan Layanan.

## 2. Data yang Dikumpulkan

| Kategori | Data |
| --- | --- |
| **Akun dan identitas** | Nama, email, status verifikasi, kata sandi ter-hash di Supabase Auth (Eduvive tidak dapat membacanya), zona waktu, foto profil dan URL publiknya di bucket `avatars`, preferensi tampilan, peran, status akun/paket/siklus |
| **Perencanaan dan eksekusi** | Teks bebas bertanda `[enc]` (terenkripsi): visi, node/relasi peta visi, jawaban pertanyaan kepemilikan, target, alasan/perubahan yang diharapkan, judul/pertanyaan bukti/subtask taktik, catatan eksekusi/bukti/persetujuan, refleksi PPM, tindakan akuntabilitas, nama/email partner, nama komitmen, tautan/catatan pertemuan. Metadata terstruktur (jadwal, periode minggu, status, jumlah, tanggal/waktu), activity log, keputusan persetujuan, file privat `tactic-files`, serta token dan status tautan laporan |
| **Paket, pembayaran, EV Coin** | Paket aktif, accumulated coin, riwayat perubahan paket; nomor pesanan, paket, nominal, status, metode, waktu, dan referensi transaksi; bukti QRIS privat `payment-proofs`; saldo, buku besar, jenis/jumlah mutasi, deskripsi, referensi, koreksi Admin; penukaran (jumlah, status, waktu, alasan penolakan, referensi) dan tujuan tersamar (12 karakter pertama + `...` + 4 karakter alfanumerik terakhir) |
| **Partner, PPM, kolaborasi** | Email undangan, status koneksi; pengaturan berbagi skor dan ambang pengingat; statistik skor harian timbal balik (tanggal, jumlah terjadwal/selesai, persentase); pesan dan pengingat terenkripsi, status baca/konfirmasi; streak; nama/deskripsi grup PPM terenkripsi, anggota, jadwal, tautan/catatan pertemuan terenkripsi, kehadiran; data dan keputusan persetujuan taktik |
| **Dukungan dan notifikasi** | Subjek/isi Tiket terenkripsi, prioritas, status, waktu, lampiran privat `ticket-attachments`, metadata terkait; notifikasi dalam aplikasi; token push, platform, user agent, antrean push; email layanan |
| **Teknis dan lokal** | Cookie sesi HTTP-only, alamat IP, peramban, perangkat, waktu akses, log kesalahan; analitik agregat Vercel; draf refleksi (`localStorage`), antrean offline (`IndexedDB`), cache/service worker, preferensi tema (cookie) |

**Wajib:** nama, email, dan kata sandi untuk membuat Akun; data pembayaran, tujuan penukaran, data partner, atau bukti QRIS untuk fitur terkait. **Opsional:** foto profil, lampiran, notifikasi push, berbagi skor, tautan laporan, dan data yang tidak ditandai wajib.

## 3. Sumber Data

Data diperoleh dari Anda (pendaftaran, formulir, konten, tiket, preferensi); Pengguna lain (undangan, pesan, pengingat, PPM, persetujuan); sistem/perangkat (log, cookie, data offline, token push); penyedia (Midtrans, Supabase, Vercel, Firebase); dan Admin (verifikasi QRIS, penukaran, koreksi, tanggapan tiket).

## 4. Tujuan dan Dasar Pemrosesan

| Tujuan | Dasar pemrosesan |
| --- | --- |
| Akun dan autentikasi | Pelaksanaan perjanjian dan/atau persetujuan |
| Fitur perencanaan, eksekusi, skor, refleksi, laporan, ekspor | Pelaksanaan perjanjian |
| Paket, pembayaran, QRIS, EV Coin, penukaran | Pelaksanaan perjanjian, kewajiban hukum, kepentingan sah mencegah penipuan |
| Partner, PPM, streak, persetujuan, berbagi laporan | Persetujuan/permintaan Anda dan pelaksanaan perjanjian |
| Notifikasi dalam aplikasi dan push | Persetujuan (push) dan/atau kepentingan sah untuk pemberitahuan layanan |
| Tiket dan dukungan | Permintaan Anda dan pelaksanaan perjanjian |
| Keamanan, pencegahan penyalahgunaan, audit | Kepentingan sah dan/atau kewajiban hukum |
| Analitik agregat dan peningkatan Layanan | Kepentingan sah dan/atau persetujuan bila diwajibkan |
| Kewajiban hukum, permintaan otoritas, sengketa | Kewajiban hukum dan/atau kepentingan sah |

Kami **tidak menjual** data pribadi dan tidak memakai data rencana/catatan untuk iklan bertarget pihak ketiga.

## 5. Keamanan dan Akses

- Kolom `[enc]` dienkripsi di server dengan **AES-256-GCM** sebelum ditulis dan didekripsi setelah dibaca (format `v1.<iv>.<tag>.<ciphertext>`). Kunci `DATA_ENCRYPTION_KEY` hanya di lingkungan server, tidak di basis data; rotasi memakai `DATA_ENCRYPTION_KEY_PREVIOUS`. Ini **bukan enkripsi ujung-ke-ujung**; server dapat mendekripsi untuk menjalankan fitur dan ekspor.
- **RLS** aktif untuk membatasi akses ke data milik sendiri atau yang dibagikan sah. Sesi memakai cookie HTTP-only dan HTTPS di produksi.
- Kunci service role hanya dipakai server untuk webhook/penyelesaian pembayaran, cron rekonsiliasi/pengingat/push, Auth Admin API untuk hapus Akun dan tindakan administratif, serta laporan berbasis token.
- **Admin tidak membaca isi rencana** (visi, target, taktik, catatan, refleksi, file taktik). Admin hanya mengakses metadata akun, pembayaran/QRIS, EV Coin/penukaran, Tiket beserta lampiran, statistik agregat, dan log audit. Tindakan administratif wajib beralasan dan dicatat di log audit *append-only*.
- Bucket `avatars` bersifat publik melalui URL; `ticket-attachments`, `payment-proofs`, dan `tactic-files` privat dengan akses pemilik/Admin dan tautan bertanda tangan sementara.
- Tidak ada sistem yang bebas risiko. Jaga kata sandi, email, dan perangkat; laporkan akses tidak sah melalui Tiket. Pelanggaran keamanan data ditangani dan diberitahukan sesuai hukum.

## 6. Pembagian Data

| Pihak | Data dan tujuan |
| --- | --- |
| **Supabase** | Akun, konten, file, sesi — autentikasi, basis data, penyimpanan, realtime |
| **Vercel** | Log, data teknis, penggunaan agregat — hosting, keamanan, analitik |
| **Midtrans** | Data transaksi/pembayaran/penukaran — proses pembayaran; Eduvive tidak menyimpan data kartu |
| **Firebase Cloud Messaging (Google)** | Token, metadata perangkat, konten notifikasi — push jika diaktifkan |
| **Partner/anggota PPM** | Profil, statistik skor bila kedua pihak berbagi, pesan, pengingat, data PPM, kehadiran — kolaborasi atas permintaan Anda |
| **Penerima tautan laporan** | Nama tampilan, tanggal mulai siklus, skor mingguan, refleksi; tanpa visi/jawaban kepemilikan — berbagi laporan |
| **Admin Eduvive** | Metadata, transaksi, QRIS, EV Coin/penukaran, Tiket, audit — dukungan, verifikasi, moderasi, keamanan |
| **Penasihat/auditor** | Data relevan terbatas dengan kewajiban kerahasiaan — kepatuhan, audit, konsultasi |
| **Otoritas** | Data yang diminta berdasarkan hukum/perintah sah — kewajiban hukum, perlindungan hak, pencegahan penipuan |

Pengalihan data karena merger, akuisisi, restrukturisasi, atau penjualan aset tetap tunduk pada Kebijakan ini dan hukum. Penyedia dapat memproses data di luar Indonesia sesuai konfigurasi layanan; Eduvive memenuhi persyaratan transfer lintas negara UU PDP.

## 7. Retensi dan Penghapusan

1. Data disimpan selama Akun aktif dan diperlukan untuk Layanan.
2. Menghapus Akun melalui Profil (ketik `HAPUS`) menghapus Akun dan data terkait secara permanen melalui *cascade* serta menghapus foto profil.
3. Salinan cadangan, log, atau objek penyimpanan yang belum terbersihkan dapat bertahan terbatas sampai tertimpa/dihapus/prosedur operasional; tidak dipakai untuk tujuan lain dan tetap dilindungi.
4. Data tertentu dapat disimpan lebih lama untuk kewajiban pajak/akuntansi/hukum atau sengketa. Log audit *append-only* dapat bertahan setelah Akun dihapus tanpa isi rencana.
5. Tautan laporan dapat diakses sampai dicabut, siklus/Akun dihapus, atau tidak berlaku.
6. Data lokal bertahan sampai data situs/aplikasi dihapus; menghapus data situs dapat menghilangkan perubahan offline yang belum tersinkron.
7. Token push disimpan selama push aktif atau sampai token tidak valid, dan dihapus bersama Akun.

## 8. Hak Anda

Sesuai UU PDP, Anda berhak: mendapat informasi; mengakses dan memperoleh salinan data (unduh JSON terdekripsi di `/profil/ekspor`, simpan dengan aman); memperbaiki data (profil atau edit rencana, atau Tiket untuk data terkunci); menghapus Akun; menarik persetujuan (nonaktifkan push, hentikan berbagi skor, cabut tautan laporan, tidak mengisi data opsional) tanpa memengaruhi pemrosesan sebelumnya; membatasi/mengajukan keberatan melalui kontak resmi (dapat membatasi fitur); dan mengadu ke otoritas perlindungan data Indonesia. Kami dapat meminta verifikasi identitas, menanggapi sesuai tenggat hukum, dan membatasi permintaan yang memengaruhi hak orang lain.

## 9. Cookie, Penyimpanan Lokal, dan Fitur Cerdas

- Cookie esensial untuk sesi/keamanan dan preferensi tema/mode/ornamen; `localStorage`/`IndexedDB`/cache untuk draf, antrean offline, dan PWA; token push dengan izin yang dapat dicabut.
- **Vercel Web Analytics** hanya untuk statistik agregat; tidak ada pelacak iklan pihak ketiga. Halaman Midtrans dapat memakai cookie sendiri sesuai kebijakan Midtrans.
- Skor mingguan, base coin/EV Coin, streak, pengingat, serta skor/rekomendasi cerdas Senior dihitung otomatis dari data aktivitas. Keputusan berdampak hukum/signifikan (verifikasi QRIS, penukaran, koreksi EV Coin) ditinjau Admin dengan alasan dan audit. Fitur cerdas bukan penilaian kredit atau nasihat profesional; pertanyaan dapat diajukan melalui Tiket.

## 10. Perubahan dan Kontak

Kebijakan dapat diperbarui sewaktu-waktu. Perubahan material diberitahukan melalui aplikasi/situs/email sebelum atau saat berlaku dan tanggal diperbarui. Penggunaan berkelanjutan berarti memahami versi terbaru; jika tidak setuju, berhenti dan hapus Akun.

- **Tiket Bantuan:** `/tiket`
- **Email:** halo@digikarta.id
- **Pengelola:** DigiKarta. Cibukan, Sumberadi, Mlati, Sleman, DIY

Kami dapat meminta verifikasi identitas yang wajar. Jangan pernah mengirim kata sandi, kode verifikasi, atau OTP.

**Dokumen terkait:** [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) · [Ketentuan Layanan](./KETENTUAN_LAYANAN.md)
