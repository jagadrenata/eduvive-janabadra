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
