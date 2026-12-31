# Ketentuan Layanan

**Paket Layanan, Pembayaran, dan EV Coin Eduvive**

Terakhir diperbarui: **30 Desember 2026**

> **Pengelola:** DigiKarta · **Alamat:** Cibukan, Sumberadi, Mlati, Sleman, DIY · **Email:** halo@digikarta.id · **Dukungan:** Tiket Bantuan `/tiket`
>
> Dokumen operasional ini bukan nasihat hukum dan sebaiknya ditinjau penasihat hukum sebelum publikasi.

Dokumen ini melengkapi [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) dan mengatur paket, pembayaran, EV Coin, penukaran, pemeliharaan, dan pengembalian dana. Jika bertentangan, dokumen ini berlaku untuk hal yang diatur khusus di sini.

## 1. Definisi

**Accumulated coin** adalah batas maksimum EV Coin dari taktik dalam satu siklus aktif sesuai paket, bukan saldo otomatis. **Base coin** adalah EV Coin untuk satu kemunculan taktik selesai. **Dompet** adalah halaman `/dompet`. **Penukaran** adalah pencairan EV Coin menjadi rupiah. **Midtrans** adalah penyedia pembayaran. **QRIS statis** adalah pembayaran cadangan memakai kode QRIS dan unggah bukti. **Siklus** adalah periode 12 minggu aktif milik Pengguna.

## 2. Paket Layanan

| Paket | Harga | Accumulated coin | Pengaturan tampilan | Partnership | Mentoring dasar | Pengingat cerdas | Skor & rekomendasi AI |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Free** | Rp0 | 0 | 1 | Tidak | Tidak | Tidak | Tidak |
| **Junior** | Rp90.000 | 90.000 | 3 | Ya | Ya | Tidak | Tidak |
| **Senior** | Rp180.000 | 180.000 | 6 | Ya | Ya | Ya | Ya |

1. Semua paket mencakup fitur inti 12 minggu: visi, target, taktik, jadwal, pencatatan eksekusi, skor mingguan, dan refleksi PPM.
2. Junior menambah partnership (undangan, obrolan, pengingat, streak, PPM, persetujuan taktik), mentoring dasar Admin, dan 3 pengaturan tampilan.
3. Senior mencakup Junior ditambah 6 pengaturan tampilan, pengingat cerdas harian, serta skor dan rekomendasi AI.
4. Pengaturan tampilan mencakup enam dimensi: warna tema, mode terang/gelap/sistem, ornamen, avatar, kutipan harian, dan foto profil. Nilai default tidak dihitung.
5. Fitur cerdas memakai aturan dan analisis data aktivitas dalam Platform, bukan nasihat profesional, dan tidak menjamin hasil. Mentoring dasar diberikan melalui kanal dukungan tanpa jaminan jumlah sesi, waktu respons, atau hasil tertentu.
6. **Upgrade:** hanya Free → Junior/Senior atau Junior → Senior. Tidak ada downgrade atau pembelian paket sama/lebih rendah. Upgrade dikenakan harga penuh tanpa prorata/pengembalian selisih. Setelah upgrade, accumulated coin mengikuti paket baru; saldo Dompet tidak dihapus.
7. Admin dapat mengubah paket dengan alasan tercatat di log audit. Paket berbayar bukan langganan: tidak ada penagihan berulang otomatis.
8. Harga dan isi paket dapat berubah untuk pembelian berikutnya dengan pemberitahuan; perubahan tidak berlaku surut bagi paket yang sudah aktif.

## 3. Pembayaran Paket

1. **Midtrans Snap** membuat transaksi dengan nomor pesanan unik `PKG-`; status diverifikasi melalui webhook dan/atau pemeriksaan status.
2. **QRIS statis** tersedia bila Midtrans belum dikonfigurasi atau gagal. Pengguna membayar sesuai nominal dan mengunggah bukti; bukti disimpan privat dan diverifikasi Admin. Nominal berbeda, bukti palsu, atau bukti transaksi lain dapat ditolak.
3. Paket berbayar belum aktif selama pembayaran **pending**. Bukti QRIS yang disetujui mengaktifkan paket; penolakan disertai alasan dan Pengguna dapat membuat pembayaran baru. Transaksi Midtrans yang kedaluwarsa, dibatalkan, ditolak, atau gagal tidak mengaktifkan paket.
4. Pengguna hanya dapat memiliki **satu pembayaran pending**. Untuk paket sama, lanjutkan pembayaran tersebut. Untuk paket berbeda, selesaikan/tunggu kedaluwarsa, tunggu bukti QRIS ditolak, atau hubungi Admin sebelum membuat pembayaran baru.
5. Jika pembayaran paket sama/lebih rendah tercatat saat paket lebih tinggi aktif, paket tinggi tetap dipertahankan dan pembayaran dicatat sebagai biaya layanan, sepanjang diizinkan hukum.
6. Tidak ada biaya tersembunyi di luar harga paket. Biaya bank, dompet digital, atau penyedia pembayaran mengikuti ketentuan penyedia. Eduvive tidak menyimpan nomor kartu atau kredensial pembayaran sensitif.

## 4. EV Coin

### 4.1 Sifat

EV Coin adalah **poin layanan** atas taktik selesai dan/atau koreksi Admin. EV Coin bukan uang elektronik, kripto, efek, investasi, atau tabungan; tidak berbunga, tidak memberi hak atas keuntungan Platform, dan tidak dapat dipindahtangankan atau ditukar antar-Pengguna. Setiap Pengguna memiliki satu Dompet. Pembayaran paket adalah biaya layanan, bukan taruhan, perjudian, undian, atau hadiah berbasis keberuntungan.

### 4.2 Perolehan dan Base Coin

EV Coin dari taktik diberikan bila siklus aktif dan bertanggal mulai, taktik dijadwalkan sesuai periode minggu/rentang aktif dan diselesaikan secara sah, paket memiliki accumulated coin, dan masih ada sisa pool.

> **Base coin = sisa accumulated coin ÷ sisa kemunculan taktik terjadwal mulai hari ini sampai akhir siklus.**

Kemunculan yang dihitung mengikuti jadwal, periode minggu, dan rentang aktif; kemunculan lampau dan yang sudah diberi reward diabaikan. Hasil dibulatkan ke bawah; bila kurang dari 1 tetapi pool masih positif, base coin minimal 1; base coin tidak melebihi sisa pool.

- Satu kemunculan selesai mendapat satu base coin. Subtask, checklist, lampiran, foto, atau bukti tidak menambah base coin.
- Taktik bertenggat (`due_week`) diberi reward sekali bila selesai paling lambat akhir minggu tenggat, termasuk bila lebih awal dalam periode aktif. Terlambat tidak mendapat reward.
- Taktik harian/hari tertentu hanya diberi reward untuk kemunculan pada tanggal setempat **hari ini** yang sesuai jadwal, periode minggu, dan rentang aktif. Kemunculan tanggal sebelumnya yang terlewat — termasuk karena sinkronisasi offline setelah hari berganti — tidak menghasilkan reward.
- Taktik yang tidak dikerjakan tidak memberi EV Coin; pool yang tidak diraih tidak dapat ditukar. Total reward per siklus aktif tidak pernah melebihi accumulated coin.
- Rekonsiliasi berkala dapat mencatat reward yang memenuhi syarat secara idempoten, tetapi tidak memulihkan kemunculan harian/hari tertentu yang sudah terlewat.

### 4.3 Buku Besar, Koreksi, dan Penyalahgunaan

Setiap mutasi dicatat di `ev_coin_ledger` dan terlihat di Dompet: reward taktik, penukaran, serta koreksi Admin (termasuk kompensasi atau bonus). Saldo Dompet mengikuti buku besar; permintaan penukaran yang menunggu/diproses mengurangi **saldo tersedia**, dan buku besar baru dipotong saat status **Selesai ditukar**. Admin dapat memberi koreksi positif/negatif atau mengubah paket dengan alasan wajib dan audit. Pengguna dapat melihat mutasi dan bertanya melalui Tiket.

Dilarang memanipulasi EV Coin melalui pencatatan/bukti palsu, bot, eksploitasi bug, banyak Akun, kolusi, atau cara tidak jujur. Eduvive dapat menahan penukaran, mengoreksi/membatalkan EV Coin tidak sah, membatasi fitur, dan/atau menangguhkan Akun dengan catatan audit.

## 5. Penukaran EV Coin

1. **Waktu:** hanya hari **Minggu pukul 08.00–24.00 waktu setempat Pengguna** sesuai zona waktu Profil (WIB/WITA/WIT; default `Asia/Jakarta`), divalidasi server. Tidak ada pengecualian otomatis untuk hari libur; ajukan kembali Minggu berikutnya.
2. **Nominal dan kurs:** bilangan bulat lebih dari 0, maksimal sebesar saldo tersedia (saldo Dompet dikurangi penukaran `requested`/`processing`). Kurs **1 EV Coin = Rp1**. Jumlah yang diminta ditahan dari saldo tersedia; buku besar dipotong saat `paid`. Jika ditolak, jumlah kembali tersedia. Pengajuan berarti EV Coin diperoleh secara sah.
3. **Tujuan:** nama bank/dompet digital dan nomor rekening/akun. Pengguna bertanggung jawab atas kebenaran dan keaktifan data. Data tujuan disimpan tersamar: 12 karakter pertama + `...` + 4 karakter alfanumerik terakhir. Dilarang memakai rekening orang lain tanpa dasar dan persetujuan.
4. **Status:** `requested` (menunggu), `processing` (diproses), `paid` (selesai ditukar), `rejected` (ditolak dengan alasan). Admin memproses satu per satu tanpa jaminan waktu. `paid` wajib mereferensikan transaksi Midtrans; `paid` dan `rejected` final. Penolakan dapat terjadi karena data tidak valid, pelanggaran, ketidaksesuaian, atau alasan wajar lain.
5. **Pajak/biaya:** pajak dan biaya bank/dompet/pihak ketiga menjadi tanggungan Pengguna sesuai ketentuan penyedia dan hukum, kecuali ditentukan lain oleh Eduvive atau hukum.
6. **Hapus Akun:** saldo EV Coin, mutasi, dan riwayat penukaran ikut terhapus. Tukarkan saldo dan selesaikan penukaran sebelum menghapus Akun; saldo yang belum ditukar tidak dapat diklaim kembali.

## 6. Pembatalan dan Pengembalian Dana

1. Pembayaran yang berhasil dan paketnya aktif tidak dapat dibatalkan/dikembalikan secara sepihak, termasuk karena berhenti memakai Layanan atau tidak mencapai target.
2. Pengembalian dana dapat diberikan bila diwajibkan hukum, ada pembayaran ganda/kelebihan yang terverifikasi, atau kesalahan teknis membuat aktivasi gagal dan tidak dapat diperbaiki. Ajukan melalui Tiket dengan bukti transaksi.
3. Transaksi gagal/kedaluwarsa tidak mengaktifkan paket dan tidak menimbulkan pengembalian dana bila dana tidak ditarik.
4. Bila QRIS sudah dibayar tetapi bukti ditolak/tidak cocok, ajukan peninjauan melalui Tiket dengan bukti sah; Admin memeriksa mutasi dan nominal.
5. Dilarang mengajukan *chargeback* tanpa dasar. Bila penyedia menahan/membalik dana karena sengketa, Eduvive dapat menangguhkan fitur berbayar sementara untuk verifikasi.
6. Penghentian karena pelanggaran tidak menimbulkan hak pengembalian dana sepanjang diizinkan hukum. Bagian ini tidak mengurangi hak konsumen yang tidak dapat dikesampingkan menurut hukum Indonesia.

## 7. Pemeliharaan, Gangguan, dan Perubahan

1. Pemeliharaan terjadwal diupayakan diberitahukan sebelumnya melalui aplikasi/situs/email. Pemeliharaan darurat (keamanan, kegagalan infrastruktur, risiko kehilangan data) dapat dilakukan tanpa pemberitahuan awal dan diberitahukan sesegera mungkin.
2. Tidak ada jaminan bebas gangguan atau tingkat ketersediaan (*SLA*) tertentu kecuali perjanjian tertulis terpisah.
3. Jika gangguan berkepanjangan yang langsung disebabkan kelalaian Eduvive membuat fitur berbayar tidak dapat digunakan, hubungi Tiket; Eduvive dapat memberi kompensasi wajar sesuai kebijakan tanpa mengurangi hak hukum Pengguna.
4. Gangguan perangkat, peramban, atau jaringan Pengguna bukan tanggung jawab Eduvive.
5. Aturan paket, perhitungan EV Coin, jendela penukaran, atau kurs dapat diubah dengan pemberitahuan dan berlaku prospektif tanpa mengurangi saldo sah yang tercatat, kecuali diwajibkan hukum. Keadaan memaksa mengikuti [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md).

## 8. Penggunaan Wajar dan Perubahan Ketentuan

Pengguna wajib mematuhi [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md), menjaga kredensial, dan mematuhi pembatasan teknis yang wajar (termasuk ukuran/jenis file). Pelanggaran dapat dikenai tindakan sesuai Syarat dan Ketentuan serta Bagian 4.3.

Ketentuan Layanan dapat diperbarui sewaktu-waktu. Perubahan material diberitahukan melalui aplikasi/situs/email sebelum atau saat berlaku dan tanggal diperbarui. Penggunaan berkelanjutan berarti menyetujui versi terbaru; jika tidak setuju, berhenti dan hapus Akun.

## 9. Kontak

- **Tiket Bantuan:** `/tiket`
- **Email:** halo@digikarta.id
- **Pengelola:** DigiKarta, Cibukan, Sumberadi, Mlati, Sleman, DIY

Sertakan nomor pesanan, nominal, tanggal transaksi, atau tangkapan layar Dompet bila relevan. Jangan pernah mengirim kata sandi, kode verifikasi, atau OTP.

**Dokumen terkait:** [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) · [Kebijakan Privasi](./KEBIJAKAN_PRIVASI.md)
