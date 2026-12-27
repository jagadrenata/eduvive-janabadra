-- ============================================================================
-- Eduvive: Metode penyelesaian taktik (boolean, status, subtask, attachment,
-- activity log, photo evidence, approval) + jejak aktivitas dan persetujuan.
-- Satu taktik tetap dihitung satu taktik / satu base coin; subtask dan lampiran
-- hanya mengukur kemajuan, tidak pernah memberi reward tambahan.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Kolom tambahan pada taktik dan log
-- ---------------------------------------------------------------------------

alter table public.tactics
  add column if not exists completion_method text not null default 'boolean'
    check (completion_method in ('boolean', 'status', 'subtask', 'attachment', 'activity_log', 'photo_evidence', 'approval')),
  add column if not exists evidence_question text, -- [enc]
  add column if not exists approver_id uuid references auth.users (id) on delete set null;

create index if not exists tactics_approver on public.tactics (approver_id) where approver_id is not null;

alter table public.tactic_logs
  add column if not exists workflow_status text
    check (workflow_status is null or workflow_status in ('TODO', 'IN_PROGRESS', 'BLOCKED', 'IN_REVIEW', 'DONE'));

-- ---------------------------------------------------------------------------
-- Subtask / checklist
-- ---------------------------------------------------------------------------

create table if not exists public.tactic_subtasks (
  id uuid primary key default gen_random_uuid(),
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null, -- [enc]
  sort_order smallint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists tactic_subtasks_tactic on public.tactic_subtasks (tactic_id, sort_order);
create index if not exists tactic_subtasks_cycle on public.tactic_subtasks (cycle_id);

create table if not exists public.tactic_subtask_logs (
  subtask_id uuid not null references public.tactic_subtasks (id) on delete cascade,
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  done boolean not null default false,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (subtask_id, log_date)
);
create index if not exists tactic_subtask_logs_tactic_date on public.tactic_subtask_logs (tactic_id, log_date);

drop trigger if exists tactic_subtask_logs_touch on public.tactic_subtask_logs;
create trigger tactic_subtask_logs_touch before update on public.tactic_subtask_logs
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- File lampiran / bukti foto
-- ---------------------------------------------------------------------------

create table if not exists public.tactic_files (
  id uuid primary key default gen_random_uuid(),
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  kind text not null check (kind in ('attachment', 'photo_evidence')),
  storage_path text not null unique,
  file_name text not null, -- [enc]
  mime_type text,
  size_bytes integer check (size_bytes is null or size_bytes >= 0),
  answer text, -- [enc] jawaban pertanyaan bukti foto
  created_at timestamptz not null default now()
);
create index if not exists tactic_files_tactic_date on public.tactic_files (tactic_id, log_date, created_at);

-- ---------------------------------------------------------------------------
-- Aktivitas / audit trail (tanpa teks bebas; aktor & perubahan terstruktur)
-- ---------------------------------------------------------------------------

create table if not exists public.tactic_activities (
  id uuid primary key default gen_random_uuid(),
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  log_date date,
  kind text not null check (kind in (
    'completed', 'uncompleted', 'status_changed',
    'subtask_completed', 'subtask_uncompleted',
    'file_uploaded', 'file_removed',
    'approval_submitted', 'approval_approved', 'approval_rejected',
    'updated'
  )),
  from_value text,
  to_value text,
  entity_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists tactic_activities_tactic on public.tactic_activities (tactic_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Persetujuan / verifikasi
-- ---------------------------------------------------------------------------

create table if not exists public.tactic_approvals (
  id uuid primary key default gen_random_uuid(),
  tactic_id uuid not null references public.tactics (id) on delete cascade,
  cycle_id uuid not null references public.cycles (id) on delete cascade,
  log_date date not null,
  requester_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  approver_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  note text, -- [enc]
  review_note text, -- [enc]
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references auth.users (id) on delete set null,
  check (requester_id <> approver_id)
);
create index if not exists tactic_approvals_approver on public.tactic_approvals (approver_id, status, created_at desc);
create index if not exists tactic_approvals_requester on public.tactic_approvals (requester_id, created_at desc);
create index if not exists tactic_approvals_tactic on public.tactic_approvals (tactic_id, log_date);
create unique index if not exists tactic_approvals_one_pending
  on public.tactic_approvals (tactic_id, log_date) where status = 'pending';

-- ---------------------------------------------------------------------------
-- Bucket Storage privat untuk lampiran & bukti foto taktik
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'tactic-files',
  'tactic-files',
  false,
  10485760,
  array[
    'image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif',
    'application/pdf', 'text/plain', 'text/csv',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation'
  ]
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------------------
-- Helper
-- ---------------------------------------------------------------------------

create or replace function public.are_partners(p_a uuid, p_b uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.partner_connections c
    where c.status = 'accepted'
      and (
        (c.requester_id = p_a and c.addressee_id = p_b)
        or (c.requester_id = p_b and c.addressee_id = p_a)
      )
  )
$$;

revoke execute on function public.are_partners(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- RLS tabel baru
-- ---------------------------------------------------------------------------

alter table public.tactic_subtasks enable row level security;
alter table public.tactic_subtask_logs enable row level security;
alter table public.tactic_files enable row level security;
alter table public.tactic_activities enable row level security;
alter table public.tactic_approvals enable row level security;

-- Subtask: pemilik penuh; verifikator boleh membaca taktik yang pernah diminta persetujuannya.
drop policy if exists "subtask sendiri" on public.tactic_subtasks;
create policy "subtask sendiri" on public.tactic_subtasks for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_tactic(tactic_id));

drop policy if exists "subtask untuk verifikator" on public.tactic_subtasks;
create policy "subtask untuk verifikator" on public.tactic_subtasks for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactic_subtasks.tactic_id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

drop policy if exists "log subtask sendiri" on public.tactic_subtask_logs;
create policy "log subtask sendiri" on public.tactic_subtask_logs for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_tactic(tactic_id));

drop policy if exists "log subtask untuk verifikator" on public.tactic_subtask_logs;
create policy "log subtask untuk verifikator" on public.tactic_subtask_logs for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactic_subtask_logs.tactic_id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

-- File: pemilik penuh; verifikator hanya membaca.
drop policy if exists "file taktik sendiri" on public.tactic_files;
create policy "file taktik sendiri" on public.tactic_files for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and public.owns_tactic(tactic_id));

drop policy if exists "file taktik untuk verifikator" on public.tactic_files;
create policy "file taktik untuk verifikator" on public.tactic_files for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactic_files.tactic_id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

-- Aktivitas: pemilik membaca & menambah; verifikator membaca.
drop policy if exists "aktivitas taktik sendiri baca" on public.tactic_activities;
create policy "aktivitas taktik sendiri baca" on public.tactic_activities for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "aktivitas taktik sendiri tulis" on public.tactic_activities;
create policy "aktivitas taktik sendiri tulis" on public.tactic_activities for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and (user_id = (select auth.uid()) or public.owns_tactic(tactic_id))
  );

drop policy if exists "aktivitas taktik untuk verifikator" on public.tactic_activities;
create policy "aktivitas taktik untuk verifikator" on public.tactic_activities for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactic_activities.tactic_id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

-- Persetujuan: hanya peminta dan verifikator yang bisa membaca; penulisan lewat RPC.
drop policy if exists "persetujuan taktik baca" on public.tactic_approvals;
create policy "persetujuan taktik baca" on public.tactic_approvals for select to authenticated
  using (requester_id = (select auth.uid()) or approver_id = (select auth.uid()));

-- Akses baca tambahan untuk verifikator pada tabel konten agar bisa memverifikasi.
drop policy if exists "taktik untuk verifikator" on public.tactics;
create policy "taktik untuk verifikator" on public.tactics for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactics.id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

drop policy if exists "log untuk verifikator" on public.tactic_logs;
create policy "log untuk verifikator" on public.tactic_logs for select to authenticated
  using (exists (
    select 1 from public.tactic_approvals a
    where a.tactic_id = tactic_logs.tactic_id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

drop policy if exists "target untuk verifikator" on public.goals;
create policy "target untuk verifikator" on public.goals for select to authenticated
  using (exists (
    select 1
    from public.tactics t
    join public.tactic_approvals a on a.tactic_id = t.id
    where t.goal_id = goals.id
      and a.approver_id = (select auth.uid())
      and a.status <> 'cancelled'
  ));

-- Storage: pemilik folder sendiri; verifikator boleh membaca file yang terkait persetujuan.
drop policy if exists "file taktik: baca milik sendiri" on storage.objects;
drop policy if exists "file taktik: baca verifikator" on storage.objects;
drop policy if exists "file taktik: unggah folder sendiri" on storage.objects;
drop policy if exists "file taktik: ubah milik sendiri" on storage.objects;
drop policy if exists "file taktik: hapus milik sendiri" on storage.objects;

create policy "file taktik: baca milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'tactic-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "file taktik: baca verifikator" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'tactic-files'
    and exists (
      select 1
      from public.tactic_files f
      join public.tactic_approvals a on a.tactic_id = f.tactic_id
      where f.storage_path = storage.objects.name
        and a.approver_id = (select auth.uid())
        and a.status <> 'cancelled'
    )
  );

create policy "file taktik: unggah folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tactic-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "file taktik: ubah milik sendiri" on storage.objects
  for update to authenticated
  using (bucket_id = 'tactic-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'tactic-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "file taktik: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tactic-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ---------------------------------------------------------------------------
-- RPC: ajukan & putuskan persetujuan
-- ---------------------------------------------------------------------------

create or replace function public.submit_tactic_approval(
  p_tactic uuid,
  p_log_date date,
  p_approver uuid,
  p_note text default null
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_t public.tactics%rowtype;
  v_cycle public.cycles%rowtype;
  v_id uuid;
  v_tz text;
  v_today date;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;

  select * into v_t from public.tactics where id = p_tactic and user_id = v_uid;
  if not found then raise exception 'Taktik tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_t.completion_method <> 'approval' then
    raise exception 'Taktik ini tidak memakai metode persetujuan.' using errcode = '22023';
  end if;
  if p_approver is null or p_approver = v_uid then
    raise exception 'Pilih verifikator lain untuk taktik ini.' using errcode = '22023';
  end if;
  if not public.are_partners(v_uid, p_approver) then
    raise exception 'Verifikator harus partner yang sudah terhubung.' using errcode = '22023';
  end if;

  select * into v_cycle from public.cycles where id = v_t.cycle_id and user_id = v_uid;
  if not found or v_cycle.status <> 'active' or v_cycle.start_date is null then
    raise exception 'Siklus belum aktif.' using errcode = '22023';
  end if;
  if p_log_date is null or p_log_date < v_cycle.start_date or p_log_date > v_cycle.start_date + 83 then
    raise exception 'Tanggal di luar siklus aktif.' using errcode = '22023';
  end if;
  select coalesce(timezone, 'Asia/Jakarta') into v_tz from public.profiles where id = v_uid;
  v_today := (now() at time zone coalesce(v_tz, 'Asia/Jakarta'))::date;
  if p_log_date > v_today then
    raise exception 'Tanggal belum tiba.' using errcode = '22023';
  end if;

  select id into v_id
  from public.tactic_approvals
  where tactic_id = p_tactic and log_date = p_log_date and status = 'pending'
  for update;

  if found then
    update public.tactic_approvals
    set approver_id = p_approver,
        note = p_note,
        created_at = now()
    where id = v_id;
  else
    insert into public.tactic_approvals (tactic_id, cycle_id, log_date, requester_id, approver_id, note)
    values (p_tactic, v_t.cycle_id, p_log_date, v_uid, p_approver, p_note)
    returning id into v_id;
  end if;

  insert into public.tactic_logs (tactic_id, user_id, log_date, done, count, completed_at)
  values (p_tactic, v_uid, p_log_date, false, 0, null)
  on conflict (tactic_id, log_date) do update
    set done = false,
        completed_at = null;

  insert into public.tactic_activities (tactic_id, cycle_id, user_id, actor_id, log_date, kind, to_value, entity_id)
  values (p_tactic, v_t.cycle_id, v_uid, v_uid, p_log_date, 'approval_submitted', 'pending', v_id);

  perform public.notify_user(
    p_approver,
    'approval',
    'Persetujuan taktik dibutuhkan',
    'Rekanmu meminta verifikasi penyelesaian taktik. Buka halaman Persetujuan untuk meninjau buktinya.',
    '/persetujuan',
    'approval_submit:' || v_id::text || ':' || extract(epoch from now())::text
  );

  return v_id;
end;
$$;

create or replace function public.decide_tactic_approval(
  p_approval uuid,
  p_approve boolean,
  p_note text default null
)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_a public.tactic_approvals%rowtype;
  v_t public.tactics%rowtype;
  v_status text;
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;

  select * into v_a from public.tactic_approvals where id = p_approval for update;
  if not found then raise exception 'Permintaan persetujuan tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_a.approver_id <> v_uid then
    raise exception 'Hanya verifikator yang ditunjuk yang bisa memutuskan.' using errcode = '42501';
  end if;
  if v_a.status <> 'pending' then
    raise exception 'Permintaan persetujuan ini sudah diputuskan.' using errcode = '22023';
  end if;
  if not public.are_partners(v_a.requester_id, v_uid) then
    raise exception 'Kalian bukan lagi partner yang terhubung.' using errcode = '42501';
  end if;

  select * into v_t from public.tactics where id = v_a.tactic_id;
  if not found then raise exception 'Taktik tidak ditemukan.' using errcode = 'P0002'; end if;

  if coalesce(p_approve, false) then
    update public.tactic_approvals
    set status = 'approved',
        review_note = p_note,
        decided_at = now(),
        decided_by = v_uid
    where id = p_approval;

    update public.tactic_logs
    set done = true,
        completed_at = coalesce(completed_at, now())
    where tactic_id = v_a.tactic_id and log_date = v_a.log_date;

    if not found then
      insert into public.tactic_logs (tactic_id, user_id, log_date, done, count, completed_at)
      values (v_a.tactic_id, v_t.user_id, v_a.log_date, true, 0, now());
    end if;

    insert into public.tactic_activities (tactic_id, cycle_id, user_id, actor_id, log_date, kind, from_value, to_value, entity_id)
    values (v_a.tactic_id, v_a.cycle_id, v_t.user_id, v_uid, v_a.log_date, 'approval_approved', 'pending', 'approved', p_approval);

    perform public.notify_user(
      v_a.requester_id,
      'approval',
      'Taktik disetujui',
      'Verifikator menyetujui penyelesaian taktikmu. Taktik resmi dihitung selesai dan base coin diberikan bila memenuhi syarat.',
      '/hari-ini',
      'approval_approved:' || p_approval::text
    );

    v_status := 'approved';
  else
    if length(btrim(coalesce(p_note, ''))) < 1 then
      raise exception 'Tulis alasan penolakan terlebih dahulu.' using errcode = '22023';
    end if;

    update public.tactic_approvals
    set status = 'rejected',
        review_note = p_note,
        decided_at = now(),
        decided_by = v_uid
    where id = p_approval;

    update public.tactic_logs
    set done = false,
        completed_at = null
    where tactic_id = v_a.tactic_id and log_date = v_a.log_date;

    insert into public.tactic_activities (tactic_id, cycle_id, user_id, actor_id, log_date, kind, from_value, to_value, entity_id)
    values (v_a.tactic_id, v_a.cycle_id, v_t.user_id, v_uid, v_a.log_date, 'approval_rejected', 'pending', 'rejected', p_approval);

    perform public.notify_user(
      v_a.requester_id,
      'approval',
      'Taktik perlu diperbaiki',
      'Verifikator menolak penyelesaian taktik. Buka halaman Persetujuan untuk membaca catatan dan ajukan ulang.',
      '/persetujuan',
      'approval_rejected:' || p_approval::text
    );

    v_status := 'rejected';
  end if;

  return json_build_object('ok', true, 'status', v_status);
end;
$$;

revoke execute on function public.submit_tactic_approval(uuid, date, uuid, text) from public, anon;
revoke execute on function public.decide_tactic_approval(uuid, boolean, text) from public, anon;
grant execute on function public.submit_tactic_approval(uuid, date, uuid, text) to authenticated;
grant execute on function public.decide_tactic_approval(uuid, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Hak akses tabel
-- ---------------------------------------------------------------------------

revoke all on table public.tactic_subtasks from anon;
revoke all on table public.tactic_subtask_logs from anon;
revoke all on table public.tactic_files from anon;
revoke all on table public.tactic_activities from anon;
revoke all on table public.tactic_approvals from anon;

grant select, insert, update, delete on table public.tactic_subtasks to authenticated;
grant select, insert, update, delete on table public.tactic_subtask_logs to authenticated;
grant select, insert, update, delete on table public.tactic_files to authenticated;
grant select, insert on table public.tactic_activities to authenticated;
grant select on table public.tactic_approvals to authenticated;
