# PRD Eduvive — The 12 Week Year

> **Persingkat target tahunanmu menjadi 12 minggu saja.**

Versi: 18 Desember 2026 · Sumber hidup: [PRD Eduvive di Claude Docs](https://claude.ai/artifact/WPCFa59GzN8tTsWn9rhXut)

## Ringkasan produk

**Positioning: "Persingkat target tahunanmu menjadi 12 minggu saja."** Eduvive adalah aplikasi web yang membantu pengguna memadatkan target satu tahun menjadi satu siklus 12 minggu, lalu menjalankannya lewat taktik harian dan skor eksekusi mingguan sesuai The 12 Week Year. MVP menggantikan kombinasi dokumen Word dan spreadsheet harian yang sekarang diisi manual. Tagline ini menjadi judul landing page, judul langkah pertama wizard, dan metadata SEO.

**Tujuan MVP**

- Pengguna baru menyelesaikan rencana 12 minggu (visi, kepemilikan, target, taktik, komitmen) dalam satu sesi sekitar 30–45 menit, dengan draf tersimpan otomatis.
- Pengguna mencatat eksekusi harian dalam kurang dari 1 menit per hari.
- Skor eksekusi mingguan dihitung otomatis, dengan ambang sukses 85% sesuai buku.

**Lapisan komitmen taruhan (fase P1).** Setelah alur dasar di atas berjalan, Eduvive Janabadra menambahkan taruhan terhadap diri sendiri: pengguna menyetor minimal Rp90.000 untuk satu siklus 12 minggu, uang dibagi per taktik, dan taktik yang tidak dieksekusi hangus lalu dibagikan ke pengguna lain. Taruhan bukan judi dan bukan kompetisi: tidak ada cara memenangkan uang orang lain selain dengan mengeksekusi taktik sendiri. Rincian alur ada di bagian **Model komitmen taruhan**, dan kebutuhan teknisnya di F14–F20.

**Masalah yang diselesaikan (dari dokumen Jagad Renata)**

- Taktik harus disalin manual ke setiap hari dan setiap sheet minggu (`minggu 2`, `minggu 3`, `minggu 4`).
- Rumus skor rawan salah: rentang `COUNTA` berbeda antar kolom (`A5:A16` vs `C5:C15`), sehingga persentase tiap hari tidak konsisten.
- Tidak ada ringkasan 12 minggu, tren skor, atau pengingat untuk melihat visi kembali.
- Laporan Pertemuan Pertanggungjawaban Mingguan (PPM) ditulis terpisah di Word.

**Dalam ruang lingkup MVP:** login dan register, wizard penyusunan rencana di Dashboard, akses pratinjau siklus belum aktif, dashboard, checklist harian, modal harian dan kotak hijau, skor mingguan, refleksi mingguan (format PPM), penguncian rencana setelah siklus mulai, tiket bantuan, laporan partner, halaman admin, enkripsi data. Model minggu kerja (F10), review minggu ke-13 (F11), seluruh lapisan komitmen taruhan (F14–F20), serta partner akuntabilitas dan PPM mingguan (F22) masuk P1.

**Fase P1 — komitmen, offline, cetak, dan partner:** peta jaringan visi (F14), taruhan komitmen dan dompet dengan Midtrans (F15), dashboard komitmen dan kotak hijau (F16), tema dan personalisasi (F17), PWA dan mode offline (F18), cetakan eksekusi (F19), admin keuangan (F20), partner akuntabilitas, berbagi skor harian timbal balik, dan PPM mingguan (F22).

**Di luar ruang lingkup:** aplikasi mobile native, integrasi Google Calendar, saran yang dibuat AI generatif (pemetaan kebiasaan di F16 adalah statistik deterministik dari log, bukan model bahasa), transfer saldo antar-pengguna, dan kripto.

## Landasan metodologi

Setiap fitur Eduvive memetakan satu konsep dari buku *The 12 Week Year: Seni Bekerja Cerdas Menyelesaikan Target 12 Bulan dalam 12 Minggu* (Brian P. Moran dan Michael Lennington). Format konkretnya diambil dari dokumen kerja Jagad Renata (Word + spreadsheet harian). Prinsip dasarnya: 12 minggu diperlakukan sebagai satu "tahun", dan kemajuan diukur dari eksekusi taktik setiap minggu, bukan hanya dari hasil akhir.

| Konsep buku | Aturan yang dipakai | Wujud di Eduvive |
| --- | --- | --- |
| Visi | Peta node lima horizon (10 tahun, 5 tahun, 3 tahun, 1 tahun, 12 minggu) dengan visi 12 minggu wajib ada | Langkah 1 wizard di `/dashboard?langkah=visi`; kartu visi di dashboard |
| Derajat kepemilikan | 9 pertanyaan reflektif dari buku | Langkah 2 wizard di `/dashboard?langkah=kepemilikan`; jawaban bisa dibuka ulang kapan saja |
| Target 12 minggu | Buku menyarankan 2–3 target per siklus; setiap target punya alasan "kenapa penting" dan "apa yang berbeda jika tercapai" | Langkah 3 wizard (`/dashboard?langkah=target`) bersama taktik; peringatan lunak bila lebih dari 3 target (dokumen Jagad memakai 6) |
| Taktik + batas waktu | Taktik = tindakan spesifik diawali kata kerja; batas waktu berupa setiap hari, hari tertentu tiap minggu, atau minggu ke-N | Disusun bersama target di langkah 3 wizard (`/dashboard?langkah=target`); otomatis menjadi checklist harian |
| Pertanggungjawaban | Pertanggungjawaban = kepemilikan atas tindakan dan hasil, bukan konsekuensi | Langkah 4 (`/dashboard?langkah=komitmen`): tindakan untuk memperbesar pertanggungjawaban + partner berbagi visi |
| Komitmen | Komitmen = janji untuk menjalankan tindakan, termasuk janji pada diri sendiri | Langkah 4 (`/dashboard?langkah=komitmen`): pernyataan komitmen ditandatangani (ketik nama) dan hari mulai minggu pertama dipilih |
| Skor eksekusi mingguan | Taktik selesai ÷ taktik terjadwal minggu itu; target 85% | Dihitung otomatis setiap hari dan setiap minggu |
| Pertemuan Pertanggungjawaban Mingguan (PPM) | 3 bagian: laporan individual (hasil s.d. kini, skor, niat minggu depan), teknik yang sukses, penyemangat | Form refleksi mingguan berupa tabel PPM dengan draf otomatis yang bisa dibagikan; grup, jadwal mingguan, kehadiran, dan saling mengingatkan di `/partner` (F22) |
| Model minggu kerja | Strategic Block 3 jam tanpa gangguan, Buffer Block 30–60 menit, Breakout Block 3 jam | Editor jadwal mingguan per jam (04.00–23.00) |
| Minggu ke-13 | Jeda untuk review, perayaan, dan menyusun siklus berikutnya | Halaman review + tombol "Mulai siklus baru" |

Kutipan dari dokumen Jagad yang dijadikan pegangan copy: "Pengukuran tidak harus selalu rumit agar bersifat efektif. Tapi pengukuran harus tepat waktu."

Model taruhan (F15) tidak berasal dari buku; ia lapisan komitmen tambahan yang dipinjam dari pola orang sukses yang bangkit karena ancaman kehilangan dan keinginan bertumbuh. Karena itu taruhan tidak mengubah cara skor dihitung: skor tetap dari eksekusi taktik, dan uang hanya mengikuti skor itu. Buku tetap menjadi sumber kebenaran untuk visi, target, taktik, dan pertanggungjawaban.

## Persona pengguna

Pengguna utama adalah pelajar SMK/SMA dan mahasiswa yang punya banyak target sekaligus (sekolah, proyek, kesehatan, relasi, spiritual) dan sering kehilangan arah di tengah jalan. Persona sekunder adalah mentor atau partner akuntabilitas yang menerima laporan mingguan.

| Persona | Contoh | Kebutuhan utama | Hambatan saat ini |
| --- | --- | --- | --- |
| Pelajar dengan banyak target | Siswa SMK yang ingin naik kelas, menyelesaikan proyek software, menaikkan berat 6 kg, dan belajar trading | Satu tempat untuk visi, target, taktik, dan checklist harian | Spreadsheet manual per minggu; distraksi media sosial; tidak tahu progres total |
| Mahasiswa / profesional muda | Mahasiswa tingkat akhir yang mengejar skripsi dan magang | Prioritas jelas tiap minggu dan skor yang jujur | Rencana tahunan terasa jauh sehingga eksekusi ditunda |
| Partner akuntabilitas (sekunder) | Teman alumni atau mentor yang membaca laporan PPM dan terhubung di `/partner` | Melihat skor eksekusi harian timbal balik, mengobrol, saling mengingatkan, dan mengikuti PPM mingguan | Laporan tersebar di chat dan dokumen Word; sulit memantau konsistensi teman |

Jobs-to-be-done: "Saat saya merasa target saya terlalu banyak dan jauh, saya ingin tahu apa yang harus saya kerjakan hari ini dan seberapa konsisten saya minggu ini, supaya saya tetap bergerak menuju visi."

## Alur pengguna

Pengguna menyusun rencana sekali lewat wizard 4 langkah yang semuanya dirender di `/dashboard` (`?langkah=visi`, `kepemilikan`, `target`, `komitmen`; rute lama `/mulai/*` hanya alias pengalihan), lalu menjalankannya dalam ritme harian dan mingguan selama 12 minggu, dan menutup siklus di minggu ke-13. Pada langkah Komitmen pengguna memilih hari mulai minggu pertama dalam batas 1 minggu; siklus tetap berstatus draf/pratinjau sampai taruhan pertama terverifikasi aktif.

```mermaid
flowchart TD
  subgraph W[Wizard penyusunan rencana di /dashboard, sekali per siklus]
    V[1. Visi & Peta<br/>Peta node 5 horizon + visi 12 minggu] --> K[2. Kepemilikan<br/>9 pertanyaan reflektif]
    K --> T[3. Target & Taktik<br/>Target 12 minggu + taktik & jadwal]
    T --> C[4. Komitmen<br/>Hari mulai minggu ke-1 + 3 janji + tanda tangan]
  end
  C -- taruhan terverifikasi / siklus aktif --> H
  C -. belum bayar: pratinjau baca-saja<br/>/dashboard & /hari-ini --> C
  subgraph S[Minggu 1–12, berulang]
    H[Checklist hari ini<br/>Centang taktik terjadwal, catat bukti] -- 7 hari --> M[Skor dan refleksi mingguan<br/>Selesai ÷ terjadwal × 100, target 85%]
    M -- minggu berikutnya --> H
  end
  M -- setelah minggu 12 --> R[Minggu ke-13<br/>Review, rayakan, susun siklus berikutnya]
  R -- siklus baru --> V
```

Rencana baru aktif setelah langkah Komitmen ditandatangani **dan** taruhan pertama terverifikasi (kecuali siklus lama dengan `stake_required = false`). Sebelum itu semua isian tersimpan sebagai draf; setelah komitmen ditandatangani tetapi belum dibayar, pengguna tetap dapat menjelajah halaman aplikasi dalam mode pratinjau. Rincian tiap langkah ada di F2–F11.

## Model komitmen taruhan

Bagian ini adalah lapisan P1 di atas alur 12 Week Year: pengguna menaruh uang pada dirinya sendiri dan kehilangan uang hanya jika taktik tidak dieksekusi. Taruhan bukan judi dan bukan kompetisi antar-pengguna; tidak ada cara mengalahkan orang lain untuk mendapat uangnya. Kebutuhan teknisnya ada di F14–F20.

### Alur utama

1. **Ajak teman.** Ajak teman-teman yang berpotensi memiliki impian agar bisa mencapainya lebih cepat.
2. **Tulis impian.** Minta mereka menuliskan impian 1 tahun, 5 tahun, 10 tahun, dan impian lain secara bebas dalam bentuk list, boleh di catatan atau Google Keep. Beri waktu minimal 2 hari, boleh lebih.
3. **Pastikan target.** Dari impian tersebut, pastikan kembali target 10 tahun, 5 tahun, 3 tahun, 1 tahun, dan 12 minggu.
4. **Daftar dan masukkan catatan.** Pengguna mendaftar ke **Eduvive Janabadra** dan memasukkan catatan impian tadi. Aplikasi memberikan **9 pertanyaan** (F3) untuk menguji seberapa besar visi melekat dalam diri dan menambah makna visi.
5. **Surat komitmen dan biaya.** Setelah visi disusun dan 9 pertanyaan dijawab, pengguna memilih hari mulai minggu pertama dan menandatangani **surat pernyataan komitmen** di `/dashboard?langkah=komitmen`, lalu melihat ketentuan biaya, syarat, hak pengguna, dan melakukan setoran taruhan awal di panel pembayaran `/dashboard`.
6. **Taruhan.** Untuk memulai 12 minggu pertama, pengguna memilih hari mulai minggu pertama dalam batas 1 minggu (disarankan Jumat–Minggu) lalu menaruh taruhan minimal **Rp90.000** ke platform. Ini bukan taruhan melawan orang lain, melainkan taruhan dengan diri sendiri: semakin besar taruhan, semakin besar komitmen.
7. **Dasar model.** Model komitmen ini diambil dari pola orang sukses yang memiliki motivasi lebih besar karena ancaman, rasa takut kehilangan, dan keinginan bertumbuh—contohnya Jackie Chan, Jensen Huang, dan Liem Soe Liong/Salim. Mereka lahir dari masa lalu buruk dan ingin mengubah masa depan menjadi lebih baik.
8. **Pembagian uang.** Uang taruhan dibagi ke dalam 12 minggu. Jika pengguna tidak mengeksekusi taktik, uang hilang sesuai nilai per taktik. Uang yang hilang dibagikan ke seluruh pengguna platform.
9. **Cara untung.** Pengguna bisa untung dengan mengeksekusi taktik setiap hari dan mendukung orang lain berkembang, bukan memanfaatkan blunder orang lain. Platform ini untuk melawan diri sendiri, bukan menjatuhkan orang lain; gunakan sebijak mungkin. Jika tidak mengeksekusi taktik, pengguna berpotensi rugi dan orang lain memperoleh hasilnya.

```mermaid
flowchart TD
  I[Impian bebas<br/>1, 5, 10 tahun] --> T[Target 10-5-3-1 tahun<br/>+ 12 minggu]
  T --> D[Daftar dan masukkan<br/>catatan impian]
  D --> Q[9 pertanyaan<br/>derajat kepemilikan]
  Q --> SK[Surat komitmen<br/>dan ketentuan biaya]
  SK --> ST[Taruhan minimal Rp90.000<br/>dibagi ke 12 minggu]
  ST --> E[Eksekusi taktik harian]
  E -- taktik selesai --> K[Saldo tetap]
  E -- taktik tidak dieksekusi --> F[Uang hangus<br/>sesuai nilai per taktik]
  F --> P[Pool dibagikan mingguan<br/>ke pengguna lain]
  K --> W[Withdraw hari Minggu<br/>setelah 08.00]
  P --> W
```

### Desain sistem

- **Peta jaringan visi.** Pengguna memasukkan visi di langkah Visi (`/dashboard?langkah=visi`) dalam salah satu dari dua mode: **mode teks** berformat `# VISION NODES` dan `# RELATIONS`, atau **mode jaringan** interaktif untuk menghubungkan node visi 10 tahun, 5 tahun, 3 tahun, 1 tahun, dan 12 minggu. Konsep area hidup tidak lagi dipakai.
- **Fleksibilitas visi.** Tidak ada fitur penguncian visi. Setelah siklus aktif, pengguna tetap dapat menambah atau mengubah visi melalui `/rencana/visi`; perubahan diterapkan mulai minggu berikutnya.
- **Surat komitmen.** Setelah visi dan 9 pertanyaan dijawab, pengguna memilih hari mulai minggu pertama, menandatangani surat komitmen di `/dashboard?langkah=komitmen`, lalu melihat ketentuan biaya, syarat dan hak pengguna, serta menyetor taruhan awal di `/dashboard`. Setelah siklus aktif, `/dompet` menampilkan saldo, mutasi, dan penarikan.
- **Taruhan dan pembagian.** Taruhan minimal Rp90.000 untuk 12 minggu. Server membagi nilai taruhan ke 12 minggu dan menghitung nilai per taktik; uang yang hangus dibagikan ke pengguna lain secara mingguan.
- **Ritme Minggu.** Setiap hari Minggu admin mengecek keuangan pengguna; siapa yang kehilangan uang akan dibagikan ke pengguna lain. Pengguna juga bisa withdraw pada hari Minggu.
- **Jendela maintenance.** Hari Minggu pukul **05.00–08.00** server maintenance: tidak bisa withdraw maupun deposit, tetapi taktik tetap bisa dijalankan. Setelah pukul 08.00 pengguna bisa menarik uang.
- **Payment gateway.** Penarikan memakai **Midtrans**; proses penarikan ditangani satu per satu terlebih dahulu oleh admin.
- **Dashboard keuangan.** Menampilkan saldo pertaruhan dan jumlah peserta, beserta rincian kenapa saldo berkurang atau bertambah. Rincian dapat diklik untuk melihat detail keuangan.
- **Gerbang akses dan pratinjau.** Selama siklus masih draf atau taruhan belum terverifikasi, pengguna tetap boleh membuka halaman Visi, Target, Skor, Pengaturan, Cetak, dan Partner & PPM. `/dashboard` dan `/hari-ini` tampil sebagai pratinjau dengan kontrol dinonaktifkan di UI; Server Action menolak seluruh penulisan log, check-in, refleksi, mutasi metrik, dan top-up selama siklus belum aktif. Setelah taruhan terverifikasi, siklus berstatus `active` dan eksekusi dibuka.
- **Hari minggu pertama.** Istilah "hari minggu pertama" ditafsirkan sebagai tanggal hari pertama minggu ke-1 siklus 12 minggu yang dipilih pengguna, bukan khusus hari Minggu atau Senin. Pengguna memilihnya dalam rentang hari ini sampai 7 hari ke depan (inklusif); aplikasi menyarankan Jumat, Sabtu, atau Minggu. Minggu ke-n selalu 7 hari mulai tanggal tersebut, dan refleksi mingguan jatuh setiap hari yang sama. Logika penarikan dan maintenance hari Minggu tetap terpisah dan tidak berubah.

### UI/UX

- Dashboard menampilkan saldo pertaruhan yang tersisa.
- Saat aplikasi dibuka, muncul modal harian berisi visi 12 minggu dan taktik hari itu. Kotak hijau bergaya **GitHub commit** untuk hari tersebut terisi setelah pengguna menekan tombol **OK**; warna kotak mengikuti waktu tekan: **02.00–09.00 hijau banget**, **09.00–12.00 hijau**, **12.00–02.00 hari berikutnya hijau muda**. Tanpa OK, kotak hari itu tetap kosong. Semakin banyak kotak hijau, semakin memotivasi.
- Di bawahnya ada 3 taktik teratas yang harus diselesaikan, sisanya diberi teks "dan lihat 5 lainnya"; UI internal memfilter berdasarkan waktu penyelesaian sebagai pengingat.
- Di bawahnya lagi ada kata-kata motivasi harian, visi 12 minggu dalam list, lalu kotak hijau GitHub.
- Setiap minggu pengguna wajib mencatat evaluasi mingguan dengan format yang disediakan; pengingat diberikan 3 hari sebelumnya.
- Halaman **"Hari Ini"** (eksekusi harian) menampilkan taktik dan target beserta jam pengguna melakukannya. Mulai minggu ke-2 mulai terbentuk pola jam penyelesaian target; AI internal memetakan kebiasaan pengguna dan menampilkannya di dashboard (3 teratas) dan di halaman eksekusi.
- Setiap minggu ada pertemuan pertanggungjawaban: pertemuan santai untuk sharing, saling menguatkan, dan mengingatkan (jika ada partner). Pengguna dapat membuat grup PPM, menjadwalkan pertemuan mingguan, mencatat kehadiran, mengirim pengingat, mengobrol, dan melihat skor eksekusi harian partner secara timbal balik di `/partner`.
- Dalam pembuatan visi, pengguna menyusun peta jaringan node visi untuk memetakan horizon 10 tahun, 5 tahun, 3 tahun, 1 tahun, dan 12 minggu melalui mode teks atau kanvas interaktif.
- Halaman pengaturan: pengguna dapat mengatur warna/tema aplikasi sesuai keinginan, misalnya tema hijau dengan ornamen hiasan seperti Quizizz; profil dapat menampilkan karakter/orang; tema aplikasi dapat disetting sesuai kenyamanan pengguna.

### Fitur pendukung wajib

- Mendukung penggunaan aplikasi **PWA** serta penanganan offline dan online.
- Pengguna tidak harus online untuk mengeksekusi taktik; mereka juga bisa offline untuk mengedit taktik agar tetap nyaman digunakan tanpa internet.
- Sediakan printout/cetakan bagi pengguna yang tidak memegang HP, misalnya teman-teman di pondok/asrama. Gunakan format kertas yang sudah dibuat agar koreksi dan evaluasi eksekusi target lebih mudah. Platform mendukung penggunaan online maupun offline.

## Kebutuhan fungsional

Prioritas: **P0** wajib ada di MVP, **P1** boleh menyusul setelah MVP. Setiap langkah wizard menyimpan draf otomatis, sehingga pengguna bisa keluar dan melanjutkan.

### F1. Autentikasi (P0)

1. Register dengan nama, email, dan password (minimal 8 karakter) memakai Supabase Auth; verifikasi email wajib sebelum wizard dimulai.
2. Login email + password; login Google OAuth (P1).
3. Lupa password lewat tautan reset email.
4. Logout dari menu profil; sesi disimpan di cookie HTTP-only lewat `@supabase/ssr`.
5. Pengguna yang belum punya rencana aktif memulai/melanjutkan onboarding 4 langkah di `/dashboard`; pengguna dengan siklus aktif atau pratinjau diarahkan ke dashboard. Rute lama `/mulai/*` mengalihkan ke langkah Dashboard yang sesuai.

### F2. Wizard visi — memancing visi (P0)

Tujuannya membuat pengguna menulis visi yang personal, bukan kalimat umum. Pengguna menyusun node visi pada lima horizon dalam **mode teks** atau **mode jaringan interaktif**, lalu menentukan relasi antarnode. Tidak ada konsep area hidup.

1. **Lima horizon visi.** Horizon tersedia dalam urutan 10 tahun → 5 tahun → 3 tahun → 1 tahun → 12 minggu. Setiap node memiliki kode otomatis `${HORIZON}.${URUTAN}` (`10Y.01`, `5Y.01`, `3Y.01`, `1Y.01`, `12W.01`) yang mengikuti horizon dan urutan dari atas di dalam horizonnya.
2. **Mode teks.** Pengguna menulis node dan relasi dalam format:
    ```
    # VISION NODES
    12W.01 = Menyelesaikan NusantaraCAD
    1Y.01 = NusantaraCAD AI selesai
    # RELATIONS
    12W.01 <=> 1Y.01
    TYPE: DEVELOPMENT
    ```
    Tipe relasi yang didukung: `DEVELOPMENT`, `ADOPTION`, `POSSIBLE_CONTRIBUTION`, `FINANCIAL_CONNECTION`, `NO_DIRECT_DEPENDENCY`. Teks yang valid disimpan ke graf node dan tautan yang sama dengan mode jaringan.
3. **Mode jaringan.** Kanvas React Flow menampilkan node kustom dengan posisi tetap mengikuti horizon dan urutan (tidak bisa digeser bebas), kode horizon, filter horizon, mini-map, kontrol zoom, panel edit nama/horizon, daftar checkbox relasi beserta tipe relasi, serta tombol tambah, hapus, dan naik/turun urutan. React Flow, Zustand, dan dagre dipakai sebagai dependensi.
4. **Contoh tersembunyi.** Contoh format teks dapat dibuka lewat tautan "Lihat contoh format", tidak tampil otomatis agar tidak ditiru mentah.
5. **Visi 12 minggu.** Minimal satu node horizon 12 minggu diperlukan untuk melanjutkan wizard. Ringkasan node 12 minggu diselaraskan dengan data target agar target tetap dapat ditautkan ke visi 12 minggu.
6. **Simpan draf dan lanjut.** Pengguna dapat menyimpan draf atau menyimpan lalu lanjut ke langkah kepemilikan. Peta juga tersedia di `/rencana/visi` selama penyusunan draf, pratinjau, maupun siklus aktif.

### F3. Derajat kepemilikan (P0)

1. Sembilan pertanyaan dari buku ditampilkan dengan indikator langkah (1/9 … 9/9):
    1. Kenapa elemen-elemen dari visi Anda begitu penting?
    2. Apa yang akan sanggup Anda lakukan jika berhasil mencapai visi Anda, yang saat ini tidak dapat dilakukan?
    3. Apa yang akan menjadi berbeda bagi Anda, keluarga, teman, teman sepermainan, klien, dan komunitas Anda, jika Anda mencapai target tersebut?
    4. Apakah Anda bersedia berkomitmen pada tindakan-tindakan yang diperlukan untuk mencapai visi Anda?
    5. Dengan siapa Anda berbagi visi?
    6. Seberapa sering Anda melihat pada visi Anda sejak menulisnya?
    7. Tindakan-tindakan seperti apa yang harus Anda lakukan untuk membuat kemajuan menuju visi Anda dan mencapai target 12 minggu Anda?
    8. Risiko-risiko atau penghalang-penghalang apa yang mungkin menghalangi Anda dalam mencapai visi dan target-target Anda?
    9. Bagaimana saya dapat mendukung dan membantu Anda meraih target-target dan visi Anda?
2. Pertanyaan 4 berupa pilihan Ya / Belum yakin + alasan; "Belum yakin" tidak memblokir, tetapi menampilkan saran meninjau ulang visi.
3. Pertanyaan 5 menerima nama dan email partner (opsional); data ini dipakai lagi di F6.
4. Pertanyaan 6 di siklus pertama diubah menjadi pilihan frekuensi membaca visi (setiap hari / setiap minggu) dan menjadi pengaturan pengingat. Di review mingguan, aplikasi menampilkan berapa kali visi benar-benar dibuka.
5. Pertanyaan 9 ditampilkan sebagai "Dukungan apa yang kamu butuhkan, dan dari siapa?" karena tidak ada coach manusia di dalam aplikasi.
6. Jawaban minimal 1 kalimat untuk pertanyaan 1, 2, 3, 7, dan 8; sisanya opsional.

### F4. Target 12 minggu (P0)

1. Setiap target terhubung ke satu visi 12 minggu (satu visi boleh punya lebih dari satu target).
2. Field: judul target (wajib), indikator terukur opsional (nilai awal, nilai target, satuan; contoh 0 → 6 kg), alasan penting (wajib), dan "apa yang berbeda jika tercapai" (wajib). Dua field terakhir mengikuti tabel "Kenapa target 12 minggu penting" di dokumen Jagad.
3. Peringatan lunak bila target lebih dari 3: "Buku menyarankan 2–3 target agar fokus. Lanjutkan dengan [n] target?"
4. Target bisa diurutkan untuk menentukan prioritas.
5. Target dan taktik ditampilkan sebagai tabel: baris header `Target: [judul]`, lalu kolom **Taktik** dan **Batas Waktu** (mis. "Setiap Hari", "Setiap Minggu", "Setiap Hari Sabtu").

### F5. Taktik dan batas waktu (P0)

1. Setiap target memiliki minimal 1 taktik. Placeholder mendorong kata kerja di awal ("Membuka proyek minimal 1 jam").
2. Jenis batas waktu (sesuai tabel Taktik / Batas Waktu di dokumen Jagad):
    1. **Setiap hari** — contoh "Chat Reva setidaknya 1 pesan".
    2. **Hari tertentu tiap minggu** — pilih hari (contoh: Selasa dan Rabu untuk latihan; Jumat, Sabtu, Minggu untuk tugas guru lain).
    3. **Minggu ke-N** — satu kali, selesai paling lambat minggu tertentu (contoh: "Mempelajari akuntansi" di minggu 4).
3. Jam opsional per taktik (contoh 09.00–11.00) untuk ditampilkan di model minggu kerja.
4. **Bukti eksekusi** opsional, diambil dari pola spreadsheet minggu 2:
    1. *Centang saja* (default).
    2. *Hitungan* dengan ambang — contoh makan 5 kali atau sholat 5 waktu; taktik dianggap selesai saat ambang tercapai.
    3. *Catatan* — contoh "topik yang ditulis"; taktik selesai saat catatan diisi.
5. Panel ringkasan menghitung beban: "Rencana ini menghasilkan [n] item per minggu (rata-rata [m] per hari)." Bila rata-rata lebih dari 12 item per hari, tampilkan peringatan.

### F6. Pertanggungjawaban dan komitmen (P0)

1. **Tindakan memperbesar pertanggungjawaban** (teks bebas) dengan chip saran yang bisa ditambahkan: hapus aplikasi distraksi, batasi waktu layar, tempel rencana di meja belajar, lapor mingguan ke partner, buat model minggu kerja.
2. **Partner akuntabilitas** opsional (diisi dari jawaban pertanyaan 5) dan hari laporan/refleksi mingguan yang mengikuti hari mulai minggu pertama.
3. **Hari mulai minggu pertama ("hari minggu pertama").** Pengguna memilih tanggal hari pertama minggu ke-1 siklus 12 minggu dalam batas **hari ini sampai 7 hari ke depan** (inklusif). Tanggal boleh hari apa saja, bukan hanya Senin atau Minggu. Hari yang dipilih adalah hari libur/relaksasi yang disarankan (Jumat, Sabtu, atau Minggu); aplikasi menampilkan tanggal saran yang bisa dipakai satu klik. Tanggal minggu 1–12 dihitung 7 hari per minggu dari tanggal tersebut, dan minggu ke-13 mengikuti setelahnya. Jika memilih hari lain, UI memperingatkan bahwa refleksi mingguan wajib ditulis setiap hari yang sama di minggu-minggu berikutnya dan menyarankan memilih Jumat, Sabtu, atau Minggu. Batas 1 minggu divalidasi ulang di Server Action.
4. **Pernyataan komitmen** dengan tiga centang wajib:
    1. "Saya akan mencatat kemajuan taktik saya setiap hari."
    2. "Saya akan menghitung skor dan menulis refleksi setiap minggu."
    3. "Saya memiliki hasil saya sendiri; saya tidak menyalahkan keadaan."
5. Pengguna mengetik nama lengkap sebagai tanda tangan; tersimpan bersama cap waktu. Untuk siklus baru, rencana tetap berstatus draf/pratinjau sampai setoran taruhan pertama terverifikasi aktif; siklus lama dengan `stake_required = false` langsung aktif. Setelah tersimpan, rencana tidak bisa dihapus, hanya diarsipkan.
6. Sebelum tanggal mulai siklus, target dan taktik masih bisa dibuat, diedit, dan dihapus di `/rencana/target`; perubahan taktik diterapkan mulai minggu berikutnya dan nilai per taktik dihitung ulang sesuai alokasi terbaru agar skor minggu lalu tidak berubah. Setelah tanggal mulai tiba, target dan taktik terkunci di UI, Server Action, dan trigger database; perubahan hanya bisa diajukan lewat tiket bantuan (F21) dengan alasan kuat.

### F7. Eksekusi harian (P0)

1. Halaman **Hari ini** menampilkan semua taktik yang terjadwal hari ini, dikelompokkan per target.
2. Satu ketukan untuk centang; taktik hitungan memakai tombol +/−; taktik catatan membuka kolom teks singkat.
3. Persentase hari ini tampil di atas ("5 dari 9 taktik, 56%").
4. Catatan harian opsional (contoh: "subuh telat, dzuhur malah tidur").
5. Pengisian mundur diizinkan untuk hari-hari dalam minggu berjalan, plus minggu lalu selama hari yang sama dengan hari mulai minggu pertama (hari refleksi mingguan pilihan pengguna). Setelah itu data terkunci; aturan ini ditegakkan di Server Action `setLog`. Saat siklus masih draf/pratinjau, `/hari-ini` hanya dapat dilihat dan Server Action menolak semua log.
6. Pengingat harian lewat email pada jam pilihan pengguna (P1: web push).
7. Saat aplikasi dibuka, modal harian menampilkan visi 12 minggu dan taktik hari itu; tombol **OK** mencatat check-in dan menutup modal.

### F8. Skor dan refleksi mingguan (P0)

1. **Skor eksekusi mingguan = jumlah taktik selesai ÷ jumlah taktik terjadwal dalam minggu itu × 100.** Spreadsheet Jagad merata-ratakan persentase harian dan membuang hari bernilai 0, sehingga skor terlihat lebih tinggi; Eduvive memakai total agar jujur.
2. Warna status: ≥ 85% hijau (sesuai target buku), 70–84% kuning, < 70% merah tua. Warna selalu disertai angka dan label.
3. **Refleksi mingguan format PPM**:
    1. Laporan individual: hasil 12 minggu sampai saat ini dan skor (terisi otomatis), lalu niat untuk minggu depan.
    2. Teknik yang sukses.
    3. Penyemangat untuk diri sendiri.
4. **Tampilan tabel dan draf otomatis.** Refleksi ditampilkan sebagai tabel tiga baris (Bagian, Uraian, Isian) sesuai format PPM. Draf yang sedang diketik disimpan otomatis ke `localStorage` browser per siklus dan minggu, lalu dibersihkan setelah tersimpan ke `weekly_reviews`.
5. Tautan baca-saja untuk partner (token acak, bisa dicabut) berisi skor, refleksi, dan tren (P1: kirim otomatis lewat email). Partner yang memiliki akun juga dapat melihat statistik skor harian secara timbal balik dan berinteraksi di `/partner` (F22).
6. Pengingat refleksi mingguan ditampilkan 3 hari sebelum hari refleksi, yaitu hari yang sama dengan hari mulai minggu pertama (bukan otomatis Senin atau Minggu).

### F9. Dashboard (P0)

1. Header: "Minggu [n] dari 12" dengan tanggal, dan sisa hari minggu ini.
2. Kartu: progres hari ini, skor minggu ini, skor rata-rata siklus, streak hari dengan skor ≥ 85%.
3. Grafik skor mingguan minggu 1–12 dengan garis acuan 85%.
4. Daftar target dengan progres taktik dan indikator terukur (contoh 2,5 / 6 kg).
5. Kartu visi yang bisa dibuka penuh; setiap pembukaan dicatat untuk pertanyaan 6.
6. Tombol aksi kontekstual: "Isi checklist hari ini", "Tulis refleksi minggu ini", "Review minggu ke-13" (setelah minggu 12).
7. **Onboarding di Dashboard.** Seluruh langkah wizard (Visi, Kepemilikan, Target & Taktik, Komitmen) dirender di `/dashboard` dengan parameter `?langkah=visi|kepemilikan|target|komitmen`; `/mulai/*` hanya mengalihkan ke langkah tersebut. Setelah komitmen ditandatangani, `/dashboard` menampilkan panel pembayaran taruhan awal (Midtrans Snap) atau status menunggu pembayaran.
8. **Mode pratinjau.** Siklus draf/belum berbayar tetap dapat membuka dashboard, checklist hari ini, rencana, skor, cetak, dan partner; kontrol yang menulis data dinonaktifkan di UI dan Server Action menolak pencatatan. Lompatan minggu/pratinjau dihitung dari tanggal mulai yang sudah dipilih.
9. **Tambahan taruhan di Dashboard.** Untuk siklus aktif pada minggu 1–11, formulir tambahan taruhan tengah siklus tersedia di `/dashboard` (serta `/dompet`) dengan rincian mutasi dan penarikan di `/dompet`.

### F10. Model minggu kerja (P1)

1. Grid 7 hari × jam 04.00–23.00, sesuai tabel di dokumen Jagad.
2. Pengguna menempatkan Strategic Block (3 jam), Buffer Block (30–60 menit), dan Breakout Block (3 jam), serta taktik yang punya jam.
3. Dapat dicetak (CSS print) untuk ditempel di meja belajar.

### F11. Minggu ke-13 dan siklus baru (P1)

1. Ringkasan siklus: skor rata-rata, minggu terbaik dan terburuk, target tercapai atau belum, perubahan indikator terukur.
2. Pertanyaan review: apa yang berhasil, apa yang tidak, apa yang dibawa ke siklus berikutnya.
3. "Mulai siklus baru" menyalin visi jangka panjang dan menawarkan menyalin target yang belum tercapai.

### F12. Halaman admin (P0)

Admin mengelola akun, menangani tiket bantuan, dan memantau kesehatan produk tanpa bisa membaca isi rencana pengguna.

1. Akses hanya untuk akun dengan `app_metadata.role = 'admin'`. Nilai ini diset lewat SQL atau service role, dan tidak bisa diubah pengguna sendiri. Route `/admin/*` dijaga di `proxy.ts` dan di setiap Server Action.
2. **Ringkasan** (`/admin`): total pengguna, pengguna terverifikasi, siklus aktif, persentase wizard selesai, pengguna aktif hari ini, rata-rata skor eksekusi agregat, dan distribusi skor (≥ 85%, 70–84%, < 70%).
3. **Daftar pengguna** (`/admin/pengguna`): nama, email, tanggal daftar, terakhir aktif, status siklus, minggu ke-n, dan pencarian berdasarkan email. Visi, target, taktik, jawaban, catatan, dan refleksi tidak pernah ditampilkan.
4. **Aksi akun**: nonaktifkan/aktifkan (ban lewat Supabase Admin API), hapus akun atas permintaan pengguna. Setiap aksi wajib diberi alasan.
5. **Audit log** (`/admin/audit`): siapa, aksi apa, akun mana, alasan, dan waktu. Hanya bisa ditambah, tidak bisa diubah atau dihapus.
6. **Tiket bantuan** (`/admin/tiket`, `/admin/tiket/[id]`): daftar tiket pengguna dengan prioritas dan status, tautan lampiran, serta balasan admin dalam thread. Subjek dan isi pesan dienkripsi di database dan hanya didekripsi di server untuk ditampilkan; isi rencana pengguna tetap tidak bisa dibaca.

### F13. Privasi dan enkripsi data (P0)

Isi rencana pengguna dienkripsi di aplikasi sebelum masuk database, sehingga dump database atau akses dashboard Supabase tidak membuka isinya.

1. **Lapisan 1:** enkripsi at-rest bawaan Supabase (AES-256) dan TLS untuk semua koneksi.
2. **Lapisan 2:** enkripsi tingkat kolom di server Next.js dengan AES-256-GCM (`node:crypto`). IV 12 byte acak per nilai, disimpan sebagai teks `v1.<iv>.<tag>.<ciphertext>` (base64url). Kunci `DATA_ENCRYPTION_KEY` hanya ada di environment Vercel, tidak di Supabase.
3. **Kolom terenkripsi:** `visions.long_term_text`, `visions.twelve_week_text`, `ownership_answers.answer`, `goals.title`, `goals.why_important`, `goals.what_changes`, `tactics.title`, `tactic_logs.note`, `daily_notes.note`, `weekly_reviews.intentions`, `weekly_reviews.successful_techniques`, `weekly_reviews.encouragement`, `cycles.accountability_actions`, `cycles.partner_name`, `cycles.partner_email`, `cycles.commitment_name`, `cycles.meeting_schedule`, `cycles.meeting_link`, `vision_nodes.text`, `vision_links.label`, `tickets.subject`, `ticket_messages.body`, `partner_messages.body`, `partner_reminders.note`, `ppm_groups.name`, `ppm_groups.description`, `ppm_meetings.meet_link`, `ppm_meetings.note`.
4. **Kolom polos** (dibutuhkan untuk skor dan statistik): aturan jadwal taktik, `done`, `count`, tanggal, dan angka skor; status koneksi partner, sakelar `share_scores`, ambang `min_daily_score`, jenis pengingat, jadwal PPM, dan status kehadiran.
5. **Rotasi kunci:** prefix versi pada ciphertext; `DATA_ENCRYPTION_KEY_PREVIOUS` dipakai untuk membaca data lama selama rotasi, lalu skrip enkripsi ulang.
6. **Admin tidak membaca konten rencana:** halaman admin memakai fungsi `security definer` yang hanya mengembalikan metadata rencana dan tidak memanggil fungsi dekripsi untuk visi, target, taktik, atau refleksi. Pengecualiannya adalah tiket bantuan yang subjek dan pesannya memang dikirim pengguna untuk dibaca admin; dekripsi tetap dilakukan di server setelah otorisasi admin.
7. **Data minimal:** tanpa pelacak pihak ketiga; statistik dihitung dari database sendiri; log server tidak memuat isi konten.
8. **Hak pengguna:** ekspor seluruh data (sudah didekripsi) sebagai JSON dan hapus akun beserta semua datanya dari `/profil`.
9. **Konsekuensi:** kolom terenkripsi tidak bisa dicari atau diurutkan lewat SQL; urutan memakai kolom `sort_order`.

### F14. Peta jaringan visi (P1)

1. Peta jaringan visi memiliki lima horizon: **10 tahun → 5 tahun → 3 tahun → 1 tahun → 12 minggu**, dengan kode node otomatis `${HORIZON}.${URUTAN}`. Setiap node menyimpan teks visi `[enc]`, horizon, posisi tampilan, dan urutan.
2. Dua mode penyusunan tersedia di langkah Visi (`/dashboard?langkah=visi`) dan `/rencana/visi`: **mode teks** (`# VISION NODES`, `# RELATIONS`, relasi `A <=> B` diikuti `TYPE:`) dan **mode jaringan** interaktif React Flow (kanvas, node kustom, filter horizon, checkbox relasi, tambah/hapus/urutkan).
3. Hubungan antar-node bisa dibuat bebas dalam dua arah tampilan, tidak hanya satu induk; satu node boleh punya banyak relasi. Tipe relasi: `DEVELOPMENT`, `ADOPTION`, `POSSIBLE_CONTRIBUTION`, `FINANCIAL_CONNECTION`, `NO_DIRECT_DEPENDENCY`.
4. Node 12 minggu terhubung ke target (F4); baris `visions` diselaraskan dari node 12 minggu agar tautan target tetap valid. Peta jaringan tersedia langsung di langkah Visi (`/dashboard?langkah=visi`) saat onboarding dan di halaman `/rencana/visi` selama draf, pratinjau, maupun siklus aktif.
5. **Tanpa penguncian visi:** tidak ada fitur penguncian visi ("Visi fix"). Pengguna dapat menambah, mengubah, atau menghapus visi kapan saja di `/rencana/visi`; perubahan diterapkan mulai minggu berikutnya.
6. Peta bisa dicetak (mengikuti F19); ekspor gambar belum termasuk MVP fase ini.

### F15. Taruhan komitmen dan dompet (P1)

1. **Surat komitmen, biaya, dan dompet terpadu.** Pemilihan hari mulai minggu pertama, surat komitmen, ketentuan biaya, syarat dan hak pengguna, serta setoran taruhan awal minimal **Rp90.000** untuk satu siklus 12 minggu (bilangan bulat rupiah) berada di `/dashboard` (langkah Komitmen dan panel pembayaran pratinjau). Setelah siklus aktif, `/dompet` menampilkan saldo pertaruhan, rincian mutasi, pembagian hasil, dan permintaan penarikan dana; pengguna yang belum aktif diarahkan ke `/dashboard`.
2. **Setoran lewat Midtrans Snap.** Setelah pembayaran terkonfirmasi oleh webhook Midtrans, taruhan berstatus `paid`, rencana berstatus `active`, dan pengguna masuk ke tampilan aplikasi. Selama `pending`/draf, pengguna melihat panel menunggu pembayaran di `/dashboard`, bisa mencoba ulang, dan tetap dapat menjelajah halaman aplikasi dalam mode pratinjau tanpa bisa mencatat eksekusi.
3. **Pembagian per minggu.** Nilai taruhan dibagi rata ke 12 minggu saat taruhan aktif. Pada awal setiap minggu server mengambil snapshot: nilai minggu ÷ jumlah taktik terjadwal minggu itu = nilai per taktik. Perubahan taktik di tengah minggu baru berlaku minggu berikutnya (konsisten dengan F6.6).
4. **Hangus.** Taktik terjadwal yang tidak selesai sampai batas pengisian (F7.5) dianggap hangus. Nilainya dipindahkan dari saldo taruhan pengguna ke pool redistribusi. Server yang menghitung; klien tidak menentukan nilai hangus.
5. **Redistribusi mingguan.** Setiap hari Minggu job server menjalankan `finance_run` untuk pool minggu sebelumnya: pool dibagi ke pengguna yang mengeksekusi taktik secara proporsional terhadap jumlah taktik selesai minggu itu. Pengguna dengan nol taktik selesai tidak mendapat bagian. Tidak ada transfer langsung antar-pengguna dan tidak ada cara mengambil uang pengguna lain selain bagian otomatis ini.
6. **Withdraw.** Hanya pada hari Minggu setelah pukul 08.00, lewat Midtrans, dan diproses satu per satu oleh admin (F20). Permintaan di luar jendela ditolak dengan pesan yang menjelaskan.
7. **Maintenance.** Hari Minggu 05.00–08.00 (zona waktu pengguna): deposit dan withdraw ditolak di server; eksekusi taktik tetap berjalan dan log tetap diterima/di-antrekan.
8. **Buku besar.** Semua mutasi dicatat sebagai baris `wallet_ledger` (nominal integer rupiah, positif/negatif) dengan `idempotency_key` unik. Saldo adalah jumlah ledger; tidak ada update saldo langsung. Webhook Midtrans idempoten: `order_id` yang sama tidak menghasilkan mutasi ganda.
9. **Dashboard keuangan.** Menampilkan saldo tersisa, jumlah peserta, dan rincian mutasi (deposit, hangus, bagian pool, withdraw) yang bisa diklik untuk melihat detail. Selisih saldo harus bisa ditelusuri ke baris ledger.
10. **Larangan penyalahgunaan.** Satu dompet per pengguna, tidak ada transfer antar-pengguna, taruhan tidak bisa dibatalkan setelah minggu 1. Admin hanya bisa menambah/mengurangi saldo lewat koreksi beralasan yang tercatat di audit log.
11. **Tambahan taruhan di tengah siklus.** Pengguna bisa menambah taruhan kapan saja sampai minggu ke-11 lewat Midtrans Snap (formulir tersedia di `/dashboard` dan `/dompet` untuk siklus aktif) dengan nominal minimal **Rp10.000**; hanya satu tambahan yang boleh menunggu pembayaran. Tambahan yang sudah dibayar berlaku mulai minggu berikutnya (atau minggu 1 bila dibayar sebelum siklus mulai), dibagi rata ke minggu tersisa sampai minggu ke-12, dan ikut dihitung `finance_run` pada minggu efektifnya tanpa mengubah alokasi minggu yang sudah berjalan.

### F16. Dashboard komitmen, kotak hijau, dan pemetaan kebiasaan (P1)

1. **Kotak hijau gaya GitHub commit.** Kalender 12 minggu × 7 hari. Saat aplikasi dibuka, modal harian menampilkan visi 12 minggu dan taktik hari itu; kotak hari tersebut terisi setelah pengguna menekan **OK**. Warna kotak mengikuti waktu tekan dalam zona waktu pengguna: **02.00–09.00 hijau banget** (level 3), **09.00–12.00 hijau** (level 2), **12.00–02.00 hari berikutnya hijau muda** (level 1). Tanpa OK, kotak hari itu tetap kosong. Semakin banyak kotak hijau, semakin memotivasi.
2. **Urutan dashboard komitmen:** (a) saldo pertaruhan tersisa; (b) 3 taktik teratas yang harus diselesaikan hari ini, dengan teks "dan lihat 5 lainnya" untuk sisanya; (c) kata motivasi harian; (d) visi 12 minggu dalam bentuk list; (e) kotak hijau 12 minggu.
3. **Filter 3 taktik teratas.** Ditentukan dari waktu penyelesaian yang dipelajari (F16.4), dengan fallback ke jam mulai taktik lalu prioritas target. "Lihat 5 lainnya" membuka daftar penuh hari itu.
4. **Pemetaan kebiasaan.** Mulai minggu ke-2, server menghitung rata-rata jam penyelesaian per taktik/hari dari `tactic_logs` dan menampilkannya di dashboard (3 teratas) serta halaman Hari Ini. Ini analisis statistik deterministik dari data pengguna sendiri, bukan AI generatif dan tidak mengirim data ke pihak ketiga.
5. **Halaman Hari Ini** menampilkan taktik dan target beserta jam pengerjaan yang disarankan dari hasil pemetaan.
6. **Kata motivasi harian** diambil dari daftar kurasi internal (tanpa API pihak ketiga) dan bisa dimatikan di pengaturan.
7. **Pengingat mingguan.** Evaluasi mingguan wajib diisi dengan format PPM (F8); pengingat dikirim 3 hari sebelum hari refleksi, yaitu hari yang sama dengan hari mulai minggu pertama yang dipilih pengguna.
8. **Pertemuan pertanggungjawaban.** Jika ada partner, pengguna bisa menjadwalkan pertemuan mingguan santai untuk sharing, saling menguatkan, dan mengingatkan; tautan pertemuan opsional dan tidak wajib. Pengelolaan grup, jadwal, kehadiran, dan pengingat PPM tersedia di `/partner` (F22).

### F17. Tema dan personalisasi (P1)

1. Halaman `/pengaturan/tampilan`: pilih preset tema warna (default merah, hijau, dan preset lain), mode terang/gelap/mengikuti sistem, serta ornamen hiasan opsional (pola dekoratif, bukan gradasi).
2. Profil menampilkan karakter/orang dari avatar preset; unggah foto adalah pertanyaan terbuka.
3. Preferensi disimpan di `user_preferences` dan diterapkan sebelum render pertama (atribut di `<html>` + cookie) agar tidak berkedip.
4. Tema hanya mengubah token warna primer/permukaan; token semantik `--success`, `--warning`, `--destructive` tetap dan selalu disertai label teks. Semua preset wajib lolos kontras WCAG 2.2 AA.
5. Ornamen bisa dimatikan dan tidak boleh mengganggu keterbacaan atau mode hemat data.

### F18. PWA dan mode offline (P1)

1. Aplikasi punya manifest, service worker, ikon, dan bisa dipasang (`display: standalone`).
2. Cache shell dan data minggu berjalan ±7 hari (visi 12 minggu, target, taktik, log) dengan strategi stale-while-revalidate.
3. **Eksekusi taktik offline:** centang, hitungan, dan catatan disimpan di IndexedDB dengan `client_id` unik lalu dikirim saat online. Server idempoten (upsert per `tactic_id` + `log_date` + `client_id`).
4. **Edit taktik offline** hanya tersedia sebelum tanggal mulai siklus; perubahan disimpan lokal dan disinkronkan, konflik diselesaikan per field dengan penanda "belum tersinkron". Setelah tanggal mulai tiba, target dan taktik terkunci sesuai F6.6 sehingga perubahan hanya lewat tiket bantuan (F21).
5. Indikator status: banner "Mode offline — [n] perubahan menunggu sinkron" dan tombol "Sinkronkan sekarang".
6. Deposit, withdraw, dan tanda tangan surat komitmen tidak bisa dilakukan offline dan menampilkan pesan jelas.

### F19. Cetakan eksekusi (P1)

1. Halaman `/cetak` menghasilkan lembar A4 siap cetak: daftar taktik per hari, kolom centang, kolom bukti/catatan, dan kotak skor mingguan, mengikuti format lembar kerja yang sudah ada di dokumen Jagad.
2. Bisa mencetak 1 minggu atau 12 minggu sekaligus, dengan opsi hemat tinta (hitam-putih) dan tanpa navigasi aplikasi (`@media print`).
3. Lembar bisa diisi manual lalu dimasukkan ke aplikasi lewat pengisian mundur (F7.5); OCR belum termasuk.
4. Untuk pengguna tanpa HP di pondok/asrama, satu lembar per minggu bisa ditempel di meja; pendamping tetap bisa memakai tautan partner (F8).
5. Halaman cetak memakai cache offline (F18) sehingga tetap bisa dibuka tanpa internet setelah pernah dimuat.

### F20. Admin keuangan (P1)

1. `/admin/keuangan` untuk admin: daftar setoran, status taruhan, pool mingguan, antrean penarikan, dan tombol jalankan `finance_run` bila job terjadwal gagal.
2. **Antrean penarikan** diproses satu per satu: admin melihat nominal, tujuan, status Midtrans, lalu menandai `processing`, `paid`, atau `rejected` dengan alasan. Aksi tercatat di audit log.
3. Admin bisa melakukan koreksi saldo hanya dengan alasan wajib; koreksi menjadi baris ledger `adjustment` dan tidak mengubah baris lain.
4. Rekonsiliasi dilakukan terhadap laporan Midtrans (nominal, `order_id`, status) sebelum menandai penarikan selesai. Admin tidak bisa membaca isi visi, target, taktik, atau catatan pengguna.

### F21. Tiket bantuan (P0)

1. **Buat tiket** di `/tiket`: subjek (3–200 karakter), prioritas (`rendah`, `sedang`, `tinggi`), pesan (10–4000 karakter), dan lampiran opsional. Tiket baru berstatus `open`.
2. **Lampiran opsional** (PDF, PNG, JPEG, WebP, teks, Word, ZIP; maksimal 5 MB) diunggah ke bucket privat `ticket-attachments` di folder pengguna. Hanya pemilik tiket dan admin yang dapat mengunduhnya.
3. **Thread dan status.** Pengguna dan admin dapat saling membalas dalam satu thread; balasan admin mengubah status menjadi `dijawab`. Status yang tersedia: `open`, `dijawab`, `selesai`.
4. **Jalan keluar rencana terkunci.** Tautan pengajuan tiket dari `/rencana/target` membuka formulir `/tiket` dengan subjek, prioritas, dan konteks target/taktik yang sudah terisi.
5. **Halaman admin** `/admin/tiket` menampilkan daftar tiket urut status dan pesan terakhir; `/admin/tiket/[id]` menampilkan thread serta formulir balasan admin. Subjek tiket dan isi pesan dienkripsi `[enc]` sebelum ditulis dan didekripsi di server setelah dibaca lewat RPC `admin_ticket_*`.

### F22. Partner akuntabilitas, skor harian timbal balik, dan PPM mingguan (P1)

1. **Koneksi partner.** Di `/partner` pengguna menambahkan partner lewat email. Permintaan berstatus `pending` sampai diterima atau ditolak pihak lain (`accepted`/`declined`); satu pasangan pengguna hanya punya satu baris koneksi, permintaan ke diri sendiri ditolak, dan koneksi yang ditolak dapat diajukan ulang.
2. **Berbagi skor harian timbal balik (statistik saja).** Setiap pihak punya sakelar `share_scores` (default mati) dan ambang minimum `min_daily_score` 0–100 (default 60; UI menyarankan 60–70%). Skor harian partner hanya dikembalikan RPC `partner_daily_scores(p_days)` bila koneksi `accepted` dan **kedua** pihak mengaktifkan berbagi. Data yang dibagikan hanya tanggal, jumlah taktik terjadwal, selesai, dan persentase skor harian dalam siklus aktif; judul target/taktik, catatan, refleksi, dan visi tidak pernah dikirim. UI menandai hari dengan skor di bawah ambang partner dan menyarankan mengirim pengingat atau semangat.
3. **Obrolan.** Pesan partner (`partner_messages.body` terenkripsi `[enc]`) hanya untuk peserta koneksi `accepted`, dengan jumlah belum dibaca, status baca, dan aksi tandai sudah dibaca.
4. **Pengingat.** Pengguna dapat mengirim pengingat (`checklist`, `skor`, `ppm`, `hadir`) dengan catatan terenkripsi `[enc]`; penerima dapat menandainya sudah dibaca. Pengingat menambah skor kedekatan.
5. **Grup PPM.** Pengguna membuat grup PPM (`ppm_groups`, nama dan deskripsi `[enc]`; pemilik otomatis menjadi anggota) dan menambahkan partner yang sudah `accepted` sebagai anggota lewat RPC `add_ppm_group_member`. Anggota dapat membaca grup, jadwal, dan kehadiran grup.
6. **Jadwal PPM mingguan.** Pemilik grup menjadwalkan pertemuan berulang mingguan: hari 1–7 (1 = Senin … 7 = Minggu; tidak terikat hari mulai siklus), jam mulai, durasi 15–480 menit, zona waktu pengguna, tautan pertemuan opsional, dan catatan (`[enc]`). Halaman menghitung occurrence berikutnya dari hari dan jam tersebut.
7. **Kehadiran dan saling mengingatkan.** Setiap anggota mencatat kehadiran untuk occurrence berikutnya: `hadir`, `izin`, atau `tidak_hadir`; ringkasan jumlah hadir/izin/tidak hadir tampil ke sesama anggota. Anggota dapat mengirim pengingat kehadiran PPM ke partner yang berada di grup yang sama. Kehadiran dan pengingat tercatat sebagai interaksi.
8. **Skor kedekatan.** `partner_overview()` mengembalikan `closeness_score` 0–100 untuk koneksi `accepted`: dasar 10, +15 bila berbagi skor timbal balik, +2 per pesan (maks. 20) dan +3 per pengingat (maks. 15) dalam 30 hari, +4 per kehadiran PPM bersama (maks. 20) dalam 30 hari, dan +5 per grup bersama (maks. 10). UI menampilkan progres dan menjelaskan komponennya.
9. **Akses dan pratinjau.** `/partner` dapat dibuka pengguna terautentikasi tanpa menunggu siklus aktif atau taruhan. Semua penulisan memvalidasi koneksi `accepted` dan keanggotaan grup di RLS/RPC server.

## Model data (Supabase / PostgreSQL)

Satu siklus 12 minggu (`cycles`) menjadi akar semua data rencana; setiap tabel menyimpan `user_id` agar kebijakan RLS cukup satu baris. Taktik tidak disalin per hari seperti di spreadsheet: jadwal dihitung dari aturan taktik, dan hanya log eksekusi yang disimpan.

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| `profiles` | `id` (= `auth.users.id`), `full_name`, `timezone` (default `Asia/Jakarta`), `reminder_time`, `last_active_at` | Dibuat oleh trigger saat register |
| `cycles` | `user_id`, `long_term_horizon`, `long_term_until`, `start_date` (hari mulai minggu pertama pilihan dalam batas 1 minggu), `status` (`draft`, `active`, `review`, `archived`), `wizard_step`, `accountability_actions`, `partner_name`, `partner_email`, `vision_review_frequency`, `commitment_name`, `commitment_signed_at`, `stake_required`, `meeting_schedule`, `meeting_link` | Maksimal 1 siklus `active` per user (partial unique index); siklus baru `stake_required = true` |
| `visions` | `cycle_id`, `area`, `long_term_text`, `twelve_week_text`, `sort_order` | Ringkasan visi 12 minggu yang diselaraskan dari node `12W`; `area` berisi kode `12W.NN` untuk tampilan target |
| `ownership_answers` | `cycle_id`, `question_no` (1–9), `answer` | Unik per (`cycle_id`, `question_no`) |
| `goals` | `cycle_id`, `vision_id`, `title`, `why_important`, `what_changes`, `metric_start`, `metric_target`, `metric_current`, `metric_unit`, `sort_order` | Indikator terukur opsional |
| `tactics` | `goal_id`, `title`, `schedule_type` (`daily`, `weekdays`, `due_week`), `weekdays` (smallint[], 1 = Senin … 7 = Minggu), `due_week` (1–12), `start_time`, `end_time`, `evidence_type` (`check`, `count`, `note`), `count_target`, `active_from`, `active_until` | `active_from`/`active_until` menjaga skor minggu lalu saat taktik diedit |
| `tactic_logs` | `tactic_id`, `log_date`, `done`, `count`, `note` | Unik per (`tactic_id`, `log_date`) |
| `daily_notes` | `cycle_id`, `note_date`, `note` | Catatan harian bebas |
| `weekly_reviews` | `cycle_id`, `week_no` (1–13), `planned`, `completed`, `score`, `intentions`, `successful_techniques`, `encouragement`, `submitted_at` | Skor dibekukan (snapshot) saat refleksi dikirim |
| `time_blocks` | `cycle_id`, `weekday`, `start_time`, `end_time`, `block_type`, `label` | Model minggu kerja (P1) |
| `vision_views` | `cycle_id`, `viewed_at` | Menjawab "seberapa sering melihat visi" |
| `share_links` | `cycle_id`, `token`, `revoked_at` | Tautan baca-saja untuk partner |
| `vision_nodes` | `cycle_id`, `horizon` (`10y`, `5y`, `3y`, `1y`, `12w`), `area`, `text`, `x`, `y`, `sort_order` | `text` terenkripsi `[enc]`; posisi dan kode mengikuti horizon/urutan |
| `vision_links` | `cycle_id`, `from_node_id`, `to_node_id`, `label` | `label` terenkripsi `[enc]` berisi tipe relasi; unik per pasangan node |
| `user_preferences` | `user_id`, `theme`, `mode`, `ornament`, `avatar`, `daily_quote_enabled` | Tema dan personalisasi |
| `wallets` | `user_id`, `currency` (`IDR`), `balance_cached`, `updated_at` | Saldo adalah cache dari ledger, dijaga trigger |
| `wallet_ledger` | `user_id`, `cycle_id`, `entry_type` (`deposit`, `forfeit`, `payout`, `withdrawal`, `adjustment`), `amount` (integer rupiah), `description`, `reference_id`, `idempotency_key`, `created_at` | Append-only; unik `idempotency_key` |
| `stakes` | `cycle_id`, `amount`, `status` (`pending`, `paid`, `active`, `settled`), `midtrans_order_id`, `paid_at` | Maksimal 1 taruhan aktif per siklus |
| `stake_allocations` | `stake_id`, `week_no`, `amount`, `planned_tactics`, `per_tactic_amount` | Snapshot saat minggu dimulai |
| `stake_topups` | `stake_id`, `cycle_id`, `user_id`, `amount` (≥ 10000), `effective_week` (1–12), `status` (`pending`, `paid`, `cancelled`), `midtrans_order_id`, `snap_token`, `redirect_url`, `paid_at` | Tambahan taruhan tengah siklus; maksimal 1 `pending` per siklus |
| `forfeitures` | `allocation_id`, `tactic_id`, `amount`, `forfeited_at` | Taktik yang tidak selesai |
| `finance_runs` | `week_no`, `pool_amount`, `status`, `started_at`, `finished_at` | Job redistribusi hari Minggu |
| `payouts` | `finance_run_id`, `user_id`, `amount`, `basis_tactics` | Bagian pool per pengguna |
| `withdrawals` | `user_id`, `amount`, `status` (`requested`, `processing`, `paid`, `rejected`), `midtrans_ref`, `destination_masked`, `processed_by`, `reason`, `processed_at` | Diproses satu per satu di F20 |
| `checkins` | `cycle_id`, `checkin_date`, `first_seen_at`, `last_seen_at`, `active_seconds`, `level` (0–3), `checked_at` | `level` dari tombol OK modal harian menentukan warna kotak hijau |
| `habit_patterns` | `cycle_id`, `tactic_id`, `weekday`, `avg_completion_time`, `sample_count` | Hasil pemetaan kebiasaan minggu ≥ 2 |
| `admin_audit_logs` | `admin_id`, `action`, `target_user_id`, `reason`, `created_at` | Hanya `insert` dan `select` oleh admin |
| `tickets` | `user_id`, `subject`, `priority` (`rendah`, `sedang`, `tinggi`), `status` (`open`, `dijawab`, `selesai`), `last_message_at`, `created_at`, `updated_at` | `subject` terenkripsi `[enc]`; hanya pemilik yang bisa membaca |
| `ticket_messages` | `ticket_id`, `user_id`, `is_admin`, `body`, `attachment_path`, `attachment_name`, `created_at` | `body` terenkripsi `[enc]`; `user_id` null bila akun dihapus |
| `partner_connections` | `requester_id`, `addressee_id`, `status` (`pending`, `accepted`, `declined`), `responded_at`, `created_at` | Satu baris per pasangan (unique index pada pasangan terurut); persetujuan dua arah |
| `partner_sharing` | `connection_id`, `user_id`, `share_scores`, `min_daily_score` (0–100), `updated_at` | Pengaturan berbagi skor harian milik tiap pihak; skor terlihat hanya bila kedua pihak `share_scores = true` |
| `partner_messages` | `connection_id`, `sender_id`, `recipient_id`, `body`, `read_at`, `created_at` | `body` terenkripsi `[enc]`; hanya peserta koneksi `accepted` |
| `partner_reminders` | `connection_id`, `sender_id`, `recipient_id`, `kind` (`checklist`, `skor`, `ppm`, `hadir`), `note`, `acknowledged_at`, `created_at` | `note` terenkripsi `[enc]`; penerima menandai sudah dibaca |
| `ppm_groups` | `owner_id`, `name`, `description`, `created_at`, `updated_at` | `name`/`description` terenkripsi `[enc]`; trigger menambahkan pemilik sebagai anggota |
| `ppm_group_members` | `group_id`, `user_id`, `role` (`owner`, `member`), `joined_at` | Penambahan anggota hanya lewat RPC `add_ppm_group_member` untuk partner `accepted` |
| `ppm_meetings` | `group_id`, `created_by`, `day_of_week` (1–7), `start_time`, `duration_minutes` (15–480), `timezone`, `meet_link`, `note`, `active`, `created_at` | `meet_link`/`note` terenkripsi `[enc]`; hanya pemilik grup yang membuat/menghapus jadwal |
| `ppm_attendance` | `meeting_id`, `occurrence_date`, `user_id`, `status` (`hadir`, `izin`, `tidak_hadir`), `reminded_at`, `updated_at` | Unik per (`meeting_id`, `occurrence_date`, `user_id`); hanya anggota grup yang membaca/menulis kehadiran sendiri |

**Asumsi "hari minggu pertama".** "Hari minggu pertama" ditafsirkan sebagai tanggal hari pertama minggu ke-1 siklus 12 minggu yang dipilih pengguna, bukan khusus hari Minggu (Sunday) atau Senin (Monday). Tanggal dipilih dalam rentang inklusif hari ini sampai 7 hari ke depan; aplikasi menyarankan Jumat, Sabtu, atau Minggu karena refleksi mingguan wajib ditulis pada hari yang sama setiap minggu dan hari libur/relaksasi lebih mudah dipertahankan. Minggu ke-n adalah `start_date + (n-1) × 7 hari`; tanggal yang boleh diisi mundur memberi tenggang minggu lalu pada hari yang sama dengan hari mulai. Aturan penarikan dan maintenance hari Minggu tetap memakai hari Minggu kalender dan tidak terpengaruh pilihan ini.

**Perhitungan skor.** Fungsi Postgres `week_score(cycle_id, week_no)` membangkitkan item terjadwal dengan `generate_series` atas 7 tanggal minggu itu, mencocokkan aturan tiap taktik (`daily`, `weekdays`, `due_week`), lalu menggabungkannya dengan `tactic_logs`. Hasilnya `planned`, `completed`, dan `score`. Taktik `due_week` dihitung satu kali, di minggu tenggatnya. Logika yang sama tersedia di TypeScript (`lib/schedule.ts`) untuk tampilan harian.

**Perhitungan keuangan.** Semua nominal adalah integer rupiah (tanpa floating point). Fungsi `week_score` yang sama menjadi dasar hangus: taktik terjadwal yang tidak punya log `done` sampai batas pengisian menjadi baris `forfeitures`. `finance_run` mingguan menjumlahkan `forfeitures` menjadi `pool_amount`, lalu membagi pool secara proporsional terhadap jumlah taktik selesai tiap pengguna yang aktif minggu itu. Setiap mutasi saldo ditulis ke `wallet_ledger` dengan `idempotency_key`; `wallets.balance_cached` hanya cache yang bisa dibangun ulang dari ledger. Deposit dan withdraw memakai `order_id` Midtrans sebagai kunci idempoten. Tambahan taruhan (`stake_topups`) yang sudah `paid` dibagi rata ke minggu `effective_week` sampai 12 dan menambah porsi minggu tersebut saat `finance_run` dijalankan.

**Keamanan (RLS).**

- RLS aktif di semua tabel; kebijakan `select/insert/update/delete` memakai `user_id = auth.uid()`.
- Laporan partner (`/laporan/[token]`) dibaca di server dengan service role setelah token dicocokkan dengan `share_links` yang belum dicabut. Query hanya memilih aturan jadwal taktik (tanpa judul), status log (tanpa catatan), dan refleksi mingguan; visi, jawaban kepemilikan, dan judul target tidak pernah dimuat. Dekripsi refleksi terjadi di server karena kunci enkripsi tidak ada di database.
- Fungsi `is_admin()` membaca `auth.jwt() -> 'app_metadata' ->> 'role'`; fungsi `admin_user_overview()` dan `admin_stats()` bersifat `security definer` dan menolak pemanggil yang bukan admin.
- Tidak ada kebijakan RLS yang memberi admin akses ke tabel konten.
- `wallet_ledger`, `forfeitures`, `payouts`, dan `stakes` hanya bisa dibaca pemiliknya; penulisan hanya lewat fungsi `security definer` yang dipanggil Server Action atau job server, tidak pernah langsung dari klien.
- `wallets.balance_cached`, antrean `withdrawals`, `finance_runs`, dan koreksi saldo hanya diubah lewat fungsi admin; setiap aksi admin tercatat di `admin_audit_logs`.
- Webhook Midtrans diverifikasi di route server memakai `MIDTRANS_SERVER_KEY` dan status transaksi, bukan di klien; route webhook tidak memakai sesi pengguna.
- Tiket bantuan: RLS `tickets` dan `ticket_messages` hanya mengizinkan pemilik membaca; penulisan lewat RPC `create_ticket`/`reply_ticket`. Admin membaca dan membalas lewat RPC `admin_ticket_list`, `admin_ticket_detail`, dan `admin_reply_ticket` yang menolak non-admin. Bucket `ticket-attachments` privat, lampiran disimpan di folder `user_id`, dan hanya bisa diakses pemilik atau admin.
- Partner dan PPM: RLS aktif di `partner_connections`, `partner_sharing`, `partner_messages`, `partner_reminders`, `ppm_groups`, `ppm_group_members`, `ppm_meetings`, dan `ppm_attendance`; kebijakan memakai predikat kepemilikan/keanggotaan (`auth.uid()`), dan policy `UPDATE` selalu punya `USING` sekaligus `WITH CHECK`. Penulisan koneksi, persetujuan, berbagi, dan anggota grup lewat RPC `security definer` dengan `search_path` tetap (`''`), validasi input, serta `REVOKE`/`GRANT` eksplisit ke `authenticated` saja. `partner_daily_scores` hanya mengembalikan agregat skor harian mitra dan menolak bila berbagi tidak timbal balik; `partner_overview` tidak pernah mengembalikan isi pesan, taktik, target, atau refleksi. Kolom `[enc]` partner/PPM dienkripsi di Server Action sebelum ditulis dan didekripsi di server setelah dibaca.
- Trigger `guard_plan_lock` pada `goals` dan `tactics` menolak perubahan saat siklus aktif atau draf dengan tanggal mulai sudah tiba, kecuali pembaruan `metric_current`.
- Migrasi dikelola dengan Supabase CLI (`supabase/migrations`).

## Design system

UI dibangun dari komponen shadcn/ui di atas Tailwind CSS v4 dengan primary merah, ikon Lucide, dan tampilan datar yang mirip alat kerja, bukan landing page. Merah dipakai hemat: tombol aksi utama, status aktif, dan angka penting, agar tetap bermakna.

### Token warna

| Token | Light | Dark | Dipakai untuk |
| --- | --- | --- | --- |
| `--primary` | `oklch(0.577 0.245 27.3)` (red-600) | `oklch(0.637 0.237 25.3)` (red-500) | Tombol utama, tab aktif, cincin fokus, garis acuan 85% |
| `--primary-foreground` | `oklch(0.985 0 0)` | `oklch(0.985 0 0)` | Teks di atas merah |
| `--background` / `--card` | neutral-50 / putih | neutral-950 / neutral-900 | Permukaan |
| `--border` | neutral-200 | neutral-800 | Garis 1 px pada kartu dan tabel |
| `--success` | green-600 | green-500 | Skor ≥ 85% |
| `--warning` | amber-500 | amber-400 | Skor 70–84% |
| `--destructive` | red-800 | red-400 | Skor < 70% dan aksi hapus; selalu disertai label teks |

Base color shadcn: `neutral`. Radius: `0.5rem`. Mode gelap mengikuti sistem.

**Tema dan ornamen (F17, P1).** Pengguna dapat memilih preset tema (default merah, hijau, dan preset lain) serta ornamen hiasan datar; preset hanya mengganti token `--primary` dan permukaan, sedangkan `--success`, `--warning`, dan `--destructive` tetap. Setiap preset wajib lolos kontras AA. Ornamen bisa dimatikan.

### Tipografi dan tata letak

- Font: Plus Jakarta Sans lewat `next/font`; angka skor memakai `tabular-nums`.
- Skala: 14 px teks isi di dashboard, 16 px di wizard, 24/30 px judul halaman. Lebar teks wizard maksimal 640 px.
- Mobile-first: bottom navigation di layar kecil (Dashboard, Target, tombol tengah Hari ini, Skor, dan Menu); tombol Menu membuka `<dialog>` native berisi seluruh tautan (Visi, Dompet, Tiket, Cetak, Tampilan, Profil, serta Admin untuk admin). Sidebar di layar ≥ 1024 px.
- Target sentuh minimal 44 × 44 px untuk checkbox taktik.

### Ikon Lucide

| Konsep | Ikon |
| --- | --- |
| Visi | `Eye` |
| Target | `Target` |
| Taktik | `ListChecks` |
| Hari ini | `CalendarCheck` |
| Skor | `ChartLine` |
| Refleksi PPM | `NotebookPen` |
| Komitmen | `Handshake` |
| Partner & PPM | `Users` |
| Jadwal PPM | `CalendarClock` |
| Admin | `ShieldCheck` |
| Data terkunci | `Lock` |
| Peta visi | `Network` |
| Taruhan dan saldo | `Wallet` |
| Tema | `Palette` |
| Cetak | `Printer` |
| Tiket bantuan | `Ticket` |
| Menu navigasi | `Menu` |

### Aturan anti AI slop

- Dilarang: ikon `Sparkles`, `Stars`, `WandSparkles`, `Rocket`, dan bentuk SVG kilau sejenisnya.
- Dilarang: gradasi warna di latar, teks, tombol, atau kartu; glassmorphism; blob dekoratif; bayangan tebal. Permukaan memakai warna solid dan border 1 px.
- Dilarang: emoji di UI, ilustrasi stok 3D, dan palet ungu-biru.
- Ornamen tema (F17) hanya pola datar berulang di latar/border dengan kontras rendah dan bisa dimatikan; bukan gradasi, blob, atau ilustrasi dekoratif.
- Copy konkret tanpa jargon motivasi. Tulis angka dan tindakan: "5 dari 9 taktik selesai hari ini".
- Empty state berupa teks satu kalimat + satu tombol aksi, tanpa ilustrasi.
- Animasi hanya untuk umpan balik dengan durasi ≤ 200 ms, dan mematuhi `prefers-reduced-motion`.

## Arsitektur dan stack

Eduvive adalah satu aplikasi Next.js (App Router) yang di-deploy ke Vercel, dengan Supabase sebagai Auth dan database PostgreSQL. Pembacaan data lewat React Server Components, penulisan lewat Server Actions.

| Lapisan | Pilihan |
| --- | --- |
| Framework | Next.js 16 App Router, React 19, TypeScript strict |
| UI | Tailwind CSS v4, shadcn/ui, lucide-react |
| Validasi | zod (dipakai di Server Actions) |
| Auth dan database | Supabase Auth + PostgreSQL, `@supabase/ssr` untuk sesi berbasis cookie |
| Enkripsi | `node:crypto` AES-256-GCM (`lib/crypto.ts`) |
| Hosting | Vercel |
| Panduan agen | Modern Web Guidance (`npx modern-web-guidance@latest install`) |

### Struktur route (30 endpoint; 25 halaman utama + 5 alias `/mulai/*`)

Struktur halaman/URL pengguna berjumlah **30 endpoint** (25 halaman utama ditambah 5 alias pengalihan `/mulai/*`), sementara logika backend tetap dipisahkan melalui Server Actions dan route handler internal (`/auth/callback`, `/profil/ekspor`, `/api/midtrans/webhook`, `/api/cron/finance-run`).

#### 1. Publik dan autentikasi — 7 endpoint

| Route | Isi |
| --- | --- |
| `/` | Landing dengan tagline dan pengenalan Eduvive |
| `/login` | Masuk ke akun (F1) |
| `/register` | Membuat akun (F1) |
| `/lupa-password` | Memulai reset password (F1) |
| `/auth/reset` | Membuat password baru (F1) |
| `/offline` | Halaman pemberitahuan saat offline (F18) |
| `/laporan/[token]` | Laporan mingguan baca-saja untuk partner (F8); token tidak valid menghasilkan 404 |

#### 2. Alias onboarding lama — 5 endpoint pengalihan

Seluruh langkah wizard kini dirender di `/dashboard` (`?langkah=visi|kepemilikan|target|komitmen`); rute lama dipertahankan agar tautan yang sudah tersebar tetap bekerja.

| Route | Isi |
| --- | --- |
| `/mulai` | Mengalihkan ke `/dashboard` |
| `/mulai/visi` | Mengalihkan ke `/dashboard?langkah=visi` (F2, F14) |
| `/mulai/kepemilikan` | Mengalihkan ke `/dashboard?langkah=kepemilikan` (F3) |
| `/mulai/target` | Mengalihkan ke `/dashboard?langkah=target` (F4, F5) |
| `/mulai/komitmen` | Mengalihkan ke `/dashboard?langkah=komitmen` (F6) |

#### 3. Aplikasi pengguna — 12 endpoint

| Route | Isi |
| --- | --- |
| `/dashboard` | Onboarding 4 langkah (Visi, Kepemilikan, Target & Taktik, Komitmen dengan hari mulai minggu pertama), panel pembayaran taruhan dan tambahan taruhan, ringkasan progres, saldo pertaruhan, jumlah peserta, 3 taktik teratas, motivasi harian, visi 12 minggu, dan kotak hijau; mode pratinjau untuk siklus belum aktif; modal harian visi/taktik dengan tombol OK (F6, F9, F15, F16) |
| `/hari-ini` | Eksekusi taktik harian, target, jadwal, serta rekomendasi jam kebiasaan; mendukung mode pratinjau dan offline (F7, F16, F18) |
| `/rencana/visi` | Mengelola peta jaringan visi dalam mode teks atau mode jaringan interaktif untuk seluruh horizon tanpa penguncian visi; dapat dibaca saat draf/pratinjau; perubahan berlaku mulai minggu berikutnya (F14) |
| `/rencana/target` | CRUD target dan taktik dalam satu halaman; dapat dibaca saat draf/pratinjau; perubahan taktik berlaku mulai minggu berikutnya dengan hitung ulang nilai per taktik, lalu terkunci setelah tanggal mulai dan diarahkan ke tiket (F4, F5, F21) |
| `/skor` | Riwayat skor eksekusi mingguan 1–12 beserta refleksi mingguan format PPM dalam tabel dengan draf lokal; dapat dibaca saat pratinjau (F8) |
| `/partner` | Koneksi partner, obrolan, pengingat, skor eksekusi harian timbal balik (statistik saja), skor kedekatan, grup PPM, jadwal PPM mingguan, kehadiran, dan pengingat PPM (F22) |
| `/dompet` | Untuk siklus aktif: saldo pertaruhan, rincian mutasi, pembagian hasil, penarikan dana, dan tambahan taruhan tengah siklus; pengguna belum aktif diarahkan ke `/dashboard` (F15) |
| `/tiket` | Daftar tiket bantuan pengguna dan formulir tiket baru dengan lampiran opsional (F21) |
| `/tiket/[id]` | Detail thread tiket, balasan pengguna, dan lampiran (F21) |
| `/profil` | Nama, zona waktu, tautan partner, ekspor data JSON, dan hapus akun (F13) |
| `/pengaturan/tampilan` | Tema, warna, mode terang/gelap, ornamen, dan avatar (F17) |
| `/cetak` | Lembar eksekusi dan evaluasi mingguan siap cetak A4; dapat dibaca saat pratinjau (F19) |

#### 4. Admin — 6 endpoint

| Route | Isi |
| --- | --- |
| `/admin` | Ringkasan aktivitas dan statistik platform (F12) |
| `/admin/pengguna` | Melihat dan mengelola metadata pengguna (F12) |
| `/admin/keuangan` | Mengelola setoran, pool redistribusi, dan antrean penarikan (F20) |
| `/admin/tiket` | Daftar tiket bantuan pengguna dengan prioritas dan status (F21) |
| `/admin/tiket/[id]` | Detail thread tiket dan balasan admin (F21) |
| `/admin/audit` | Melihat riwayat aktivitas dan tindakan admin (F12) |

### Variabel lingkungan

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server saja), `NEXT_PUBLIC_APP_URL`, `DATA_ENCRYPTION_KEY` (32 byte base64, server saja), `DATA_ENCRYPTION_KEY_PREVIOUS` (opsional).

Fase P1: `MIDTRANS_SERVER_KEY` (server saja), `NEXT_PUBLIC_MIDTRANS_CLIENT_KEY`, `MIDTRANS_IS_PRODUCTION`, `CRON_SECRET` (untuk job `finance_run` dan pengingat mingguan). Tidak ada data kartu yang disimpan di server Eduvive; Midtrans Snap menangani input pembayaran.

## Kebutuhan non-fungsional

| Aspek | Kebutuhan |
| --- | --- |
| Performa | LCP < 2,5 detik di 4G untuk `/hari-ini` dan `/dashboard`; centang taktik terasa instan lewat optimistic update |
| Aksesibilitas | WCAG 2.2 AA: kontras teks ≥ 4,5:1, navigasi keyboard penuh, label pada semua input, status skor tidak hanya lewat warna |
| Keamanan | RLS di semua tabel; secret key hanya di server; token tautan partner bisa dicabut |
| Privasi | Isi rencana dienkripsi tingkat kolom (F13); admin hanya melihat metadata; pengguna bisa mengekspor (JSON) dan menghapus akun beserta datanya |
| Data partner | Skor harian yang dibagikan hanya statistik agregat dan hanya terlihat bila kedua pihak mengaktifkan berbagi; isi percakapan, pengingat, grup, dan jadwal PPM terenkripsi `[enc]` |
| Zona waktu | Semua tanggal log disimpan sebagai `date` lokal pengguna; default `Asia/Jakarta` |
| Bahasa | Bahasa Indonesia untuk seluruh UI; sapaan "kamu" |
| Perangkat | Responsif mulai lebar 360 px |
| Keuangan | Nominal integer rupiah; ledger append-only dan idempoten; webhook Midtrans terverifikasi; rekonsiliasi mingguan; tidak menyimpan data kartu |
| Offline | Tanpa jaringan, pengguna tetap bisa membuka halaman Hari Ini, mencentang taktik, dan (sebelum tanggal mulai siklus) mengedit taktik; perubahan tersinkron otomatis begitu online dengan status yang jelas |
| Cetak | Lembar A4, terbaca dalam hitam-putih, tanpa navigasi aplikasi |
| Kepatuhan | Taruhan bukan judi dan tidak ada transfer antar-pengguna; syarat dan ketentuan serta hak pengguna ditampilkan sebelum pembayaran dan bisa dibuka ulang |
| Jendela waktu | Maintenance Minggu 05.00–08.00 dan withdraw Minggu setelah 08.00 mengikuti zona waktu pengguna |

## Metrik keberhasilan

| Metrik | Target MVP | Cara mengukur |
| --- | --- | --- |
| Wizard selesai (sampai tanda tangan komitmen) | ≥ 60% dari pengguna terverifikasi | `cycles.status = active` ÷ user terverifikasi |
| Pengguna aktif harian selama siklus | ≥ 50% pengguna dengan siklus aktif mengisi checklist pada hari itu | `tactic_logs` per hari |
| Refleksi mingguan terkirim | ≥ 70% minggu memiliki `weekly_reviews.submitted_at` | Per siklus aktif |
| Bertahan sampai minggu 12 | ≥ 40% siklus yang dimulai | Siklus dengan log di minggu 12 |
| Rata-rata skor eksekusi | Dipantau; distribusi dibandingkan dengan ambang 85% | `weekly_reviews.score` |
| Konversi taruhan | ≥ 50% pengguna yang menyelesaikan 9 pertanyaan membayar taruhan | `stakes.status = active` ÷ siklus siap taruhan |
| Bertahan 12 minggu dengan taruhan | ≥ 60% siklus bertaruh mencapai minggu 12 | `stakes.status = settled` ÷ siklus bertaruh |
| Nilai hangus mingguan | Dipantau; target < 20% nilai taruhan per minggu | `forfeitures` ÷ `stake_allocations` |
| Penarikan diproses | 100% permintaan Minggu setelah 08.00 selesai < 1×24 jam | `withdrawals.processed_at` |
| Sinkronisasi offline | ≥ 99% perubahan offline tersinkron tanpa duplikat | `client_id` unik di `tactic_logs` |
| Kotak hijau harian | Dipantau; ≥ 50% hari aktif punya check-in dari tombol OK | `checkins` per hari |
| Cetakan eksekusi | Dipantau; ≥ 10% siklus aktif membuka `/cetak` | Log halaman cetak |
| Keterlibatan partner/PPM | Dipantau; ≥ 30% pengguna aktif punya minimal satu partner terhubung atau PPM terjadwal | `partner_connections.status = accepted`, `partner_sharing`, `ppm_meetings`, `ppm_attendance` |

## Tahapan rilis

1. **Fondasi** — setup Next.js, Tailwind v4, shadcn (primary merah, base neutral), Modern Web Guidance, project Supabase, migrasi tabel + RLS, F1 Autentikasi, modul enkripsi F13, deploy preview di Vercel.
2. **Wizard rencana** — F2 visi, F3 kepemilikan, F4 target, F5 taktik, F6 komitmen, dengan simpan draf.
3. **Eksekusi** — F7 checklist harian, fungsi `week_score`, F8 skor dan refleksi PPM, F9 dashboard, F12 halaman admin.
4. **Rilis MVP** — uji end-to-end, audit aksesibilitas, pengingat email, deploy produksi.
5. **Peta visi dan personalisasi** — F14 peta jaringan visi (termasuk masa pematangan 2 hari), F17 tema dan personalisasi, F10 model minggu kerja, F11 minggu ke-13.
6. **Komitmen taruhan** — F15 dompet dan Midtrans (mulai sandbox, lalu produksi), F16 dashboard komitmen/kotak hijau/pemetaan kebiasaan, F20 admin keuangan, uji rekonsiliasi dan idempotensi webhook.
7. **Offline dan cetak** — F18 PWA dan mode offline, F19 cetakan eksekusi A4, uji sinkronisasi dan cetak hitam-putih.
8. **Partner dan PPM** — F22 koneksi partner, berbagi skor harian timbal balik, obrolan, pengingat, grup PPM, jadwal dan kehadiran PPM mingguan, skor kedekatan, serta migrasi `20261220000000_partner_ppm.sql`.
9. **Setelah itu** — Google OAuth, web push, email laporan partner otomatis, unggah foto profil, ekspor gambar peta visi.

## Status implementasi (18 Desember 2026)

Kode ada di folder `eduvive/`. Cara menjalankan ada di `eduvive/README.md`.

| Fitur | Status | Catatan |
| --- | --- | --- |
| F1 Autentikasi | Selesai | Register, login, lupa dan reset password, callback email, proteksi route di `proxy.ts` |
| F2–F6 Wizard | Selesai | Seluruh langkah dirender di `/dashboard` (`?langkah=` `visi`, `kepemilikan`, `target`, atau `komitmen`), rute `/mulai/*` dialihkan; simpan draf di setiap langkah; pilihan hari mulai minggu pertama dalam batas 1 minggu; aktivasi setelah komitmen dan taruhan terverifikasi |
| F7 Eksekusi harian | Sebagian | Centang, hitungan +/−, catatan, kunci tanggal mengikuti hari refleksi pilihan pengguna di Server Action, mode pratinjau tanpa penulisan log, dan modal harian tombol OK. Belum: input jam, pengingat email |
| F8 Skor dan refleksi PPM | Selesai | Skor dihitung dari total item; snapshot disimpan saat refleksi dikirim; refleksi berupa tabel dengan draf `localStorage` |
| F9 Dashboard | Selesai | Grafik skor memakai SVG sendiri (tanpa library chart) dengan tabel alternatif untuk pembaca layar |
| Laporan partner | Selesai | Tautan token acak 32 byte, bisa dicabut, `noindex` |
| F10 Model minggu kerja | Belum | P1; tabel `time_blocks` sudah tersedia |
| F11 Minggu ke-13 | Sebagian | Pengguna di minggu 13 bisa menulis refleksi minggu 13; halaman review dan tombol siklus baru belum ada |
| F12 Halaman admin | Selesai | Ringkasan, daftar pengguna (nonaktifkan, aktifkan, hapus dengan alasan), admin tiket, audit log |
| F13 Privasi dan enkripsi | Selesai | AES-256-GCM per kolom, rotasi kunci, ekspor JSON, hapus akun mandiri |
| Mengubah rencana setelah aktif | Selesai | CRUD target/taktik sebelum tanggal mulai; setelah tanggal mulai terkunci di UI, Server Action, dan trigger database, perubahan lewat tiket |
| F14 Peta jaringan visi | Selesai | Mode teks dan kanvas React Flow interaktif (node kustom, filter horizon, relasi bertipe, tambah/hapus/urutkan) tanpa penguncian visi |
| F15 Taruhan dan dompet | Selesai | Setoran awal di `/dashboard` dan tambahan taruhan di `/dashboard`/`/dompet`, penarikan Midtrans, webhook, ledger, `finance_run`; `/dompet` hanya untuk siklus aktif |
| F16 Dashboard komitmen | Sebagian | Kotak hijau dengan tombol OK dan modal harian sudah ada; pemetaan kebiasaan (`habit_patterns`) belum dihitung |
| F17 Tema dan personalisasi | Selesai | Preset tema, mode terang/gelap, ornamen, dan avatar |
| F18 PWA dan mode offline | Selesai | Manifest, service worker, antrean IndexedDB, indikator sinkronisasi |
| F19 Cetakan eksekusi | Selesai | Halaman `/cetak` siap cetak A4 |
| F20 Admin keuangan | Selesai | Ringkasan keuangan, antrean penarikan, koreksi saldo beralasan, jalankan `finance_run` |
| F21 Tiket bantuan | Selesai | Tiket pengguna dengan lampiran, balasan admin, halaman admin tiket, dan tautan dari rencana terkunci |
| F22 Partner, skor harian, dan PPM | Selesai (perlu migrasi) | `/partner`: koneksi partner via email, obrolan dan pengingat terenkripsi, berbagi skor harian timbal balik (statistik saja) dengan ambang minimum, skor kedekatan, grup PPM, jadwal PPM mingguan, kehadiran, dan pengingat PPM; migrasi `20261220000000_partner_ppm.sql` perlu diterapkan di Supabase |
| Navigasi mobile lengkap | Selesai | Bottom nav dengan tombol Menu `<dialog>` berisi seluruh tautan, termasuk admin bila admin |

Verifikasi yang sudah dijalankan: migrasi SQL awal diuji di PGlite (19 skenario RLS, trigger, `week_score`, fungsi admin, audit log tidak bisa diubah); migrasi `20261218000000_updates.sql` dan `20261220000000_partner_ppm.sql` sudah ditinjau statis dan perlu dijalankan di Supabase. Juga lolos `tsc --noEmit`, ESLint, `next build` (termasuk rute `/partner`), dan 31 tes unit `node --test src/lib/*.test.ts` (jadwal umum non-Senin, rentang hari mulai 1 minggu, refleksi dan pengingat mengikuti hari mulai, kotak hijau, kunci rencana, label batas waktu, tambahan taruhan). Belum diuji terhadap project Supabase sungguhan, termasuk RLS/RPC partner dan PPM.

## Pertanyaan terbuka

- [ ] Sapaan di UI memakai "kamu" agar selaras dengan tagline; sembilan pertanyaan buku tetap dikutip apa adanya dengan "Anda". Perlu konfirmasi.
- [ ] Taktik bertenggat minggu ke-N: dicentang sekali di minggu tenggat saja, atau boleh dicatat setiap hari sebagai progres seperti di spreadsheet minggu 1?
- [ ] Asumsi "hari minggu pertama" sebagai tanggal hari pertama minggu ke-1 yang dipilih pengguna (bukan khusus hari Minggu atau Senin), dengan saran Jumat–Minggu, perlu dikonfirmasi.
- [ ] Apakah satu pengguna boleh menjalankan lebih dari satu siklus aktif sekaligus?
- [ ] Domain produksi dan pengirim email.
- [ ] Pool hangus dibagikan ke seluruh pengguna platform atau hanya pengguna yang menyelesaikan taktik? Dasar pembagiannya jumlah taktik selesai atau nilai taruhan?
- [ ] Uang hangus minggu berjalan dibagikan di Minggu yang sama atau minggu berikutnya? (Draft F15.5 memakai Minggu untuk pool minggu sebelumnya.)
- [ ] Batas atas tambahan taruhan tengah siklus: apakah perlu ditetapkan?
- [ ] Minimum withdraw, biaya platform/Midtrans, dan siapa yang menanggung fee, serta pajak?
- [ ] Metode pembayaran Midtrans mana yang diaktifkan (QRIS, VA, e-wallet)?
- [ ] Status hukum taruhan (bukan judi), batas usia, dan isi syarat-ketentuan perlu tinjauan hukum sebelum rilis.
- [ ] Warna primary default: tetap merah sesuai panduan agen, atau hijau seperti contoh pengguna? (F17 menyediakan preset; default belum diputuskan.)
- [ ] Unggah foto profil masuk fase ini atau cukup avatar karakter preset?
- [ ] Pada peta jaringan, node 12 minggu cukup satu induk + link silang, atau boleh banyak induk?
- [ ] Apakah siklus baru (F11) mewajibkan taruhan baru?

## Sumber

- Moran, B. P. & Lennington, M. *The 12 Week Year: Seni Bekerja Cerdas Menyelesaikan Target 12 Bulan dalam 12 Minggu* — halaman 117 (Pertanyaan-pertanyaan yang menyingkap derajat kepemilikan).
- *THE 12 WEEK YEAR - Jagad Renata.docx* — visi, tabel target/taktik/batas waktu, pertanyaan kepemilikan, laporan PPM, model minggu kerja.
- *THE 12 WEEK YEAR #1 - DAILY TODOLIST.xlsx* — checklist harian minggu 1–4, rumus skor, log bukti.
- [The 12 Week Year time management system — monday.com](https://monday.com/blog/productivity/12-week-year-time-management-system/)
- [12WY Weekly Accountability Meeting — catatan pribadi](https://ransurf.github.io/quartz/12WY-WAM)
- [Get started with Modern Web Guidance — Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/get-started)
- Brief pengguna, 17 Desember 2026 — alur utama, desain sistem, UI/UX, dan fitur pendukung wajib untuk model komitmen taruhan.
