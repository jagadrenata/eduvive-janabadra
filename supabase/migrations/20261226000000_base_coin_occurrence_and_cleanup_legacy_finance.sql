-- ---------------------------------------------------------------------------
-- Base coin per kemunculan taktik terjadwal
-- ---------------------------------------------------------------------------
-- Base coin dihitung ulang setiap kali satu taktik selesai:
--   sisa pool (accumulated coin - reward taktik siklus ini)
--   ÷ sisa kemunculan taktik terjadwal sepanjang siklus yang belum diberi reward.
-- Taktik yang sudah selesai (sudah diberi reward) diabaikan dari penyebut.
-- Idempotensi reward memakai kunci per kemunculan, bukan per baris taktik,
-- sehingga taktik harian/mingguan mendapat reward di setiap kemunculannya.

-- Pindahkan kunci reward lama (satu per taktik) ke kunci kemunculan pertama
-- yang sudah selesai agar rekonsiliasi tidak memberi reward ganda untuk log lama.
do $$
declare
  r record;
  v_key text;
  v_date date;
begin
  for r in
    select e.id, e.tactic_id, e.created_at, t.schedule_type, t.active_from, cy.start_date
    from public.ev_coin_ledger e
    join public.tactics t on t.id = e.tactic_id
    join public.cycles cy on cy.id = t.cycle_id
    where e.entry_type = 'tactic_reward'
      and e.tactic_id is not null
      and e.idempotency_key = 'tactic_reward:' || e.tactic_id::text
  loop
    if r.schedule_type = 'due_week' then
      v_key := 'tactic_reward:due:' || r.tactic_id::text;
    else
      select min(l.log_date) into v_date
      from public.tactic_logs l
      where l.tactic_id = r.tactic_id and l.done;
      v_key := 'tactic_reward:' || r.tactic_id::text || ':' ||
        coalesce(v_date, r.active_from, r.start_date, r.created_at::date)::text;
    end if;
    if not exists (select 1 from public.ev_coin_ledger where idempotency_key = v_key) then
      update public.ev_coin_ledger set idempotency_key = v_key where id = r.id;
    end if;
  end loop;
end;
$$;

create or replace function public.cycle_tactic_occurrences(p_cycle_id uuid)
returns integer
language sql stable security definer
set search_path = ''
as $$
  with c as (
    select start_date, (start_date + (12 * 7 - 1))::date as cycle_end
    from public.cycles
    where id = p_cycle_id and start_date is not null
  ),
  recurring as (
    select t.id,
           t.schedule_type,
           t.weekdays,
           greatest(c.start_date, coalesce(t.active_from, c.start_date)) as from_date,
           least(c.cycle_end, coalesce(t.active_until, c.cycle_end)) as to_date
    from public.tactics t
    cross join c
    where t.cycle_id = p_cycle_id
      and t.schedule_type in ('daily', 'weekdays')
  ),
  counts as (
    select case
      when from_date > to_date then 0
      when schedule_type = 'daily' then (to_date - from_date + 1)
      else (
        select count(*)::integer
        from generate_series(from_date, to_date, interval '1 day') as g(day_at)
        where extract(isodow from g.day_at)::smallint = any (coalesce(weekdays, '{}'::smallint[]))
      )
    end as n
    from recurring
  ),
  due as (
    select count(*)::integer as n
    from public.tactics t
    cross join c
    where t.cycle_id = p_cycle_id
      and t.schedule_type = 'due_week'
      and t.due_week between 1 and 12
      and (t.active_from is null or t.active_from <= c.start_date + ((t.due_week - 1) * 7 + 6))
      and (t.active_until is null or t.active_until >= c.start_date + ((t.due_week - 1) * 7))
  )
  select coalesce((select sum(n) from counts), 0) + coalesce((select n from due), 0);
$$;

revoke execute on function public.cycle_tactic_occurrences(uuid) from public, anon, authenticated;

drop function if exists public.award_tactic_coin(uuid);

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
  v_total_occurrences integer := 0;
  v_rewarded_count integer := 0;
  v_awarded bigint := 0;
  v_remaining integer := 0;
  v_pool bigint := 0;
  v_amount integer := 0;
  v_key text;
  v_description text;
begin
  select t.* into v_t
  from public.tactics t
  join public.cycles c on c.id = t.cycle_id
  where t.id = p_tactic_id and c.status = 'active';
  if not found then return 0; end if;

  select * into v_cycle from public.cycles where id = v_t.cycle_id;
  if v_cycle.start_date is null then return 0; end if;
  v_user_id := v_cycle.user_id;

  if v_t.schedule_type = 'due_week' then
    v_key := 'tactic_reward:due:' || v_t.id::text;
  else
    if p_log_date is null then return 0; end if;
    if p_log_date < v_cycle.start_date or p_log_date > v_cycle.start_date + (12 * 7 - 1) then return 0; end if;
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

  select (count(*) filter (where tactic_id is not null))::integer, coalesce(sum(amount), 0)::bigint
  into v_rewarded_count, v_awarded
  from public.ev_coin_ledger
  where user_id = v_user_id
    and cycle_id = v_cycle.id
    and entry_type = 'tactic_reward'
    and amount > 0;

  v_total_occurrences := public.cycle_tactic_occurrences(v_cycle.id);
  v_remaining := v_total_occurrences - v_rewarded_count;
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

create or replace function public.tactic_log_reward_trigger()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.done then
    perform public.award_tactic_coin(new.tactic_id, new.log_date);
  end if;
  return new;
end;
$$;

-- Rekonsiliasi semua kemunculan taktik selesai yang belum mendapat reward.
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
    select distinct l.tactic_id, l.log_date, t.schedule_type
    from public.tactic_logs l
    join public.tactics t on t.id = l.tactic_id
    join public.cycles c on c.id = t.cycle_id
    where l.done
      and l.log_date <= v_run_date
      and c.status = 'active'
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

-- ---------------------------------------------------------------------------
-- Tiket: relasi target/taktik + persetujuan perubahan rencana admin
-- ---------------------------------------------------------------------------

alter table public.cycles add column if not exists plan_edit_until timestamptz;
alter table public.tickets
  add column if not exists related_kind text check (related_kind in ('target', 'taktik')),
  add column if not exists related_id uuid,
  add column if not exists plan_change_status text check (plan_change_status in ('approved', 'rejected')),
  add column if not exists plan_change_reviewed_at timestamptz,
  add column if not exists plan_change_reviewed_by uuid references auth.users (id) on delete set null;

drop function if exists public.create_ticket(text, text, text, text, text);

create or replace function public.create_ticket(
  p_subject text,
  p_priority text,
  p_body text,
  p_attachment_path text default null,
  p_attachment_name text default null,
  p_related_kind text default null,
  p_related_id uuid default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_ticket uuid;
  v_path text := nullif(btrim(coalesce(p_attachment_path, '')), '');
  v_kind text := nullif(btrim(coalesce(p_related_kind, '')), '');
  v_has_relation boolean;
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

  if v_kind is not null or p_related_id is not null then
    if v_kind is null or v_kind not in ('target', 'taktik') or p_related_id is null then
      raise exception 'Relasi tiket tidak valid.' using errcode = '22023';
    end if;
    if v_kind = 'target' then
      select exists (
        select 1 from public.goals g
        join public.cycles c on c.id = g.cycle_id
        where g.id = p_related_id and c.user_id = v_uid
      ) into v_has_relation;
    else
      select exists (
        select 1 from public.tactics t
        join public.cycles c on c.id = t.cycle_id
        where t.id = p_related_id and c.user_id = v_uid
      ) into v_has_relation;
    end if;
    if not v_has_relation then
      raise exception 'Target atau taktik terkait tidak ditemukan.' using errcode = 'P0002';
    end if;
  end if;

  insert into public.tickets (user_id, subject, priority, related_kind, related_id)
  values (v_uid, p_subject, p_priority, v_kind, p_related_id)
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

revoke execute on function public.create_ticket(text, text, text, text, text, text, uuid) from public, anon;
grant execute on function public.create_ticket(text, text, text, text, text, text, uuid) to authenticated;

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
      'updated_at', t.updated_at,
      'related_kind', t.related_kind,
      'related_id', t.related_id,
      'plan_change_status', t.plan_change_status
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

create or replace function public.admin_review_ticket_plan_change(
  p_ticket uuid,
  p_approve boolean,
  p_reason text default null
)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_t public.tickets%rowtype;
  v_reason text := btrim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;

  select * into v_t from public.tickets where id = p_ticket for update;
  if not found then raise exception 'Tiket tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_t.related_kind is null or v_t.related_id is null then
    raise exception 'Tiket ini tidak terkait target atau taktik.' using errcode = '22023';
  end if;
  if v_t.plan_change_status is not null then
    raise exception 'Permintaan perubahan ini sudah ditinjau.' using errcode = '22023';
  end if;

  if p_approve then
    update public.tickets
    set plan_change_status = 'approved',
        plan_change_reviewed_at = now(),
        plan_change_reviewed_by = auth.uid(),
        status = 'dijawab',
        last_message_at = now()
    where id = v_t.id;

    update public.cycles
    set plan_edit_until = now() + interval '24 hours'
    where user_id = v_t.user_id and status in ('active', 'draft');

    insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
    values (auth.uid(), 'ticket_plan_approve', v_t.user_id,
      coalesce(nullif(v_reason, ''), 'Perubahan rencana disetujui lewat tiket ' || v_t.id::text));

    perform public.notify_user(
      v_t.user_id, 'ticket', 'Perubahan rencana disetujui',
      'Admin menyetujui permintaanmu. Kamu bisa menambah, mengubah, atau menghapus taktik selama 24 jam; base coin dihitung ulang dari sisa kemunculan terjadwal.',
      '/rencana/target', 'ticket_plan_approved:' || v_t.id::text
    );

    return json_build_object('ok', true, 'status', 'approved', 'plan_edit_until', now() + interval '24 hours');
  end if;

  if length(v_reason) < 3 then
    raise exception 'Tulis alasan penolakan minimal 3 karakter.' using errcode = '22023';
  end if;

  update public.tickets
  set plan_change_status = 'rejected',
      plan_change_reviewed_at = now(),
      plan_change_reviewed_by = auth.uid(),
      status = 'dijawab',
      last_message_at = now()
  where id = v_t.id;

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'ticket_plan_reject', v_t.user_id, v_reason);

  perform public.notify_user(
    v_t.user_id, 'ticket', 'Permintaan perubahan rencana ditolak',
    'Alasan: ' || v_reason || '. Kirim tiket baru jika ingin mengajukan perubahan lain.',
    '/tiket/' || v_t.id::text, 'ticket_plan_rejected:' || v_t.id::text
  );

  return json_build_object('ok', true, 'status', 'rejected');
end;
$$;

revoke execute on function public.admin_review_ticket_plan_change(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_ticket_plan_change(uuid, boolean, text) to authenticated;

-- Kunci rencana menghormati jendela edit yang diberikan admin lewat tiket.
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
  v_edit_until timestamptz;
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
  select c.status, c.start_date, c.plan_edit_until into v_status, v_start, v_edit_until
  from public.cycles c
  where c.id = v_cycle and c.user_id = v_uid;

  if not found then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if v_status in ('active', 'draft') and v_start is not null then
    select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
    v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;
    if v_today >= v_start then
      if v_edit_until is not null and now() < v_edit_until then
        return case when tg_op = 'DELETE' then old else new end;
      end if;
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

revoke execute on function public.guard_plan_lock() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Bersihkan sisa sistem taruhan/dompet rupiah dan finance_run lama
-- ---------------------------------------------------------------------------

-- Tabel dihapus lebih dulu agar trigger (mis. wallet_ledger_apply -> apply_wallet_ledger)
-- ikut ter-cascade sebelum fungsi-fungsinya dihapus.
drop table if exists
  public.stake_topups,
  public.forfeitures,
  public.payouts,
  public.stake_allocations,
  public.finance_runs,
  public.withdrawals,
  public.stakes,
  public.wallet_ledger,
  public.wallets
  cascade;

drop function if exists public.run_finance(date);
drop function if exists public.settle_stake_topup(text, integer);
drop function if exists public.attach_stake_topup_snap(uuid, text, text);
drop function if exists public.cancel_stake_topup(uuid);
drop function if exists public.create_stake_topup(integer, text);
drop function if exists public.process_withdrawal(uuid, text, text, text);
drop function if exists public.request_withdrawal(integer, text);
drop function if exists public.adjust_wallet(uuid, integer, text);
drop function if exists public.admin_stakes();
drop function if exists public.admin_finance_runs();
drop function if exists public.admin_withdrawal_queue();
drop function if exists public.admin_finance_overview();
drop function if exists public.participants_count();
drop function if exists public.apply_wallet_ledger();
drop function if exists public.settle_stake(text, integer);
drop function if exists public.week_items(uuid, integer);

alter table public.cycles drop column if exists stake_required;
