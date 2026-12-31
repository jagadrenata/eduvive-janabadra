# Kebijakan Privasi

**Eduvive — Perlindungan Data Pribadi Pengguna**

Terakhir diperbarui: **30 Desember 2026**

> **Catatan pengelola — wajib dilengkapi sebelum publikasi.** Kebijakan ini disusun berdasarkan implementasi Eduvive di repositori ini dan bukan merupakan nasihat hukum. Sebelum dipublikasikan sebagai dokumen resmi, lengkapi identitas pengelola dan lakukan peninjauan oleh penasihat hukum.
>
> | Informasi pengelola | Keterangan |
> | --- | --- |
> | Pengendali data/pengelola | `[wajib diisi sebelum publikasi]` |
> | Alamat domisili | `[wajib diisi sebelum publikasi]` |
> | Email resmi untuk permintaan data pribadi | `[wajib diisi sebelum publikasi]` |
> | Kontak operasional saat ini | Fitur **Tiket Bantuan** di dalam aplikasi (`/tiket`) |

Kebijakan Privasi ini menjelaskan bagaimana Eduvive mengumpulkan, menggunakan, menyimpan, melindungi, membagikan, dan menghapus data pribadi Anda ketika Anda menggunakan Layanan. Kebijakan ini merupakan bagian tidak terpisahkan dari [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) dan [Ketentuan Layanan](./KETENTUAN_LAYANAN.md).

Kebijakan ini disusun dengan memperhatikan Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi ("UU PDP") serta peraturan perundang-undangan lain yang berlaku.

## 1. Pengelola dan Ruang Lingkup

1. **Pengelola** (sebagaimana dicantumkan pada tabel Informasi Pengelola di atas) bertindak sebagai pengendali data pribadi atas data yang diproses melalui Layanan, kecuali dinyatakan lain.
2. Kebijakan ini berlaku untuk situs dan aplikasi web/PWA Eduvive, termasuk halaman publik, halaman akun, fitur partner dan PPM, Dompet EV Coin, Tiket Bantuan, ekspor data, serta laporan baca-saja melalui tautan `/laporan/[token]`.
3. Kebijakan ini tidak berlaku untuk layanan pihak ketiga yang memiliki kebijakan privasi sendiri, termasuk halaman pembayaran Midtrans, layanan email/autentikasi Supabase, layanan hosting Vercel, Firebase Cloud Messaging, atau tautan eksternal yang Anda buka dari Layanan.
4. Dengan menggunakan Layanan, Anda memahami pemrosesan data pribadi sebagaimana dijelaskan dalam Kebijakan ini. Jika Anda tidak setuju, jangan gunakan Layanan.

## 2. Data Pribadi yang Kami Kumpulkan

Kami mengumpulkan data yang diperlukan untuk menyediakan, mengamankan, dan mengembangkan Layanan. Sebagian data bersifat wajib untuk membuat Akun atau menggunakan fitur tertentu; sebagian lain bersifat opsional.

### 2.1 Data Identitas dan Akun

- **Nama lengkap/tampilan**, **alamat email**, dan **status verifikasi email**.
- **Kata sandi** yang dikelola oleh Supabase Auth dalam bentuk yang di-hash; Eduvive tidak dapat membaca kata sandi mentah Anda.
- **Zona waktu** yang dipilih (WIB/Jakarta, WITA/Makassar, atau WIT/Jayapura).
- **Foto profil** (opsional) dan URL publiknya di penyimpanan `avatars`.
- **Preferensi tampilan**: tema warna, mode terang/gelap/sistem, ornamen, karakter avatar, kutipan harian, dan status foto profil.
- **Peran akun** (pengguna atau admin) yang disimpan pada metadata autentikasi.
- **Status akun dan siklus** yang diperlukan untuk administrasi, seperti tanggal daftar, status paket, dan status siklus.

### 2.2 Konten Perencanaan dan Eksekusi

Kolom teks bebas yang ditandai `[enc]` dalam skema basis data disimpan dalam bentuk terenkripsi sebagaimana dijelaskan di Bagian 5. Metadata terstruktur seperti jadwal, tanggal, status, angka, dan token dapat disimpan tanpa enkripsi. Data perencanaan dan eksekusi meliputi:

- Visi jangka panjang dan visi 12 minggu, teks node peta visi, label relasi, serta jawaban atas sembilan pertanyaan kepemilikan (terenkripsi).
- Target, alasan pentingnya target, dan perubahan yang diharapkan (terenkripsi), serta indikator dan riwayat metrik.
- Taktik: judul, pertanyaan bukti, dan judul subtask/checklist (terenkripsi); jadwal, periode minggu, metode penyelesaian, status, jumlah, tanggal, dan waktu.
- Catatan eksekusi harian, catatan harian, catatan pada bukti, dan catatan persetujuan taktik (terenkripsi), serta status penyelesaian dan waktu.
- Lampiran file atau foto bukti yang diunggah untuk taktik (nama file dan jawaban pertanyaan bukti terenkripsi; file disimpan di penyimpanan privat `tactic-files`).
- Activity log dan keputusan persetujuan partner.
- Refleksi mingguan format PPM (niat, teknik yang berhasil, dan penyemangat), tindakan akuntabilitas, nama dan email partner yang Anda tulis pada siklus, nama komitmen, serta tautan dan catatan pertemuan (terenkripsi); riwayat kunjungan visi, check-in/kotak hijau, jadwal pertemuan, dan status komitmen.
- Tautan laporan baca-saja yang Anda buat untuk Partner (token dan status pencabutan).

### 2.3 Data Paket, Pembayaran, dan EV Coin

- Paket aktif, accumulated coin, dan riwayat perubahan paket.
- Data transaksi paket: nomor pesanan, paket, nominal, status pembayaran, metode pembayaran (Midtrans atau QRIS statis), waktu transaksi, dan referensi eksternal yang diperlukan.
- Bukti pembayaran QRIS statis berupa gambar yang Anda unggah (disimpan di penyimpanan privat `payment-proofs`).
- Data Dompet EV Coin: saldo, mutasi buku besar, jumlah dan jenis mutasi, deskripsi, referensi taktik/siklus, serta riwayat koreksi Admin (termasuk kompensasi atau bonus yang dicatat sebagai koreksi).
- Data permintaan penukaran EV Coin: jumlah, status, waktu pengajuan/pemrosesan, alasan penolakan, referensi transaksi, serta **tujuan penukaran yang disimpan dalam bentuk tersamar** (12 karakter pertama, diikuti `...`, dan 4 karakter alfanumerik terakhir).

### 2.4 Data Partner, PPM, dan Kolaborasi

- Alamat email yang Anda masukkan untuk mengundang Partner, atau alamat email Anda yang digunakan Pengguna lain untuk mengundang Anda; status permintaan koneksi; dan status hubungan partner. Partner yang terhubung atau yang menerima permintaan koneksi dapat melihat nama tampilan dan foto profil Anda, tetapi tidak melihat alamat email Anda melalui halaman partner.
- Pengaturan berbagi skor harian dan ambang batas pengingat skor harian.
- Statistik skor harian yang dibagikan secara timbal balik (tanggal, jumlah taktik terjadwal, jumlah selesai, dan persentase).
- Pesan obrolan partner dan pengingat partner (disimpan terenkripsi), status baca, dan status konfirmasi pengingat.
- Streak harian bersama partner.
- Data grup PPM: nama dan deskripsi grup (terenkripsi), daftar anggota, jadwal pertemuan (hari, jam, durasi, zona waktu), tautan pertemuan dan catatan (terenkripsi), serta kehadiran (`hadir`, `izin`, `tidak_hadir`).
- Data taktik yang memerlukan persetujuan partner, termasuk catatan dan keputusan persetujuan.

### 2.5 Data Komunikasi, Dukungan, dan Notifikasi

- Tiket Bantuan: subjek dan isi percakapan (terenkripsi), prioritas, status, waktu, lampiran opsional di penyimpanan privat `ticket-attachments`, serta metadata terkait seperti jenis dan ID target/taktik/progres apabila tiket merupakan permintaan perubahan rencana atau progres.
- Notifikasi dalam aplikasi: jenis, judul, isi, tautan, status baca, dan waktu.
- Token notifikasi push, platform perangkat (web/android/ios/desktop), user agent, dan data antrean pengiriman push jika Anda mengaktifkan notifikasi push.
- Komunikasi layanan seperti email verifikasi, email reset kata sandi, atau pemberitahuan penting terkait Akun dan transaksi.

### 2.6 Data Teknis, Perangkat, dan Analitik

- Data sesi dan autentikasi yang diperlukan untuk menjaga Anda tetap masuk, termasuk cookie sesi HTTP-only.
- Data teknis yang tercatat secara otomatis oleh server/penyedia hosting, seperti alamat IP, jenis peramban, perangkat, waktu akses, dan log kesalahan, untuk keamanan dan pemecahan masalah.
- Data penggunaan agregat melalui Vercel Web Analytics untuk memahami kinerja dan penggunaan halaman.
- Data yang tersimpan secara lokal di perangkat Anda, meliputi draf refleksi mingguan (`localStorage`), antrean perubahan offline dan data sinkronisasi (`IndexedDB`), cache halaman/service worker, serta preferensi tema/mode/ornamen (cookie).

### 2.7 Data yang Wajib dan Opsional

- **Wajib untuk membuat Akun:** nama, email, dan kata sandi. Tanpa data ini, Anda tidak dapat membuat Akun.
- **Wajib untuk fitur tertentu:** data pembayaran untuk membeli paket, data tujuan untuk mengajukan penukaran, data partner untuk fitur partnership, serta bukti QRIS untuk metode QRIS statis.
- **Opsional:** foto profil, lampiran tiket, lampiran taktik, notifikasi push, berbagi skor partner, tautan laporan, dan data lain yang tidak ditandai wajib. Jika Anda tidak memberikannya, fitur terkait mungkin tidak dapat digunakan.

## 3. Sumber Data Pribadi

Kami memperoleh data pribadi dari:

1. **Anda**, ketika mendaftar, mengisi formulir, menyusun rencana, mencatat eksekusi, mengunggah file, menghubungi Partner, membuat tiket, atau mengatur preferensi.
2. **Pengguna lain**, misalnya ketika Partner mengundang Anda, mengirim pesan/pengingat, menambahkan Anda ke grup PPM, atau memberi persetujuan taktik atas permintaan Anda.
3. **Sistem dan perangkat Anda**, secara otomatis ketika Anda menggunakan Layanan, termasuk log, cookie, data offline, dan token push.
4. **Penyedia pihak ketiga**, seperti Midtrans (status pembayaran), Supabase (layanan autentikasi dan basis data), Vercel (log hosting dan analitik), serta Firebase Cloud Messaging (status pengiriman push).
5. **Admin**, ketika memverifikasi pembayaran QRIS, memproses penukaran, memberi koreksi (termasuk kompensasi atau bonus), atau menanggapi tiket.

## 4. Tujuan dan Dasar Pemrosesan Data

Kami memproses data pribadi untuk tujuan berikut:

| Tujuan | Contoh data yang diproses | Dasar pemrosesan |
| --- | --- | --- |
| Membuat dan mengelola Akun serta autentikasi | Nama, email, kata sandi ter-hash, status verifikasi, sesi | Pelaksanaan perjanjian penggunaan Layanan dan/atau persetujuan |
| Menyediakan fitur perencanaan, eksekusi, skor, refleksi, laporan, dan ekspor data | Visi, target, taktik, log, bukti, refleksi, preferensi | Pelaksanaan perjanjian penggunaan Layanan |
| Memproses paket, pembayaran, verifikasi QRIS, dan EV Coin | Transaksi, bukti QRIS, dompet, mutasi, penukaran | Pelaksanaan perjanjian, kewajiban hukum, dan kepentingan sah untuk mencegah penipuan |
| Menyediakan fitur Partner, PPM, streak, persetujuan, dan berbagi laporan | Email partner, pesan, pengingat, statistik skor, kehadiran, tautan laporan | Persetujuan dan/atau permintaan Anda untuk menggunakan fitur, serta pelaksanaan perjanjian |
| Mengirim notifikasi dalam aplikasi dan push | Notifikasi, token push, platform, user agent | Persetujuan (untuk push melalui izin peramban/perangkat) dan/atau kepentingan sah untuk notifikasi layanan |
| Menangani Tiket Bantuan dan permintaan dukungan | Subjek, isi tiket, lampiran, metadata terkait | Permintaan Anda dan pelaksanaan perjanjian |
| Menjaga keamanan, mencegah penyalahgunaan, dan mencatat audit | Log, metadata akun, riwayat tindakan Admin, audit log | Kepentingan sah dan/atau kewajiban hukum |
| Menganalisis penggunaan dan meningkatkan Layanan | Data penggunaan agregat, log kinerja | Kepentingan sah untuk mengembangkan Layanan dengan tetap memperhatikan hak Anda, dan/atau persetujuan bila diwajibkan |
| Memenuhi kewajiban hukum, menanggapi permintaan otoritas, dan menyelesaikan sengketa | Data yang relevan dengan permintaan atau sengketa | Kewajiban hukum dan/atau kepentingan sah |

Kami **tidak menjual** data pribadi Anda dan tidak menggunakan data rencana atau catatan pribadi Anda untuk iklan bertarget pihak ketiga.

## 5. Enkripsi, Keamanan, dan Akses

### 5.1 Enkripsi Data

- Kolom konten sensitif yang ditandai `[enc]` dalam skema basis data dienkripsi di server menggunakan **AES-256-GCM** melalui `src/lib/crypto.ts` **sebelum** ditulis ke basis data dan didekripsi setelah dibaca untuk ditampilkan kepada Anda.
- Format ciphertext yang digunakan adalah `v1.<iv>.<tag>.<ciphertext>`.
- Kunci enkripsi (`DATA_ENCRYPTION_KEY`) hanya tersimpan di lingkungan server aplikasi, tidak di basis data Supabase. Rotasi kunci didukung melalui `DATA_ENCRYPTION_KEY_PREVIOUS`.
- Enkripsi ini bersifat **enkripsi tingkat kolom di server, bukan enkripsi ujung-ke-ujung (end-to-end)**. Server aplikasi dapat mendekripsi data untuk menampilkan, menghitung skor, memproses fitur, dan mengekspor data sesuai permintaan Anda.

### 5.2 Kontrol Akses

- **Row Level Security (RLS)** aktif pada tabel basis data. Kebijakan akses membatasi Pengguna untuk membaca dan mengubah data miliknya sendiri atau data yang secara sah dibagikan kepadanya (misalnya data Partner atau anggota PPM).
- Sesi login menggunakan cookie HTTP-only melalui integrasi `@supabase/ssr`. Kami menerapkan koneksi HTTPS pada lingkungan produksi.
- Akses istimewa dengan kunci service role hanya digunakan di server untuk keperluan terbatas: webhook dan penyelesaian pembayaran paket, cron rekonsiliasi EV Coin/pengingat/pengiriman push, Auth Admin API untuk penghapusan Akun dan tindakan administratif akun, serta penyajian laporan partner berdasarkan token.
- **Admin tidak dapat membaca isi rencana Pengguna** (visi, target, taktik, catatan, refleksi, dan file taktik) melalui halaman admin. Admin hanya mengakses:
  - metadata akun (misalnya nama, email, tanggal daftar, status paket, dan status siklus);
  - data pembayaran paket, bukti QRIS, serta data Dompet EV Coin dan antrean penukaran yang diperlukan untuk verifikasi dan pemrosesan;
  - Tiket Bantuan yang Anda kirim, termasuk subjek, isi percakapan, lampiran, dan metadata terkait untuk menangani permintaan Anda;
  - statistik agregat dan log audit tindakan admin.
- Setiap tindakan administratif yang memengaruhi akun, paket, EV Coin, atau penukaran wajib memiliki alasan dan dicatat dalam log audit yang bersifat *append-only* (hanya dapat ditambah dan dibaca).
- **Penyimpanan file:** foto profil berada di bucket `avatars` yang bersifat publik (dapat diakses siapa pun yang memiliki URL-nya); sedangkan lampiran tiket (`ticket-attachments`), bukti pembayaran QRIS (`payment-proofs`), dan file taktik (`tactic-files`) berada di bucket privat dengan akses terbatas kepada pemilik dan/atau Admin melalui tautan bertanda tangan sementara.

### 5.3 Keterbatasan Keamanan

Tidak ada sistem yang sepenuhnya bebas risiko. Anda juga berperan menjaga keamanan dengan memakai kata sandi yang kuat, tidak membagikannya, menjaga keamanan email dan perangkat, serta melaporkan dugaan akses tidak sah melalui Tiket Bantuan. Jika terjadi pelanggaran keamanan data pribadi, Eduvive akan menangani dan memberitahukannya sesuai ketentuan hukum yang berlaku.

## 6. Pembagian Data dengan Pihak Lain

Kami tidak menjual data pribadi. Kami dapat membagikan data kepada pihak-pihak berikut untuk tujuan yang dijelaskan dalam Kebijakan ini:

| Pihak | Peran dan data yang dapat diproses | Tujuan |
| --- | --- | --- |
| **Supabase** | Penyedia autentikasi, basis data PostgreSQL, penyimpanan objek, dan realtime; memproses data Akun, konten, file, dan sesi | Menyediakan infrastruktur backend, autentikasi, verifikasi/reset email, dan penyimpanan data |
| **Vercel** | Penyedia hosting aplikasi dan Vercel Web Analytics; memproses log server, data teknis, dan data penggunaan agregat | Menjalankan Layanan, menjaga keamanan, dan menganalisis kinerja |
| **Midtrans** | Penyedia pembayaran; memproses data transaksi dan data yang diperlukan untuk pembayaran/penukaran | Memproses pembayaran paket dan/atau penukaran EV Coin. Eduvive tidak menyimpan nomor kartu atau kredensial pembayaran sensitif |
| **Firebase Cloud Messaging (Google)** | Layanan pengiriman notifikasi push; memproses token perangkat, metadata perangkat, dan konten notifikasi | Mengirim notifikasi push jika Anda mengaktifkannya |
| **Partner dan anggota PPM** | Data yang Anda bagikan melalui fitur partner: nama tampilan dan foto profil, statistik skor harian (jika kedua pihak mengaktifkan berbagi), pesan, pengingat, data grup/pertemuan, dan kehadiran | Menjalankan fitur kolaborasi atas permintaan Anda |
| **Penerima tautan laporan** | Nama tampilan, tanggal mulai siklus, skor mingguan, dan refleksi yang tercantum dalam laporan baca-saja `/laporan/[token]`; visi dan jawaban kepemilikan tidak disertakan | Berbagi laporan kepada Partner atau pihak yang Anda beri tautan |
| **Admin Eduvive** | Metadata akun, data transaksi, bukti QRIS, data EV Coin/penukaran, tiket bantuan, dan log audit | Dukungan, verifikasi pembayaran, pemrosesan penukaran, moderasi, dan keamanan |
| **Penasihat profesional, auditor, atau penyedia layanan** | Data yang relevan dan terbatas, dengan kewajiban kerahasiaan | Kepatuhan hukum, audit, atau konsultasi profesional |
| **Otoritas yang berwenang** | Data yang diminta berdasarkan hukum atau perintah yang sah | Memenuhi kewajiban hukum, melindungi hak, keamanan, dan mencegah penipuan |

Kami juga dapat mengalihkan data dalam rangka penggabungan, akuisisi, restrukturisasi, atau penjualan aset, dengan tetap tunduk pada Kebijakan ini dan hukum yang berlaku. Pihak penerima wajib menjaga kerahasiaan dan keamanan data sesuai perannya.

## 7. Transfer Data ke Luar Indonesia

Penyedia infrastruktur kami (seperti Supabase, Vercel, Midtrans, dan Firebase) dapat memproses atau menyimpan data di luar wilayah Indonesia sesuai konfigurasi layanan mereka. Apabila terjadi transfer data pribadi ke luar Indonesia, Eduvive akan memenuhi persyaratan transfer lintas negara sesuai UU PDP dan peraturan pelaksanaannya, termasuk memastikan adanya dasar transfer dan perlindungan yang memadai.

## 8. Retensi dan Penghapusan Data

1. **Selama Akun aktif.** Data Akun, konten rencana, data partner, data paket, dan Dompet EV Coin disimpan selama Akun Anda aktif dan diperlukan untuk menyediakan Layanan.
2. **Penghapusan Akun.** Jika Anda menghapus Akun melalui halaman Profil dengan mengetik `HAPUS`, sistem menghapus Akun dan data terkait melalui relasi basis data (*cascade*) serta menghapus file foto profil. Penghapusan bersifat permanen dan tidak dapat dibatalkan.
3. **Sisa teknis.** Salinan cadangan, log server, atau file di penyimpanan objek yang belum sempat dibersihkan dapat bertahan untuk jangka waktu terbatas sampai tertimpa, dihapus, atau dibersihkan melalui prosedur operasional. Data tersebut tidak digunakan untuk tujuan lain dan tetap dilindungi dengan kontrol akses yang wajar.
4. **Kewajiban hukum dan audit.** Data tertentu dapat disimpan lebih lama apabila diwajibkan oleh hukum perpajakan, akuntansi, atau pelaporan, atau diperlukan untuk penyelesaian sengketa. Log audit tindakan Admin bersifat *append-only* dan dapat tetap disimpan setelah Akun dihapus untuk keamanan dan akuntabilitas, tanpa memuat isi rencana Pengguna.
5. **Tautan laporan.** Tautan `/laporan/[token]` dapat diakses oleh pemegang tautan sampai Anda mencabutnya, siklus/Akun dihapus, atau tautan tidak berlaku. Segera cabut tautan jika Anda tidak ingin laporan dapat diakses lagi.
6. **Data lokal.** Data di perangkat Anda (draf refleksi, antrean offline, cache, preferensi) bertahan sampai Anda menghapus data situs/aplikasi atau menghapus instalan. Menghapus data situs dapat menghapus perubahan offline yang belum tersinkron.
7. **Token push.** Token disimpan selama notifikasi push aktif atau sampai token tidak valid, dan dihapus bersama Akun.

## 9. Hak Anda sebagai Subjek Data Pribadi

Sesuai UU PDP dan hukum yang berlaku, Anda memiliki hak untuk:

1. **Mendapatkan informasi** tentang identitas Pengelola, tujuan, dasar, dan cara pemrosesan data pribadi Anda.
2. **Mengakses dan memperoleh salinan data pribadi** Anda. Anda dapat mengunduh ekspor data dalam format JSON melalui halaman Profil (`/profil/ekspor`). Ekspor mencakup data yang dapat diakses oleh Akun Anda dan didekripsi agar dapat dibaca; simpan file ekspor dengan aman karena berisi data pribadi sensitif.
3. **Memperbaiki data** yang tidak akurat atau tidak lengkap. Anda dapat memperbarui nama, zona waktu, dan foto profil di halaman Profil, serta mengedit rencana sesuai aturan aplikasi. Untuk data yang terkunci, Anda dapat mengajukan perubahan melalui Tiket Bantuan.
4. **Menghapus data/Akun** melalui halaman Profil. Penghapusan Akun bersifat permanen. Anda disarankan mengunduh ekspor data dan menukarkan EV Coin yang diinginkan sebelum menghapus Akun.
5. **Menarik kembali persetujuan** yang telah diberikan, misalnya menonaktifkan notifikasi push melalui izin peramban/perangkat, menghentikan berbagi skor partner, mencabut tautan laporan, atau tidak mengisi data opsional. Penarikan persetujuan tidak memengaruhi keabsahan pemrosesan yang dilakukan sebelum penarikan.
6. **Membatasi atau mengajukan keberatan** atas pemrosesan data tertentu dengan menghubungi kami melalui kontak resmi. Dalam keadaan tertentu, pembatasan tersebut dapat membuat sebagian fitur tidak dapat digunakan.
7. **Mengajukan pengaduan** kepada otoritas pengawas perlindungan data pribadi yang berwenang di Indonesia apabila Anda menilai pemrosesan data melanggar hukum yang berlaku.

Untuk mengajukan permintaan yang tidak dapat dilakukan secara mandiri melalui halaman Profil, hubungi kami melalui kontak resmi pada Bagian 14. Kami dapat meminta verifikasi identitas yang wajar sebelum memproses permintaan. Kami akan menanggapi permintaan dalam jangka waktu yang diwajibkan oleh hukum yang berlaku. Permintaan yang berdampak pada hak orang lain dapat dibatasi sejauh diperlukan.

## 10. Anak dan Remaja

1. Layanan Eduvive ditujukan untuk pelajar setingkat SMK/SMA, mahasiswa, dan pengguna umum yang ingin merencanakan target 12 minggu.
2. **Pengguna di bawah 18 tahun** hanya boleh menggunakan Layanan dengan sepengetahuan dan izin orang tua atau wali yang sah.
3. Layanan **tidak ditujukan untuk anak di bawah usia 13 tahun**, dan kami tidak dengan sengaja mengumpulkan data pribadi anak di bawah usia 13 tahun. Jika kami mengetahui bahwa data anak di bawah usia 13 tahun telah diberikan tanpa dasar atau persetujuan orang tua/wali yang sah, kami akan menghapus data tersebut setelah verifikasi.
4. Orang tua atau wali yang mengetahui anaknya menggunakan Layanan atau memberikan data pribadi tanpa izin dapat menghubungi kami melalui kontak resmi untuk meminta peninjauan atau penghapusan.

## 11. Cookie, Penyimpanan Lokal, dan Analitik

1. **Cookie esensial.** Kami menggunakan cookie yang diperlukan untuk sesi autentikasi dan keamanan, serta cookie preferensi tema/mode/ornamen agar tampilan konsisten saat halaman dimuat.
2. **Penyimpanan lokal perangkat.** Layanan menggunakan `localStorage`, `IndexedDB`, cache service worker, dan penyimpanan perangkat lain untuk menyimpan draf refleksi, antrean perubahan offline, cache halaman, preferensi, dan data PWA. Data ini dapat Anda hapus melalui pengaturan peramban/perangkat.
3. **Notifikasi push.** Jika Anda memberikan izin, peramban atau perangkat dapat menyimpan token push yang diperlukan untuk menampilkan notifikasi. Anda dapat menolak atau mencabut izin kapan saja melalui pengaturan peramban/perangkat.
4. **Analitik.** Kami menggunakan Vercel Web Analytics untuk memperoleh statistik kunjungan dan penggunaan halaman secara agregat guna meningkatkan Layanan. Kami tidak menggunakan pelacak iklan pihak ketiga di dalam Layanan.
5. **Midtrans.** Halaman pembayaran Midtrans dapat menggunakan cookie atau teknologi pelacakan sendiri sesuai kebijakan Midtrans. Eduvive tidak mengendalikan cookie tersebut.

## 12. Keputusan Otomatis dan Fitur Cerdas

1. Eduvive menggunakan aturan otomatis untuk menghitung skor mingguan, base coin dan EV Coin, streak, pengingat, serta rekomendasi atau skor cerdas pada paket Senior. Perhitungan ini menggunakan data aktivitas dan rencana Anda di Layanan.
2. Keputusan yang menimbulkan akibat hukum atau berdampak signifikan pada Akun — seperti verifikasi pembayaran QRIS dan pemrosesan penukaran EV Coin — ditinjau oleh Admin. Koreksi EV Coin oleh Admin juga disertai alasan dan tercatat di log audit.
3. Fitur cerdas/AI Eduvive bukan penilaian kredit, bukan nasihat profesional, dan tidak digunakan untuk membuat keputusan hukum terhadap Anda. Jika Anda ingin memahami atau mempertanyakan hasil perhitungan, hubungi kami melalui Tiket Bantuan.

## 13. Perubahan Kebijakan Privasi

1. Kami dapat memperbarui Kebijakan Privasi ini dari waktu ke waktu untuk mencerminkan perubahan Layanan, teknologi, atau kewajiban hukum.
2. Perubahan material akan diberitahukan melalui aplikasi, situs, atau email terdaftar sebelum atau pada saat berlaku. Tanggal "Terakhir diperbarui" di bagian atas akan diperbarui.
3. Dengan tetap menggunakan Layanan setelah perubahan berlaku, Anda memahami dan menyetujui Kebijakan Privasi yang diperbarui. Jika tidak setuju, Anda dapat berhenti menggunakan Layanan dan menghapus Akun.

## 14. Kontak dan Pengaduan

Untuk pertanyaan, permintaan hak subjek data pribadi, atau pengaduan terkait privasi, hubungi:

- **Tiket Bantuan** di dalam aplikasi: `/tiket` (kanal operasional utama saat ini);
- **Email resmi untuk permintaan data pribadi:** `[wajib diisi sebelum publikasi]` (lihat Informasi Pengelola di awal dokumen).

Kami dapat meminta informasi tambahan yang wajar untuk memverifikasi identitas Anda. Jangan pernah mengirimkan kata sandi, kode verifikasi, atau OTP melalui tiket, email, atau kanal komunikasi apa pun.

## Dokumen Terkait

- [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md)
- [Ketentuan Layanan](./KETENTUAN_LAYANAN.md)
- [Gambaran Proyek](./OVERVIEW.md)
- [README](./README.md)
