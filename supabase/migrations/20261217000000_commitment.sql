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

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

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
-- Job keuangan mingguan: hanguskan taktik yang tidak selesai lalu bagi pool.
-- Diproses per minggu siklus yang sudah selesai sebelum p_run_date.
-- ---------------------------------------------------------------------------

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
-- Hak eksekusi fungsi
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

revoke execute on function public.run_finance(date) from public, anon;
grant execute on function public.run_finance(date) to authenticated, service_role;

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
