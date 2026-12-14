# Eduvive

> Persingkat target tahunanmu menjadi 12 minggu saja.

Aplikasi perencanaan dan pelacakan eksekusi berbasis metode *The 12 Week Year* (Brian P. Moran & Michael Lennington) untuk pelajar dan mahasiswa. Spesifikasi lengkap ada di [`../PRD.md`](../PRD.md).

Stack: Next.js 16 (App Router, Cache Components), Supabase (Postgres, Auth, RLS), shadcn/ui (Radix), Tailwind CSS v4, lucide-react. Target deploy: Vercel.

## Menjalankan secara lokal

1. **Install dependensi**

   ```bash
   npm install
   ```

2. **Buat project Supabase**, lalu jalankan migrasi `supabase/migrations/20261214000000_init.sql`. Pilih salah satu:
   - Supabase CLI: `supabase link --project-ref <ref>` lalu `supabase db push`
   - Dashboard: SQL Editor, tempel isi file migrasi, Run.

3. **Atur Auth** di dashboard Supabase:
   - Authentication → URL Configuration: *Site URL* = `NEXT_PUBLIC_APP_URL`, tambahkan `<APP_URL>/auth/callback` ke *Redirect URLs*.
   - Template email *Confirm signup* dan *Reset password* boleh memakai `{{ .ConfirmationURL }}` bawaan; route `/auth/callback` menangani `code` maupun `token_hash`.

4. **Isi environment** dengan menyalin `.env.example` ke `.env.local`. Buat kunci enkripsi:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Simpan `DATA_ENCRYPTION_KEY` di password manager tim. Kunci yang hilang berarti semua visi, target, taktik, dan catatan pengguna tidak bisa dibaca lagi.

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
- RLS aktif di semua tabel. `SUPABASE_SECRET_KEY` hanya dipakai di server untuk Auth Admin API (ban/hapus akun) dan halaman laporan partner `/laporan/[token]`, yang hanya memuat skor dan refleksi mingguan.
- Pengguna bisa mengekspor seluruh datanya (JSON) dan menghapus akunnya sendiri dari halaman Profil.

## Skrip

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server pengembangan |
| `npm run build` | Build produksi |
| `npm run lint` | ESLint |
| `npm test` | Tes unit logika jadwal dan skor (`src/lib/*.test.ts`, Node 23+) |

## Deploy ke Vercel

Import repo, isi semua variabel dari `.env.example` di *Project Settings → Environment Variables* (`SUPABASE_SECRET_KEY` dan `DATA_ENCRYPTION_KEY` jangan diberi prefix `NEXT_PUBLIC_`), lalu deploy. Perbarui *Site URL* dan *Redirect URLs* Supabase ke domain produksi.

## Struktur

```
src/
  app/
    page.tsx               landing
    (auth)/                login, register, lupa password
    auth/                  callback email, reset password
    mulai/                 wizard 5 langkah: visi, kepemilikan, target, taktik, komitmen
    (app)/                 dashboard, hari-ini, rencana, skor, refleksi, profil, admin
    laporan/[token]/       laporan baca-saja untuk partner
  lib/
    schedule.ts            aturan jadwal dan skor mingguan (murni, dites)
    crypto.ts              enkripsi kolom
    data.ts                akses data + dekripsi
  proxy.ts                 proteksi route
supabase/migrations/       skema, RLS, fungsi SQL
```
