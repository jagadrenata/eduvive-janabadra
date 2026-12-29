-- ============================================================================
-- Hormati periode minggu taktik di jadwal, skor, pengingat, dan base coin.
-- Sebelumnya kolom period_start_week/period_end_week hanya disimpan di UI;
-- jadwal dan reward membaca active_from/active_until. Bila tanggal aktif belum
-- terisi atau masih selebar 12 minggu, taktik periode 1-4 muncul di semua minggu
-- dan penyebut base coin ikut membengkak.
-- ============================================================================

-- 1. Selaraskan tanggal aktif dengan periode minggu yang dipilih pengguna.
--    Aturan irisan: batas versi (aktif lebih pendek) tetap dihormati.
update public.tactics t
set active_from = greatest(
      coalesce(t.active_from, (c.start_date + ((t.period_start_week - 1) * 7))::date),
      (c.start_date + ((t.period_start_week - 1) * 7))::date
    ),
    active_until = least(
      coalesce(t.active_until, (c.start_date + (t.period_end_week * 7 - 1))::date),
      (c.start_date + (t.period_end_week * 7 - 1))::date
    )
from public.cycles c
where c.id = t.cycle_id
  and c.start_date is not null
  and t.schedule_type in ('daily', 'weekdays')
  and t.period_start_week is not null
  and t.period_end_week is not null;

-- 2. Skor mingguan (sama dengan src/lib/schedule.ts -> weekScore).
create or replace function public.week_score(p_cycle uuid, p_week integer)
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
      and (t.period_start_week is null or p_week >= t.period_start_week)
      and (t.period_end_week is null or p_week <= t.period_end_week)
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

revoke execute on function public.week_score(uuid, integer) from public, anon;
grant execute on function public.week_score(uuid, integer) to authenticated;

-- 3. Sisa kemunculan taktik untuk penyebut base coin.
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
           greatest(
             p.from_date,
             coalesce(t.active_from, p.start_date),
             case
               when t.period_start_week is not null
                 then (p.start_date + ((t.period_start_week - 1) * 7))::date
               else p.start_date
             end
           ) as from_date,
           least(
             p.cycle_end,
             coalesce(t.active_until, p.cycle_end),
             case
               when t.period_end_week is not null
                 then (p.start_date + (t.period_end_week * 7 - 1))::date
               else p.cycle_end
             end
           ) as to_date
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

-- 4. Pemberian reward taktik: hanya untuk kemunculan yang memang dijadwalkan
--    dalam periode minggu taktik.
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
    if v_t.period_start_week is not null
       and p_log_date < (v_cycle.start_date + ((v_t.period_start_week - 1) * 7))::date then
      return 0;
    end if;
    if v_t.period_end_week is not null
       and p_log_date > (v_cycle.start_date + (v_t.period_end_week * 7 - 1))::date then
      return 0;
    end if;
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

-- 5. Rekonsiliasi hanya menyentuh kemunculan dalam periode taktik.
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
          and l.log_date >= c.start_date + (coalesce(t.period_start_week, 1) - 1) * 7
          and l.log_date <= c.start_date + (coalesce(t.period_end_week, 12) * 7 - 1)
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

-- 6. Pengingat cerdas dan skor harian partner ikut menghormati periode minggu.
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
    select c.user_id, c.id as cycle_id, c.start_date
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
          or (t.schedule_type = 'due_week' and floor((p_date - v_row.start_date) / 7.0) + 1 = t.due_week)
        )
        and (
          t.schedule_type = 'due_week'
          or (
            (t.period_start_week is null or floor((p_date - v_row.start_date) / 7.0) + 1 >= t.period_start_week)
            and (t.period_end_week is null or floor((p_date - v_row.start_date) / 7.0) + 1 <= t.period_end_week)
          )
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

revoke execute on function public.run_ai_reminders(date) from public, anon, authenticated;
grant execute on function public.run_ai_reminders(date) to service_role;

create or replace function public.partner_daily_scores(p_days integer default 7)
returns table (
  partner_id uuid,
  score_date date,
  planned integer,
  completed integer,
  score integer
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_days integer := least(31, greatest(1, coalesce(p_days, 7)));
  v_tz text;
  v_today date;
  v_conn record;
  v_offset integer;
  v_date date;
  v_planned integer;
  v_completed integer;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;

  for v_conn in
    select case when c.requester_id = v_uid then c.addressee_id else c.requester_id end as other_id
    from public.partner_connections c
    join public.partner_sharing ms on ms.connection_id = c.id and ms.user_id = v_uid and ms.share_scores
    join public.partner_sharing ts on ts.connection_id = c.id and ts.user_id =
      case when c.requester_id = v_uid then c.addressee_id else c.requester_id end and ts.share_scores
    where c.status = 'accepted'
      and (c.requester_id = v_uid or c.addressee_id = v_uid)
  loop
    for v_offset in 0..(v_days - 1) loop
      v_date := v_today - v_offset;
      select
        count(*)::integer,
        count(*) filter (where exists (
          select 1 from public.tactic_logs l
          where l.tactic_id = t.id and l.log_date = v_date and l.done
        ))::integer
      into v_planned, v_completed
      from public.tactics t
      join public.cycles cy on cy.id = t.cycle_id and cy.user_id = v_conn.other_id
      where cy.status = 'active'
        and cy.start_date is not null
        and v_date >= cy.start_date
        and v_date < cy.start_date + 84
        and t.schedule_type in ('daily', 'weekdays')
        and (t.active_from is null or v_date >= t.active_from)
        and (t.active_until is null or v_date <= t.active_until)
        and (t.period_start_week is null or floor((v_date - cy.start_date) / 7.0) + 1 >= t.period_start_week)
        and (t.period_end_week is null or floor((v_date - cy.start_date) / 7.0) + 1 <= t.period_end_week)
        and (t.schedule_type = 'daily' or extract(isodow from v_date)::smallint = any (t.weekdays));

      partner_id := v_conn.other_id;
      score_date := v_date;
      planned := coalesce(v_planned, 0);
      completed := coalesce(v_completed, 0);
      score := case when coalesce(v_planned, 0) = 0 then null
                    else round(100.0 * v_completed / v_planned)::integer end;
      return next;
    end loop;
  end loop;
end;
$$;
