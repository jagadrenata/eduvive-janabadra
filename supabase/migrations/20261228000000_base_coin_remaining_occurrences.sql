-- ---------------------------------------------------------------------------
-- Base coin hanya dibagi ke kemunculan taktik yang tersisa di siklus
-- ---------------------------------------------------------------------------
-- Sebelumnya penyebut base coin memakai seluruh kemunculan 12 minggu, termasuk
-- hari yang sudah lewat. Untuk siklus yang diimpor di tengah jalan (misalnya
-- sudah berjalan 7 minggu), kemunculan lampau tidak boleh memperkecil base coin
-- yang masih bisa diraih. Penyebut kini menghitung kemunculan sejak tanggal
-- acuan (default hari ini di zona waktu pengguna) sampai akhir siklus, dan
-- mengabaikan kemunculan yang sudah mendapat reward.

create or replace function public.cycle_remaining_tactic_occurrences(
  p_cycle_id uuid,
  p_from date default null
)
returns integer
language sql stable security definer
set search_path = ''
as $$
  with c as (
    select c.start_date,
           (c.start_date + (12 * 7 - 1))::date as cycle_end,
           coalesce(pr.timezone, 'Asia/Jakarta') as timezone
    from public.cycles c
    left join public.profiles pr on pr.id = c.user_id
    where c.id = p_cycle_id and c.start_date is not null
  ),
  params as (
    select c.start_date,
           c.cycle_end,
           greatest(
             c.start_date,
             coalesce(p_from, (now() at time zone c.timezone)::date)
           ) as from_date
    from c
  ),
  recurring as (
    select t.id,
           t.schedule_type,
           t.weekdays,
           greatest(p.from_date, coalesce(t.active_from, p.from_date)) as from_date,
           least(p.cycle_end, coalesce(t.active_until, p.cycle_end)) as to_date
    from public.tactics t
    cross join params p
    where t.cycle_id = p_cycle_id
      and t.schedule_type in ('daily', 'weekdays')
  ),
  recurring_count as (
    select count(*)::integer as n
    from recurring r
    cross join lateral generate_series(r.from_date, r.to_date, interval '1 day') as g(day_at)
    where r.from_date <= r.to_date
      and (
        r.schedule_type = 'daily'
        or extract(isodow from g.day_at)::smallint = any (coalesce(r.weekdays, '{}'::smallint[]))
      )
      and not exists (
        select 1 from public.ev_coin_ledger e
        where e.idempotency_key = 'tactic_reward:' || r.id::text || ':' || g.day_at::date::text
      )
  ),
  due as (
    select count(*)::integer as n
    from public.tactics t
    cross join params p
    where t.cycle_id = p_cycle_id
      and t.schedule_type = 'due_week'
      and t.due_week between 1 and 12
      and (t.active_from is null or t.active_from <= p.start_date + ((t.due_week - 1) * 7 + 6))
      and (t.active_until is null or t.active_until >= p.start_date + ((t.due_week - 1) * 7))
      and p.start_date + ((t.due_week - 1) * 7 + 6) >= p.from_date
      and not exists (
        select 1 from public.ev_coin_ledger e
        where e.idempotency_key = 'tactic_reward:due:' || t.id::text
      )
  )
  select coalesce((select n from recurring_count), 0) + coalesce((select n from due), 0);
$$;

revoke execute on function public.cycle_remaining_tactic_occurrences(uuid, date) from public, anon, authenticated;

create or replace function public.award_tactic_coin(p_tactic_id uuid, p_log_date date default null)
returns integer
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t public.tactics%rowtype;
  v_cycle public.cycles%rowtype;
  v_user_id uuid;
  v_base bigint := 0;
  v_awarded bigint := 0;
  v_remaining integer := 0;
  v_pool bigint := 0;
  v_amount integer := 0;
  v_key text;
  v_description text;
  v_today date;
  v_tz text;
  v_week_start date;
  v_week_end date;
begin
  select t.* into v_t
  from public.tactics t
  join public.cycles c on c.id = t.cycle_id
  where t.id = p_tactic_id and c.status = 'active';
  if not found then return 0; end if;

  select * into v_cycle from public.cycles where id = v_t.cycle_id;
  if v_cycle.start_date is null then return 0; end if;
  v_user_id := v_cycle.user_id;

  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_user_id;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;

  if v_t.schedule_type = 'due_week' then
    if v_t.due_week is null or v_t.due_week < 1 or v_t.due_week > 12 then return 0; end if;
    v_week_start := v_cycle.start_date + ((v_t.due_week - 1) * 7);
    v_week_end := v_week_start + 6;
    -- Minggu tenggat yang sudah lewat tidak termasuk sisa kemunculan.
    if v_week_end < v_today then return 0; end if;
    if v_t.active_from is not null and v_t.active_from > v_week_end then return 0; end if;
    if v_t.active_until is not null and v_t.active_until < v_week_start then return 0; end if;
    v_key := 'tactic_reward:due:' || v_t.id::text;
  else
    if p_log_date is null then return 0; end if;
    if p_log_date < v_cycle.start_date or p_log_date > v_cycle.start_date + (12 * 7 - 1) then return 0; end if;
    -- Hanya kemunculan hari ini yang masih ada di penyebut sisa kemunculan.
    if p_log_date <> v_today then return 0; end if;
    if v_t.schedule_type = 'weekdays'
       and not (extract(isodow from p_log_date)::smallint = any (coalesce(v_t.weekdays, '{}'::smallint[]))) then
      return 0;
    end if;
    if v_t.schedule_type not in ('daily', 'weekdays') then return 0; end if;
    if v_t.active_from is not null and p_log_date < v_t.active_from then return 0; end if;
    if v_t.active_until is not null and p_log_date > v_t.active_until then return 0; end if;
    v_key := 'tactic_reward:' || v_t.id::text || ':' || p_log_date::text;
  end if;

  if exists (select 1 from public.ev_coin_ledger where idempotency_key = v_key) then
    return 0;
  end if;

  select coalesce(nullif(up.accumulated_coin, 0), pk.accumulated_coin, 0)
  into v_base
  from public.user_packages up
  join public.packages pk on pk.code = up.package_code
  where up.user_id = v_user_id;
  v_base := coalesce(v_base, 0);
  if v_base <= 0 then return 0; end if;

  select coalesce(sum(amount), 0)::bigint
  into v_awarded
  from public.ev_coin_ledger
  where user_id = v_user_id
    and cycle_id = v_cycle.id
    and entry_type = 'tactic_reward'
    and amount > 0;

  v_remaining := public.cycle_remaining_tactic_occurrences(v_cycle.id, v_today);
  if v_remaining <= 0 then return 0; end if;

  v_pool := greatest(0::bigint, v_base - v_awarded);
  if v_pool <= 0 then return 0; end if;

  v_amount := floor(v_pool::numeric / v_remaining)::integer;
  if v_amount < 1 then v_amount := 1; end if;
  if v_amount > v_pool then v_amount := v_pool::integer; end if;
  if v_amount <= 0 then return 0; end if;

  v_description := case when v_t.schedule_type = 'due_week'
    then 'EV Coin dari taktik bertenggat yang diselesaikan'
    else 'EV Coin dari taktik yang diselesaikan' end;

  insert into public.ev_coin_ledger (user_id, cycle_id, tactic_id, entry_type, amount, description, reference_id, idempotency_key)
  values (v_user_id, v_cycle.id, v_t.id, 'tactic_reward', v_amount, v_description, v_t.id::text, v_key)
  on conflict (idempotency_key) do nothing;

  if found then
    perform public.notify_user(
      v_user_id, 'coin', 'EV Coin bertambah +' || v_amount::text,
      'Kamu menyelesaikan satu taktik. EV Coin masuk ke dompetmu.', '/dompet',
      'coin:' || v_key
    );
    return v_amount;
  end if;
  return 0;
end;
$$;

revoke execute on function public.award_tactic_coin(uuid, date) from public, anon, authenticated;

-- Rekonsiliasi hanya untuk kemunculan yang masih termasuk sisa siklus.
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
    select distinct l.tactic_id, l.log_date
    from public.tactic_logs l
    join public.tactics t on t.id = l.tactic_id
    join public.cycles c on c.id = t.cycle_id
    left join public.profiles pr on pr.id = c.user_id
    cross join lateral (
      select (now() at time zone coalesce(pr.timezone, 'Asia/Jakarta'))::date as local_today
    ) lt
    where l.done
      and c.status = 'active'
      and c.start_date is not null
      and l.log_date <= lt.local_today
      and (
        (
          t.schedule_type = 'due_week'
          and t.due_week between 1 and 12
          and c.start_date + ((t.due_week - 1) * 7 + 6) >= lt.local_today
        )
        or (
          t.schedule_type in ('daily', 'weekdays')
          and l.log_date = lt.local_today
        )
      )
      and not exists (
        select 1 from public.ev_coin_ledger e
        where e.idempotency_key = case
          when t.schedule_type = 'due_week' then 'tactic_reward:due:' || l.tactic_id::text
          else 'tactic_reward:' || l.tactic_id::text || ':' || l.log_date::text
        end
      )
    order by l.log_date
  loop
    if public.award_tactic_coin(v_row.tactic_id, v_row.log_date) > 0 then
      v_count := v_count + 1;
    end if;
  end loop;
  return json_build_object('ok', true, 'run_date', v_run_date, 'awarded', v_count);
end;
$$;

revoke execute on function public.run_evcoin_distribution(date) from public, anon;
grant execute on function public.run_evcoin_distribution(date) to service_role, authenticated;
