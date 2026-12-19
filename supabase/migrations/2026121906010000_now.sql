-- ============================================================================
-- Eduvive: FINAL SQL (gabungan semua migrasi terbaru)
-- Urutan: init -> completion_time -> avatars -> commitment -> updates
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 20261214000000_init.sql
-- ---------------------------------------------------------------------------
-- Eduvive: skema awal (PRD bagian "Model data").
-- Kolom bertanda [enc] berisi ciphertext AES-256-GCM dari aplikasi (PRD F13);
-- database tidak pernah melihat isi aslinya.

create type public.cycle_status as enum ('draft', 'active', 'review', 'archived');
create type public.schedule_type as enum ('daily', 'weekdays', 'due_week');
create type public.evidence_type as enum ('check', 'count', 'note');

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  timezone text not null default 'Asia/Jakarta',
  reminder_time time,
  last_active_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.cycles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status public.cycle_status not null default 'draft',
  wizard_step smallint not null default 1 check (wizard_step between 1 and 5),
  long_term_horizon text not null default '3y',
  long_term_until date,
  start_date date,
  accountability_actions text, -- [enc]
  partner_name text,           -- [enc]
  partner_email text,          -- [enc]
  vision_review_frequency text check (vision_review_frequency in ('daily', 'weekly')),
  commitment_name text,        -- [enc]
  commitment_signed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or start_date is not null)
);
create unique index cycles_one_active on public.cycles (user_id) where status = 'active';
create unique index cycles_one_draft on public.cycles (user_id) where status = 'draft';

create table public.visions (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  area text not null,
  long_term_text text,   -- [enc]
  twelve_week_text text, -- [enc]
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index visions_cycle on public.visions (cycle_id);

create table public.ownership_answers (
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_no smallint not null check (question_no between 1 and 9),
  answer text, -- [enc]
  primary key (cycle_id, question_no)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  vision_id uuid references public.visions (id) on delete set null,
  title text not null,   -- [enc]
  why_important text,    -- [enc]
  what_changes text,     -- [enc]
  metric_start numeric,
  metric_target numeric,
  metric_current numeric,
  metric_unit text,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index goals_cycle on public.goals (cycle_id);

create table public.tactics (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null, -- [enc]
  schedule_type public.schedule_type not null default 'daily',
  weekdays smallint[] check (weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[]),
  due_week smallint check (due_week between 1 and 12),
  start_time time,
  end_time time,
  evidence_type public.evidence_type not null default 'check',
  count_target smallint check (count_target > 0),
  active_from date,
  active_until date,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now(),
  check (schedule_type <> 'weekdays' or cardinality(weekdays) > 0),
  check (schedule_type <> 'due_week' or due_week is not null),
  check (evidence_type <> 'count' or count_target is not null)
);
create index tactics_cycle on public.tactics (cycle_id);

create table public.tactic_logs (
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  done boolean not null default false,
  count smallint not null default 0 check (count >= 0),
  note text, -- [enc]
  updated_at timestamptz not null default now(),
  primary key (tactic_id, log_date)
);
create index tactic_logs_user_date on public.tactic_logs (user_id, log_date);

create table public.daily_notes (
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_date date not null,
  note text, -- [enc]
  primary key (cycle_id, note_date)
);

create table public.weekly_reviews (
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_no smallint not null check (week_no between 1 and 13),
  planned integer,
  completed integer,
  score smallint check (score between 0 and 100),
  intentions text,            -- [enc]
  successful_techniques text, -- [enc]
  encouragement text,         -- [enc]
  submitted_at timestamptz,
  primary key (cycle_id, week_no)
);

create table public.time_blocks (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  block_type text not null check (block_type in ('strategic', 'buffer', 'breakout', 'tactic')),
  label text
);

create table public.vision_views (
  id bigint generated always as identity primary key,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  viewed_at timestamptz not null default now()
);

create table public.share_links (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  admin_id uuid default auth.uid() references auth.users (id) on delete set null,
  action text not null,
  target_user_id uuid,
  target_email text,
  reason text not null check (length(trim(reason)) > 0),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Fungsi bantu
-- ---------------------------------------------------------------------------

create function public.is_admin()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

create function public.owns_cycle(p_cycle uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.cycles where id = p_cycle and user_id = auth.uid())
$$;

create function public.owns_tactic(p_tactic uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.tactics where id = p_tactic and user_id = auth.uid())
$$;

create function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger cycles_touch before update on public.cycles
  for each row execute function public.touch_updated_at();
create trigger tactic_logs_touch before update on public.tactic_logs
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security: setiap pengguna hanya melihat barisnya sendiri.
-- Admin tidak punya kebijakan untuk tabel konten.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.cycles enable row level security;
alter table public.visions enable row level security;
alter table public.ownership_answers enable row level security;
alter table public.goals enable row level security;
alter table public.tactics enable row level security;
alter table public.tactic_logs enable row level security;
alter table public.daily_notes enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.time_blocks enable row level security;
alter table public.vision_views enable row level security;
alter table public.share_links enable row level security;
alter table public.admin_audit_logs enable row level security;

create policy "profil sendiri" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "siklus sendiri" on public.cycles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create policy "visi sendiri" on public.visions for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "jawaban sendiri" on public.ownership_answers for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "target sendiri" on public.goals for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "taktik sendiri" on public.tactics for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "log sendiri" on public.tactic_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_tactic(tactic_id));

create policy "catatan sendiri" on public.daily_notes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "refleksi sendiri" on public.weekly_reviews for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "jadwal sendiri" on public.time_blocks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "riwayat visi sendiri" on public.vision_views for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

create policy "tautan sendiri" on public.share_links for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

-- Audit log: admin boleh membaca dan menambah; tidak ada update/delete untuk siapa pun.
create policy "admin membaca audit" on public.admin_audit_logs for select to authenticated
  using (public.is_admin());
create policy "admin menulis audit" on public.admin_audit_logs for insert to authenticated
  with check (public.is_admin() and admin_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Skor eksekusi mingguan (sama dengan src/lib/schedule.ts → weekScore).
-- Bukan security definer: RLS tetap berlaku.
-- ---------------------------------------------------------------------------

create function public.week_score(p_cycle uuid, p_week integer)
returns table (planned integer, completed integer, score integer)
language sql stable
set search_path = ''
as $$
  with c as (
    select start_date from public.cycles where id = p_cycle
  ),
  days as (
    select (c.start_date + ((p_week - 1) * 7 + g))::date as d
    from c, generate_series(0, 6) as g
  ),
  recurring as (
    select t.id, days.d
    from public.tactics t
    cross join days
    where t.cycle_id = p_cycle
      and t.schedule_type in ('daily', 'weekdays')
      and (t.active_from is null or days.d >= t.active_from)
      and (t.active_until is null or days.d <= t.active_until)
      and (t.schedule_type = 'daily' or extract(isodow from days.d)::smallint = any (t.weekdays))
  ),
  rec as (
    select count(*)::integer as planned,
           (count(*) filter (where l.done))::integer as completed
    from recurring r
    left join public.tactic_logs l on l.tactic_id = r.id and l.log_date = r.d
  ),
  due as (
    select count(*)::integer as planned,
           (count(*) filter (where exists (
             select 1 from public.tactic_logs l
             where l.tactic_id = t.id and l.done and l.log_date <= (select max(d) from days)
           )))::integer as completed
    from public.tactics t
    where t.cycle_id = p_cycle
      and t.schedule_type = 'due_week'
      and t.due_week = p_week
      and (t.active_until is null or t.active_until >= (select min(d) from days))
  )
  select rec.planned + due.planned,
         rec.completed + due.completed,
         case when rec.planned + due.planned = 0 then null
              else round(100.0 * (rec.completed + due.completed) / (rec.planned + due.planned))::integer
         end
  from rec, due
$$;

-- ---------------------------------------------------------------------------
-- Fungsi admin (PRD F12): hanya metadata, tidak pernah konten.
-- ---------------------------------------------------------------------------

create function public.admin_stats()
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin' using errcode = '42501';
  end if;

  select json_build_object(
    'total_users', (select count(*) from auth.users),
    'verified_users', (select count(*) from auth.users where email_confirmed_at is not null),
    'active_cycles', (select count(*) from public.cycles where status = 'active'),
    'committed_users', (select count(distinct user_id) from public.cycles where commitment_signed_at is not null),
    'active_today', (select count(distinct user_id) from public.tactic_logs where updated_at >= now() - interval '24 hours'),
    'avg_score', (select round(avg(score)) from public.weekly_reviews where score is not null),
    'score_good', (select count(*) from public.weekly_reviews where score >= 85),
    'score_mid', (select count(*) from public.weekly_reviews where score >= 70 and score < 85),
    'score_low', (select count(*) from public.weekly_reviews where score < 70),
    'reviews_submitted', (select count(*) from public.weekly_reviews where submitted_at is not null)
  ) into result;

  return result;
end;
$$;

create function public.admin_user_overview(p_search text default null)
returns table (
  id uuid,
  email text,
  full_name text,
  created_at timestamptz,
  last_sign_in_at timestamptz,
  email_confirmed boolean,
  banned boolean,
  cycle_status text,
  cycle_start date
)
language sql stable security definer
set search_path = ''
as $$
  select u.id,
         u.email::text,
         p.full_name,
         u.created_at,
         u.last_sign_in_at,
         u.email_confirmed_at is not null,
         coalesce(u.banned_until > now(), false),
         c.status::text,
         c.start_date
  from auth.users u
  left join public.profiles p on p.id = u.id
  left join lateral (
    select cy.status, cy.start_date
    from public.cycles cy
    where cy.user_id = u.id
    order by case cy.status when 'active' then 0 when 'draft' then 1 else 2 end, cy.created_at desc
    limit 1
  ) c on true
  where public.is_admin()
    and (p_search is null or u.email ilike '%' || p_search || '%')
  order by u.created_at desc
  limit 200
$$;

revoke execute on function public.admin_stats() from public, anon;
revoke execute on function public.admin_user_overview(text) from public, anon;
revoke execute on function public.week_score(uuid, integer) from public, anon;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_user_overview(text) to authenticated;
grant execute on function public.week_score(uuid, integer) to authenticated;

-- ---------------------------------------------------------------------------
-- 20261214010000_completion_time.sql
-- ---------------------------------------------------------------------------
-- Jam penyelesaian taktik: dicatat saat dicentang (atau diisi pengguna untuk hari yang lewat).
-- Dipakai untuk menampilkan "selesai pukul" dan rekomendasi jam kebiasaan.
alter table public.tactic_logs add column if not exists completed_at timestamptz;

-- Rekomendasi membaca jam penyelesaian 4 minggu terakhir per pengguna.
create index if not exists tactic_logs_user_completed on public.tactic_logs (user_id, completed_at) where completed_at is not null;

-- ---------------------------------------------------------------------------
-- 20261215000000_avatars.sql
-- ---------------------------------------------------------------------------
-- Foto profil: kolom URL di profiles + bucket Storage "avatars".
-- Bucket publik (foto profil memang ditampilkan), tetapi hanya pemilik yang boleh
-- menulis ke foldernya sendiri: <user_id>/<uuid>.webp. Nama file acak, tidak bisa ditebak.

alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: baca milik sendiri" on storage.objects;
drop policy if exists "avatars: unggah ke folder sendiri" on storage.objects;
drop policy if exists "avatars: ubah milik sendiri" on storage.objects;
drop policy if exists "avatars: hapus milik sendiri" on storage.objects;

-- SELECT diperlukan untuk list() dan remove(); URL publik tidak butuh policy.
create policy "avatars: baca milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: ubah milik sendiri" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- 20261217000000_commitment.sql (tanpa run_finance & touch_updated_at duplikat)
-- ---------------------------------------------------------------------------
-- Lapisan komitmen taruhan, peta jaringan visi, kotak hijau, dan personalisasi (PRD F14-F20).
-- Semua nominal uang adalah integer rupiah. Ledger append-only; saldo adalah cache.

-- ---------------------------------------------------------------------------
-- Kolom tambahan siklus dan preferensi pengguna
-- ---------------------------------------------------------------------------

alter table public.cycles add column if not exists vision_started_at timestamptz;
alter table public.cycles add column if not exists vision_fixed_at timestamptz;
alter table public.cycles add column if not exists vision_free_text text; -- [enc]
alter table public.cycles add column if not exists stake_required boolean not null default true;
alter table public.cycles add column if not exists meeting_schedule text; -- [enc]
alter table public.cycles add column if not exists meeting_link text; -- [enc]
-- Siklus lama (sebelum fitur taruhan) tidak wajib taruhan.
update public.cycles set stake_required = false where stake_required = true and created_at < '2026-12-17';
-- Draf yang sudah punya visi dianggap mulai mematangkan visi sejak dibuat.
update public.cycles c
set vision_started_at = c.created_at
where c.vision_started_at is null
  and exists (select 1 from public.visions v where v.cycle_id = c.id);

-- Idempotensi sinkronisasi offline (PRD F18.3): setiap perubahan membawa client_id unik.
alter table public.tactic_logs add column if not exists client_id text;
create unique index if not exists tactic_logs_user_client on public.tactic_logs (user_id, client_id) where client_id is not null;

create table if not exists public.user_preferences (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  theme text not null default 'merah' check (theme in ('merah', 'hijau', 'biru', 'oranye')),
  mode text not null default 'system' check (mode in ('light', 'dark', 'system')),
  ornament text not null default 'off' check (ornament in ('off', 'grid', 'dots', 'garis')),
  avatar text,
  daily_quote boolean not null default true,
  updated_at timestamptz not null default now()
);

insert into public.user_preferences (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------------------
-- Peta jaringan visi (F14)
-- ---------------------------------------------------------------------------

create table if not exists public.vision_nodes (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  horizon text not null check (horizon in ('10y', '5y', '3y', '1y', '12w')),
  area text not null default '',
  text text, -- [enc]
  x numeric not null default 0,
  y numeric not null default 0,
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists vision_nodes_cycle on public.vision_nodes (cycle_id);

create table if not exists public.vision_links (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_node_id uuid not null references public.vision_nodes (id) on delete cascade,
  to_node_id uuid not null references public.vision_nodes (id) on delete cascade,
  label text, -- [enc]
  unique (from_node_id, to_node_id),
  check (from_node_id <> to_node_id)
);
create index if not exists vision_links_cycle on public.vision_links (cycle_id);

-- ---------------------------------------------------------------------------
-- Dompet, taruhan, dan redistribusi (F15)
-- ---------------------------------------------------------------------------

create table if not exists public.wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  currency text not null default 'IDR' check (currency = 'IDR'),
  balance_cached integer not null default 0 check (balance_cached >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.wallet_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.wallets (user_id) on delete cascade,
  cycle_id uuid references public.cycles (id) on delete set null,
  entry_type text not null check (entry_type in ('deposit', 'forfeit', 'payout', 'withdrawal', 'adjustment')),
  amount integer not null check (amount <> 0),
  description text not null default '',
  reference_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists wallet_ledger_user on public.wallet_ledger (user_id, created_at desc);

create table if not exists public.stakes (
  id uuid primary key default gen_random_uuid(),
  cycle_id uuid not null unique references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount integer not null check (amount >= 90000),
  status text not null default 'pending' check (status in ('pending', 'paid', 'active', 'settled', 'cancelled')),
  midtrans_order_id text unique,
  snap_token text,
  redirect_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.finance_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null unique,
  pool_amount bigint not null default 0,
  distributed_amount bigint not null default 0,
  status text not null default 'running' check (status in ('running', 'completed', 'failed')),
  created_at timestamptz not null default now(),
  finished_at timestamptz
);

create table if not exists public.stake_allocations (
  id uuid primary key default gen_random_uuid(),
  stake_id uuid not null references public.stakes (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  week_no smallint not null check (week_no between 1 and 12),
  amount integer not null check (amount >= 0),
  planned_tactics integer not null default 0,
  completed_tactics integer not null default 0,
  per_tactic_amount integer not null default 0,
  created_at timestamptz not null default now(),
  unique (stake_id, week_no)
);

create table if not exists public.forfeitures (
  id uuid primary key default gen_random_uuid(),
  allocation_id uuid not null references public.stake_allocations (id) on delete cascade,
  run_id uuid references public.finance_runs (id) on delete set null,
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  week_no smallint not null check (week_no between 1 and 12),
  log_date date not null,
  amount integer not null check (amount > 0),
  forfeited_at timestamptz not null default now(),
  unique (allocation_id, tactic_id, log_date)
);
create index if not exists forfeitures_run on public.forfeitures (run_id);
create index if not exists forfeitures_user on public.forfeitures (user_id);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.finance_runs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  amount integer not null check (amount > 0),
  basis_tactics integer not null default 0,
  created_at timestamptz not null default now(),
  unique (run_id, user_id)
);

create table if not exists public.withdrawals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount integer not null check (amount > 0),
  status text not null default 'requested' check (status in ('requested', 'processing', 'paid', 'rejected')),
  destination_masked text not null,
  reason text,
  midtrans_ref text,
  processed_by uuid references auth.users (id) on delete set null,
  processed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists withdrawals_user on public.withdrawals (user_id, created_at desc);
create index if not exists withdrawals_status on public.withdrawals (status);

-- ---------------------------------------------------------------------------
-- Check-in pagi untuk kotak hijau (F16)
-- ---------------------------------------------------------------------------

create table if not exists public.checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  checkin_date date not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  active_seconds integer not null default 0 check (active_seconds >= 0),
  primary key (user_id, checkin_date)
);
create index if not exists checkins_user on public.checkins (user_id, checkin_date);

-- ---------------------------------------------------------------------------
-- Trigger saldo dari ledger
-- ---------------------------------------------------------------------------

drop trigger if exists user_preferences_touch on public.user_preferences;
create trigger user_preferences_touch before update on public.user_preferences
  for each row execute function public.touch_updated_at();
drop trigger if exists stakes_touch on public.stakes;
create trigger stakes_touch before update on public.stakes
  for each row execute function public.touch_updated_at();

create or replace function public.apply_wallet_ledger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.wallets
  set balance_cached = balance_cached + new.amount, updated_at = now()
  where user_id = new.user_id;
  if not found then
    raise exception 'Dompet tidak ditemukan untuk pengguna ini.' using errcode = '23503';
  end if;
  return new;
end;
$$;

drop trigger if exists wallet_ledger_apply on public.wallet_ledger;
create trigger wallet_ledger_apply after insert on public.wallet_ledger
  for each row execute function public.apply_wallet_ledger();

-- ---------------------------------------------------------------------------
-- Profil baru otomatis punya baris preferensi.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.user_preferences enable row level security;
alter table public.vision_nodes enable row level security;
alter table public.vision_links enable row level security;
alter table public.wallets enable row level security;
alter table public.wallet_ledger enable row level security;
alter table public.stakes enable row level security;
alter table public.finance_runs enable row level security;
alter table public.stake_allocations enable row level security;
alter table public.forfeitures enable row level security;
alter table public.payouts enable row level security;
alter table public.withdrawals enable row level security;
alter table public.checkins enable row level security;

drop policy if exists "preferensi sendiri" on public.user_preferences;
create policy "preferensi sendiri" on public.user_preferences for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "node visi sendiri" on public.vision_nodes;
create policy "node visi sendiri" on public.vision_nodes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

drop policy if exists "tautan visi sendiri" on public.vision_links;
create policy "tautan visi sendiri" on public.vision_links for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_cycle(cycle_id));

drop policy if exists "dompet sendiri baca" on public.wallets;
create policy "dompet sendiri baca" on public.wallets for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "ledger sendiri baca" on public.wallet_ledger;
create policy "ledger sendiri baca" on public.wallet_ledger for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "taruhan sendiri baca" on public.stakes;
create policy "taruhan sendiri baca" on public.stakes for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "taruhan sendiri buat" on public.stakes;
create policy "taruhan sendiri buat" on public.stakes for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending' and public.owns_cycle(cycle_id));
drop policy if exists "taruhan sendiri ubah pending" on public.stakes;
create policy "taruhan sendiri ubah pending" on public.stakes for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending' and public.owns_cycle(cycle_id));
drop policy if exists "taruhan sendiri hapus pending" on public.stakes;
create policy "taruhan sendiri hapus pending" on public.stakes for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending' and public.owns_cycle(cycle_id));

drop policy if exists "alokasi taruhan sendiri baca" on public.stake_allocations;
create policy "alokasi taruhan sendiri baca" on public.stake_allocations for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "hangus sendiri baca" on public.forfeitures;
create policy "hangus sendiri baca" on public.forfeitures for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "bagian pool sendiri baca" on public.payouts;
create policy "bagian pool sendiri baca" on public.payouts for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "penarikan sendiri baca" on public.withdrawals;
create policy "penarikan sendiri baca" on public.withdrawals for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "checkin sendiri baca" on public.checkins;
create policy "checkin sendiri baca" on public.checkins for select to authenticated
  using (user_id = (select auth.uid()));

-- finance_runs tidak punya policy baca langsung; admin memakai RPC.

-- ---------------------------------------------------------------------------
-- Item terjadwal per minggu (dasar hangus, sama dengan week_score).
-- ---------------------------------------------------------------------------

create or replace function public.week_items(p_cycle uuid, p_week integer)
returns table (tactic_id uuid, log_date date, done boolean)
language sql stable
set search_path = ''
as $$
  with c as (
    select start_date from public.cycles where id = p_cycle
  ),
  days as (
    select (c.start_date + ((p_week - 1) * 7 + g))::date as d
    from c, generate_series(0, 6) as g
  ),
  recurring as (
    select t.id as tactic_id, days.d
    from public.tactics t
    cross join days
    where t.cycle_id = p_cycle
      and t.schedule_type in ('daily', 'weekdays')
      and (t.active_from is null or days.d >= t.active_from)
      and (t.active_until is null or days.d <= t.active_until)
      and (t.schedule_type = 'daily' or extract(isodow from days.d)::smallint = any (t.weekdays))
  )
  select r.tactic_id,
         r.d as log_date,
         coalesce(l.done, false) as done
  from recurring r
  left join public.tactic_logs l on l.tactic_id = r.tactic_id and l.log_date = r.d
  union all
  select t.id as tactic_id,
         (select max(d) from days) as log_date,
         exists(
           select 1 from public.tactic_logs l
           where l.tactic_id = t.id and l.done and l.log_date <= (select max(d) from days)
         ) as done
  from public.tactics t
  where t.cycle_id = p_cycle
    and t.schedule_type = 'due_week'
    and t.due_week = p_week
    and (t.active_until is null or t.active_until >= (select min(d) from days))
$$;

-- ---------------------------------------------------------------------------
-- Check-in pagi: heartbeat 30 detik di jendela 05.00-09.00 waktu pengguna.
-- Kotak hijau muncul setelah active_seconds >= 300.
-- ---------------------------------------------------------------------------

create or replace function public.heartbeat_checkin(p_date date)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_local timestamp;
  v_min integer;
  v_prev timestamptz;
  v_total integer;
  v_add integer;
begin
  if v_uid is null then
    raise exception 'Belum login.' using errcode = '42501';
  end if;
  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_tz := coalesce(v_tz, 'Asia/Jakarta');
  v_local := now() at time zone v_tz;
  v_min := extract(hour from v_local) * 60 + extract(minute from v_local);

  select active_seconds, last_seen_at into v_total, v_prev
  from public.checkins where user_id = v_uid and checkin_date = p_date for update;

  if not found then
    insert into public.checkins (user_id, checkin_date, first_seen_at, last_seen_at, active_seconds)
    values (v_uid, p_date, now(), now(), 0);
    return 0;
  end if;

  if v_local::date = p_date and v_min >= 300 and v_min < 540 then
    v_add := least(30, greatest(0, extract(epoch from (now() - v_prev))::integer));
    v_total := v_total + v_add;
    update public.checkins
    set last_seen_at = now(), active_seconds = v_total
    where user_id = v_uid and checkin_date = p_date;
  else
    update public.checkins set last_seen_at = now()
    where user_id = v_uid and checkin_date = p_date;
  end if;
  return v_total;
end;
$$;

-- ---------------------------------------------------------------------------
-- Settle taruhan setelah Midtrans terverifikasi (service role / aksi server).
-- ---------------------------------------------------------------------------

create or replace function public.settle_stake(p_order_id text, p_paid_amount integer default null)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_stake public.stakes%rowtype;
begin
  select * into v_stake from public.stakes where midtrans_order_id = p_order_id for update;
  if not found then
    raise exception 'Taruhan tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_stake.status in ('paid', 'active', 'settled') then
    return json_build_object('ok', true, 'status', v_stake.status, 'already', true);
  end if;
  if p_paid_amount is not null and p_paid_amount <> v_stake.amount then
    raise exception 'Nominal pembayaran tidak sesuai.' using errcode = '22023';
  end if;

  insert into public.wallets (user_id) values (v_stake.user_id)
  on conflict (user_id) do nothing;

  insert into public.wallet_ledger (user_id, cycle_id, entry_type, amount, description, reference_id, idempotency_key)
  values (v_stake.user_id, v_stake.cycle_id, 'deposit', v_stake.amount, 'Setoran taruhan 12 minggu', p_order_id, 'deposit:' || p_order_id)
  on conflict (idempotency_key) do nothing;

  update public.stakes
  set status = 'paid', paid_at = coalesce(paid_at, now())
  where id = v_stake.id;

  -- Setelah pembayaran terverifikasi, rencana yang sudah ditandatangani menjadi aktif.
  update public.cycles
  set status = 'active'
  where id = v_stake.cycle_id
    and status = 'draft'
    and start_date is not null;

  return json_build_object('ok', true, 'status', 'paid');
end;
$$;

-- ---------------------------------------------------------------------------
-- Penarikan (hanya Minggu setelah 08.00 waktu pengguna).
-- ---------------------------------------------------------------------------

create or replace function public.request_withdrawal(p_amount integer, p_destination text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_local timestamp;
  v_balance integer;
  v_pending integer;
  v_dest text := btrim(coalesce(p_destination, ''));
  v_id uuid;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal penarikan tidak valid.' using errcode = '22023';
  end if;
  if length(v_dest) < 3 then
    raise exception 'Isi tujuan penarikan (bank/e-wallet dan nomor).' using errcode = '22023';
  end if;

  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_local := now() at time zone coalesce(v_tz, 'Asia/Jakarta');
  if extract(isodow from v_local) <> 7 then
    raise exception 'Penarikan hanya bisa dilakukan hari Minggu setelah pukul 08.00.' using errcode = '22023';
  end if;
  if v_local::time < time '08:00' then
    if v_local::time >= time '05:00' then
      raise exception 'Server maintenance Minggu 05.00-08.00. Coba lagi setelah pukul 08.00.' using errcode = '22023';
    end if;
    raise exception 'Penarikan hanya bisa dilakukan hari Minggu setelah pukul 08.00.' using errcode = '22023';
  end if;

  select balance_cached into v_balance from public.wallets where user_id = v_uid for update;
  v_balance := coalesce(v_balance, 0);
  select coalesce(sum(amount), 0) into v_pending from public.withdrawals
  where user_id = v_uid and status in ('requested', 'processing');
  if p_amount > v_balance - v_pending then
    raise exception 'Saldo yang bisa ditarik tidak cukup (tersedia Rp%).', greatest(0, v_balance - v_pending) using errcode = '22023';
  end if;

  insert into public.withdrawals (user_id, amount, destination_masked)
  values (
    v_uid,
    p_amount,
    left(v_dest, 12) || '...' || right(regexp_replace(v_dest, '[^0-9A-Za-z]', '', 'g'), 4)
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.process_withdrawal(p_id uuid, p_status text, p_reason text default null, p_ref text default null)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_w public.withdrawals%rowtype;
  v_balance integer;
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  if p_status not in ('processing', 'paid', 'rejected') then
    raise exception 'Status tidak valid.' using errcode = '22023';
  end if;
  select * into v_w from public.withdrawals where id = p_id for update;
  if not found then raise exception 'Penarikan tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_w.status = 'paid' then
    return json_build_object('ok', true, 'status', 'paid', 'already', true);
  end if;

  if p_status = 'paid' then
    select balance_cached into v_balance from public.wallets where user_id = v_w.user_id for update;
    if coalesce(v_balance, 0) < v_w.amount then
      raise exception 'Saldo pengguna tidak cukup untuk penarikan ini.' using errcode = '22023';
    end if;
    insert into public.wallet_ledger (user_id, entry_type, amount, description, reference_id, idempotency_key)
    values (v_w.user_id, 'withdrawal', -v_w.amount, 'Penarikan dana', v_w.id::text, 'withdrawal:' || v_w.id::text)
    on conflict (idempotency_key) do nothing;
  end if;

  update public.withdrawals
  set status = p_status,
      reason = coalesce(nullif(btrim(coalesce(p_reason, '')), ''), reason),
      midtrans_ref = case when p_status = 'paid' then coalesce(v_ref, midtrans_ref) else midtrans_ref end,
      processed_by = auth.uid(),
      processed_at = case when p_status in ('paid', 'rejected') then now() else processed_at end
  where id = p_id;

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (
    auth.uid(),
    'withdrawal_' || p_status,
    v_w.user_id,
    coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'Status penarikan: ' || p_status)
  );

  return json_build_object('ok', true, 'status', p_status);
end;
$$;

-- Koreksi saldo oleh admin, selalu beralasan dan tercatat di audit log.
create or replace function public.adjust_wallet(p_user_id uuid, p_amount integer, p_reason text)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'Nominal koreksi tidak boleh 0.' using errcode = '22023'; end if;
  if length(v_reason) < 3 then raise exception 'Tulis alasan koreksi minimal 3 karakter.' using errcode = '22023'; end if;

  insert into public.wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  insert into public.wallet_ledger (user_id, entry_type, amount, description, reference_id, idempotency_key)
  values (p_user_id, 'adjustment', p_amount, 'Koreksi admin: ' || v_reason, auth.uid()::text, 'adjust:' || gen_random_uuid()::text);
  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'wallet_adjust', p_user_id, v_reason || ' (' || p_amount::text || ')');
  return json_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Fungsi admin keuangan (metadata saja, tanpa isi rencana).
-- ---------------------------------------------------------------------------

create or replace function public.participants_count()
returns bigint
language sql stable security definer
set search_path = ''
as $$
  select count(distinct user_id) from public.stakes where status in ('paid', 'active', 'settled')
$$;

create or replace function public.admin_finance_overview()
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin' using errcode = '42501';
  end if;
  select json_build_object(
    'wallets', (select count(*) from public.wallets),
    'total_deposits', (select coalesce(sum(amount), 0) from public.wallet_ledger where entry_type = 'deposit'),
    'total_forfeited', (select coalesce(sum(-amount), 0) from public.wallet_ledger where entry_type = 'forfeit'),
    'total_payouts', (select coalesce(sum(amount), 0) from public.wallet_ledger where entry_type = 'payout'),
    'total_withdrawn', (select coalesce(sum(-amount), 0) from public.wallet_ledger where entry_type = 'withdrawal'),
    'total_adjustments', (select coalesce(sum(amount), 0) from public.wallet_ledger where entry_type = 'adjustment'),
    'total_balance', (select coalesce(sum(balance_cached), 0) from public.wallets),
    'pending_withdrawals', (select count(*) from public.withdrawals where status in ('requested', 'processing')),
    'pending_withdrawal_amount', (select coalesce(sum(amount), 0) from public.withdrawals where status in ('requested', 'processing')),
    'stakes_paid', (select count(*) from public.stakes where status in ('paid', 'active', 'settled')),
    'stakes_pending', (select count(*) from public.stakes where status = 'pending'),
    'last_run', (
      select json_build_object('run_date', run_date, 'pool_amount', pool_amount, 'distributed_amount', distributed_amount, 'status', status, 'finished_at', finished_at)
      from public.finance_runs order by run_date desc limit 1
    )
  ) into result;
  return result;
end;
$$;

create or replace function public.admin_withdrawal_queue()
returns table (
  id uuid,
  email text,
  amount integer,
  status text,
  destination_masked text,
  midtrans_ref text,
  reason text,
  created_at timestamptz,
  processed_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select w.id,
         u.email::text,
         w.amount,
         w.status,
         w.destination_masked,
         w.midtrans_ref,
         w.reason,
         w.created_at,
         w.processed_at
  from public.withdrawals w
  join auth.users u on u.id = w.user_id
  where public.is_admin()
  order by case w.status when 'requested' then 0 when 'processing' then 1 else 2 end, w.created_at
  limit 100
$$;

create or replace function public.admin_finance_runs()
returns table (run_date date, pool_amount bigint, distributed_amount bigint, status text, finished_at timestamptz)
language sql stable security definer
set search_path = ''
as $$
  select run_date, pool_amount, distributed_amount, status, finished_at
  from public.finance_runs
  where public.is_admin()
  order by run_date desc
  limit 24
$$;

create or replace function public.admin_stakes()
returns table (
  email text,
  amount integer,
  status text,
  midtrans_order_id text,
  paid_at timestamptz,
  created_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select u.email::text,
         s.amount,
         s.status,
         s.midtrans_order_id,
         s.paid_at,
         s.created_at
  from public.stakes s
  join auth.users u on u.id = s.user_id
  where public.is_admin()
  order by s.created_at desc
  limit 100
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi fungsi (commitment, tanpa run_finance)
-- ---------------------------------------------------------------------------

revoke execute on function public.week_items(uuid, integer) from public, anon, authenticated;
revoke execute on function public.heartbeat_checkin(date) from public, anon;
grant execute on function public.heartbeat_checkin(date) to authenticated;

revoke execute on function public.settle_stake(text, integer) from public, anon, authenticated;
grant execute on function public.settle_stake(text, integer) to service_role;

revoke execute on function public.request_withdrawal(integer, text) from public, anon;
grant execute on function public.request_withdrawal(integer, text) to authenticated;

revoke execute on function public.process_withdrawal(uuid, text, text, text) from public, anon;
grant execute on function public.process_withdrawal(uuid, text, text, text) to authenticated;

revoke execute on function public.adjust_wallet(uuid, integer, text) from public, anon;
grant execute on function public.adjust_wallet(uuid, integer, text) to authenticated;

revoke execute on function public.participants_count() from public, anon;
grant execute on function public.participants_count() to authenticated;

revoke execute on function public.admin_finance_overview() from public, anon;
grant execute on function public.admin_finance_overview() to authenticated;

revoke execute on function public.admin_withdrawal_queue() from public, anon;
grant execute on function public.admin_withdrawal_queue() to authenticated;

revoke execute on function public.admin_finance_runs() from public, anon;
grant execute on function public.admin_finance_runs() to authenticated;

revoke execute on function public.admin_stakes() from public, anon;
grant execute on function public.admin_stakes() to authenticated;

-- ---------------------------------------------------------------------------
-- 20261218000000_updates.sql
-- ---------------------------------------------------------------------------
-- Pembaruan fitur:
-- 1) Tombol OK modal harian mengisi kotak hijau dengan tingkat warna menurut jam menekan.
-- 2) Tiket bantuan pengguna + balasan admin (isi terenkripsi [enc]).
-- 3) Kunci target/taktik setelah siklus dimulai.
-- 4) Tambahan taruhan di tengah siklus yang berlaku mulai minggu berikutnya.

-- ---------------------------------------------------------------------------
-- 1) Kotak hijau harian (modal OK)
-- ---------------------------------------------------------------------------

alter table public.checkins add column if not exists level smallint not null default 0;
alter table public.checkins drop constraint if exists checkins_level_check;
alter table public.checkins add constraint checkins_level_check check (level between 0 and 3);
alter table public.checkins add column if not exists checked_at timestamptz;

-- Data lama (heartbeat 5 menit) dipetakan ke tingkat lama: 300/600/900 detik.
update public.checkins
set level = case
      when active_seconds >= 900 then 3
      when active_seconds >= 600 then 2
      when active_seconds >= 300 then 1
      else 0
    end,
    checked_at = case when active_seconds >= 300 then last_seen_at else checked_at end
where checked_at is null;

create or replace function public.daily_checkin()
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_tz text;
  v_local timestamp;
  v_date date;
  v_min integer;
  v_level smallint;
  v_existing smallint;
begin
  if v_uid is null then
    raise exception 'Belum login.' using errcode = '42501';
  end if;

  select coalesce(timezone, 'Asia/Jakarta') into v_tz
  from public.profiles where id = v_uid;
  v_tz := coalesce(v_tz, 'Asia/Jakarta');
  v_local := now() at time zone v_tz;
  v_date := v_local::date;
  v_min := extract(hour from v_local)::integer * 60 + extract(minute from v_local)::integer;

  -- 02.00-09.00 = hijau banget (3), 09.00-12.00 = hijau (2),
  -- 12.00-02.00 hari berikutnya = hijau muda (1).
  if v_min >= 120 and v_min < 540 then
    v_level := 3;
  elsif v_min >= 540 and v_min < 720 then
    v_level := 2;
  else
    v_level := 1;
  end if;

  select level into v_existing
  from public.checkins
  where user_id = v_uid and checkin_date = v_date
  for update;
  if found then
    if v_existing > 0 then
      return json_build_object('date', v_date, 'level', v_existing, 'already', true);
    end if;
    -- Baris lama dari heartbeat bisa berlevel 0; tombol OK tetap mengisi kotak hari ini.
    update public.checkins
    set level = v_level, checked_at = now(), last_seen_at = now()
    where user_id = v_uid and checkin_date = v_date;
    return json_build_object('date', v_date, 'level', v_level, 'already', false);
  end if;

  insert into public.checkins (user_id, checkin_date, first_seen_at, last_seen_at, active_seconds, level, checked_at)
  values (v_uid, v_date, now(), now(), 0, v_level, now())
  on conflict (user_id, checkin_date) do nothing
  returning level into v_existing;

  if found then
    return json_build_object('date', v_date, 'level', v_existing, 'already', false);
  end if;

  select level into v_existing
  from public.checkins
  where user_id = v_uid and checkin_date = v_date;

  return json_build_object('date', v_date, 'level', coalesce(v_existing, v_level), 'already', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 2) Tiket bantuan pengguna dan balasan admin
-- ---------------------------------------------------------------------------

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject text not null, -- [enc]
  priority text not null default 'sedang' check (priority in ('rendah', 'sedang', 'tinggi')),
  status text not null default 'open' check (status in ('open', 'dijawab', 'selesai')),
  last_message_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists tickets_user on public.tickets (user_id, updated_at desc);
create index if not exists tickets_status on public.tickets (status, last_message_at desc);

create table if not exists public.ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.tickets (id) on delete cascade,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  is_admin boolean not null default false,
  body text not null, -- [enc]
  attachment_path text,
  attachment_name text,
  created_at timestamptz not null default now()
);
create index if not exists ticket_messages_ticket on public.ticket_messages (ticket_id, created_at);

drop trigger if exists tickets_touch on public.tickets;
create trigger tickets_touch before update on public.tickets
  for each row execute function public.touch_updated_at();

alter table public.tickets enable row level security;
alter table public.ticket_messages enable row level security;

drop policy if exists "tiket sendiri baca" on public.tickets;
create policy "tiket sendiri baca" on public.tickets for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "pesan tiket sendiri baca" on public.ticket_messages;
create policy "pesan tiket sendiri baca" on public.ticket_messages for select to authenticated
  using (exists (
    select 1 from public.tickets t
    where t.id = ticket_id and t.user_id = (select auth.uid())
  ));

create or replace function public.create_ticket(
  p_subject text,
  p_priority text,
  p_body text,
  p_attachment_path text default null,
  p_attachment_name text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ticket uuid;
  v_path text := nullif(btrim(coalesce(p_attachment_path, '')), '');
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_subject, ''))) < 3 then
    raise exception 'Subjek tiket minimal 3 karakter.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_body, ''))) < 10 then
    raise exception 'Jelaskan alasan atau kendalamu minimal 10 karakter.' using errcode = '22023';
  end if;
  if p_priority not in ('rendah', 'sedang', 'tinggi') then
    raise exception 'Prioritas tidak valid.' using errcode = '22023';
  end if;
  if v_path is not null and (v_path not like (v_uid::text || '/%') or position('..' in v_path) > 0) then
    raise exception 'Lampiran tidak valid.' using errcode = '22023';
  end if;

  insert into public.tickets (user_id, subject, priority)
  values (v_uid, p_subject, p_priority)
  returning id into v_ticket;

  insert into public.ticket_messages (ticket_id, user_id, is_admin, body, attachment_path, attachment_name)
  values (
    v_ticket,
    v_uid,
    false,
    p_body,
    v_path,
    case when v_path is null then null else nullif(left(btrim(coalesce(p_attachment_name, '')), 200), '') end
  );

  return v_ticket;
end;
$$;

create or replace function public.reply_ticket(
  p_ticket uuid,
  p_body text,
  p_attachment_path text default null,
  p_attachment_name text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_message uuid;
  v_path text := nullif(btrim(coalesce(p_attachment_path, '')), '');
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_body, ''))) < 1 then
    raise exception 'Tulis balasan terlebih dahulu.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.tickets where id = p_ticket and user_id = v_uid) then
    raise exception 'Tiket tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_path is not null and (v_path not like (v_uid::text || '/%') or position('..' in v_path) > 0) then
    raise exception 'Lampiran tidak valid.' using errcode = '22023';
  end if;

  insert into public.ticket_messages (ticket_id, user_id, is_admin, body, attachment_path, attachment_name)
  values (
    p_ticket,
    v_uid,
    false,
    p_body,
    v_path,
    case when v_path is null then null else nullif(left(btrim(coalesce(p_attachment_name, '')), 200), '') end
  )
  returning id into v_message;

  update public.tickets
  set status = 'open', last_message_at = now()
  where id = p_ticket;

  return v_message;
end;
$$;

create or replace function public.admin_ticket_list()
returns table (
  id uuid,
  email text,
  subject text,
  priority text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  message_count bigint
)
language sql stable security definer
set search_path = ''
as $$
  select t.id,
         u.email::text,
         t.subject,
         t.priority,
         t.status,
         t.created_at,
         t.updated_at,
         (select count(*) from public.ticket_messages m where m.ticket_id = t.id)
  from public.tickets t
  join auth.users u on u.id = t.user_id
  where public.is_admin()
  order by case t.status when 'open' then 0 when 'dijawab' then 1 else 2 end,
           t.last_message_at desc
  limit 200
$$;

create or replace function public.admin_ticket_detail(p_ticket uuid)
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_result json;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;

  select json_build_object(
    'ticket', json_build_object(
      'id', t.id,
      'email', u.email,
      'subject', t.subject,
      'priority', t.priority,
      'status', t.status,
      'created_at', t.created_at,
      'updated_at', t.updated_at
    ),
    'messages', coalesce((
      select json_agg(json_build_object(
        'id', m.id,
        'is_admin', m.is_admin,
        'body', m.body,
        'attachment_path', m.attachment_path,
        'attachment_name', m.attachment_name,
        'created_at', m.created_at
      ) order by m.created_at)
      from public.ticket_messages m
      where m.ticket_id = t.id
    ), '[]'::json)
  )
  into v_result
  from public.tickets t
  join auth.users u on u.id = t.user_id
  where t.id = p_ticket;

  return v_result;
end;
$$;

create or replace function public.admin_reply_ticket(
  p_ticket uuid,
  p_body text
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_message uuid;
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_body, ''))) < 1 then
    raise exception 'Tulis balasan terlebih dahulu.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.tickets where id = p_ticket) then
    raise exception 'Tiket tidak ditemukan.' using errcode = 'P0002';
  end if;

  insert into public.ticket_messages (ticket_id, user_id, is_admin, body)
  values (p_ticket, auth.uid(), true, p_body)
  returning id into v_message;

  update public.tickets
  set status = 'dijawab', last_message_at = now()
  where id = p_ticket;

  return v_message;
end;
$$;

-- Bucket lampiran tiket (privat); pengguna hanya mengakses foldernya sendiri.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'ticket-attachments',
  'ticket-attachments',
  false,
  5242880,
  array[
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'text/plain',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "lampiran tiket: baca sendiri atau admin" on storage.objects;
drop policy if exists "lampiran tiket: unggah folder sendiri" on storage.objects;
drop policy if exists "lampiran tiket: hapus sendiri" on storage.objects;

create policy "lampiran tiket: baca sendiri atau admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ticket-attachments'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

create policy "lampiran tiket: unggah folder sendiri" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'ticket-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "lampiran tiket: hapus sendiri" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'ticket-attachments'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------------
-- 3) Kunci target dan taktik setelah siklus dimulai
-- ---------------------------------------------------------------------------

create or replace function public.guard_plan_lock()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle uuid;
  v_status public.cycle_status;
  v_start date;
  v_tz text;
  v_today date;
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_admin() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if v_uid is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  v_cycle := case when tg_op = 'DELETE' then old.cycle_id else new.cycle_id end;
  select c.status, c.start_date into v_status, v_start
  from public.cycles c
  where c.id = v_cycle and c.user_id = v_uid;

  if not found then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if v_status in ('active', 'draft') and v_start is not null then
    select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
    v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;
    if v_today >= v_start then
      -- Angka indikator capaian di dashboard tetap boleh diperbarui.
      if tg_op = 'UPDATE' and tg_table_name = 'goals'
         and (to_jsonb(new) - 'metric_current') = (to_jsonb(old) - 'metric_current') then
        return new;
      end if;
      raise exception 'Siklus sudah dimulai. Target dan taktik terkunci; ajukan perubahan lewat tiket dengan alasan yang kuat.'
        using errcode = '42501';
    end if;
  end if;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

drop trigger if exists goals_plan_lock on public.goals;
create trigger goals_plan_lock before insert or update or delete on public.goals
  for each row execute function public.guard_plan_lock();

drop trigger if exists tactics_plan_lock on public.tactics;
create trigger tactics_plan_lock before insert or update or delete on public.tactics
  for each row execute function public.guard_plan_lock();

-- ---------------------------------------------------------------------------
-- 4) Tambahan taruhan mulai minggu berikutnya
-- ---------------------------------------------------------------------------

create table if not exists public.stake_topups (
  id uuid primary key default gen_random_uuid(),
  stake_id uuid not null references public.stakes (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  amount integer not null check (amount >= 10000),
  effective_week smallint not null check (effective_week between 1 and 12),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  midtrans_order_id text unique,
  snap_token text,
  redirect_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists stake_topups_cycle on public.stake_topups (cycle_id, created_at desc);
create index if not exists stake_topups_stake on public.stake_topups (stake_id, status);
create unique index if not exists stake_topups_one_pending on public.stake_topups (cycle_id) where status = 'pending';

drop trigger if exists stake_topups_touch on public.stake_topups;
create trigger stake_topups_touch before update on public.stake_topups
  for each row execute function public.touch_updated_at();

alter table public.stake_topups enable row level security;

drop policy if exists "tambahan taruhan sendiri baca" on public.stake_topups;
create policy "tambahan taruhan sendiri baca" on public.stake_topups for select to authenticated
  using (user_id = (select auth.uid()));

create or replace function public.create_stake_topup(p_amount integer, p_order_id text)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_cycle_id uuid;
  v_start date;
  v_stake_id uuid;
  v_tz text;
  v_today date;
  v_week integer;
  v_effective integer;
  v_id uuid;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if p_amount is null or p_amount < 10000 or p_amount > 2000000000 then
    raise exception 'Nominal tambahan taruhan minimal Rp10.000.' using errcode = '22023';
  end if;
  if length(btrim(coalesce(p_order_id, ''))) < 3 then
    raise exception 'Order pembayaran tidak valid.' using errcode = '22023';
  end if;

  if exists (select 1 from public.stake_topups where user_id = v_uid and status = 'pending') then
    raise exception 'Masih ada tambahan taruhan menunggu pembayaran. Selesaikan dulu pembayaran itu.'
      using errcode = '23505';
  end if;

  select c.id, c.start_date into v_cycle_id, v_start
  from public.cycles c
  where c.user_id = v_uid and c.status = 'active'
  limit 1;
  if not found or v_start is null then
    raise exception 'Siklus belum aktif.' using errcode = 'P0002';
  end if;

  select s.id into v_stake_id
  from public.stakes s
  where s.cycle_id = v_cycle_id
    and s.status in ('paid', 'active', 'settled')
  limit 1;
  if not found then
    raise exception 'Siklus ini tidak memiliki taruhan aktif.' using errcode = 'P0002';
  end if;

  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;
  if v_today < v_start then
    v_effective := 1;
  else
    v_week := ((v_today - v_start) / 7) + 1;
    if v_week > 11 then
      raise exception 'Tambahan taruhan hanya bisa dibuat sampai minggu ke-11 agar berlaku mulai minggu berikutnya.'
        using errcode = '22023';
    end if;
    v_effective := v_week + 1;
  end if;

  insert into public.stake_topups (stake_id, cycle_id, user_id, amount, effective_week, status, midtrans_order_id)
  values (v_stake_id, v_cycle_id, v_uid, p_amount, v_effective, 'pending', p_order_id)
  returning id into v_id;

  return json_build_object('id', v_id, 'effective_week', v_effective, 'amount', p_amount);
end;
$$;

create or replace function public.attach_stake_topup_snap(p_id uuid, p_token text, p_url text)
returns json
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  update public.stake_topups
  set snap_token = p_token, redirect_url = p_url
  where id = p_id and user_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Tambahan taruhan tidak ditemukan.' using errcode = 'P0002';
  end if;
  return json_build_object('ok', true);
end;
$$;

create or replace function public.cancel_stake_topup(p_id uuid)
returns json
language plpgsql security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  update public.stake_topups
  set status = 'cancelled'
  where id = p_id and user_id = auth.uid() and status = 'pending';
  return json_build_object('ok', true);
end;
$$;

create or replace function public.settle_stake_topup(p_order_id text, p_paid_amount integer default null)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_topup public.stake_topups%rowtype;
begin
  select * into v_topup from public.stake_topups where midtrans_order_id = p_order_id for update;
  if not found then
    raise exception 'Tambahan taruhan tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_topup.status = 'paid' then
    return json_build_object('ok', true, 'status', 'paid', 'already', true);
  end if;
  if v_topup.status <> 'pending' then
    raise exception 'Status tambahan taruhan tidak valid.' using errcode = '22023';
  end if;
  if p_paid_amount is not null and p_paid_amount <> v_topup.amount then
    raise exception 'Nominal pembayaran tidak sesuai.' using errcode = '22023';
  end if;

  insert into public.wallets (user_id) values (v_topup.user_id)
  on conflict (user_id) do nothing;

  insert into public.wallet_ledger (user_id, cycle_id, entry_type, amount, description, reference_id, idempotency_key)
  values (
    v_topup.user_id,
    v_topup.cycle_id,
    'deposit',
    v_topup.amount,
    'Tambahan taruhan mulai minggu ke-' || v_topup.effective_week,
    p_order_id,
    'topup:' || p_order_id
  )
  on conflict (idempotency_key) do nothing;

  update public.stake_topups
  set status = 'paid', paid_at = coalesce(paid_at, now())
  where id = v_topup.id;

  return json_build_object('ok', true, 'status', 'paid');
end;
$$;

-- Job keuangan mingguan: versi terbaru dengan pembagian tambahan taruhan.
create or replace function public.run_finance(p_run_date date default ((now() at time zone 'Asia/Jakarta')::date))
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_run_id uuid;
  v_run_status text;
  v_pool bigint := 0;
  v_distributed bigint := 0;
  v_total_completed bigint := 0;
  v_stake record;
  v_w integer;
  v_last_w integer;
  v_week_start date;
  v_week_end date;
  v_weekly integer;
  v_topup integer;
  v_planned integer;
  v_completed integer;
  v_per integer;
  v_alloc_id uuid;
  v_forfeit record;
  v_row record;
  v_payout bigint;
begin
  if not (public.is_admin() or coalesce(auth.role(), '') = 'service_role') then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;

  select id, status into v_run_id, v_run_status from public.finance_runs where run_date = p_run_date;
  if v_run_id is not null and v_run_status = 'completed' then
    return (select json_build_object('run_date', run_date, 'pool', pool_amount, 'distributed', distributed_amount, 'status', status)
            from public.finance_runs where id = v_run_id);
  end if;
  if v_run_id is null then
    insert into public.finance_runs (run_date, status) values (p_run_date, 'running') returning id into v_run_id;
  else
    update public.finance_runs set status = 'running' where id = v_run_id;
  end if;

  create temp table if not exists pg_temp.finance_progress (
    user_id uuid,
    cycle_id uuid,
    week_no integer,
    completed integer
  ) on commit drop;
  truncate pg_temp.finance_progress;

  for v_stake in
    select s.id as stake_id, s.cycle_id, s.user_id, s.amount, c.start_date
    from public.stakes s
    join public.cycles c on c.id = s.cycle_id
    where s.status in ('paid', 'active', 'settled')
      and c.status = 'active'
      and c.start_date is not null
      and s.amount >= 90000
  loop
    select coalesce(max(week_no), 0) into v_last_w
    from public.stake_allocations where stake_id = v_stake.stake_id;
    v_w := v_last_w + 1;

    while v_w <= 12 loop
      v_week_start := v_stake.start_date + ((v_w - 1) * 7);
      v_week_end := v_week_start + 6;
      exit when v_week_end >= p_run_date;

      v_weekly := (v_stake.amount / 12) + case when v_w <= (v_stake.amount % 12) then 1 else 0 end;

      select coalesce(sum(
               (t.amount / (13 - t.effective_week))
               + case when (v_w - t.effective_week + 1) <= (t.amount % (13 - t.effective_week)) then 1 else 0 end
             ), 0)::integer
      into v_topup
      from public.stake_topups t
      where t.stake_id = v_stake.stake_id
        and t.status = 'paid'
        and v_w >= t.effective_week;
      v_weekly := v_weekly + coalesce(v_topup, 0);

      insert into public.stake_allocations (stake_id, cycle_id, user_id, week_no, amount, planned_tactics, completed_tactics, per_tactic_amount)
      select v_stake.stake_id, v_stake.cycle_id, v_stake.user_id, v_w, v_weekly,
             count(*)::integer, (count(*) filter (where done))::integer, 0
      from public.week_items(v_stake.cycle_id, v_w)
      on conflict (stake_id, week_no) do nothing
      returning id into v_alloc_id;

      if v_alloc_id is null then
        select id into v_alloc_id from public.stake_allocations where stake_id = v_stake.stake_id and week_no = v_w;
      end if;

      select planned_tactics, completed_tactics into v_planned, v_completed
      from public.stake_allocations where id = v_alloc_id;
      v_per := case when v_planned > 0 then v_weekly / v_planned else 0 end;
      update public.stake_allocations set per_tactic_amount = v_per where id = v_alloc_id;

      insert into public.forfeitures (allocation_id, run_id, tactic_id, user_id, cycle_id, week_no, log_date, amount)
      select v_alloc_id, v_run_id, wi.tactic_id, v_stake.user_id, v_stake.cycle_id, v_w, wi.log_date, v_per
      from public.week_items(v_stake.cycle_id, v_w) wi
      where not wi.done and v_per > 0
      on conflict (allocation_id, tactic_id, log_date) do nothing;

      for v_forfeit in
        select id, amount from public.forfeitures where allocation_id = v_alloc_id and run_id = v_run_id
      loop
        insert into public.wallet_ledger (user_id, cycle_id, entry_type, amount, description, reference_id, idempotency_key)
        values (
          v_stake.user_id, v_stake.cycle_id, 'forfeit', -v_forfeit.amount,
          'Taktik tidak dieksekusi', v_forfeit.id::text, 'forfeit:' || v_forfeit.id::text
        )
        on conflict (idempotency_key) do nothing;
        if found then
          v_pool := v_pool + v_forfeit.amount;
        end if;
      end loop;

      insert into pg_temp.finance_progress (user_id, cycle_id, week_no, completed)
      values (v_stake.user_id, v_stake.cycle_id, v_w, v_completed);

      v_w := v_w + 1;
    end loop;

    if exists (select 1 from public.stake_allocations where stake_id = v_stake.stake_id and week_no = 12) then
      update public.stakes set status = 'settled' where id = v_stake.stake_id and status in ('paid', 'active');
    end if;
  end loop;

  select coalesce(sum(completed), 0) into v_total_completed from pg_temp.finance_progress;

  if v_pool > 0 and v_total_completed > 0 then
    for v_row in
      select user_id, sum(completed)::bigint as c
      from pg_temp.finance_progress
      group by user_id
      having sum(completed) > 0
    loop
      v_payout := (v_pool * v_row.c) / v_total_completed;
      if v_payout > 0 then
        insert into public.payouts (run_id, user_id, amount, basis_tactics)
        values (v_run_id, v_row.user_id, v_payout, v_row.c)
        on conflict (run_id, user_id) do nothing;
        if found then
          insert into public.wallet_ledger (user_id, entry_type, amount, description, reference_id, idempotency_key)
          values (v_row.user_id, 'payout', v_payout, 'Bagian dari pool mingguan', v_run_id::text, 'payout:' || v_run_id::text || ':' || v_row.user_id::text)
          on conflict (idempotency_key) do nothing;
          v_distributed := v_distributed + v_payout;
        end if;
      end if;
    end loop;
  end if;

  update public.finance_runs
  set pool_amount = v_pool, distributed_amount = v_distributed, status = 'completed', finished_at = now()
  where id = v_run_id;

  return json_build_object(
    'run_date', p_run_date,
    'pool', v_pool,
    'distributed', v_distributed,
    'basis_tactics', v_total_completed,
    'status', 'completed'
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Hak eksekusi fungsi (updates)
-- ---------------------------------------------------------------------------

revoke execute on function public.daily_checkin() from public, anon;
grant execute on function public.daily_checkin() to authenticated;

revoke execute on function public.create_ticket(text, text, text, text, text) from public, anon;
grant execute on function public.create_ticket(text, text, text, text, text) to authenticated;

revoke execute on function public.reply_ticket(uuid, text, text, text) from public, anon;
grant execute on function public.reply_ticket(uuid, text, text, text) to authenticated;

revoke execute on function public.admin_ticket_list() from public, anon;
grant execute on function public.admin_ticket_list() to authenticated;

revoke execute on function public.admin_ticket_detail(uuid) from public, anon;
grant execute on function public.admin_ticket_detail(uuid) to authenticated;

revoke execute on function public.admin_reply_ticket(uuid, text) from public, anon;
grant execute on function public.admin_reply_ticket(uuid, text) to authenticated;

revoke execute on function public.create_stake_topup(integer, text) from public, anon;
grant execute on function public.create_stake_topup(integer, text) to authenticated;

revoke execute on function public.attach_stake_topup_snap(uuid, text, text) from public, anon;
grant execute on function public.attach_stake_topup_snap(uuid, text, text) to authenticated;

revoke execute on function public.cancel_stake_topup(uuid) from public, anon;
grant execute on function public.cancel_stake_topup(uuid) to authenticated;

revoke execute on function public.settle_stake_topup(text, integer) from public, anon, authenticated;
grant execute on function public.settle_stake_topup(text, integer) to service_role;

revoke execute on function public.guard_plan_lock() from public, anon, authenticated;

revoke execute on function public.run_finance(date) from public, anon;
grant execute on function public.run_finance(date) to authenticated, service_role;