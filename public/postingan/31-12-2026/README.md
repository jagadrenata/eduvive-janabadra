# Eduvive Instagram Carousel — Hari 1

Editor HTML/CSS/JS untuk seluruh postingan Instagram Eduvive pada Kamis, 31 Desember 2026. Ekspor PNG/ZIP menggunakan **screenshot Chromium melalui Playwright**, bukan `html-to-image`.

## Isi proyek

- `index.html` — antarmuka editor dan preview 4:5.
- `styles.css` — sistem visual Eduvive dan layout slide.
- `app.js` — konten, ilustrasi SVG, foto, navigasi, caption, dan jembatan rendering untuk Playwright.
- `server.js` — server lokal serta API ekspor PNG/ZIP berbasis screenshot Chromium.
- `package.json` — dependensi Node.js.
- `ARAH_DESAIN_HARI_2-5.md` — arah visual dan copywriting ringkas untuk hari berikutnya. Hari 2–5 belum menjadi slide ekspor.

## Konten Hari 1

| Postingan | Slide |
|---|---:|
| Utama 1 — 2026-mu, apa kabar? | 10 |
| Sampingan 1A — Rapor 2026 | 2 |
| Sampingan 1B — Resolusi vs target 12 minggu | 1 |
| Sampingan 1C — Ganti “berhenti” jadi “mulai” | 2 |
| Sampingan 1D — Sebelum kembang api | 1 |
| Tambahan — Pertanyaan target 2027 | 1 |
| **Total** | **17** |

## Persiapan

Gunakan Node.js 18 atau lebih baru. Dari folder proyek, jalankan:

```bash
npm install
npx playwright install chromium
npm start
```

Buka alamat ini di browser:

```text
http://localhost:4173
```

Pastikan internet aktif agar Google Fonts dan foto Pexels dapat dimuat.

## Ekspor

Gunakan tombol ekspor di panel kanan:

- **Unduh slide ini** — PNG satu slide.
- **Unduh semua slide postingan** — ZIP berisi slide postingan yang sedang dipilih.
- **Unduh seluruh Hari 1** — ZIP berisi seluruh 17 slide.

Server lokal menjalankan Chromium headless. Setiap slide dirender pada viewport dan ukuran CSS native **1080 × 1350 px**, lalu diekspor dengan `locator.screenshot()` dari Playwright. Font ditunggu sampai `document.fonts.ready`, foto ditunggu sampai selesai dimuat dan terdekode, dan animasi dinonaktifkan saat screenshot.

Pada Linux yang sudah memiliki Chromium sistem, kamu juga bisa menjalankan `CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm start` setelah `npm install`.

Jangan buka `index.html` langsung dengan `file://` untuk ekspor. Jalankan `npm start` dan buka `http://localhost:4173` agar tombol ekspor dapat mengakses server Playwright.

## Endpoint ekspor (opsional)

```text
GET /api/export/current?post=0&slide=0
GET /api/export/post?post=0
GET /api/export/day
```

Indeks `post` dan `slide` dimulai dari 0. Endpoint pertama mengembalikan PNG, dua lainnya mengembalikan ZIP.

## Foto

- Slide 1 — foto secangkir teh saat senja, karya Helena Lopes: https://www.pexels.com/photo/cup-of-hot-tea-on-wooden-windowsill-during-sundown-4009901/
- Slide 3 — foto seseorang duduk di tangga batu dikelilingi tanaman, karya Nguyễn Tiến Thịnh: https://www.pexels.com/photo/contemplative-woman-sitting-on-stone-steps-outdoors-32969502/
- Slide 5 — foto mahasiswa menulis catatan belajar, karya Monstera Production: https://www.pexels.com/photo/pensive-female-student-writing-notes-while-studying-in-light-room-6237957/
- Sampingan 1C slide 1 — foto seseorang menulis rencana di buku catatan sambil menikmati kopi: https://www.pexels.com/photo/ethnic-woman-writing-notes-in-planner-with-takeaway-coffee-5999835/

Foto dimuat dari CDN Pexels dan memerlukan koneksi internet.
