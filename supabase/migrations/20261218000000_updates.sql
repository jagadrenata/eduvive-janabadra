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

-- Job keuangan mingguan: sama seperti sebelumnya, ditambah pembagian tambahan
-- taruhan yang sudah dibayar mulai effective_week sampai minggu ke-12.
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
-- Hak eksekusi fungsi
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
