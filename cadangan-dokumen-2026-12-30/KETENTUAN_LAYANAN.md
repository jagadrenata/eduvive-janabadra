# Ketentuan Layanan

**Paket Layanan, Pembayaran, dan EV Coin Eduvive**

Terakhir diperbarui: **30 Desember 2026**

> **Catatan pengelola — wajib dilengkapi sebelum publikasi.** Dokumen ini merupakan ketentuan khusus yang melengkapi [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) dan disusun berdasarkan implementasi Eduvive saat ini. Lakukan peninjauan oleh penasihat hukum sebelum publikasi resmi. Identitas pengelola, alamat, dan email resmi wajib dilengkapi sebagaimana tabel pada [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md); kontak operasional yang tersedia saat ini adalah **Tiket Bantuan** di `/tiket`.

Dokumen ini mengatur ketentuan khusus mengenai paket layanan, pembayaran, EV Coin, penukaran EV Coin menjadi rupiah, pemeliharaan layanan, dan pengembalian dana. Dokumen ini merupakan bagian tidak terpisahkan dari [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md). Istilah yang digunakan memiliki arti sebagaimana dijelaskan dalam Syarat dan Ketentuan atau di bawah ini.

Jika terjadi pertentangan antara dokumen ini dan Syarat dan Ketentuan, ketentuan dalam dokumen ini berlaku untuk hal-hal yang diatur di sini.

## 1. Definisi Tambahan

1. **Accumulated coin** adalah batas maksimum pool EV Coin yang dapat diperoleh dari penyelesaian taktik dalam satu siklus aktif sesuai paket yang berlaku. Accumulated coin bukan saldo yang otomatis masuk ke dompet.
2. **Base coin** adalah jumlah EV Coin yang diberikan untuk satu kemunculan taktik yang selesai, dihitung berdasarkan sisa accumulated coin dan sisa kemunculan taktik terjadwal.
3. **Dompet** adalah halaman `/dompet` yang menampilkan saldo, mutasi EV Coin, paket aktif, dan riwayat penukaran.
4. **Penukaran** adalah permintaan pencairan EV Coin menjadi rupiah melalui fitur Dompet sesuai ketentuan dalam dokumen ini.
5. **Midtrans** adalah penyedia layanan pembayaran pihak ketiga yang digunakan untuk memproses pembayaran paket dan/atau penukaran EV Coin.
6. **QRIS statis** adalah metode pembayaran cadangan berupa kode QRIS yang dibayar sesuai nominal paket, diikuti unggah bukti pembayaran untuk diverifikasi Admin.
7. **Siklus** adalah periode perencanaan dan eksekusi 12 minggu yang dimulai pada tanggal mulai yang ditetapkan Pengguna dan berstatus aktif.

## 2. Paket Layanan

### 2.1 Daftar Paket

| Paket | Harga | Accumulated coin | Batas pengaturan tampilan | Partnership | Mentoring dasar Admin | Pengingat cerdas harian | Skor dan rekomendasi AI |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Free** | Rp0 | 0 EV Coin | 1 | Tidak | Tidak | Tidak | Tidak |
| **Junior** | Rp90.000 | 90.000 EV Coin | 3 | Ya | Ya | Tidak | Tidak |
| **Senior** | Rp180.000 | 180.000 EV Coin | 6 | Ya | Ya | Ya | Ya |

Harga yang tercantum dalam Rupiah. Paket Free tidak dikenakan biaya.

### 2.2 Cakupan Fitur

1. **Semua paket** mencakup fitur inti perencanaan dan eksekusi 12 minggu: visi, target, taktik, jadwal harian, hari tertentu dalam minggu, bertenggat, dan periode minggu taktik, pencatatan eksekusi, skor eksekusi mingguan, refleksi mingguan format PPM, serta fitur dasar lain yang tersedia untuk paket Free di aplikasi.
2. **Paket Junior** menambahkan accumulated coin 90.000 EV Coin, partnership (undangan partner, obrolan, pengingat, streak realtime, PPM, dan persetujuan taktik), mentoring dasar dari Admin, serta 3 pengaturan tampilan.
3. **Paket Senior** mencakup seluruh fitur Junior ditambah accumulated coin 180.000 EV Coin, 6 pengaturan tampilan, pengingat cerdas harian, serta skor dan rekomendasi AI.
4. **Pengaturan tampilan** dihitung dari enam dimensi kustomisasi: warna tema, mode terang/gelap/sistem, ornamen, karakter avatar, kutipan harian, dan foto profil. Nilai bawaan/default tidak dihitung. Paket menentukan berapa banyak dimensi yang boleh berbeda dari default.
5. **Fitur cerdas/AI** dijalankan menggunakan aturan dan analisis data aktivitas di dalam Platform. Fitur tersebut merupakan alat bantu, bukan nasihat profesional, dan tidak menjamin hasil tertentu.
6. **Mentoring dasar dari Admin** diberikan melalui kanal dukungan yang tersedia di Layanan. Eduvive tidak menjamin jumlah sesi, waktu respons tertentu, atau hasil mentoring tertentu, kecuali disepakati secara terpisah.

### 2.3 Peningkatan Paket (Upgrade)

1. Pengguna dapat meningkatkan paket dari Free ke Junior atau Senior, atau dari Junior ke Senior.
2. Eduvive **tidak menyediakan penurunan paket (downgrade)** melalui aplikasi. Pengguna tidak dapat memilih paket yang sama atau lebih rendah sebagai pembelian baru.
3. Upgrade dikenakan **harga penuh paket tujuan** sesuai tabel di atas. Eduvive tidak menghitung prorata atau mengembalikan selisih harga paket sebelumnya.
4. Saat upgrade berhasil, fitur paket baru aktif dan accumulated coin yang digunakan untuk perhitungan reward taktik mengikuti paket baru. Saldo EV Coin yang sudah tercatat di Dompet tidak dihapus.
5. Admin dapat mengubah paket Pengguna untuk keperluan dukungan, koreksi, atau kompensasi dengan alasan yang tercatat di log audit. Ketentuan ini tidak mengubah hak Pengguna berdasarkan hukum yang berlaku.
6. Paket berbayar tidak menggunakan penagihan berulang otomatis. Pembayaran dilakukan satu kali untuk setiap pembelian atau upgrade paket.

### 2.4 Perubahan Harga dan Isi Paket

1. Eduvive dapat mengubah harga, fitur, atau isi paket untuk pembelian berikutnya dengan pemberitahuan melalui aplikasi atau situs.
2. Perubahan harga tidak berlaku surut terhadap pembayaran yang telah berhasil dan paket yang telah aktif sebelum tanggal perubahan.
3. Jika fitur dalam suatu paket dihentikan atau diubah secara material, Eduvive akan menginformasikan perubahan tersebut melalui aplikasi atau situs sebelum berlaku sejauh memungkinkan.

## 3. Pembayaran Paket

### 3.1 Metode Pembayaran

1. **Midtrans Snap.** Jika Midtrans dikonfigurasi, Pengguna membuat transaksi dengan nomor pesanan unik yang diawali `PKG-` dan diarahkan ke halaman pembayaran Midtrans. Status pembayaran diverifikasi melalui webhook Midtrans dan/atau pemeriksaan status transaksi.
2. **QRIS statis (cadangan).** Jika Midtrans belum dikonfigurasi atau gagal membuat transaksi, Pengguna dapat membayar melalui gambar QRIS statis sesuai nominal paket, lalu mengunggah bukti pembayaran berupa screenshot/gambar. Bukti pembayaran disimpan di penyimpanan privat dan diverifikasi oleh Admin.
3. Pengguna wajib membayar sesuai nominal dan paket yang dipilih. Pembayaran dengan nominal berbeda, bukti palsu, bukti yang tidak sesuai, atau bukti milik transaksi lain dapat ditolak.

### 3.2 Status dan Verifikasi Pembayaran

1. Pembayaran berstatus **pending** sampai terverifikasi. Paket berbayar **belum aktif** selama pembayaran masih pending.
2. Pada metode QRIS statis, bukti yang telah diunggah berstatus menunggu peninjauan Admin. Admin memverifikasi kesesuaian nominal dan mutasi pembayaran sebelum menyetujui atau menolak bukti.
3. Jika bukti QRIS disetujui, paket aktif secara otomatis dan Pengguna menerima notifikasi. Jika ditolak, Admin wajib mencantumkan alasan penolakan dan Pengguna dapat membuat pembayaran baru.
4. Untuk transaksi Midtrans yang kedaluwarsa, dibatalkan, ditolak, atau gagal, transaksi pending tidak diaktifkan dan Pengguna dapat membuat transaksi baru.
5. Eduvive hanya menyimpan data transaksi yang diperlukan seperti nomor pesanan, paket, nominal, status, metode pembayaran, dan bukti QRIS. Eduvive tidak menyimpan nomor kartu atau kredensial pembayaran sensitif; pemrosesan instrumen pembayaran dilakukan oleh Midtrans sesuai ketentuannya.

### 3.3 Satu Pembayaran Pending

1. Pengguna hanya dapat memiliki **satu pembayaran paket yang masih pending** pada satu waktu.
2. Jika terdapat pembayaran pending untuk paket yang sama, Pengguna diarahkan untuk melanjutkan pembayaran tersebut. Jika pembayaran pending untuk paket berbeda, Pengguna harus menyelesaikannya terlebih dahulu, menunggu transaksi Midtrans kedaluwarsa atau ditolak, menunggu bukti QRIS ditolak oleh Admin, atau menghubungi Admin melalui Tiket Bantuan untuk memeriksa status pembayaran sebelum membuat pembayaran baru.

### 3.4 Pembayaran untuk Paket yang Sama atau Lebih Rendah

Jika pembayaran untuk paket yang sama atau lebih rendah tetap tercatat ketika Pengguna sudah memiliki paket aktif yang lebih tinggi, sistem mempertahankan paket aktif yang lebih tinggi dan pembayaran tersebut dicatat sebagai biaya layanan Platform. Ketentuan ini berlaku sepanjang diizinkan oleh hukum yang berlaku.

### 3.5 Biaya Pihak Ketiga

Eduvive tidak memungut biaya tersembunyi di luar harga paket yang ditampilkan. Biaya yang dipungut oleh bank, penyedia dompet digital, atau penyedia pembayaran di luar kendali Eduvive dapat berlaku sesuai ketentuan penyedia tersebut.

## 4. EV Coin

### 4.1 Sifat EV Coin

1. EV Coin diterbitkan dan dikendalikan sepenuhnya oleh Platform Eduvive sebagai **poin layanan** atas penyelesaian taktik dan/atau penyesuaian Admin.
2. EV Coin **bukan** uang elektronik, mata uang kripto, efek, instrumen investasi, atau tabungan. EV Coin tidak berbunga, tidak memberikan hak atas keuntungan Platform, dan tidak memiliki nilai tukar di luar mekanisme penukaran yang diatur dalam dokumen ini.
3. EV Coin tidak dapat dipindahtangankan, dijual, atau ditukarkan antar-Pengguna. Setiap Pengguna hanya memiliki satu Dompet EV Coin yang terkait dengan Akunnya.
4. Pembayaran paket sepenuhnya menjadi biaya layanan Platform untuk fasilitas Eduvive, **bukan** taruhan, perjudian, undian, atau hadiah berbasis keberuntungan.

### 4.2 Accumulated Coin dan Base Coin

1. Accumulated coin adalah batas maksimum reward taktik yang dapat diperoleh dalam satu siklus aktif sesuai paket. Accumulated coin tidak otomatis menjadi saldo Dompet.
2. EV Coin dari taktik hanya diberikan apabila:
   - siklus berstatus aktif dan tanggal mulai telah ditetapkan;
   - taktik dijadwalkan pada siklus tersebut sesuai jadwal, periode minggu, dan rentang aktifnya, serta diselesaikan melalui metode penyelesaian yang sah;
   - paket Pengguna memiliki accumulated coin lebih dari 0; dan
   - masih terdapat sisa accumulated coin yang belum menjadi reward taktik dalam siklus aktif.
3. **Rumus base coin.** Base coin untuk satu kemunculan taktik dihitung sebagai:

   > **sisa accumulated coin ÷ sisa kemunculan taktik terjadwal mulai hari ini sampai akhir siklus**

   Kemunculan yang dihitung adalah kemunculan yang sesuai dengan jadwal, periode minggu, dan rentang aktif taktik. Kemunculan taktik yang telah lewat dan kemunculan yang sudah menerima reward diabaikan. Hasil pembagian dibulatkan ke bawah. Apabila hasil pembagian kurang dari 1 sedangkan sisa accumulated coin masih positif, base coin ditetapkan minimal 1 EV Coin. Base coin tidak dapat melebihi sisa accumulated coin.

4. Satu taktik yang selesai menerima **satu base coin** sesuai jadwalnya. Subtask, checklist, lampiran, foto, atau bukti penyelesaian tidak menambah base coin.
5. Untuk taktik bertenggat (`due_week`), reward diberikan satu kali untuk taktik tersebut apabila diselesaikan paling lambat pada akhir minggu tenggat, termasuk bila diselesaikan lebih awal sepanjang masih dalam periode aktif taktik. Penyelesaian setelah minggu tenggat berakhir tidak menghasilkan reward.
6. Untuk taktik harian atau hari tertentu dalam minggu, reward hanya diberikan untuk kemunculan pada tanggal setempat yang sesuai dengan jadwal dan berada dalam periode minggu serta rentang aktif taktik. Reward diproses untuk tanggal setempat hari ini; kemunculan dari tanggal sebelumnya yang terlewat, termasuk karena penyelesaian atau sinkronisasi data offline baru dilakukan setelah hari berganti, tidak menghasilkan reward.
7. Taktik yang tidak dieksekusi tidak memberikan base coin. Bagian accumulated coin yang tidak berhasil diraih karena taktik tidak diselesaikan tidak dapat ditukar dan tidak menjadi saldo Dompet.
8. Dalam satu siklus aktif, total EV Coin yang diperoleh dari taktik tidak pernah melebihi accumulated coin paket yang berlaku.
9. Sistem dapat melakukan rekonsiliasi berkala untuk mencatat reward yang memenuhi syarat secara idempoten, misalnya untuk taktik bertenggat atau kemunculan taktik harian/hari tertentu pada tanggal setempat hari ini yang belum tercatat. Rekonsiliasi tidak memulihkan reward untuk kemunculan taktik harian atau hari tertentu yang sudah terlewat dari tanggal setempat sebelumnya.

### 4.3 Buku Besar dan Mutasi

1. Setiap penambahan atau pengurangan EV Coin dicatat dalam buku besar (`ev_coin_ledger`) dan dapat dilihat sebagai mutasi di halaman Dompet.
2. Jenis mutasi meliputi reward taktik selesai, penukaran EV Coin, serta koreksi Admin (termasuk tambahan kompensasi atau bonus yang dicatat sebagai koreksi).
3. Saldo EV Coin pada Dompet mencerminkan saldo buku besar. Permintaan penukaran yang masih menunggu atau sedang diproses mengurangi **saldo tersedia** yang dapat ditukarkan, tetapi saldo buku besar baru dipotong ketika penukaran berstatus **Selesai ditukar**.

### 4.4 Koreksi dan Bonus Admin

1. Admin dapat memberikan koreksi positif atau negatif (termasuk tambahan kompensasi atau bonus) atau mengubah paket Pengguna dengan alasan yang wajib diisi dan tercatat di log audit.
2. Koreksi dapat dilakukan untuk memperbaiki kesalahan teknis, menyelesaikan sengketa, memberikan kompensasi, atau mencegah penyalahgunaan.
3. Pengguna dapat melihat mutasi koreksi beserta keterangannya di halaman Dompet dan mengajukan pertanyaan melalui Tiket Bantuan.

### 4.5 Penyalahgunaan EV Coin

1. Pengguna dilarang memanipulasi EV Coin melalui pencatatan taktik palsu, pemalsuan bukti penyelesaian, penggunaan otomatisasi terlarang, eksploitasi bug, pembuatan banyak Akun, kolusi tidak sah, atau cara lain yang tidak jujur.
2. Jika terdapat indikasi penyalahgunaan, Eduvive dapat menahan penukaran, mengoreksi atau membatalkan EV Coin yang tidak sah, membatasi fitur, dan/atau menangguhkan Akun sesuai [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md). Tindakan tersebut dicatat di log audit.

## 5. Penukaran EV Coin Menjadi Rupiah

### 5.1 Jendela Penukaran

1. Penukaran EV Coin menjadi rupiah hanya dapat **diminta pada hari Minggu pukul 08.00–24.00 waktu setempat Pengguna**.
2. Waktu setempat mengacu pada zona waktu yang dipilih di Profil Pengguna (WIB/Jakarta, WITA/Makassar, atau WIT/Jayapura). Jika zona waktu belum ditetapkan, sistem menggunakan `Asia/Jakarta`.
3. Validasi dilakukan oleh server berdasarkan waktu zona waktu Pengguna. Permintaan di luar jendela tersebut tidak dapat diproses, termasuk melalui pemanggilan langsung ke antarmuka pemrograman aplikasi.
4. Tidak ada pengecualian otomatis untuk hari libur atau hari besar. Permintaan di luar jendela harus diajukan kembali pada hari Minggu berikutnya.

### 5.2 Nominal, Kurs, dan Saldo Tersedia

1. Penukaran hanya dapat diajukan untuk **bilangan bulat EV Coin lebih dari 0**, maksimal sebesar saldo tersedia.
2. **Saldo tersedia** adalah saldo Dompet dikurangi jumlah permintaan penukaran yang masih berstatus menunggu diproses (`requested`) atau sedang diproses (`processing`).
3. Kurs penukaran adalah **1 EV Coin = Rp1**. Jumlah rupiah yang ditukar sesuai dengan jumlah EV Coin yang disetujui untuk ditukar.
4. Selama permintaan berstatus menunggu atau sedang diproses, jumlah EV Coin yang diminta ditahan dari saldo tersedia. Saldo pada buku besar baru dipotong ketika penukaran ditandai **Selesai ditukar** (`paid`). Jika permintaan ditolak, jumlah yang ditahan kembali tersedia.
5. Dengan mengajukan penukaran, Pengguna menyatakan bahwa EV Coin yang ditukar diperoleh secara sah dan bukan hasil pelanggaran ketentuan.

### 5.3 Tujuan Penukaran

1. Pengguna wajib mengisi tujuan penukaran berupa nama bank atau dompet digital dan nomor rekening/akun tujuan.
2. Pengguna bertanggung jawab atas kebenaran, kelengkapan, dan keaktifan data tujuan. Kesalahan data tujuan dapat menyebabkan penolakan atau keterlambatan, dan Eduvive tidak bertanggung jawab atas keterlambatan atau kegagalan transfer yang disebabkan data yang salah dari Pengguna.
3. Data tujuan yang ditampilkan di aplikasi disamarkan untuk keamanan: 12 karakter pertama, diikuti `...`, dan 4 karakter alfanumerik terakhir. Data tujuan disimpan dalam bentuk tersamar tersebut sesuai implementasi saat ini.
4. Pengguna tidak boleh menggunakan tujuan penukaran milik orang lain tanpa dasar yang sah dan persetujuan pemiliknya.

### 5.4 Status dan Pemrosesan

1. Status permintaan penukaran:
   - **Menunggu diproses** (`requested`): permintaan telah diajukan dan menunggu antrean Admin;
   - **Sedang diproses** (`processing`): Admin sedang memproses penukaran;
   - **Selesai ditukar** (`paid`): penukaran telah dibayarkan dan saldo EV Coin dipotong secara permanen;
   - **Ditolak** (`rejected`): permintaan ditolak dengan alasan yang ditampilkan di Dompet, dan saldo yang ditahan kembali tersedia.
2. Admin memproses permintaan penukaran **satu per satu** sesuai antrean. Penukaran tidak bersifat instan dan tidak memiliki jaminan waktu penyelesaian tertentu, kecuali diatur lain oleh hukum yang berlaku.
3. Untuk menandai penukaran sebagai **Selesai ditukar**, Admin wajib mencatat referensi transaksi Midtrans. Status **Selesai ditukar** dan **Ditolak** bersifat final dan tidak dapat diubah kembali.
4. Penolakan dapat disebabkan oleh data tujuan yang tidak valid, indikasi penyalahgunaan atau pelanggaran, ketidaksesuaian data, atau alasan lain yang wajar. Alasan penolakan ditampilkan di halaman Dompet.
5. Jika terdapat kendala penukaran, Pengguna dapat menghubungi Admin melalui Tiket Bantuan dengan menyertakan informasi yang relevan, tanpa pernah mengirim kata sandi atau kode verifikasi.

### 5.5 Pajak dan Biaya

Pajak, biaya bank, biaya dompet digital, atau biaya pihak ketiga lain yang timbul akibat penukaran menjadi tanggung jawab Pengguna sesuai ketentuan penyedia layanan pembayaran dan hukum yang berlaku, kecuali diatur lain oleh Eduvive atau diwajibkan hukum.

### 5.6 Penghapusan Akun dan Saldo yang Tersisa

Jika Pengguna menghapus Akun, saldo EV Coin, riwayat mutasi, dan riwayat penukaran yang terkait ikut terhapus. Pengguna disarankan menukarkan EV Coin yang diinginkan dan menyelesaikan permintaan penukaran yang masih diproses sebelum menghapus Akun. EV Coin yang belum ditukarkan tidak dapat diklaim kembali setelah Akun dihapus.

## 6. Pembatalan, Gagal Bayar, dan Pengembalian Dana

1. **Pembayaran berhasil dan paket aktif.** Pembayaran yang telah berhasil dan paketnya telah aktif tidak dapat dibatalkan atau dikembalikan secara sepihak. Eduvive tidak memberikan pengembalian dana hanya karena Pengguna berhenti menggunakan Layanan, jarang memakai fitur, atau tidak mencapai target tertentu.
2. **Kewajiban hukum dan kesalahan teknis.** Pengembalian dana dapat diberikan apabila diwajibkan oleh hukum yang berlaku, terdapat pembayaran ganda atau kelebihan bayar yang terverifikasi, atau terjadi kesalahan teknis yang menyebabkan aktivasi paket gagal dan tidak dapat diperbaiki. Permintaan diajukan melalui Tiket Bantuan dengan bukti transaksi yang cukup.
3. **Pembayaran gagal atau kedaluwarsa.** Transaksi pending yang gagal, ditolak, dibatalkan, atau kedaluwarsa tidak mengaktifkan paket. Pengguna dapat membuat transaksi baru. Tidak ada pengembalian dana karena transaksi gagal yang tidak menarik dana dari Pengguna.
4. **QRIS statis.** Jika Pengguna telah membayar QRIS tetapi bukti ditolak atau terjadi ketidaksesuaian, Pengguna dapat mengajukan peninjauan melalui Tiket Bantuan dengan menyertakan bukti pembayaran yang sah. Admin akan memeriksa mutasi dan nominal sebelum menentukan tindak lanjut.
5. **Chargeback atau sengketa pembayaran.** Pengguna tidak boleh mengajukan sengketa atau *chargeback* yang tidak berdasar. Jika penyedia pembayaran menahan atau membalik dana karena sengketa, Eduvive dapat menangguhkan fitur berbayar terkait sementara waktu sambil melakukan verifikasi.
6. **Pelanggaran ketentuan.** Penghentian Akun karena pelanggaran tidak menghapus kewajiban yang telah timbul dan tidak menimbulkan hak atas pengembalian dana, sepanjang diizinkan oleh hukum.
7. Ketentuan dalam bagian ini tidak mengurangi hak konsumen yang tidak dapat dikesampingkan berdasarkan peraturan perundang-undangan yang berlaku di Indonesia.

## 7. Pemeliharaan, Gangguan, dan Perubahan Layanan

1. **Pemeliharaan terjadwal.** Eduvive dapat melakukan pemeliharaan terjadwal untuk pembaruan sistem, migrasi basis data, atau peningkatan keamanan. Sejauh memungkinkan, Eduvive akan memberikan pemberitahuan sebelumnya melalui aplikasi, situs, atau email terdaftar.
2. **Pemeliharaan darurat.** Dalam keadaan mendesak (misalnya gangguan keamanan, kegagalan infrastruktur, atau risiko kehilangan data), Eduvive dapat menghentikan atau membatasi Layanan sementara tanpa pemberitahuan awal yang panjang. Pemberitahuan akan disampaikan sesegera mungkin setelah kondisi memungkinkan.
3. **Tidak ada jaminan ketersediaan.** Eduvive tidak menjamin Layanan bebas gangguan atau bebas kesalahan dan tidak menetapkan tingkat ketersediaan (*service level*) tertentu, kecuali diatur lain dalam perjanjian tertulis terpisah.
4. **Gangguan pada fitur berbayar.** Jika terjadi gangguan berkepanjangan yang secara langsung disebabkan oleh kelalaian Eduvive dan membuat fitur berbayar tidak dapat digunakan, Pengguna dapat menghubungi Tiket Bantuan. Eduvive dapat memberikan kompensasi yang wajar sesuai kebijakan yang berlaku, tanpa mengurangi hak Pengguna berdasarkan hukum.
5. **Pemeliharaan perangkat Pengguna.** Pengguna bertanggung jawab atas koneksi internet, perangkat, peramban, dan pembaruan yang diperlukan untuk mengakses Layanan. Gangguan yang berasal dari perangkat atau jaringan Pengguna bukan tanggung jawab Eduvive.
6. **Perubahan aturan EV Coin.** Eduvive dapat mengubah ketentuan paket, perhitungan EV Coin, jendela penukaran, atau kurs dengan pemberitahuan melalui aplikasi atau situs. Perubahan berlaku secara prospektif dan tidak mengurangi saldo EV Coin sah yang telah tercatat sebelum tanggal berlaku, kecuali diwajibkan lain oleh hukum.
7. **Keadaan memaksa.** Eduvive tidak bertanggung jawab atas keterlambatan atau kegagalan Layanan akibat keadaan di luar kendali wajar sebagaimana diatur dalam [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md).

## 8. Aturan Layanan dan Penggunaan Wajar

1. Pengguna wajib mematuhi seluruh aturan penggunaan dalam [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md), termasuk larangan penyalahgunaan fitur partner, tiket, lampiran, dan pembayaran.
2. Pengguna bertanggung jawab menjaga kerahasiaan kredensial dan tidak boleh mengakses atau mencoba mengakses Akun, Dompet, data pembayaran, atau data Pengguna lain tanpa izin.
3. Eduvive dapat melakukan pembatasan teknis yang wajar untuk mencegah penyalahgunaan, menjaga keamanan, atau memenuhi kewajiban hukum, termasuk pembatasan ukuran dan jenis file yang diunggah.
4. Pelanggaran terhadap ketentuan paket, pembayaran, atau EV Coin dapat mengakibatkan tindakan sebagaimana diatur dalam [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md) dan Bagian 4.5 dokumen ini.

## 9. Perubahan Ketentuan Layanan

1. Eduvive dapat memperbarui Ketentuan Layanan ini sewaktu-waktu untuk mencerminkan perubahan fitur, harga, metode pembayaran, atau kewajiban hukum.
2. Perubahan material akan diberitahukan melalui aplikasi, situs, atau email terdaftar sebelum atau pada saat berlaku. Tanggal "Terakhir diperbarui" akan disesuaikan.
3. Dengan tetap menggunakan Layanan setelah perubahan berlaku, Pengguna dianggap menyetujui versi terbaru. Jika tidak setuju, Pengguna dapat berhenti menggunakan Layanan dan menghapus Akun sesuai ketentuan.

## 10. Kontak dan Pengaduan

Pertanyaan atau pengaduan mengenai paket, pembayaran, EV Coin, penukaran, atau pengembalian dana dapat disampaikan melalui:

- **Tiket Bantuan** di dalam aplikasi: `/tiket`;
- **Email resmi:** `[wajib diisi sebelum publikasi]` (lihat Informasi Pengelola pada [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md)).

Sertakan informasi yang cukup seperti nomor pesanan, nominal, tanggal transaksi, atau tangkapan layar status Dompet, tanpa pernah mengirim kata sandi, kode verifikasi, atau OTP.

## Dokumen Terkait

- [Syarat dan Ketentuan](./SYARAT_DAN_KETENTUAN.md)
- [Kebijakan Privasi](./KEBIJAKAN_PRIVASI.md)
- [Gambaran Proyek](./OVERVIEW.md)
- [README](./README.md)
