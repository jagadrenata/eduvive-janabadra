-- ============================================================================
-- Eduvive: paket layanan, EV Coin, streak partner, notifikasi, dan realtime.
-- Aman dijalankan di atas migrasi commitment dan partner_ppm. Tabel taruhan
-- lama dibiarkan sebagai data historis, tetapi aplikasi tidak lagi memakainya.
-- ============================================================================

-- Wizard onboarding kini punya 7 langkah: visi, kepemilikan, target, komitmen,
-- cara main, paket, lalu tanggal mulai.
alter table public.cycles drop constraint if exists cycles_wizard_step_check;
alter table public.cycles add constraint cycles_wizard_step_check check (wizard_step between 1 and 7);
alter table public.cycles add column if not exists rules_read_at timestamptz;

-- ---------------------------------------------------------------------------
-- Katalog paket layanan (bukan produk keuangan/hadiah; biaya layanan platform)
-- ---------------------------------------------------------------------------

create table if not exists public.packages (
  code text primary key check (code in ('free', 'junior', 'senior')),
  name text not null,
  price_rupiah integer not null default 0 check (price_rupiah >= 0),
  accumulated_coin integer not null default 0 check (accumulated_coin >= 0),
  appearance_limit smallint not null default 1 check (appearance_limit between 0 and 6),
  partnership_enabled boolean not null default false,
  mentoring_enabled boolean not null default false,
  ai_reminder_enabled boolean not null default false,
  ai_scoring_enabled boolean not null default false,
  sort_order smallint not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.packages (code, name, price_rupiah, accumulated_coin, appearance_limit, partnership_enabled, mentoring_enabled, ai_reminder_enabled, ai_scoring_enabled, sort_order)
values
  ('free', 'Free', 0, 0, 1, false, false, false, false, 1),
  ('junior', 'Junior', 90000, 90000, 3, true, true, false, false, 2),
  ('senior', 'Senior', 180000, 180000, 6, true, true, true, true, 3)
on conflict (code) do update set
  name = excluded.name,
  price_rupiah = excluded.price_rupiah,
  accumulated_coin = excluded.accumulated_coin,
  appearance_limit = excluded.appearance_limit,
  partnership_enabled = excluded.partnership_enabled,
  mentoring_enabled = excluded.mentoring_enabled,
  ai_reminder_enabled = excluded.ai_reminder_enabled,
  ai_scoring_enabled = excluded.ai_scoring_enabled,
  sort_order = excluded.sort_order,
  updated_at = now();

create table if not exists public.user_packages (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  package_code text not null default 'free' references public.packages (code),
  accumulated_coin integer not null default 0 check (accumulated_coin >= 0),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.package_payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  package_code text not null references public.packages (code),
  amount integer not null check (amount > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired', 'cancelled')),
  midtrans_order_id text unique,
  snap_token text,
  redirect_url text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists package_payments_user on public.package_payments (user_id, created_at desc);
create unique index if not exists package_payments_one_pending on public.package_payments (user_id) where status = 'pending';

-- ---------------------------------------------------------------------------
-- EV Coin: dompet terpisah dari dompet rupiah lama
-- ---------------------------------------------------------------------------

create table if not exists public.ev_coin_wallets (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0),
  updated_at timestamptz not null default now()
);

create table if not exists public.ev_coin_ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_id uuid references public.cycles (id) on delete set null,
  tactic_id uuid references public.tactics (id) on delete set null,
  entry_type text not null check (entry_type in ('tactic_reward', 'withdrawal', 'adjustment', 'bonus', 'package_grant')),
  amount integer not null check (amount <> 0),
  description text not null default '',
  reference_id text,
  idempotency_key text not null unique,
  created_at timestamptz not null default now()
);
create index if not exists ev_coin_ledger_user on public.ev_coin_ledger (user_id, created_at desc);

create table if not exists public.ev_coin_withdrawals (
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
create index if not exists ev_coin_withdrawals_user on public.ev_coin_withdrawals (user_id, created_at desc);
create index if not exists ev_coin_withdrawals_status on public.ev_coin_withdrawals (status);

-- ---------------------------------------------------------------------------
-- Streak partner, notifikasi, token push, dan antrean push
-- ---------------------------------------------------------------------------

create table if not exists public.partner_streaks (
  connection_id uuid primary key references public.partner_connections (id) on delete cascade,
  current_streak integer not null default 0 check (current_streak >= 0),
  longest_streak integer not null default 0 check (longest_streak >= 0),
  last_activity_date date,
  last_activity_at timestamptz,
  updated_at timestamptz not null default now()
);

-- Koneksi partner yang sudah ada sebelum migrasi ini tetap mendapat baris streak.
insert into public.partner_streaks (connection_id)
select id from public.partner_connections
on conflict (connection_id) do nothing;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null default 'info',
  title text not null,
  body text not null default '',
  href text,
  dedupe_key text,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, dedupe_key)
);
create index if not exists notifications_user on public.notifications (user_id, created_at desc);

create table if not exists public.push_tokens (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  token text not null unique,
  platform text not null default 'web' check (platform in ('web', 'android', 'ios', 'desktop')),
  user_agent text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user on public.push_tokens (user_id);

create table if not exists public.push_jobs (
  id bigint generated always as identity primary key,
  notification_id uuid references public.notifications (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  href text,
  attempts integer not null default 0,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
create index if not exists push_jobs_pending on public.push_jobs (created_at) where sent_at is null;

-- ---------------------------------------------------------------------------
-- Fungsi paket & fitur
-- ---------------------------------------------------------------------------

create or replace function public.effective_package_code(p_user uuid default auth.uid())
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce((select package_code from public.user_packages where user_id = p_user), 'free')
$$;

create or replace function public.has_package_feature(p_user uuid, p_feature text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select case p_feature
      when 'partnership' then pk.partnership_enabled
      when 'mentoring' then pk.mentoring_enabled
      when 'ai_reminder' then pk.ai_reminder_enabled
      when 'ai_scoring' then pk.ai_scoring_enabled
      when 'paid' then pk.price_rupiah > 0
      else false
    end
    from public.user_packages up
    join public.packages pk on pk.code = up.package_code
    where up.user_id = p_user
  ), false)
$$;

-- ---------------------------------------------------------------------------
-- Trigger saldo EV Coin
-- ---------------------------------------------------------------------------

create or replace function public.apply_ev_coin_ledger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.ev_coin_wallets (user_id) values (new.user_id)
  on conflict (user_id) do nothing;
  update public.ev_coin_wallets
  set balance = balance + new.amount, updated_at = now()
  where user_id = new.user_id;
  return new;
end;
$$;

drop trigger if exists ev_coin_ledger_apply on public.ev_coin_ledger;
create trigger ev_coin_ledger_apply after insert on public.ev_coin_ledger
  for each row execute function public.apply_ev_coin_ledger();

drop trigger if exists user_packages_touch on public.user_packages;
create trigger user_packages_touch before update on public.user_packages
  for each row execute function public.touch_updated_at();

drop trigger if exists package_payments_touch on public.package_payments;
create trigger package_payments_touch before update on public.package_payments
  for each row execute function public.touch_updated_at();

drop trigger if exists partner_streaks_touch on public.partner_streaks;
create trigger partner_streaks_touch before update on public.partner_streaks
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Notifikasi & antrean push
-- ---------------------------------------------------------------------------

create or replace function public.notify_user(
  p_user uuid,
  p_kind text,
  p_title text,
  p_body text default '',
  p_href text default null,
  p_dedupe text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_user is null then return null; end if;
  insert into public.notifications (user_id, kind, title, body, href, dedupe_key)
  values (p_user, coalesce(p_kind, 'info'), p_title, coalesce(p_body, ''), p_href, p_dedupe)
  on conflict (user_id, dedupe_key) do nothing
  returning id into v_id;
  if v_id is not null then
    insert into public.push_jobs (notification_id, user_id, title, body, href)
    values (v_id, p_user, p_title, coalesce(p_body, ''), p_href);
  end if;
  return v_id;
end;
$$;

revoke execute on function public.notify_user(uuid, text, text, text, text, text) from public, anon, authenticated;

-- Token push unik per perangkat: pendaftaran ulang memindahkan kepemilikan token ke akun aktif.
create or replace function public.register_push_token(
  p_token text,
  p_platform text default 'web',
  p_user_agent text default null
)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_token text := btrim(coalesce(p_token, ''));
  v_platform text := case when p_platform in ('web', 'android', 'ios', 'desktop') then p_platform else 'web' end;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if length(v_token) < 20 or length(v_token) > 4096 then
    raise exception 'Token notifikasi tidak valid.' using errcode = '22023';
  end if;
  insert into public.push_tokens (user_id, token, platform, user_agent, updated_at)
  values (v_uid, v_token, v_platform, left(coalesce(p_user_agent, ''), 500), now())
  on conflict (token) do update
    set user_id = excluded.user_id,
        platform = excluded.platform,
        user_agent = excluded.user_agent,
        updated_at = now();
  return json_build_object('ok', true);
end;
$$;

revoke execute on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Paket: pembayaran, aktivasi, dan pembagian koin
-- ---------------------------------------------------------------------------

create or replace function public.settle_package_payment(p_order_id text, p_paid_amount integer default null)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pay public.package_payments%rowtype;
  v_pkg public.packages%rowtype;
  v_active_code text;
  v_active_name text;
  v_preserved boolean;
begin
  select * into v_pay from public.package_payments where midtrans_order_id = p_order_id for update;
  if not found then raise exception 'Pembayaran paket tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_pay.status = 'paid' then
    return json_build_object('ok', true, 'status', 'paid', 'already', true);
  end if;
  if v_pay.status <> 'pending' then
    raise exception 'Pembayaran paket sudah tidak aktif.' using errcode = '22023';
  end if;
  if p_paid_amount is not null and p_paid_amount <> v_pay.amount then
    raise exception 'Nominal pembayaran tidak sesuai.' using errcode = '22023';
  end if;
  select * into v_pkg from public.packages where code = v_pay.package_code;
  if not found then raise exception 'Paket tidak ditemukan.' using errcode = 'P0002'; end if;

  update public.package_payments
  set status = 'paid', paid_at = coalesce(paid_at, now())
  where id = v_pay.id;

  insert into public.user_packages as up (user_id, package_code, accumulated_coin, started_at, updated_at)
  values (v_pay.user_id, v_pkg.code, v_pkg.accumulated_coin, now(), now())
  on conflict (user_id) do update
    set package_code = excluded.package_code,
        accumulated_coin = excluded.accumulated_coin,
        started_at = now(),
        updated_at = now()
    where v_pkg.sort_order >= (
      select pk.sort_order from public.packages pk where pk.code = up.package_code
    );

  select up.package_code, pk.name into v_active_code, v_active_name
  from public.user_packages up
  join public.packages pk on pk.code = up.package_code
  where up.user_id = v_pay.user_id;
  v_preserved := v_active_code is distinct from v_pkg.code;

  update public.cycles
  set wizard_step = greatest(wizard_step, 7)
  where user_id = v_pay.user_id and status = 'draft';

  perform public.notify_user(
    v_pay.user_id,
    'package',
    case when v_preserved
      then 'Pembayaran paket ' || v_pkg.name || ' tercatat'
      else 'Paket ' || v_pkg.name || ' aktif'
    end,
    case when v_preserved
      then 'Paket aktifmu tetap ' || coalesce(v_active_name, 'yang lebih tinggi') || '. Pembayaran paket ' || v_pkg.name || ' menjadi biaya layanan platform.'
      else 'Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai. Lanjutkan memilih tanggal mulai.'
    end,
    case when v_preserved then '/dompet' else '/dashboard?langkah=mulai' end,
    'package:' || v_pay.id::text
  );

  return json_build_object(
    'ok', true, 'status', 'paid',
    'package_code', v_active_code,
    'paid_package_code', v_pkg.code,
    'preserved', v_preserved
  );
end;
$$;

-- Grant paket oleh admin (distribusi penuh ada di kendali platform).
create or replace function public.admin_grant_package(p_user_id uuid, p_package_code text, p_reason text)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
  v_pkg public.packages%rowtype;
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  if length(v_reason) < 3 then raise exception 'Tulis alasan minimal 3 karakter.' using errcode = '22023'; end if;
  select * into v_pkg from public.packages where code = p_package_code;
  if not found then raise exception 'Paket tidak valid.' using errcode = '22023'; end if;

  insert into public.user_packages (user_id, package_code, accumulated_coin, updated_at)
  values (p_user_id, v_pkg.code, v_pkg.accumulated_coin, now())
  on conflict (user_id) do update
    set package_code = excluded.package_code,
        accumulated_coin = excluded.accumulated_coin,
        updated_at = now();

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'package_grant', p_user_id, v_reason || ' (' || v_pkg.code || ')');

  perform public.notify_user(
    p_user_id, 'package', 'Paket diperbarui admin',
    'Paketmu sekarang ' || v_pkg.name || '.', '/dompet',
    'package_grant:' || gen_random_uuid()::text
  );
  return json_build_object('ok', true, 'package_code', v_pkg.code);
end;
$$;

-- Hadiah satu taktik yang selesai: base coin = accumulated coin ÷ jumlah taktik siklus.
create or replace function public.award_tactic_coin(p_tactic_id uuid)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_cycle_id uuid;
  v_user_id uuid;
  v_base integer;
  v_count integer;
  v_amount integer;
  v_exists boolean;
begin
  select t.cycle_id, c.user_id into v_cycle_id, v_user_id
  from public.tactics t
  join public.cycles c on c.id = t.cycle_id
  where t.id = p_tactic_id and c.status = 'active';
  if not found then return 0; end if;

  select exists(select 1 from public.ev_coin_ledger where idempotency_key = 'tactic_reward:' || p_tactic_id::text) into v_exists;
  if v_exists then return 0; end if;

  select coalesce(nullif(up.accumulated_coin, 0), pk.accumulated_coin, 0) into v_base
  from public.user_packages up
  join public.packages pk on pk.code = up.package_code
  where up.user_id = v_user_id;
  v_base := coalesce(v_base, 0);
  if v_base <= 0 then return 0; end if;

  select count(*)::integer into v_count from public.tactics where cycle_id = v_cycle_id;
  if coalesce(v_count, 0) <= 0 then return 0; end if;
  v_amount := floor(v_base::numeric / v_count)::integer;
  if v_amount <= 0 then return 0; end if;

  insert into public.ev_coin_ledger (user_id, cycle_id, tactic_id, entry_type, amount, description, reference_id, idempotency_key)
  values (v_user_id, v_cycle_id, p_tactic_id, 'tactic_reward', v_amount, 'EV Coin dari taktik yang diselesaikan', p_tactic_id::text, 'tactic_reward:' || p_tactic_id::text)
  on conflict (idempotency_key) do nothing;

  if found then
    perform public.notify_user(
      v_user_id, 'coin', 'EV Coin bertambah +' || v_amount::text,
      'Kamu menyelesaikan satu taktik. EV Coin masuk ke dompetmu.', '/dompet',
      'coin:' || p_tactic_id::text
    );
    return v_amount;
  end if;
  return 0;
end;
$$;

revoke execute on function public.award_tactic_coin(uuid) from public, anon, authenticated;

create or replace function public.tactic_log_reward_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.done then
    perform public.award_tactic_coin(new.tactic_id);
  end if;
  return new;
end;
$$;

drop trigger if exists tactic_log_reward on public.tactic_logs;
create trigger tactic_log_reward after insert or update of done on public.tactic_logs
  for each row execute function public.tactic_log_reward_trigger();

-- Rekonsiliasi EV Coin untuk taktik selesai yang mungkin terlewat (dipanggil cron/admin).
create or replace function public.run_evcoin_distribution(p_run_date date default ((now() at time zone 'Asia/Jakarta')::date))
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_run_date date;
  v_row record;
begin
  if auth.uid() is not null and not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  v_run_date := coalesce(p_run_date, (now() at time zone 'Asia/Jakarta')::date);
  for v_row in
    select distinct l.tactic_id
    from public.tactic_logs l
    join public.tactics t on t.id = l.tactic_id
    join public.cycles c on c.id = t.cycle_id
    where l.done and l.log_date <= v_run_date and c.status = 'active'
      and not exists (
        select 1 from public.ev_coin_ledger e
        where e.idempotency_key = 'tactic_reward:' || l.tactic_id::text
      )
  loop
    if public.award_tactic_coin(v_row.tactic_id) > 0 then
      v_count := v_count + 1;
    end if;
  end loop;
  return json_build_object('ok', true, 'run_date', v_run_date, 'awarded', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- Penarikan EV Coin: hanya Minggu 08.00–24.00 waktu pengguna
-- ---------------------------------------------------------------------------

create or replace function public.request_evcoin_withdrawal(p_amount integer, p_destination text)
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
    raise exception 'Penukaran EV Coin hanya bisa dilakukan hari Minggu pukul 08.00–24.00.' using errcode = '22023';
  end if;
  if v_local::time < time '08:00' then
    raise exception 'Penukaran EV Coin hanya bisa dilakukan hari Minggu pukul 08.00–24.00.' using errcode = '22023';
  end if;

  select balance into v_balance from public.ev_coin_wallets where user_id = v_uid for update;
  v_balance := coalesce(v_balance, 0);
  select coalesce(sum(amount), 0) into v_pending from public.ev_coin_withdrawals
  where user_id = v_uid and status in ('requested', 'processing');
  if p_amount > v_balance - v_pending then
    raise exception 'Saldo EV Coin yang bisa ditarik tidak cukup (tersedia %).', greatest(0, v_balance - v_pending) using errcode = '22023';
  end if;

  insert into public.ev_coin_withdrawals (user_id, amount, destination_masked)
  values (
    v_uid,
    p_amount,
    left(v_dest, 12) || '...' || right(regexp_replace(v_dest, '[^0-9A-Za-z]', '', 'g'), 4)
  )
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.process_evcoin_withdrawal(p_id uuid, p_status text, p_reason text default null, p_ref text default null)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_w public.ev_coin_withdrawals%rowtype;
  v_balance integer;
  v_ref text := nullif(btrim(coalesce(p_ref, '')), '');
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  if p_status not in ('processing', 'paid', 'rejected') then
    raise exception 'Status tidak valid.' using errcode = '22023';
  end if;
  select * into v_w from public.ev_coin_withdrawals where id = p_id for update;
  if not found then raise exception 'Penarikan tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_w.status = 'paid' then
    if p_status = 'paid' then
      return json_build_object('ok', true, 'status', 'paid', 'already', true);
    end if;
    raise exception 'Penarikan sudah dibayar dan tidak bisa diubah.' using errcode = '22023';
  end if;
  if v_w.status = 'rejected' then
    raise exception 'Penarikan sudah ditolak dan tidak bisa diubah.' using errcode = '22023';
  end if;
  if p_status = 'rejected' and length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Tulis alasan penolakan minimal 3 karakter.' using errcode = '22023';
  end if;
  if p_status = 'paid' and v_ref is null then
    raise exception 'Isi referensi transaksi Midtrans.' using errcode = '22023';
  end if;

  if p_status = 'paid' then
    select balance into v_balance from public.ev_coin_wallets where user_id = v_w.user_id for update;
    if coalesce(v_balance, 0) < v_w.amount then
      raise exception 'Saldo EV Coin pengguna tidak cukup untuk penarikan ini.' using errcode = '22023';
    end if;
    insert into public.ev_coin_ledger (user_id, entry_type, amount, description, reference_id, idempotency_key)
    values (v_w.user_id, 'withdrawal', -v_w.amount, 'Penukaran EV Coin menjadi rupiah', v_w.id::text, 'evcoin_withdrawal:' || v_w.id::text)
    on conflict (idempotency_key) do nothing;
  end if;

  update public.ev_coin_withdrawals
  set status = p_status,
      reason = coalesce(nullif(btrim(coalesce(p_reason, '')), ''), reason),
      midtrans_ref = case when p_status = 'paid' then coalesce(v_ref, midtrans_ref) else midtrans_ref end,
      processed_by = auth.uid(),
      processed_at = case when p_status in ('paid', 'rejected') then now() else processed_at end
  where id = p_id;

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'evcoin_withdrawal_' || p_status, v_w.user_id,
    coalesce(nullif(btrim(coalesce(p_reason, '')), ''), 'Status penarikan EV Coin: ' || p_status));

  return json_build_object('ok', true, 'status', p_status);
end;
$$;

create or replace function public.adjust_evcoin(p_user_id uuid, p_amount integer, p_reason text)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  if p_amount is null or p_amount = 0 then raise exception 'Jumlah EV Coin tidak boleh 0.' using errcode = '22023'; end if;
  if length(v_reason) < 3 then raise exception 'Tulis alasan koreksi minimal 3 karakter.' using errcode = '22023'; end if;

  insert into public.ev_coin_wallets (user_id) values (p_user_id) on conflict (user_id) do nothing;
  insert into public.ev_coin_ledger (user_id, entry_type, amount, description, reference_id, idempotency_key)
  values (p_user_id, 'adjustment', p_amount, 'Koreksi admin: ' || v_reason, auth.uid()::text, 'evcoin_adjust:' || gen_random_uuid()::text);
  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'evcoin_adjust', p_user_id, v_reason || ' (' || p_amount::text || ')');
  return json_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Partner: streak bertambah lewat obrolan/pengingat + notifikasi realtime
-- ---------------------------------------------------------------------------

drop trigger if exists partner_connections_notify on public.partner_connections;
create or replace function public.partner_connection_notify_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.partner_streaks (connection_id) values (new.id) on conflict (connection_id) do nothing;
    perform public.notify_user(new.addressee_id, 'partner', 'Permintaan partner baru',
      'Seseorang ingin terhubung sebagai partner akuntabilitas.', '/partner', 'partner_req:' || new.id::text);
  elsif tg_op = 'UPDATE' and new.status is distinct from old.status then
    if new.status = 'accepted' then
      insert into public.partner_streaks (connection_id) values (new.id) on conflict (connection_id) do nothing;
      perform public.notify_user(new.requester_id, 'partner', 'Partner menerima permintaanmu',
        'Kalian sekarang terhubung dan bisa saling mengirim pesan serta pengingat.', '/partner', 'partner_ok:' || new.id::text);
    elsif new.status = 'declined' then
      perform public.notify_user(new.requester_id, 'partner', 'Permintaan partner ditolak',
        'Permintaan partnermu belum diterima.', '/partner', 'partner_no:' || new.id::text || ':' || extract(epoch from now())::text);
    elsif new.status = 'pending' then
      perform public.notify_user(new.addressee_id, 'partner', 'Permintaan partner baru',
        'Seseorang ingin terhubung sebagai partner akuntabilitas.', '/partner', 'partner_req:' || new.id::text || ':' || extract(epoch from now())::text);
    end if;
  end if;
  return new;
end;
$$;

create trigger partner_connections_notify after insert or update of status on public.partner_connections
  for each row execute function public.partner_connection_notify_trigger();

create or replace function public.bump_partner_streak(p_connection uuid, p_sender uuid)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_today date;
  v_row public.partner_streaks%rowtype;
  v_next integer;
  v_other uuid;
  v_host uuid;
begin
  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = p_sender;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;

  insert into public.partner_streaks (connection_id) values (p_connection)
  on conflict (connection_id) do nothing;
  select * into v_row from public.partner_streaks where connection_id = p_connection for update;
  if not found then return 0; end if;

  if v_row.last_activity_date = v_today then
    update public.partner_streaks
    set last_activity_at = now(), updated_at = now()
    where connection_id = p_connection;
    v_next := v_row.current_streak;
  else
    if v_row.last_activity_date = v_today - 1 then
      v_next := v_row.current_streak + 1;
    else
      v_next := 1;
    end if;
    update public.partner_streaks
    set current_streak = v_next,
        longest_streak = greatest(v_row.longest_streak, v_next),
        last_activity_date = v_today,
        last_activity_at = now(),
        updated_at = now()
    where connection_id = p_connection;

    if v_next in (7, 14, 30, 60, 100) then
      select requester_id, addressee_id into v_host, v_other
      from public.partner_connections where id = p_connection;
      if v_host is not null then
        perform public.notify_user(v_host, 'streak', 'Streak ' || v_next || ' hari!',
          'Streak obrolan dan pengingat kalian bersama partner mencapai ' || v_next || ' hari. Bagikan momennya!', '/partner',
          'streak:' || p_connection::text || ':' || v_next::text || ':' || v_host::text);
        perform public.notify_user(v_other, 'streak', 'Streak ' || v_next || ' hari!',
          'Streak obrolan dan pengingat kalian bersama partner mencapai ' || v_next || ' hari. Bagikan momennya!', '/partner',
          'streak:' || p_connection::text || ':' || v_next::text || ':' || v_other::text);
      end if;
    end if;
  end if;
  return v_next;
end;
$$;

revoke execute on function public.bump_partner_streak(uuid, uuid) from public, anon, authenticated;

create or replace function public.partner_activity_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_kind text;
  v_title text;
  v_body text;
  v_href text;
  v_sender uuid;
  v_recipient uuid;
  v_conn uuid;
  v_msg_id uuid;
begin
  if tg_table_name = 'partner_messages' then
    v_sender := new.sender_id;
    v_recipient := new.recipient_id;
    v_conn := new.connection_id;
    v_kind := 'message';
    v_title := 'Pesan baru dari partner';
    v_body := 'Buka Partner untuk membaca dan membalas pesan.';
    v_href := '/partner';
    v_msg_id := new.id;
  else
    v_sender := new.sender_id;
    v_recipient := new.recipient_id;
    v_conn := new.connection_id;
    v_kind := 'reminder';
    v_title := 'Pengingat dari partner';
    v_body := 'Partner mengirim pengingat. Buka Partner untuk menanggapi.';
    v_href := '/partner';
    v_msg_id := new.id;
  end if;

  perform public.bump_partner_streak(v_conn, v_sender);
  perform public.notify_user(v_recipient, v_kind, v_title, v_body, v_href,
    'partner:' || v_kind || ':' || v_msg_id::text);
  return new;
end;
$$;

drop trigger if exists partner_message_activity on public.partner_messages;
create trigger partner_message_activity after insert on public.partner_messages
  for each row execute function public.partner_activity_trigger();

drop trigger if exists partner_reminder_activity on public.partner_reminders;
create trigger partner_reminder_activity after insert on public.partner_reminders
  for each row execute function public.partner_activity_trigger();

-- Gate partner: hanya paket Junior/Senior.
create or replace function public.request_partner(p_email text)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_target uuid;
  v_name text;
  v_conn public.partner_connections%rowtype;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if not public.has_package_feature(v_uid, 'partnership') then
    raise exception 'Fitur partner hanya tersedia untuk paket Junior dan Senior.' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Masukkan email partner yang valid.' using errcode = '22023';
  end if;
  select u.id, coalesce(p.full_name, '') into v_target, v_name
  from auth.users u left join public.profiles p on p.id = u.id
  where lower(u.email) = v_email limit 1;
  if v_target is null then raise exception 'Pengguna dengan email itu belum terdaftar di Eduvive.' using errcode = 'P0002'; end if;
  if v_target = v_uid then raise exception 'Kamu tidak bisa menambahkan dirimu sendiri.' using errcode = '22023'; end if;
  if not public.has_package_feature(v_target, 'partnership') then
    raise exception 'Pengguna tujuan juga harus memakai paket Junior atau Senior untuk partnership.' using errcode = '42501';
  end if;

  select * into v_conn from public.partner_connections c
  where (c.requester_id = v_uid and c.addressee_id = v_target)
     or (c.requester_id = v_target and c.addressee_id = v_uid) limit 1;
  if found then
    if v_conn.status = 'accepted' then raise exception 'Kamu sudah terhubung sebagai partner.' using errcode = '23505'; end if;
    if v_conn.status = 'pending' then
      if v_conn.addressee_id = v_uid then
        update public.partner_connections set status = 'accepted', responded_at = now() where id = v_conn.id;
        return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'accepted', 'full_name', v_name);
      end if;
      raise exception 'Permintaan ke partner ini masih menunggu jawaban.' using errcode = '23505';
    end if;
    update public.partner_connections set requester_id = v_uid, addressee_id = v_target, status = 'pending', responded_at = null, created_at = now() where id = v_conn.id;
    return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'pending', 'full_name', v_name);
  end if;
  insert into public.partner_connections (requester_id, addressee_id) values (v_uid, v_target) returning * into v_conn;
  return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'pending', 'full_name', v_name);
end;
$$;

-- Ringkasan partner kini mengembalikan streak, bukan skor kedekatan.
create or replace function public.partner_overview()
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result json;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  select json_build_object(
    'connections', coalesce((
      with base as (
        select c.id, c.status, c.created_at,
          case when c.requester_id = v_uid then c.addressee_id else c.requester_id end as other_id,
          case when c.requester_id = v_uid then 'outgoing' else 'incoming' end as direction
        from public.partner_connections c
        where c.requester_id = v_uid or c.addressee_id = v_uid
      ),
      enriched as (
        select b.*, coalesce(p.full_name, '') as full_name, p.avatar_url,
          coalesce(ms.share_scores, false) as my_share,
          coalesce(ms.min_daily_score, 60) as my_min_daily_score,
          coalesce(ts.share_scores, false) as their_share,
          coalesce(ts.min_daily_score, 60) as their_min_daily_score,
          coalesce(st.current_streak, 0) as streak,
          coalesce(st.longest_streak, 0) as longest_streak,
          st.last_activity_date,
          st.last_activity_at,
          (select count(*)::integer from public.partner_messages m
            where m.connection_id = b.id and m.created_at >= now() - interval '30 days') as message_count_30d,
          (select count(*)::integer from public.partner_messages m
            where m.connection_id = b.id and m.recipient_id = v_uid and m.read_at is null) as unread_count,
          (select count(*)::integer from public.partner_reminders r
            where r.connection_id = b.id and r.recipient_id = v_uid and r.acknowledged_at is null) as pending_reminders,
          (select coalesce(json_agg(json_build_object(
              'id', r.id, 'sender_id', r.sender_id, 'kind', r.kind, 'note', r.note,
              'created_at', r.created_at, 'acknowledged_at', r.acknowledged_at
            ) order by r.created_at desc), '[]'::json)
            from (
              select * from public.partner_reminders r
              where r.connection_id = b.id
              order by r.created_at desc limit 20
            ) r) as reminders
        from base b
        left join public.profiles p on p.id = b.other_id
        left join public.partner_sharing ms on ms.connection_id = b.id and ms.user_id = v_uid
        left join public.partner_sharing ts on ts.connection_id = b.id and ts.user_id = b.other_id
        left join public.partner_streaks st on st.connection_id = b.id
      )
      select json_agg(json_build_object(
        'id', s.id, 'other_id', s.other_id, 'full_name', s.full_name, 'avatar_url', s.avatar_url,
        'status', s.status, 'direction', s.direction, 'created_at', s.created_at,
        'my_share', s.my_share, 'my_min_daily_score', s.my_min_daily_score,
        'their_share', s.their_share, 'their_min_daily_score', s.their_min_daily_score,
        'reciprocal', s.my_share and s.their_share,
        'message_count_30d', s.message_count_30d,
        'unread_count', s.unread_count, 'pending_reminders', s.pending_reminders,
        'reminders', s.reminders,
        'streak', s.streak, 'longest_streak', s.longest_streak,
        'last_activity_date', s.last_activity_date, 'last_activity_at', s.last_activity_at
      ) order by case s.status when 'accepted' then 0 when 'pending' then 1 else 2 end, s.created_at desc)
      from enriched s
    ), '[]'::json),
    'groups', coalesce((
      select json_agg(json_build_object(
        'id', g.id, 'owner_id', g.owner_id, 'name', g.name, 'description', g.description,
        'role', gm.role, 'created_at', g.created_at,
        'members', coalesce((
          select json_agg(json_build_object(
            'user_id', m.user_id, 'role', m.role,
            'full_name', coalesce(p.full_name, ''), 'avatar_url', p.avatar_url
          ) order by case m.role when 'owner' then 0 else 1 end, p.full_name)
          from public.ppm_group_members m
          left join public.profiles p on p.id = m.user_id
          where m.group_id = g.id
        ), '[]'::json)
      ) order by g.created_at desc)
      from public.ppm_groups g
      join public.ppm_group_members gm on gm.group_id = g.id and gm.user_id = v_uid
    ), '[]'::json)
  ) into v_result;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Pengingat cerdas (paket Senior) — dipanggil cron harian
-- ---------------------------------------------------------------------------

create or replace function public.run_ai_reminders(p_date date default ((now() at time zone 'Asia/Jakarta')::date))
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
  v_row record;
begin
  for v_row in
    select c.user_id, c.id as cycle_id
    from public.cycles c
    join public.user_packages up on up.user_id = c.user_id
    join public.packages pk on pk.code = up.package_code and pk.ai_reminder_enabled
    where c.status = 'active' and c.start_date is not null
      and p_date >= c.start_date and p_date < c.start_date + 84
  loop
    if exists (
      select 1 from public.tactics t
      where t.cycle_id = v_row.cycle_id
        and (t.active_from is null or p_date >= t.active_from)
        and (t.active_until is null or p_date <= t.active_until)
        and (
          t.schedule_type = 'daily'
          or (t.schedule_type = 'weekdays' and extract(isodow from p_date)::smallint = any (t.weekdays))
          or (t.schedule_type = 'due_week' and floor((p_date - (select start_date from public.cycles where id = v_row.cycle_id)) / 7.0) + 1 = t.due_week)
        )
        and not exists (
          select 1 from public.tactic_logs l
          where l.tactic_id = t.id and l.log_date = p_date and l.done
        )
    ) then
      perform public.notify_user(
        v_row.user_id, 'ai_reminder', 'Pengingat cerdas hari ini',
        'Masih ada taktik yang belum selesai. Buka Hari ini dan selesaikan satu langkah kecil sekarang.',
        '/hari-ini', 'ai_reminder:' || v_row.user_id::text || ':' || p_date::text
      );
      v_count := v_count + 1;
    end if;
  end loop;
  return json_build_object('ok', true, 'date', p_date, 'notified', v_count);
end;
$$;

-- ---------------------------------------------------------------------------
-- Fungsi admin (metadata saja, membaca lewat RPC)
-- ---------------------------------------------------------------------------

create or replace function public.admin_evcoin_overview()
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_result json;
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  select json_build_object(
    'total_users', (select count(*) from auth.users),
    'free_users', (
      select count(*) from auth.users u
      left join public.user_packages up on up.user_id = u.id
      where coalesce(up.package_code, 'free') = 'free'
    ),
    'junior_users', (select count(*) from public.user_packages where package_code = 'junior'),
    'senior_users', (select count(*) from public.user_packages where package_code = 'senior'),
    'total_package_revenue', (select coalesce(sum(amount), 0) from public.package_payments where status = 'paid'),
    'package_payments_paid', (select count(*) from public.package_payments where status = 'paid'),
    'package_payments_pending', (select count(*) from public.package_payments where status = 'pending'),
    'coin_circulation', (select coalesce(sum(balance), 0) from public.ev_coin_wallets),
    'total_rewards', (select coalesce(sum(amount), 0) from public.ev_coin_ledger where entry_type = 'tactic_reward'),
    'total_withdrawn', (select coalesce(sum(-amount), 0) from public.ev_coin_ledger where entry_type = 'withdrawal'),
    'total_adjustments', (select coalesce(sum(amount), 0) from public.ev_coin_ledger where entry_type = 'adjustment'),
    'pending_withdrawals', (select count(*) from public.ev_coin_withdrawals where status in ('requested', 'processing')),
    'pending_withdrawal_amount', (select coalesce(sum(amount), 0) from public.ev_coin_withdrawals where status in ('requested', 'processing')),
    'last_distribution', (select json_build_object('at', max(created_at)) from public.ev_coin_ledger where entry_type = 'tactic_reward')
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.admin_evcoin_withdrawals()
returns table (
  id uuid, email text, amount integer, status text, destination_masked text,
  midtrans_ref text, reason text, created_at timestamptz, processed_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select w.id, coalesce(u.email, ''), w.amount, w.status, w.destination_masked,
         w.midtrans_ref, w.reason, w.created_at, w.processed_at
  from public.ev_coin_withdrawals w
  left join auth.users u on u.id = w.user_id
  where public.is_admin()
  order by case w.status when 'requested' then 0 when 'processing' then 1 else 2 end, w.created_at desc
  limit 200
$$;

create or replace function public.admin_package_payments()
returns table (
  id uuid, email text, package_code text, amount integer, status text,
  midtrans_order_id text, paid_at timestamptz, created_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, coalesce(u.email, ''), p.package_code, p.amount, p.status,
         p.midtrans_order_id, p.paid_at, p.created_at
  from public.package_payments p
  left join auth.users u on u.id = p.user_id
  where public.is_admin()
  order by p.created_at desc
  limit 200
$$;

create or replace function public.admin_package_user_lookup(p_target text)
returns json
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_target text := lower(btrim(coalesce(p_target, '')));
  v_result json;
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;
  select json_build_object(
    'id', u.id, 'email', u.email,
    'package_code', coalesce(up.package_code, 'free'),
    'accumulated_coin', coalesce(up.accumulated_coin, 0),
    'coin_balance', coalesce(w.balance, 0)
  ) into v_result
  from auth.users u
  left join public.user_packages up on up.user_id = u.id
  left join public.ev_coin_wallets w on w.user_id = u.id
  where lower(u.email) = v_target or u.id::text = v_target
  limit 1;
  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- RLS dan hak akses
-- ---------------------------------------------------------------------------

alter table public.packages enable row level security;
alter table public.user_packages enable row level security;
alter table public.package_payments enable row level security;
alter table public.ev_coin_wallets enable row level security;
alter table public.ev_coin_ledger enable row level security;
alter table public.ev_coin_withdrawals enable row level security;
alter table public.partner_streaks enable row level security;
alter table public.notifications enable row level security;
alter table public.push_tokens enable row level security;
alter table public.push_jobs enable row level security;

drop policy if exists "paket baca" on public.packages;
create policy "paket baca" on public.packages for select to authenticated using (true);

drop policy if exists "paket pengguna baca" on public.user_packages;
create policy "paket pengguna baca" on public.user_packages for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "pembayaran paket baca" on public.package_payments;
create policy "pembayaran paket baca" on public.package_payments for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "pembayaran paket buat" on public.package_payments;
create policy "pembayaran paket buat" on public.package_payments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and package_code in ('junior', 'senior')
    and amount = (select price_rupiah from public.packages where code = package_code)
  );
drop policy if exists "pembayaran paket ubah" on public.package_payments;
drop policy if exists "pembayaran paket hapus" on public.package_payments;
create policy "pembayaran paket hapus" on public.package_payments for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "evcoin dompet baca" on public.ev_coin_wallets;
create policy "evcoin dompet baca" on public.ev_coin_wallets for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "evcoin ledger baca" on public.ev_coin_ledger;
create policy "evcoin ledger baca" on public.ev_coin_ledger for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "evcoin penarikan baca" on public.ev_coin_withdrawals;
create policy "evcoin penarikan baca" on public.ev_coin_withdrawals for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "streak partner baca" on public.partner_streaks;
create policy "streak partner baca" on public.partner_streaks for select to authenticated
  using (exists (
    select 1 from public.partner_connections c
    where c.id = connection_id
      and (c.requester_id = (select auth.uid()) or c.addressee_id = (select auth.uid()))
  ));

drop policy if exists "notifikasi baca sendiri" on public.notifications;
create policy "notifikasi baca sendiri" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "notifikasi tandai baca" on public.notifications;
create policy "notifikasi tandai baca" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "notifikasi hapus sendiri" on public.notifications;
create policy "notifikasi hapus sendiri" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

drop policy if exists "push token sendiri" on public.push_tokens;
create policy "push token sendiri" on public.push_tokens for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists "push token simpan" on public.push_tokens;
create policy "push token simpan" on public.push_tokens for insert to authenticated with check (user_id = (select auth.uid()));
drop policy if exists "push token perbarui" on public.push_tokens;
create policy "push token perbarui" on public.push_tokens for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists "push token hapus" on public.push_tokens;
create policy "push token hapus" on public.push_tokens for delete to authenticated using (user_id = (select auth.uid()));

revoke all on table public.packages from anon;
revoke all on table public.user_packages from anon;
revoke all on table public.package_payments from anon;
revoke all on table public.ev_coin_wallets from anon;
revoke all on table public.ev_coin_ledger from anon;
revoke all on table public.ev_coin_withdrawals from anon;
revoke all on table public.partner_streaks from anon;
revoke all on table public.notifications from anon;
revoke all on table public.push_tokens from anon;
revoke all on table public.push_jobs from anon, authenticated;

revoke all on table public.package_payments from authenticated;
revoke all on table public.notifications from authenticated;
grant select on table public.packages to authenticated;
grant select on table public.user_packages to authenticated;
grant select, insert, delete on table public.package_payments to authenticated;
grant select on table public.ev_coin_wallets to authenticated;
grant select on table public.ev_coin_ledger to authenticated;
grant select on table public.ev_coin_withdrawals to authenticated;
grant select on table public.partner_streaks to authenticated;
grant select, delete on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;
grant select, delete on table public.push_tokens to authenticated;

-- Security definer default-nya executable oleh PUBLIC; cabut lalu beri hak spesifik.
revoke execute on function public.effective_package_code(uuid) from public, anon;
revoke execute on function public.has_package_feature(uuid, text) from public, anon;
revoke execute on function public.settle_package_payment(text, integer) from public, anon, authenticated;
revoke execute on function public.admin_grant_package(uuid, text, text) from public, anon;
revoke execute on function public.run_evcoin_distribution(date) from public, anon;
revoke execute on function public.request_evcoin_withdrawal(integer, text) from public, anon;
revoke execute on function public.process_evcoin_withdrawal(uuid, text, text, text) from public, anon;
revoke execute on function public.adjust_evcoin(uuid, integer, text) from public, anon;
revoke execute on function public.run_ai_reminders(date) from public, anon, authenticated;
revoke execute on function public.partner_overview() from public, anon;
revoke execute on function public.request_partner(text) from public, anon;
revoke execute on function public.admin_evcoin_overview() from public, anon;
revoke execute on function public.admin_evcoin_withdrawals() from public, anon;
revoke execute on function public.admin_package_payments() from public, anon;
revoke execute on function public.admin_package_user_lookup(text) from public, anon;
revoke execute on function public.apply_ev_coin_ledger() from public, anon, authenticated;
revoke execute on function public.tactic_log_reward_trigger() from public, anon, authenticated;
revoke execute on function public.partner_connection_notify_trigger() from public, anon, authenticated;
revoke execute on function public.partner_activity_trigger() from public, anon, authenticated;

grant execute on function public.effective_package_code(uuid) to authenticated;
grant execute on function public.has_package_feature(uuid, text) to authenticated;
grant execute on function public.settle_package_payment(text, integer) to service_role;
grant execute on function public.admin_grant_package(uuid, text, text) to authenticated;
grant execute on function public.run_evcoin_distribution(date) to service_role, authenticated;
grant execute on function public.request_evcoin_withdrawal(integer, text) to authenticated;
grant execute on function public.process_evcoin_withdrawal(uuid, text, text, text) to authenticated;
grant execute on function public.adjust_evcoin(uuid, integer, text) to authenticated;
grant execute on function public.run_ai_reminders(date) to service_role;
grant execute on function public.partner_overview() to authenticated;
grant execute on function public.request_partner(text) to authenticated;
grant execute on function public.admin_evcoin_overview() to authenticated;
grant execute on function public.admin_evcoin_withdrawals() to authenticated;
grant execute on function public.admin_package_payments() to authenticated;
grant execute on function public.admin_package_user_lookup(text) to authenticated;

-- Gate paket pada pengiriman pesan/pengingat: Free tanpa partnership, termasuk lewat API langsung.
drop policy if exists "pesan partner kirim" on public.partner_messages;
create policy "pesan partner kirim" on public.partner_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_id <> recipient_id
    and public.has_package_feature((select auth.uid()), 'partnership')
    and exists (
      select 1 from public.partner_connections c
      where c.id = connection_id
        and c.status = 'accepted'
        and (
          (c.requester_id = (select auth.uid()) and c.addressee_id = recipient_id)
          or (c.addressee_id = (select auth.uid()) and c.requester_id = recipient_id)
        )
    )
  );

drop policy if exists "pengingat partner kirim" on public.partner_reminders;
create policy "pengingat partner kirim" on public.partner_reminders for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_id <> recipient_id
    and public.has_package_feature((select auth.uid()), 'partnership')
    and exists (
      select 1 from public.partner_connections c
      where c.id = connection_id
        and c.status = 'accepted'
        and (
          (c.requester_id = (select auth.uid()) and c.addressee_id = recipient_id)
          or (c.addressee_id = (select auth.uid()) and c.requester_id = recipient_id)
        )
    )
  );

-- Menolak/menerima permintaan juga butuh paket partnership.
create or replace function public.respond_partner_request(p_connection uuid, p_accept boolean)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_conn public.partner_connections%rowtype;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if not public.has_package_feature(v_uid, 'partnership') then
    raise exception 'Fitur partner hanya tersedia untuk paket Junior dan Senior.' using errcode = '42501';
  end if;
  select * into v_conn from public.partner_connections where id = p_connection for update;
  if not found then raise exception 'Permintaan partner tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_conn.addressee_id <> v_uid or v_conn.status <> 'pending' then
    raise exception 'Permintaan ini tidak bisa dijawab.' using errcode = '42501';
  end if;
  update public.partner_connections
  set status = case when p_accept then 'accepted' else 'declined' end,
      responded_at = now()
  where id = p_connection;
  return json_build_object('ok', true, 'status', case when p_accept then 'accepted' else 'declined' end);
end;
$$;

-- ---------------------------------------------------------------------------
-- Realtime publication (aman bila tabel sudah terdaftar)
-- ---------------------------------------------------------------------------

do $$
declare
  t text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach t in array array[
      'partner_connections', 'partner_messages', 'partner_reminders', 'partner_streaks',
      'partner_sharing', 'ppm_groups', 'ppm_meetings', 'ppm_attendance',
      'notifications', 'user_packages', 'package_payments', 'ev_coin_wallets', 'ev_coin_ledger'
    ] loop
      if not exists (
        select 1 from pg_publication_tables
        where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
      ) then
        execute format('alter publication supabase_realtime add table public.%I', t);
      end if;
    end loop;
  end if;
end $$;
