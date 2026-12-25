-- ============================================================================
-- Eduvive: riwayat metrik target (grafik tren) dan dukungan laporan siklus.
-- Laporan siklus minggu ke-13 memakai tabel cycles/goals/tactics/weekly_reviews
-- yang sudah ada; tabel ini menyimpan perubahan metrik dari waktu ke waktu.
-- ============================================================================

create table if not exists public.metric_history (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  goal_id uuid not null references public.goals (id) on delete cascade,
  value numeric not null,
  recorded_at timestamptz not null default now()
);
create index if not exists metric_history_goal on public.metric_history (goal_id, recorded_at);
create index if not exists metric_history_cycle on public.metric_history (cycle_id);

alter table public.metric_history enable row level security;

drop policy if exists "riwayat metrik sendiri" on public.metric_history;
create policy "riwayat metrik sendiri" on public.metric_history for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "riwayat metrik tambah" on public.metric_history;
create policy "riwayat metrik tambah" on public.metric_history for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.goals g
      where g.id = goal_id and g.cycle_id = cycle_id and g.user_id = (select auth.uid())
    )
  );

-- Catat nilai awal saat target dibuat dan setiap perubahan metric_current.
-- Security definer agar pencatatan tetap berjalan konsisten tanpa membuka akses lain.
create or replace function public.record_metric_history()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.metric_current is null then
    return new;
  end if;
  if tg_op = 'INSERT' or (tg_op = 'UPDATE' and new.metric_current is distinct from old.metric_current) then
    insert into public.metric_history (user_id, cycle_id, goal_id, value)
    values (new.user_id, new.cycle_id, new.id, new.metric_current);
  end if;
  return new;
end;
$$;

drop trigger if exists goals_metric_history on public.goals;
create trigger goals_metric_history
  after insert or update of metric_current on public.goals
  for each row execute function public.record_metric_history();

-- Isi riwayat awal untuk target yang sudah ada.
insert into public.metric_history (user_id, cycle_id, goal_id, value, recorded_at)
select g.user_id, g.cycle_id, g.id, g.metric_current, coalesce(g.created_at, now())
from public.goals g
where g.metric_current is not null
  and not exists (select 1 from public.metric_history mh where mh.goal_id = g.id);
