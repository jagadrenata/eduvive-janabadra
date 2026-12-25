# Eduvive

> Persingkat target tahunanmu menjadi 12 minggu saja.

Aplikasi perencanaan dan pelacakan eksekusi berbasis metode *The 12 Week Year* (Brian P. Moran & Michael Lennington) untuk pelajar dan mahasiswa. Spesifikasi lengkap ada di [`../PRD.md`](../PRD.md).

Stack: Next.js 16 (App Router, Cache Components), Supabase (Postgres, Auth, RLS), shadcn/ui (Radix), Tailwind CSS v4, lucide-react. Target deploy: Vercel.

## Menjalankan secara lokal

1. **Install dependensi**

   ```bash
   npm install
   ```

2. **Buat project Supabase**, lalu jalankan seluruh migrasi di `supabase/migrations/` secara berurutan. Pilih salah satu:
   - Supabase CLI: `supabase link --project-ref <ref>` lalu `supabase db push`
   - Dashboard: SQL Editor, tempel dan jalankan setiap file migrasi sesuai urutan nama.

   Migrasi terakhir menyiapkan paket layanan, EV Coin, streak partner, notifikasi/push, dan publication realtime Supabase.

3. **Atur Auth** di dashboard Supabase:
   - Authentication → URL Configuration: *Site URL* = `NEXT_PUBLIC_APP_URL`, tambahkan `<APP_URL>/auth/callback` ke *Redirect URLs*.
   - Template email *Confirm signup* dan *Reset password* boleh memakai `{{ .ConfirmationURL }}` bawaan; route `/auth/callback` menangani `code` maupun `token_hash`.

4. **Isi environment** dengan menyalin `.env.example` ke `.env.local`. Buat kunci enkripsi:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Simpan `DATA_ENCRYPTION_KEY` di password manager tim. Kunci yang hilang berarti semua visi, target, taktik, dan catatan pengguna tidak bisa dibaca lagi.

   Variabel lain di `.env.example` mengatur:
   - **Midtrans Snap** (`MIDTRANS_SERVER_KEY`, `MIDTRANS_IS_PRODUCTION`): pembayaran paket Junior/Senior. Daftarkan URL webhook `<NEXT_PUBLIC_APP_URL>/api/midtrans/webhook` di dashboard Midtrans. Pembayaran paket adalah biaya layanan platform, bukan taruhan atau hadiah.
   - **QRIS statis cadangan** (`NEXT_PUBLIC_QRIS_IMAGE_URL`): bila Midtrans belum dikonfigurasi atau gagal membuat transaksi, pengguna membayar lewat gambar QRIS statis lalu mengunggah screenshot bukti pembayaran. Ganti `public/qris-static.svg` atau isi `NEXT_PUBLIC_QRIS_IMAGE_URL` dengan gambar QRIS merchant resmi. Admin menyetujui atau menolak bukti di halaman **Admin → Keuangan**; persetujuan mengaktifkan paket otomatis. Bukti disimpan di bucket privat `payment-proofs`.
   - **Firebase Cloud Messaging** (`NEXT_PUBLIC_FIREBASE_*`, `FIREBASE_SERVICE_ACCOUNT_*`): notifikasi push untuk web/PWA, Android/iOS, dan desktop. Ambil konfigurasi web app dan VAPID key dari Firebase Console, lalu isi service account server untuk pengiriman latar belakang.
   - **`CRON_SECRET`**: bearer secret untuk `/api/cron/daily` (rekonsiliasi EV Coin dan pengingat AI paket Senior) serta `/api/cron/push` (pengiriman antrean push). Jadwal cron dijalankan lewat GitHub Actions (`.github/workflows/cron-daily.yml` dan `cron-push.yml`); untuk penjadwal lain, panggil endpoint dengan header `Authorization: Bearer <CRON_SECRET>`.

5. **Jalankan**

   ```bash
   npm run dev
   ```

## Menjadikan akun sebagai admin

Peran admin disimpan di `app_metadata` (hanya bisa diubah dengan service role, bukan oleh pengguna). Jalankan di SQL Editor, lalu minta admin keluar dan masuk lagi:

```sql
update auth.users
set raw_app_meta_data = raw_app_meta_data || '{"role":"admin"}'
where email = 'admin@contoh.sch.id';
```

Admin hanya melihat agregat dan metadata akun (email, tanggal daftar, status siklus). Konten pengguna tidak bisa dibaca admin: RLS menolaknya dan isinya terenkripsi. Setiap aksi admin (nonaktifkan, aktifkan, hapus) wajib beralasan dan tercatat di audit log yang tidak bisa diubah.

## Privasi dan enkripsi

- Kolom bertanda `[enc]` di file migrasi dienkripsi di server dengan AES-256-GCM (`src/lib/crypto.ts`) sebelum masuk database. Format: `v1.<iv>.<tag>.<ciphertext>`.
- **Rotasi kunci:** pindahkan kunci lama ke `DATA_ENCRYPTION_KEY_PREVIOUS`, isi `DATA_ENCRYPTION_KEY` dengan kunci baru. Data lama tetap terbaca; data yang disimpan ulang memakai kunci baru.
- RLS aktif di semua tabel. `createServiceClient()` (`SUPABASE_SECRET_KEY` di server) hanya dipakai untuk integrasi tepercaya tanpa sesi pengguna: webhook dan settlement pembayaran paket, cron EV Coin/pengingat/push, Auth Admin API (ban/hapus akun), serta halaman laporan partner `/laporan/[token]`. Halaman admin membaca agregat lewat RPC `admin_*`, tidak pernah membuka tabel konten pengguna.
- Pengguna bisa mengekspor seluruh datanya (JSON) dan menghapus akunnya sendiri dari halaman Profil.
- Alur onboarding 7 langkah di `/dashboard` menetapkan tanggal mulai hanya di langkah terakhir, setelah komitmen ditandatangani, cara main dibaca, dan paket dipilih. Paket Junior/Senior membuka partnership, mentoring, tampilan tambahan, EV Coin, serta fitur AI sesuai tingkat paket. Pembayaran paket dan penukaran EV Coin mengikuti ketentuan layanan di halaman Dompet.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm run typecheck` | Pemeriksaan tipe (`tsc --noEmit`) |
| `npm test` | Tes unit logika jadwal dan skor (`src/lib/*.test.ts`, Node 23+) |
| `npm run test:e2e` | Tes E2E Playwright (publik, webhook, aksesibilitas axe 360px, dan alur akun bila `E2E_EMAIL`/`E2E_PASSWORD` diisi) |

### Tes E2E dan CI

Pasang browser Playwright sekali di mesin lokal (dependensi Playwright tidak disertakan di `package.json` agar `npm ci` tetap ringan):

```bash
npm install --no-save @playwright/test@1.55.0 @axe-core/playwright@4.10.2
npx playwright install --with-deps chromium
npm run build
npm run test:e2e
```

`playwright.config.mjs` menjalankan `npm run start` lalu menguji viewport 360 px. Isi `E2E_EMAIL` dan `E2E_PASSWORD` (opsional, jangan commit) untuk menguji onboarding, centang taktik, antrean offline, refleksi, laporan siklus, partner, serta pengukuran LCP `/dashboard` dan `/hari-ini`. Tanpa kredensial, tes alur akun dilewati otomatis dan laporan LCP muncul di log.

Workflow `.github/workflows/ci.yml` menjalankan lint, typecheck, tes unit, build, lalu Playwright (termasuk axe dalam mode terang dan gelap) pada setiap push/PR. Isi secret `E2E_EMAIL` dan `E2E_PASSWORD` di GitHub Actions agar tes akun ikut berjalan di CI.

## Deploy ke Vercel

Import repo, isi semua variabel dari `.env.example` di *Project Settings → Environment Variables* (`SUPABASE_SECRET_KEY`, `DATA_ENCRYPTION_KEY`, `MIDTRANS_SERVER_KEY`, `CRON_SECRET`, dan `FIREBASE_SERVICE_ACCOUNT_*` jangan diberi prefix `NEXT_PUBLIC_`), lalu deploy. Perbarui *Site URL* dan *Redirect URLs* Supabase, webhook Midtrans, serta konfigurasi Firebase ke domain produksi.

Cron dijalankan oleh GitHub Actions:

- `.github/workflows/cron-daily.yml` memanggil `/api/cron/daily` setiap hari pukul 23:00 UTC (06:00 WIB).
- `.github/workflows/cron-push.yml` memanggil `/api/cron/push` setiap 5 menit.

Atur di *GitHub repo → Settings → Secrets and variables → Actions*: secret `CRON_SECRET` (nilai sama dengan di Vercel) dan repository variable (atau secret) `APP_URL` berisi domain produksi, misalnya `https://eduvive.app`. Kedua workflow juga bisa dijalankan manual lewat tab *Actions*. Catatan: scheduler GitHub Actions bisa terlambat beberapa menit dan otomatis nonaktif setelah 60 hari tanpa aktivitas repo; buka tab *Actions* untuk mengaktifkannya kembali bila perlu.

## Struktur

```
src/
  app/
    page.tsx               landing
    (auth)/                login, register, lupa password
    auth/                  callback email, reset password
    mulai/                 pengalihan ke wizard onboarding 7 langkah di /dashboard
    (app)/                 dashboard, hari-ini, rencana, skor, refleksi, partner, dompet, notifikasi, pengaturan, admin
    api/midtrans/webhook/  webhook pembayaran paket
    api/cron/              cron harian EV Coin/pengingat AI dan pengiriman push
    laporan/[token]/       laporan baca-saja untuk partner
  components/              komponen UI mobile-first, bottom nav, dialog sheet, notifikasi, paket
  lib/
    schedule.ts            aturan jadwal dan skor mingguan (murni, dites)
    packages.ts            katalog paket, EV Coin, batas tampilan, jendela penukaran Minggu
    streak.ts              milestone dan berbagi streak partner
    crypto.ts              enkripsi kolom
    data.ts                akses data + dekripsi
    supabase/server.ts     klien SSR, service role, dan admin Auth
    firebase-client.ts     registrasi FCM di perangkat
    firebase-admin.ts      pengiriman push FCM HTTP v1
  proxy.ts                 proteksi route
public/sw.js               service worker offline dan klik notifikasi
supabase/migrations/       skema, RLS, fungsi SQL, realtime, dan cron
```
