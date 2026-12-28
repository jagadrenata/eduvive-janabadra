-- ============================================================================
-- Periode berlaku taktik: rentang minggu 1-12 dalam siklus.
-- Kolom tanggal active_from/active_until tetap menjadi sumber jadwal efektif
-- untuk skor, base coin, dan versi taktik. Kolom minggu dipakai agar periode
-- sudah bisa dipilih di onboarding sebelum tanggal mulai siklus ditentukan,
-- lalu tanggal efektif diisi saat siklus dimulai.
-- ============================================================================

alter table public.tactics
  add column if not exists period_start_week smallint
    check (period_start_week is null or period_start_week between 1 and 12),
  add column if not exists period_end_week smallint
    check (period_end_week is null or period_end_week between 1 and 12);

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'tactics_period_order'
      and conrelid = 'public.tactics'::regclass
  ) then
    alter table public.tactics
      add constraint tactics_period_order
      check (
        period_start_week is null
        or period_end_week is null
        or period_start_week <= period_end_week
      );
  end if;
end;
$$;

-- Isi periode untuk taktik siklus lama berdasarkan tanggal aktif yang tersimpan.
update public.tactics t
set period_start_week = greatest(1, least(12, ((t.active_from - c.start_date) / 7) + 1)),
    period_end_week = greatest(1, least(12, ((t.active_until - c.start_date) / 7) + 1))
from public.cycles c
where c.id = t.cycle_id
  and c.start_date is not null
  and t.active_from is not null
  and t.active_until is not null
  and t.active_from <= t.active_until
  and t.schedule_type in ('daily', 'weekdays')
  and t.period_start_week is null
  and t.period_end_week is null;

-- Waktu acuan opsional taktik (kolom sudah ada sejak skema awal). Dipakai untuk
-- urutan agenda Hari ini/Dashboard, bukan batas waktu atau tenggat.
comment on column public.tactics.start_time is 'Waktu acuan opsional taktik (bukan batas waktu); dipakai untuk urutan agenda Hari ini dan Dashboard.';
