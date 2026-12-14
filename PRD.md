# PRD Eduvive — The 12 Week Year

> **Persingkat target tahunanmu menjadi 12 minggu saja.**

Versi: 14 Desember 2026 · Sumber hidup: [PRD Eduvive di Claude Docs](https://claude.ai/artifact/WPCFa59GzN8tTsWn9rhXut)

## Ringkasan produk

**Positioning: "Persingkat target tahunanmu menjadi 12 minggu saja."** Eduvive adalah aplikasi web yang membantu pengguna memadatkan target satu tahun menjadi satu siklus 12 minggu, lalu menjalankannya lewat taktik harian dan skor eksekusi mingguan sesuai The 12 Week Year. MVP menggantikan kombinasi dokumen Word dan spreadsheet harian yang sekarang diisi manual. Tagline ini menjadi judul landing page, judul langkah pertama wizard, dan metadata SEO.

**Tujuan MVP**

- Pengguna baru menyelesaikan rencana 12 minggu (visi, kepemilikan, target, taktik, komitmen) dalam satu sesi sekitar 30–45 menit, dengan draf tersimpan otomatis.
- Pengguna mencatat eksekusi harian dalam kurang dari 1 menit per hari.
- Skor eksekusi mingguan dihitung otomatis, dengan ambang sukses 85% sesuai buku.

**Masalah yang diselesaikan (dari dokumen Jagad Renata)**

- Taktik harus disalin manual ke setiap hari dan setiap sheet minggu (`minggu 2`, `minggu 3`, `minggu 4`).
- Rumus skor rawan salah: rentang `COUNTA` berbeda antar kolom (`A5:A16` vs `C5:C15`), sehingga persentase tiap hari tidak konsisten.
- Tidak ada ringkasan 12 minggu, tren skor, atau pengingat untuk melihat visi kembali.
- Laporan Pertemuan Pertanggungjawaban Mingguan (PPM) ditulis terpisah di Word.

**Dalam ruang lingkup MVP:** login dan register, wizard penyusunan rencana, dashboard, checklist harian, skor mingguan, refleksi mingguan (format PPM), laporan partner, halaman admin, enkripsi data. Model minggu kerja (F10) dan review minggu ke-13 (F11) masuk P1.

**Di luar ruang lingkup MVP:** grup akuntabilitas multi-pengguna, aplikasi mobile native, integrasi Google Calendar, saran yang dibuat AI, pembayaran.

## Landasan metodologi

Setiap fitur Eduvive memetakan satu konsep dari buku *The 12 Week Year: Seni Bekerja Cerdas Menyelesaikan Target 12 Bulan dalam 12 Minggu* (Brian P. Moran dan Michael Lennington). Format konkretnya diambil dari dokumen kerja Jagad Renata (Word + spreadsheet harian). Prinsip dasarnya: 12 minggu diperlakukan sebagai satu "tahun", dan kemajuan diukur dari eksekusi taktik setiap minggu, bukan hanya dari hasil akhir.

| Konsep buku | Aturan yang dipakai | Wujud di Eduvive |
| --- | --- | --- |
| Visi | Visi jangka panjang (horizon bebas: 1, 3, 5 tahun, dst.) + visi 12 minggu yang wajib ada | Langkah 1 wizard; kartu visi di dashboard |
| Derajat kepemilikan | 9 pertanyaan reflektif dari buku | Langkah 2 wizard; jawaban bisa dibuka ulang kapan saja |
| Target 12 minggu | Buku menyarankan 2–3 target per siklus; setiap target punya alasan "kenapa penting" dan "apa yang berbeda jika tercapai" | Langkah 3 wizard; peringatan lunak bila lebih dari 3 target (dokumen Jagad memakai 6) |
| Taktik + batas waktu | Taktik = tindakan spesifik diawali kata kerja; batas waktu berupa setiap hari, hari tertentu tiap minggu, atau minggu ke-N | Langkah 4 wizard; otomatis menjadi checklist harian |
| Pertanggungjawaban | Pertanggungjawaban = kepemilikan atas tindakan dan hasil, bukan konsekuensi | Langkah 5: tindakan untuk memperbesar pertanggungjawaban + partner berbagi visi |
| Komitmen | Komitmen = janji untuk menjalankan tindakan, termasuk janji pada diri sendiri | Langkah 5: pernyataan komitmen ditandatangani (ketik nama) |
| Skor eksekusi mingguan | Taktik selesai ÷ taktik terjadwal minggu itu; target 85% | Dihitung otomatis setiap hari dan setiap minggu |
| Pertemuan Pertanggungjawaban Mingguan (PPM) | 3 bagian: laporan individual (hasil s.d. kini, skor, niat minggu depan), teknik yang sukses, penyemangat | Form refleksi mingguan dengan format PPM yang bisa dibagikan |
| Model minggu kerja | Strategic Block 3 jam tanpa gangguan, Buffer Block 30–60 menit, Breakout Block 3 jam | Editor jadwal mingguan per jam (04.00–23.00) |
| Minggu ke-13 | Jeda untuk review, perayaan, dan menyusun siklus berikutnya | Halaman review + tombol "Mulai siklus baru" |

Kutipan dari dokumen Jagad yang dijadikan pegangan copy: "Pengukuran tidak harus selalu rumit agar bersifat efektif. Tapi pengukuran harus tepat waktu."

## Persona pengguna

Pengguna utama adalah pelajar SMK/SMA dan mahasiswa yang punya banyak target sekaligus (sekolah, proyek, kesehatan, relasi, spiritual) dan sering kehilangan arah di tengah jalan. Persona sekunder adalah mentor atau partner akuntabilitas yang menerima laporan mingguan.

| Persona | Contoh | Kebutuhan utama | Hambatan saat ini |
| --- | --- | --- | --- |
| Pelajar dengan banyak target | Siswa SMK yang ingin naik kelas, menyelesaikan proyek software, menaikkan berat 6 kg, dan belajar trading | Satu tempat untuk visi, target, taktik, dan checklist harian | Spreadsheet manual per minggu; distraksi media sosial; tidak tahu progres total |
| Mahasiswa / profesional muda | Mahasiswa tingkat akhir yang mengejar skripsi dan magang | Prioritas jelas tiap minggu dan skor yang jujur | Rencana tahunan terasa jauh sehingga eksekusi ditunda |
| Partner akuntabilitas (sekunder) | Teman alumni atau mentor yang menerima laporan PPM | Membaca ringkasan mingguan tanpa harus login | Laporan tersebar di chat dan dokumen Word |

Jobs-to-be-done: "Saat saya merasa target saya terlalu banyak dan jauh, saya ingin tahu apa yang harus saya kerjakan hari ini dan seberapa konsisten saya minggu ini, supaya saya tetap bergerak menuju visi."

## Alur pengguna

Pengguna menyusun rencana sekali lewat wizard 5 langkah, lalu menjalankannya dalam ritme harian dan mingguan selama 12 minggu, dan menutup siklus di minggu ke-13.

```mermaid
flowchart TD
  subgraph W[Wizard penyusunan rencana, sekali per siklus]
    V[1. Visi<br/>Horizon bebas + visi 12 minggu] --> K[2. Kepemilikan<br/>9 pertanyaan reflektif]
    K --> T[3. Target<br/>2–3 target + alasan penting]
    T --> TK[4. Taktik<br/>Tindakan + batas waktu]
    TK --> C[5. Komitmen<br/>3 janji + tanda tangan]
  end
  C -- rencana aktif --> H
  subgraph S[Minggu 1–12, berulang]
    H[Checklist hari ini<br/>Centang taktik terjadwal, catat bukti] -- 7 hari --> M[Skor dan refleksi mingguan<br/>Selesai ÷ terjadwal × 100, target 85%]
    M -- minggu berikutnya --> H
  end
  M -- setelah minggu 12 --> R[Minggu ke-13<br/>Review, rayakan, susun siklus berikutnya]
  R -- siklus baru --> V
```

Rencana baru aktif setelah langkah Komitmen ditandatangani. Sebelum itu semua isian tersimpan sebagai draf. Rincian tiap langkah ada di F2–F11.

## Kebutuhan fungsional

Prioritas: **P0** wajib ada di MVP, **P1** boleh menyusul setelah MVP. Setiap langkah wizard menyimpan draf otomatis, sehingga pengguna bisa keluar dan melanjutkan.

### F1. Autentikasi (P0)

1. Register dengan nama, email, dan password (minimal 8 karakter) memakai Supabase Auth; verifikasi email wajib sebelum wizard dimulai.
2. Login email + password; login Google OAuth (P1).
3. Lupa password lewat tautan reset email.
4. Logout dari menu profil; sesi disimpan di cookie HTTP-only lewat `@supabase/ssr`.
5. Pengguna yang belum punya rencana aktif diarahkan ke wizard; yang sudah punya diarahkan ke dashboard.

### F2. Wizard visi — memancing visi (P0)

Tujuannya membuat pengguna menulis visi yang personal, bukan kalimat umum. Teknik yang dipakai: pilih horizon dulu, lalu area hidup, lalu prompt imajinatif per area, lalu menyempitkan ke 12 minggu.

1. **Horizon visi.** Pilihan 1 tahun, 3 tahun, 5 tahun, 10 tahun, atau tanggal kustom. Horizon 12 minggu selalu ada dan tidak bisa dihapus.
2. **Area hidup.** Pengguna memilih minimal 1 area dari: Studi/Karier, Kesehatan, Relasi & Keluarga, Keuangan, Spiritual, Pengembangan Diri, Kontribusi/Komunitas, atau area kustom.
3. **Prompt pemancing per area.** Satu kolom teks besar per area, dengan prompt yang bisa diganti (tombol "Prompt lain"):
    1. "Bayangkan [horizon] dari sekarang. Seperti apa hari biasamu di area [area]?"
    2. "Kalau kamu yakin tidak akan gagal, apa yang akan kamu kejar di area ini?"
    3. "Siapa yang paling merasakan perubahan jika area ini berhasil, dan apa yang mereka katakan tentangmu?"
    4. "Tulis surat singkat dari dirimu di masa depan kepada dirimu hari ini."
4. **Contoh tersembunyi.** Tautan "Lihat contoh" membuka contoh visi yang ditulis dengan gaya konkret ("Saya punya software CAD gratis dan legal untuk siswa SMK"), tidak tampil otomatis agar tidak ditiru mentah.
5. **Visi 12 minggu.** Untuk setiap area, satu pernyataan singkat: "Dari visi itu, apa yang harus terlihat nyata dalam 12 minggu?" (contoh dari dokumen Jagad: "BMI 17", "Naik kelas", "Menyelesaikan NusantaraCAD").
6. Ringkasan visi ditampilkan sebagai satu halaman yang bisa diedit sebelum lanjut.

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
2. **Partner akuntabilitas** opsional (diisi dari jawaban pertanyaan 5) dan hari laporan mingguan.
3. **Tanggal mulai** siklus, default Senin terdekat; tanggal minggu 1–12 dan minggu ke-13 dihitung otomatis.
4. **Pernyataan komitmen** dengan tiga centang wajib:
    1. "Saya akan mencatat kemajuan taktik saya setiap hari."
    2. "Saya akan menghitung skor dan menulis refleksi setiap minggu."
    3. "Saya memiliki hasil saya sendiri; saya tidak menyalahkan keadaan."
5. Pengguna mengetik nama lengkap sebagai tanda tangan; tersimpan bersama cap waktu. Setelah itu rencana berstatus **aktif** dan tidak bisa dihapus, hanya diarsipkan.
6. Taktik tetap bisa diedit setelah aktif; perubahan berlaku mulai hari berikutnya dan tercatat di riwayat agar skor minggu lalu tidak berubah.

### F7. Eksekusi harian (P0)

1. Halaman **Hari ini** menampilkan semua taktik yang terjadwal hari ini, dikelompokkan per target.
2. Satu ketukan untuk centang; taktik hitungan memakai tombol +/−; taktik catatan membuka kolom teks singkat.
3. Persentase hari ini tampil di atas ("5 dari 9 taktik, 56%").
4. Catatan harian opsional (contoh: "subuh telat, dzuhur malah tidur").
5. Pengisian mundur diizinkan untuk hari-hari dalam minggu berjalan, plus minggu lalu selama hari Senin (hari refleksi). Setelah itu data terkunci; aturan ini ditegakkan di Server Action `setLog`.
6. Pengingat harian lewat email pada jam pilihan pengguna (P1: web push).

### F8. Skor dan refleksi mingguan (P0)

1. **Skor eksekusi mingguan = jumlah taktik selesai ÷ jumlah taktik terjadwal dalam minggu itu × 100.** Spreadsheet Jagad merata-ratakan persentase harian dan membuang hari bernilai 0, sehingga skor terlihat lebih tinggi; Eduvive memakai total agar jujur.
2. Warna status: ≥ 85% hijau (sesuai target buku), 70–84% kuning, < 70% merah tua. Warna selalu disertai angka dan label.
3. **Refleksi mingguan format PPM**:
    1. Laporan individual: hasil 12 minggu sampai saat ini dan skor (terisi otomatis), lalu niat untuk minggu depan.
    2. Teknik yang sukses.
    3. Penyemangat untuk diri sendiri.
4. Tautan baca-saja untuk partner (token acak, bisa dicabut) berisi skor, refleksi, dan tren (P1: kirim otomatis lewat email).

### F9. Dashboard (P0)

1. Header: "Minggu [n] dari 12" dengan tanggal, dan sisa hari minggu ini.
2. Kartu: progres hari ini, skor minggu ini, skor rata-rata siklus, streak hari dengan skor ≥ 85%.
3. Grafik skor mingguan minggu 1–12 dengan garis acuan 85%.
4. Daftar target dengan progres taktik dan indikator terukur (contoh 2,5 / 6 kg).
5. Kartu visi yang bisa dibuka penuh; setiap pembukaan dicatat untuk pertanyaan 6.
6. Tombol aksi kontekstual: "Isi checklist hari ini", "Tulis refleksi minggu ini", "Review minggu ke-13" (setelah minggu 12).

### F10. Model minggu kerja (P1)

1. Grid 7 hari × jam 04.00–23.00, sesuai tabel di dokumen Jagad.
2. Pengguna menempatkan Strategic Block (3 jam), Buffer Block (30–60 menit), dan Breakout Block (3 jam), serta taktik yang punya jam.
3. Dapat dicetak (CSS print) untuk ditempel di meja belajar.

### F11. Minggu ke-13 dan siklus baru (P1)

1. Ringkasan siklus: skor rata-rata, minggu terbaik dan terburuk, target tercapai atau belum, perubahan indikator terukur.
2. Pertanyaan review: apa yang berhasil, apa yang tidak, apa yang dibawa ke siklus berikutnya.
3. "Mulai siklus baru" menyalin visi jangka panjang dan menawarkan menyalin target yang belum tercapai.

### F12. Halaman admin (P0)

Admin mengelola akun dan memantau kesehatan produk tanpa bisa membaca isi rencana pengguna.

1. Akses hanya untuk akun dengan `app_metadata.role = 'admin'`. Nilai ini diset lewat SQL atau service role, dan tidak bisa diubah pengguna sendiri. Route `/admin/*` dijaga di `proxy.ts` dan di setiap Server Action.
2. **Ringkasan** (`/admin`): total pengguna, pengguna terverifikasi, siklus aktif, persentase wizard selesai, pengguna aktif hari ini, rata-rata skor eksekusi agregat, dan distribusi skor (≥ 85%, 70–84%, < 70%).
3. **Daftar pengguna** (`/admin/pengguna`): nama, email, tanggal daftar, terakhir aktif, status siklus, minggu ke-n, dan pencarian berdasarkan email. Visi, target, taktik, jawaban, catatan, dan refleksi tidak pernah ditampilkan.
4. **Aksi akun**: nonaktifkan/aktifkan (ban lewat Supabase Admin API), hapus akun atas permintaan pengguna. Setiap aksi wajib diberi alasan.
5. **Audit log** (`/admin/audit`): siapa, aksi apa, akun mana, alasan, dan waktu. Hanya bisa ditambah, tidak bisa diubah atau dihapus.

### F13. Privasi dan enkripsi data (P0)

Isi rencana pengguna dienkripsi di aplikasi sebelum masuk database, sehingga dump database atau akses dashboard Supabase tidak membuka isinya.

1. **Lapisan 1:** enkripsi at-rest bawaan Supabase (AES-256) dan TLS untuk semua koneksi.
2. **Lapisan 2:** enkripsi tingkat kolom di server Next.js dengan AES-256-GCM (`node:crypto`). IV 12 byte acak per nilai, disimpan sebagai teks `v1.<iv>.<tag>.<ciphertext>` (base64url). Kunci `DATA_ENCRYPTION_KEY` hanya ada di environment Vercel, tidak di Supabase.
3. **Kolom terenkripsi:** `visions.long_term_text`, `visions.twelve_week_text`, `ownership_answers.answer`, `goals.title`, `goals.why_important`, `goals.what_changes`, `tactics.title`, `tactic_logs.note`, `daily_notes.note`, `weekly_reviews.intentions`, `weekly_reviews.successful_techniques`, `weekly_reviews.encouragement`, `cycles.accountability_actions`, `cycles.partner_name`, `cycles.partner_email`, `cycles.commitment_name`.
4. **Kolom polos** (dibutuhkan untuk skor dan statistik): aturan jadwal taktik, `done`, `count`, tanggal, dan angka skor.
5. **Rotasi kunci:** prefix versi pada ciphertext; `DATA_ENCRYPTION_KEY_PREVIOUS` dipakai untuk membaca data lama selama rotasi, lalu skrip enkripsi ulang.
6. **Admin tidak membaca konten:** halaman admin memakai fungsi `security definer` yang hanya mengembalikan metadata, dan tidak pernah memanggil fungsi dekripsi.
7. **Data minimal:** tanpa pelacak pihak ketiga; statistik dihitung dari database sendiri; log server tidak memuat isi konten.
8. **Hak pengguna:** ekspor seluruh data (sudah didekripsi) sebagai JSON dan hapus akun beserta semua datanya dari `/profil`.
9. **Konsekuensi:** kolom terenkripsi tidak bisa dicari atau diurutkan lewat SQL; urutan memakai kolom `sort_order`.

## Model data (Supabase / PostgreSQL)

Satu siklus 12 minggu (`cycles`) menjadi akar semua data rencana; setiap tabel menyimpan `user_id` agar kebijakan RLS cukup satu baris. Taktik tidak disalin per hari seperti di spreadsheet: jadwal dihitung dari aturan taktik, dan hanya log eksekusi yang disimpan.

| Tabel | Kolom penting | Catatan |
| --- | --- | --- |
| `profiles` | `id` (= `auth.users.id`), `full_name`, `timezone` (default `Asia/Jakarta`), `reminder_time`, `last_active_at` | Dibuat oleh trigger saat register |
| `cycles` | `user_id`, `long_term_horizon`, `long_term_until`, `start_date` (Senin), `status` (`draft`, `active`, `review`, `archived`), `wizard_step`, `accountability_actions`, `partner_name`, `partner_email`, `vision_review_frequency`, `commitment_name`, `commitment_signed_at` | Maksimal 1 siklus `active` per user (partial unique index) |
| `visions` | `cycle_id`, `area`, `long_term_text`, `twelve_week_text`, `sort_order` | Satu baris per area hidup |
| `ownership_answers` | `cycle_id`, `question_no` (1–9), `answer` | Unik per (`cycle_id`, `question_no`) |
| `goals` | `cycle_id`, `vision_id`, `title`, `why_important`, `what_changes`, `metric_start`, `metric_target`, `metric_current`, `metric_unit`, `sort_order` | Indikator terukur opsional |
| `tactics` | `goal_id`, `title`, `schedule_type` (`daily`, `weekdays`, `due_week`), `weekdays` (smallint[], 1 = Senin … 7 = Minggu), `due_week` (1–12), `start_time`, `end_time`, `evidence_type` (`check`, `count`, `note`), `count_target`, `active_from`, `active_until` | `active_from`/`active_until` menjaga skor minggu lalu saat taktik diedit |
| `tactic_logs` | `tactic_id`, `log_date`, `done`, `count`, `note` | Unik per (`tactic_id`, `log_date`) |
| `daily_notes` | `cycle_id`, `note_date`, `note` | Catatan harian bebas |
| `weekly_reviews` | `cycle_id`, `week_no` (1–13), `planned`, `completed`, `score`, `intentions`, `successful_techniques`, `encouragement`, `submitted_at` | Skor dibekukan (snapshot) saat refleksi dikirim |
| `time_blocks` | `cycle_id`, `weekday`, `start_time`, `end_time`, `block_type`, `label` | Model minggu kerja (P1) |
| `vision_views` | `cycle_id`, `viewed_at` | Menjawab "seberapa sering melihat visi" |
| `share_links` | `cycle_id`, `token`, `revoked_at` | Tautan baca-saja untuk partner |
| `admin_audit_logs` | `admin_id`, `action`, `target_user_id`, `reason`, `created_at` | Hanya `insert` dan `select` oleh admin |

**Perhitungan skor.** Fungsi Postgres `week_score(cycle_id, week_no)` membangkitkan item terjadwal dengan `generate_series` atas 7 tanggal minggu itu, mencocokkan aturan tiap taktik (`daily`, `weekdays`, `due_week`), lalu menggabungkannya dengan `tactic_logs`. Hasilnya `planned`, `completed`, dan `score`. Taktik `due_week` dihitung satu kali, di minggu tenggatnya. Logika yang sama tersedia di TypeScript (`lib/schedule.ts`) untuk tampilan harian.

**Keamanan (RLS).**

- RLS aktif di semua tabel; kebijakan `select/insert/update/delete` memakai `user_id = auth.uid()`.
- Laporan partner (`/laporan/[token]`) dibaca di server dengan service role setelah token dicocokkan dengan `share_links` yang belum dicabut. Query hanya memilih aturan jadwal taktik (tanpa judul), status log (tanpa catatan), dan refleksi mingguan; visi, jawaban kepemilikan, dan judul target tidak pernah dimuat. Dekripsi refleksi terjadi di server karena kunci enkripsi tidak ada di database.
- Fungsi `is_admin()` membaca `auth.jwt() -> 'app_metadata' ->> 'role'`; fungsi `admin_user_overview()` dan `admin_stats()` bersifat `security definer` dan menolak pemanggil yang bukan admin.
- Tidak ada kebijakan RLS yang memberi admin akses ke tabel konten.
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

### Tipografi dan tata letak

- Font: Plus Jakarta Sans lewat `next/font`; angka skor memakai `tabular-nums`.
- Skala: 14 px teks isi di dashboard, 16 px di wizard, 24/30 px judul halaman. Lebar teks wizard maksimal 640 px.
- Mobile-first: bottom navigation di layar kecil (Hari ini, Dashboard, Rencana, Skor, Profil); sidebar di layar ≥ 1024 px.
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
| Partner | `Users` |
| Admin | `ShieldCheck` |
| Data terkunci | `Lock` |

### Aturan anti AI slop

- Dilarang: ikon `Sparkles`, `Stars`, `WandSparkles`, `Rocket`, dan bentuk SVG kilau sejenisnya.
- Dilarang: gradasi warna di latar, teks, tombol, atau kartu; glassmorphism; blob dekoratif; bayangan tebal. Permukaan memakai warna solid dan border 1 px.
- Dilarang: emoji di UI, ilustrasi stok 3D, dan palet ungu-biru.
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

### Struktur route

| Route | Isi |
| --- | --- |
| `/` | Landing dengan tagline |
| `/login`, `/register`, `/lupa-password`, `/auth/callback`, `/auth/reset` | F1 Autentikasi |
| `/mulai/visi`, `/mulai/kepemilikan`, `/mulai/target`, `/mulai/taktik`, `/mulai/komitmen` | Wizard F2–F6 |
| `/dashboard` | F9 |
| `/hari-ini` | F7 checklist harian |
| `/rencana` | Lihat visi, target, taktik, jawaban kepemilikan |
| `/skor` | Riwayat skor mingguan 1–12 |
| `/refleksi/[minggu]` | F8 refleksi format PPM |
| `/profil` | Nama, zona waktu, tautan partner, ekspor data, hapus akun |
| `/laporan/[token]` | Laporan baca-saja untuk partner |
| `/admin`, `/admin/pengguna`, `/admin/audit` | F12, hanya untuk role admin |

### Variabel lingkungan

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server saja), `NEXT_PUBLIC_APP_URL`, `DATA_ENCRYPTION_KEY` (32 byte base64, server saja), `DATA_ENCRYPTION_KEY_PREVIOUS` (opsional).

## Kebutuhan non-fungsional

| Aspek | Kebutuhan |
| --- | --- |
| Performa | LCP < 2,5 detik di 4G untuk `/hari-ini` dan `/dashboard`; centang taktik terasa instan lewat optimistic update |
| Aksesibilitas | WCAG 2.2 AA: kontras teks ≥ 4,5:1, navigasi keyboard penuh, label pada semua input, status skor tidak hanya lewat warna |
| Keamanan | RLS di semua tabel; secret key hanya di server; token tautan partner bisa dicabut |
| Privasi | Isi rencana dienkripsi tingkat kolom (F13); admin hanya melihat metadata; pengguna bisa mengekspor (JSON) dan menghapus akun beserta datanya |
| Zona waktu | Semua tanggal log disimpan sebagai `date` lokal pengguna; default `Asia/Jakarta` |
| Bahasa | Bahasa Indonesia untuk seluruh UI; sapaan "kamu" |
| Perangkat | Responsif mulai lebar 360 px |

## Metrik keberhasilan

| Metrik | Target MVP | Cara mengukur |
| --- | --- | --- |
| Wizard selesai (sampai tanda tangan komitmen) | ≥ 60% dari pengguna terverifikasi | `cycles.status = active` ÷ user terverifikasi |
| Pengguna aktif harian selama siklus | ≥ 50% pengguna dengan siklus aktif mengisi checklist pada hari itu | `tactic_logs` per hari |
| Refleksi mingguan terkirim | ≥ 70% minggu memiliki `weekly_reviews.submitted_at` | Per siklus aktif |
| Bertahan sampai minggu 12 | ≥ 40% siklus yang dimulai | Siklus dengan log di minggu 12 |
| Rata-rata skor eksekusi | Dipantau; distribusi dibandingkan dengan ambang 85% | `weekly_reviews.score` |

## Tahapan rilis

1. **Fondasi** — setup Next.js, Tailwind v4, shadcn (primary merah, base neutral), Modern Web Guidance, project Supabase, migrasi tabel + RLS, F1 Autentikasi, modul enkripsi F13, deploy preview di Vercel.
2. **Wizard rencana** — F2 visi, F3 kepemilikan, F4 target, F5 taktik, F6 komitmen, dengan simpan draf.
3. **Eksekusi** — F7 checklist harian, fungsi `week_score`, F8 skor dan refleksi PPM, F9 dashboard, F12 halaman admin.
4. **Rilis MVP** — uji end-to-end, audit aksesibilitas, pengingat email, deploy produksi.
5. **Setelah MVP** — F10 model minggu kerja, F11 minggu ke-13, Google OAuth, web push, email laporan partner otomatis.

## Status implementasi (14 Desember 2026)

Kode ada di folder `eduvive/`. Cara menjalankan ada di `eduvive/README.md`.

| Fitur | Status | Catatan |
| --- | --- | --- |
| F1 Autentikasi | Selesai | Register, login, lupa dan reset password, callback email, proteksi route di `proxy.ts` |
| F2–F6 Wizard | Selesai | Simpan draf di setiap langkah, aktivasi setelah komitmen ditandatangani |
| F7 Eksekusi harian | Sebagian | Centang, hitungan +/−, catatan, kunci tanggal di Server Action. Belum: input jam, pengingat email |
| F8 Skor dan refleksi PPM | Selesai | Skor dihitung dari total item; snapshot disimpan saat refleksi dikirim |
| F9 Dashboard | Selesai | Grafik skor memakai SVG sendiri (tanpa library chart) dengan tabel alternatif untuk pembaca layar |
| Laporan partner | Selesai | Tautan token acak 32 byte, bisa dicabut, `noindex` |
| F10 Model minggu kerja | Belum | P1; tabel `time_blocks` sudah tersedia |
| F11 Minggu ke-13 | Sebagian | Pengguna di minggu 13 bisa menulis refleksi minggu 13; halaman review dan tombol siklus baru belum ada |
| F12 Halaman admin | Selesai | Ringkasan, daftar pengguna (nonaktifkan, aktifkan, hapus dengan alasan), audit log |
| F13 Privasi dan enkripsi | Selesai | AES-256-GCM per kolom, rotasi kunci, ekspor JSON, hapus akun mandiri |
| Mengubah rencana setelah aktif | Belum | Halaman Rencana masih baca-saja |

Verifikasi yang sudah dijalankan: migrasi SQL diuji di PGlite (19 skenario RLS, trigger, `week_score`, fungsi admin, audit log tidak bisa diubah), `tsc --noEmit`, ESLint, `next build`, tes unit `lib/schedule.ts`, dan smoke test route dengan `next start`. Belum diuji terhadap project Supabase sungguhan.

## Pertanyaan terbuka

- [ ] Sapaan di UI memakai "kamu" agar selaras dengan tagline; sembilan pertanyaan buku tetap dikutip apa adanya dengan "Anda". Perlu konfirmasi.
- [ ] Taktik bertenggat minggu ke-N: dicentang sekali di minggu tenggat saja, atau boleh dicatat setiap hari sebagai progres seperti di spreadsheet minggu 1?
- [ ] Apakah partner perlu akun sendiri dan bisa memberi komentar, atau cukup tautan baca-saja di MVP?
- [ ] Apakah satu pengguna boleh menjalankan lebih dari satu siklus aktif sekaligus?
- [ ] Domain produksi dan pengirim email.

## Sumber

- Moran, B. P. & Lennington, M. *The 12 Week Year: Seni Bekerja Cerdas Menyelesaikan Target 12 Bulan dalam 12 Minggu* — halaman 117 (Pertanyaan-pertanyaan yang menyingkap derajat kepemilikan).
- *THE 12 WEEK YEAR - Jagad Renata.docx* — visi, tabel target/taktik/batas waktu, pertanyaan kepemilikan, laporan PPM, model minggu kerja.
- *THE 12 WEEK YEAR #1 - DAILY TODOLIST.xlsx* — checklist harian minggu 1–4, rumus skor, log bukti.
- [The 12 Week Year time management system — monday.com](https://monday.com/blog/productivity/12-week-year-time-management-system/)
- [12WY Weekly Accountability Meeting — catatan pribadi](https://ransurf.github.io/quartz/12WY-WAM)
- [Get started with Modern Web Guidance — Chrome for Developers](https://developer.chrome.com/docs/modern-web-guidance/get-started)
