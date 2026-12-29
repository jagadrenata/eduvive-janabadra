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

-- ============================================================================
-- Kunci progres historis dan konfirmasi perubahan progres lewat tiket.
-- Admin tidak membaca isi progres (tactic_logs, catatan, file, subtask);
-- persetujuan tiket hanya membuka jendela edit progres 24 jam lalu terkunci
-- kembali. Admin hanya melihat status permintaan pada tiket.
-- ============================================================================

alter table public.cycles
  add column if not exists progress_edit_until timestamptz;

alter table public.tickets
  add column if not exists progress_change_status text
    check (progress_change_status in ('approved', 'rejected')),
  add column if not exists progress_change_reviewed_at timestamptz,
  add column if not exists progress_change_reviewed_by uuid references auth.users (id) on delete set null;

do $$
declare
  v_conname text;
begin
  for v_conname in
    select conname
    from pg_constraint
    where conrelid = 'public.tickets'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%related_kind%'
  loop
    execute format('alter table public.tickets drop constraint %I', v_conname);
  end loop;
end;
$$;

alter table public.tickets
  add constraint tickets_related_kind_check
  check (related_kind is null or related_kind in ('target', 'taktik', 'progress'));

-- Tiket progres tidak mengait ke target/taktik; cukup menandai jenis permintaan.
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

  if v_kind is not null then
    if v_kind = 'progress' then
      if p_related_id is not null then
        raise exception 'Relasi tiket progres tidak valid.' using errcode = '22023';
      end if;
      select exists (
        select 1 from public.cycles c
        where c.user_id = v_uid and c.status in ('active', 'draft')
      ) into v_has_relation;
      if not v_has_relation then
        raise exception 'Siklus tidak ditemukan untuk permintaan perubahan progres.' using errcode = 'P0002';
      end if;
    elsif v_kind in ('target', 'taktik') then
      if p_related_id is null then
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
    else
      raise exception 'Relasi tiket tidak valid.' using errcode = '22023';
    end if;
  elsif p_related_id is not null then
    raise exception 'Relasi tiket tidak valid.' using errcode = '22023';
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
      'plan_change_status', t.plan_change_status,
      'progress_change_status', t.progress_change_status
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

-- Admin hanya mengonfirmasi/menolak tiket progres; fungsi ini tidak pernah
-- membaca tabel progres atau catatan pengguna.
create or replace function public.admin_review_ticket_progress_change(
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
  v_until timestamptz;
begin
  if not public.is_admin() then raise exception 'Hanya admin.' using errcode = '42501'; end if;

  select * into v_t from public.tickets where id = p_ticket for update;
  if not found then raise exception 'Tiket tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_t.related_kind is distinct from 'progress' then
    raise exception 'Tiket ini bukan permintaan perubahan progres.' using errcode = '22023';
  end if;
  if v_t.progress_change_status is not null then
    raise exception 'Permintaan perubahan progres ini sudah ditinjau.' using errcode = '22023';
  end if;

  if p_approve then
    if not exists (
      select 1 from public.cycles where user_id = v_t.user_id and status = 'active'
    ) then
      raise exception 'Siklus aktif pengguna tidak ditemukan.' using errcode = 'P0002';
    end if;

    v_until := now() + interval '24 hours';

    update public.tickets
    set progress_change_status = 'approved',
        progress_change_reviewed_at = now(),
        progress_change_reviewed_by = auth.uid(),
        status = 'dijawab',
        last_message_at = now()
    where id = v_t.id;

    update public.cycles
    set progress_edit_until = v_until
    where user_id = v_t.user_id and status = 'active';

    insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
    values (auth.uid(), 'ticket_progress_approve', v_t.user_id,
      coalesce(nullif(v_reason, ''), 'Perubahan progres dikonfirmasi lewat tiket ' || v_t.id::text));

    perform public.notify_user(
      v_t.user_id, 'ticket', 'Perubahan progres disetujui',
      'Admin mengonfirmasi permintaan perubahan progresmu tanpa membaca detail isinya. Progres sebelum hari ini bisa diubah sementara selama 24 jam, lalu terkunci kembali.',
      '/hari-ini', 'ticket_progress_approved:' || v_t.id::text
    );

    return json_build_object('ok', true, 'status', 'approved', 'progress_edit_until', v_until);
  end if;

  if length(v_reason) < 3 then
    raise exception 'Tulis alasan penolakan minimal 3 karakter.' using errcode = '22023';
  end if;

  update public.tickets
  set progress_change_status = 'rejected',
      progress_change_reviewed_at = now(),
      progress_change_reviewed_by = auth.uid(),
      status = 'dijawab',
      last_message_at = now()
  where id = v_t.id;

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'ticket_progress_reject', v_t.user_id, v_reason);

  perform public.notify_user(
    v_t.user_id, 'ticket', 'Permintaan perubahan progres ditolak',
    'Alasan: ' || v_reason || '. Kirim tiket baru jika ingin mengajukan perubahan progres lain.',
    '/tiket/' || v_t.id::text, 'ticket_progress_rejected:' || v_t.id::text
  );

  return json_build_object('ok', true, 'status', 'rejected');
end;
$$;

revoke execute on function public.admin_review_ticket_progress_change(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_ticket_progress_change(uuid, boolean, text) to authenticated;

-- Penjaga database untuk progres historis: sama dengan aturan Server Action.
-- Saat progress_edit_until aktif (disetujui admin lewat tiket), seluruh tanggal
-- siklus sampai hari ini boleh diubah; setelah jendela habis terkunci lagi.
create or replace function public.guard_progress_lock()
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
  v_from date;
  v_week_start date;
  v_dates date[] := '{}';
  v_date date;
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_admin() then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if v_uid is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if tg_table_name = 'tactic_logs' then
    if tg_op in ('UPDATE', 'DELETE') then v_dates := array_append(v_dates, old.log_date); end if;
    if tg_op in ('INSERT', 'UPDATE') then v_dates := array_append(v_dates, new.log_date); end if;
    if tg_op = 'DELETE' then
      select t.cycle_id into v_cycle from public.tactics t where t.id = old.tactic_id;
    else
      select t.cycle_id into v_cycle from public.tactics t where t.id = new.tactic_id;
    end if;
  elsif tg_table_name = 'tactic_subtask_logs' then
    if tg_op in ('UPDATE', 'DELETE') then v_dates := array_append(v_dates, old.log_date); end if;
    if tg_op in ('INSERT', 'UPDATE') then v_dates := array_append(v_dates, new.log_date); end if;
    if tg_op = 'DELETE' then
      select t.cycle_id into v_cycle from public.tactics t where t.id = old.tactic_id;
    else
      select t.cycle_id into v_cycle from public.tactics t where t.id = new.tactic_id;
    end if;
  elsif tg_table_name = 'tactic_files' then
    if tg_op in ('UPDATE', 'DELETE') then v_dates := array_append(v_dates, old.log_date); end if;
    if tg_op in ('INSERT', 'UPDATE') then v_dates := array_append(v_dates, new.log_date); end if;
    v_cycle := case when tg_op = 'DELETE' then old.cycle_id else new.cycle_id end;
  elsif tg_table_name = 'daily_notes' then
    if tg_op in ('UPDATE', 'DELETE') then v_dates := array_append(v_dates, old.note_date); end if;
    if tg_op in ('INSERT', 'UPDATE') then v_dates := array_append(v_dates, new.note_date); end if;
    v_cycle := case when tg_op = 'DELETE' then old.cycle_id else new.cycle_id end;
  else
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if v_cycle is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  select c.status, c.start_date, c.progress_edit_until
  into v_status, v_start, v_edit_until
  from public.cycles c
  where c.id = v_cycle and c.user_id = v_uid;

  if not found then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if v_status <> 'active' or v_start is null then
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_tz := coalesce(v_tz, 'Asia/Jakarta');
  v_today := (now() at time zone v_tz)::date;

  if v_edit_until is not null and now() < v_edit_until then
    foreach v_date in array v_dates loop
      if v_date > v_today then
        raise exception 'Tanggal progres belum tiba.' using errcode = '42501';
      end if;
      if v_date < v_start then
        raise exception 'Tanggal progres di luar siklus.' using errcode = '42501';
      end if;
    end loop;
    return case when tg_op = 'DELETE' then old else new end;
  end if;

  if v_today < v_start then
    raise exception 'Siklus belum dimulai. Progres belum bisa diisi.' using errcode = '42501';
  end if;

  v_week_start := v_start + (((v_today - v_start) / 7) * 7);
  if extract(isodow from v_today) = extract(isodow from v_start) then
    v_from := greatest(v_start, v_week_start - 7);
  else
    v_from := greatest(v_start, v_week_start);
  end if;

  foreach v_date in array v_dates loop
    if v_date > v_today then
      raise exception 'Tanggal progres belum tiba.' using errcode = '42501';
    end if;
    if v_date < v_start then
      raise exception 'Tanggal progres di luar siklus.' using errcode = '42501';
    end if;
    if v_date < v_from then
      raise exception 'Tanggal progres sudah terkunci. Ajukan perubahan progres lewat tiket agar admin membuka kunci sementara.'
        using errcode = '42501';
    end if;
  end loop;

  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke execute on function public.guard_progress_lock() from public, anon, authenticated;

drop trigger if exists tactic_logs_guard_progress on public.tactic_logs;
create trigger tactic_logs_guard_progress
  before insert or update or delete on public.tactic_logs
  for each row execute function public.guard_progress_lock();

drop trigger if exists tactic_subtask_logs_guard_progress on public.tactic_subtask_logs;
create trigger tactic_subtask_logs_guard_progress
  before insert or update or delete on public.tactic_subtask_logs
  for each row execute function public.guard_progress_lock();

drop trigger if exists tactic_files_guard_progress on public.tactic_files;
create trigger tactic_files_guard_progress
  before insert or update or delete on public.tactic_files
  for each row execute function public.guard_progress_lock();

drop trigger if exists daily_notes_guard_progress on public.daily_notes;
create trigger daily_notes_guard_progress
  before insert or update or delete on public.daily_notes
  for each row execute function public.guard_progress_lock();
