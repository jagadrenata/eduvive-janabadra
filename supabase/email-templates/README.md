# Template email Supabase — Eduvive

Template HTML lengkap untuk semua template email autentikasi Supabase. Tampilan mengikuti token desain situs (`src/app/globals.css`): latar kertas hangat, kartu putih bergaris tipis, aksen merah primer, dan font Plus Jakarta Sans dengan fallback sistem.

## Cara pasang

1. Buka Supabase Dashboard → **Authentication → Emails → Templates**.
2. Pilih template yang sesuai, lalu tempel **Subject** dan seluruh isi file HTML ke kolom **Body**.
3. Simpan. Variabel Go template (`{{ .ConfirmationURL }}`, `{{ .Token }}`, dst.) sengaja tidak diubah.

| Template Supabase | File | Subject yang disarankan | Variabel |
| --- | --- | --- | --- |
| confirm signup | `confirm-signup.html` | Konfirmasi emailmu untuk mulai 12 minggu | `{{ .ConfirmationURL }}` |
| invite user | `invite-user.html` | Kamu diundang ke Eduvive | `{{ .ConfirmationURL }}` |
| magic link | `magic-link.html` | Tautan masuk ke Eduvive | `{{ .ConfirmationURL }}` |
| change email address | `change-email-address.html` | Konfirmasi email baru akun Eduvive-mu | `{{ .NewEmail }}`, `{{ .ConfirmationURL }}` |
| reset password | `reset-password.html` | Atur ulang password akun Eduvive-mu | `{{ .ConfirmationURL }}` |
| reauthentication | `reauthentication.html` | Kode verifikasi Eduvive-mu | `{{ .Token }}` |
| password changed | `password-changed.html` | Password akun Eduvive-mu telah diubah | — |
| email address changed | `email-address-changed.html` | Email akun Eduvive-mu telah diperbarui | `{{ .OldEmail }}`, `{{ .Email }}` |
| phone number changed | `phone-number-changed.html` | Nomor telepon akun Eduvive-mu telah diperbarui | `{{ .OldPhone }}`, `{{ .Phone }}` |

Template dengan variabel `{{ .OldPhone }}` / `{{ .Phone }}` memakai kondisional Go template (`{{ if ... }}`) supaya nilai kosong tidak menyisakan label tanpa isi. Jika editor Supabase menolak kondisional, ganti dengan variabel biasa.

## Catatan

- Tautan statis di logo dan email notifikasi memakai domain kanonik `https://eduvive.digikarta.id`. Jika situs dipasang di domain lain, ganti URL tersebut sebelum menempel.
- Semua gaya utama ditulis inline agar aman di Gmail, Outlook, dan klien mobile. Mode gelap mengikuti `prefers-color-scheme` untuk klien yang mendukung.
- Tidak ada gambar eksternal: logo dibuat dari kotak merah bertuliskan "12" dan wordmark teks, jadi tidak rusak saat gambar diblokir.
- Tabel layout memakai `role="presentation"`, lebar maksimal 600px, dan tumpukan vertikal di layar ≤560px.
