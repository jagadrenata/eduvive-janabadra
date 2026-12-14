-- Jam penyelesaian taktik: dicatat saat dicentang (atau diisi pengguna untuk hari yang lewat).
-- Dipakai untuk menampilkan "selesai pukul" dan rekomendasi jam kebiasaan.
alter table public.tactic_logs add column if not exists completed_at timestamptz;

-- Rekomendasi membaca jam penyelesaian 4 minggu terakhir per pengguna.
create index if not exists tactic_logs_user_completed on public.tactic_logs (user_id, completed_at) where completed_at is not null;
