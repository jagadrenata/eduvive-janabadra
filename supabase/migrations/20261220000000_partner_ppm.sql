-- ============================================================================
-- Eduvive: Partner akuntabilitas, berbagi skor harian, dan PPM mingguan.
-- - Pertemanan timbal balik dengan persetujuan dua arah.
-- - Berbagi statistik skor harian saja (tanpa judul taktik/catatan) bila kedua
--   pihak mengaktifkan berbagi pada koneksi yang sama.
-- - Obrolan, pengingat, grup PPM, jadwal PPM mingguan, dan kehadiran.
-- - Kolom [enc] dienkripsi aplikasi (src/lib/crypto.ts) sebelum ditulis.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------------

create table if not exists public.partner_connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

create unique index if not exists partner_connections_pair
  on public.partner_connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists partner_connections_requester on public.partner_connections (requester_id, status);
create index if not exists partner_connections_addressee on public.partner_connections (addressee_id, status);

create table if not exists public.partner_sharing (
  connection_id uuid not null references public.partner_connections (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  share_scores boolean not null default false,
  min_daily_score smallint not null default 60 check (min_daily_score between 0 and 100),
  updated_at timestamptz not null default now(),
  primary key (connection_id, user_id)
);

create table if not exists public.partner_messages (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.partner_connections (id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  body text not null, -- [enc]
  read_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index if not exists partner_messages_connection on public.partner_messages (connection_id, created_at desc);

create table if not exists public.partner_reminders (
  id uuid primary key default gen_random_uuid(),
  connection_id uuid not null references public.partner_connections (id) on delete cascade,
  sender_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('checklist', 'skor', 'ppm', 'hadir')),
  note text, -- [enc]
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);
create index if not exists partner_reminders_connection on public.partner_reminders (connection_id, created_at desc);
create index if not exists partner_reminders_recipient on public.partner_reminders (recipient_id, created_at desc);

create table if not exists public.ppm_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null, -- [enc]
  description text, -- [enc]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ppm_group_members (
  group_id uuid not null references public.ppm_groups (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index if not exists ppm_group_members_user on public.ppm_group_members (user_id);

create table if not exists public.ppm_meetings (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.ppm_groups (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 1 and 7),
  start_time time not null,
  duration_minutes smallint not null default 60 check (duration_minutes between 15 and 480),
  timezone text not null default 'Asia/Jakarta',
  meet_link text, -- [enc]
  note text, -- [enc]
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ppm_meetings_group on public.ppm_meetings (group_id, day_of_week, start_time);

create table if not exists public.ppm_attendance (
  id uuid primary key default gen_random_uuid(),
  meeting_id uuid not null references public.ppm_meetings (id) on delete cascade,
  occurrence_date date not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status text not null check (status in ('hadir', 'izin', 'tidak_hadir')),
  reminded_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (meeting_id, occurrence_date, user_id)
);
create index if not exists ppm_attendance_meeting on public.ppm_attendance (meeting_id, occurrence_date);

-- ---------------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------------

drop trigger if exists partner_sharing_touch on public.partner_sharing;
create trigger partner_sharing_touch before update on public.partner_sharing
  for each row execute function public.touch_updated_at();

drop trigger if exists ppm_groups_touch on public.ppm_groups;
create trigger ppm_groups_touch before update on public.ppm_groups
  for each row execute function public.touch_updated_at();

drop trigger if exists ppm_meetings_touch on public.ppm_meetings;
create trigger ppm_meetings_touch before update on public.ppm_meetings
  for each row execute function public.touch_updated_at();

drop trigger if exists ppm_attendance_touch on public.ppm_attendance;
create trigger ppm_attendance_touch before update on public.ppm_attendance
  for each row execute function public.touch_updated_at();

create or replace function public.handle_new_ppm_group()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.ppm_group_members (group_id, user_id, role)
  values (new.id, new.owner_id, 'owner')
  on conflict (group_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists ppm_group_owner_member on public.ppm_groups;
create trigger ppm_group_owner_member after insert on public.ppm_groups
  for each row execute function public.handle_new_ppm_group();

-- ---------------------------------------------------------------------------
-- Fungsi bantu security definer (hanya boolean / operasi tervalidasi)
-- ---------------------------------------------------------------------------

create or replace function public.is_ppm_member(p_group uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.ppm_group_members gm
    where gm.group_id = p_group and gm.user_id = auth.uid()
  )
$$;

create or replace function public.is_ppm_meeting_member(p_meeting uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.ppm_meetings m
    join public.ppm_group_members gm on gm.group_id = m.group_id
    where m.id = p_meeting and gm.user_id = auth.uid()
  )
$$;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.partner_connections enable row level security;
alter table public.partner_sharing enable row level security;
alter table public.partner_messages enable row level security;
alter table public.partner_reminders enable row level security;
alter table public.ppm_groups enable row level security;
alter table public.ppm_group_members enable row level security;
alter table public.ppm_meetings enable row level security;
alter table public.ppm_attendance enable row level security;

-- partner_connections: hanya kedua pihak yang bisa membaca/menghapus; penulisan lewat RPC.
drop policy if exists "koneksi partner baca" on public.partner_connections;
create policy "koneksi partner baca" on public.partner_connections for select to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

drop policy if exists "koneksi partner hapus" on public.partner_connections;
create policy "koneksi partner hapus" on public.partner_connections for delete to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

-- partner_sharing: kedua pihak pada koneksi accepted dapat membaca; perubahan lewat RPC set_partner_sharing.
drop policy if exists "berbagi skor baca" on public.partner_sharing;
create policy "berbagi skor baca" on public.partner_sharing for select to authenticated
  using (exists (
    select 1 from public.partner_connections c
    where c.id = connection_id
      and c.status = 'accepted'
      and (c.requester_id = (select auth.uid()) or c.addressee_id = (select auth.uid()))
  ));

-- partner_messages: hanya peserta koneksi accepted yang bisa membaca/menulis.
drop policy if exists "pesan partner baca" on public.partner_messages;
create policy "pesan partner baca" on public.partner_messages for select to authenticated
  using (
    (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()))
    and exists (
      select 1 from public.partner_connections c
      where c.id = connection_id
        and c.status = 'accepted'
        and (
          (c.requester_id = (select auth.uid()) and c.addressee_id = recipient_id)
          or (c.addressee_id = (select auth.uid()) and c.requester_id = recipient_id)
          or (c.requester_id = (select auth.uid()) and c.addressee_id = sender_id)
          or (c.addressee_id = (select auth.uid()) and c.requester_id = sender_id)
        )
    )
  );

drop policy if exists "pesan partner kirim" on public.partner_messages;
create policy "pesan partner kirim" on public.partner_messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_id <> recipient_id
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

drop policy if exists "pesan partner tandai baca" on public.partner_messages;
create policy "pesan partner tandai baca" on public.partner_messages for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- partner_reminders
drop policy if exists "pengingat partner baca" on public.partner_reminders;
create policy "pengingat partner baca" on public.partner_reminders for select to authenticated
  using (sender_id = (select auth.uid()) or recipient_id = (select auth.uid()));

drop policy if exists "pengingat partner kirim" on public.partner_reminders;
create policy "pengingat partner kirim" on public.partner_reminders for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and sender_id <> recipient_id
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

drop policy if exists "pengingat partner akui" on public.partner_reminders;
create policy "pengingat partner akui" on public.partner_reminders for update to authenticated
  using (recipient_id = (select auth.uid()))
  with check (recipient_id = (select auth.uid()));

-- ppm_groups / members
drop policy if exists "grup ppm baca" on public.ppm_groups;
create policy "grup ppm baca" on public.ppm_groups for select to authenticated
  using (public.is_ppm_member(id));

drop policy if exists "grup ppm buat" on public.ppm_groups;
create policy "grup ppm buat" on public.ppm_groups for insert to authenticated
  with check (owner_id = (select auth.uid()));

drop policy if exists "grup ppm ubah pemilik" on public.ppm_groups;
create policy "grup ppm ubah pemilik" on public.ppm_groups for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "grup ppm hapus pemilik" on public.ppm_groups;
create policy "grup ppm hapus pemilik" on public.ppm_groups for delete to authenticated
  using (owner_id = (select auth.uid()));

drop policy if exists "anggota ppm baca" on public.ppm_group_members;
create policy "anggota ppm baca" on public.ppm_group_members for select to authenticated
  using (public.is_ppm_member(group_id));

drop policy if exists "anggota ppm keluar" on public.ppm_group_members;
create policy "anggota ppm keluar" on public.ppm_group_members for delete to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.ppm_groups g
      where g.id = group_id and g.owner_id = (select auth.uid())
    )
  );

-- ppm_meetings
drop policy if exists "jadwal ppm baca" on public.ppm_meetings;
create policy "jadwal ppm baca" on public.ppm_meetings for select to authenticated
  using (public.is_ppm_member(group_id));

drop policy if exists "jadwal ppm buat" on public.ppm_meetings;
create policy "jadwal ppm buat" on public.ppm_meetings for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and public.is_ppm_member(group_id)
    and exists (
      select 1 from public.ppm_groups g
      where g.id = group_id and g.owner_id = (select auth.uid())
    )
  );

drop policy if exists "jadwal ppm ubah" on public.ppm_meetings;
create policy "jadwal ppm ubah" on public.ppm_meetings for update to authenticated
  using (public.is_ppm_member(group_id))
  with check (
    public.is_ppm_member(group_id)
    and exists (
      select 1 from public.ppm_groups g
      where g.id = group_id and g.owner_id = (select auth.uid())
    )
  );

drop policy if exists "jadwal ppm hapus" on public.ppm_meetings;
create policy "jadwal ppm hapus" on public.ppm_meetings for delete to authenticated
  using (
    public.is_ppm_member(group_id)
    and exists (
      select 1 from public.ppm_groups g
      where g.id = group_id and g.owner_id = (select auth.uid())
    )
  );

-- ppm_attendance
drop policy if exists "kehadiran ppm baca" on public.ppm_attendance;
create policy "kehadiran ppm baca" on public.ppm_attendance for select to authenticated
  using (public.is_ppm_meeting_member(meeting_id));

drop policy if exists "kehadiran ppm isi" on public.ppm_attendance;
create policy "kehadiran ppm isi" on public.ppm_attendance for insert to authenticated
  with check (user_id = (select auth.uid()) and public.is_ppm_meeting_member(meeting_id));

drop policy if exists "kehadiran ppm ubah" on public.ppm_attendance;
create policy "kehadiran ppm ubah" on public.ppm_attendance for update to authenticated
  using (user_id = (select auth.uid()) and public.is_ppm_meeting_member(meeting_id))
  with check (user_id = (select auth.uid()) and public.is_ppm_meeting_member(meeting_id));

-- ---------------------------------------------------------------------------
-- RPC partner
-- ---------------------------------------------------------------------------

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
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Masukkan email partner yang valid.' using errcode = '22023';
  end if;
  select u.id, coalesce(p.full_name, '') into v_target, v_name
  from auth.users u
  left join public.profiles p on p.id = u.id
  where lower(u.email) = v_email
  limit 1;
  if v_target is null then
    raise exception 'Pengguna dengan email itu belum terdaftar di Eduvive.' using errcode = 'P0002';
  end if;
  if v_target = v_uid then
    raise exception 'Kamu tidak bisa menambahkan dirimu sendiri.' using errcode = '22023';
  end if;

  select * into v_conn
  from public.partner_connections c
  where (c.requester_id = v_uid and c.addressee_id = v_target)
     or (c.requester_id = v_target and c.addressee_id = v_uid)
  limit 1;

  if found then
    if v_conn.status = 'accepted' then
      raise exception 'Kamu sudah terhubung sebagai partner.' using errcode = '23505';
    end if;
    if v_conn.status = 'pending' then
      if v_conn.addressee_id = v_uid then
        update public.partner_connections
        set status = 'accepted', responded_at = now()
        where id = v_conn.id;
        return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'accepted', 'full_name', v_name);
      end if;
      raise exception 'Permintaan ke partner ini masih menunggu jawaban.' using errcode = '23505';
    end if;
    update public.partner_connections
    set requester_id = v_uid, addressee_id = v_target, status = 'pending', responded_at = null, created_at = now()
    where id = v_conn.id;
    return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'pending', 'full_name', v_name);
  end if;

  insert into public.partner_connections (requester_id, addressee_id)
  values (v_uid, v_target)
  returning * into v_conn;
  return json_build_object('ok', true, 'connection_id', v_conn.id, 'status', 'pending', 'full_name', v_name);
end;
$$;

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

create or replace function public.set_partner_sharing(p_connection uuid, p_share boolean, p_min_score integer default 60)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_min integer := least(100, greatest(0, coalesce(p_min_score, 60)));
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if not exists (
    select 1 from public.partner_connections c
    where c.id = p_connection and c.status = 'accepted'
      and (c.requester_id = v_uid or c.addressee_id = v_uid)
  ) then
    raise exception 'Partner tidak ditemukan.' using errcode = 'P0002';
  end if;
  insert into public.partner_sharing (connection_id, user_id, share_scores, min_daily_score, updated_at)
  values (p_connection, v_uid, coalesce(p_share, false), v_min, now())
  on conflict (connection_id, user_id) do update
    set share_scores = excluded.share_scores,
        min_daily_score = excluded.min_daily_score,
        updated_at = now();
  return json_build_object('ok', true, 'share_scores', coalesce(p_share, false), 'min_daily_score', v_min);
end;
$$;

create or replace function public.add_ppm_group_member(p_group uuid, p_user uuid)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Belum login.' using errcode = '42501'; end if;
  if not exists (select 1 from public.ppm_groups g where g.id = p_group and g.owner_id = v_uid) then
    raise exception 'Hanya pemilik grup yang bisa menambah anggota.' using errcode = '42501';
  end if;
  if p_user = v_uid then
    return json_build_object('ok', true, 'already', true);
  end if;
  if not exists (
    select 1 from public.partner_connections c
    where c.status = 'accepted'
      and ((c.requester_id = v_uid and c.addressee_id = p_user) or (c.addressee_id = v_uid and c.requester_id = p_user))
  ) then
    raise exception 'Hanya partner yang sudah terhubung yang bisa ditambahkan ke grup.' using errcode = '22023';
  end if;
  insert into public.ppm_group_members (group_id, user_id, role)
  values (p_group, p_user, 'member')
  on conflict (group_id, user_id) do nothing;
  return json_build_object('ok', true);
end;
$$;

-- Ringkasan koneksi partner + skor kedekatan + grup PPM milik/anggota pengguna.
-- Tidak pernah mengembalikan isi pesan, taktik, target, atau catatan.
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
        select
          c.id,
          c.status,
          c.created_at,
          case when c.requester_id = v_uid then c.addressee_id else c.requester_id end as other_id,
          case when c.requester_id = v_uid then 'outgoing' else 'incoming' end as direction
        from public.partner_connections c
        where c.requester_id = v_uid or c.addressee_id = v_uid
      ),
      enriched as (
        select
          b.*,
          coalesce(p.full_name, '') as full_name,
          p.avatar_url,
          coalesce(ms.share_scores, false) as my_share,
          coalesce(ms.min_daily_score, 60) as my_min_daily_score,
          coalesce(ts.share_scores, false) as their_share,
          coalesce(ts.min_daily_score, 60) as their_min_daily_score,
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
              order by r.created_at desc
              limit 20
            ) r) as reminders
        from base b
        left join public.profiles p on p.id = b.other_id
        left join public.partner_sharing ms on ms.connection_id = b.id and ms.user_id = v_uid
        left join public.partner_sharing ts on ts.connection_id = b.id and ts.user_id = b.other_id
      ),
      stats as (
        select
          e.*,
          (select count(*)::integer from public.partner_reminders r
            where r.connection_id = e.id and r.created_at >= now() - interval '30 days') as reminder_count_30d,
          (select count(*)::integer from public.ppm_group_members mine
            join public.ppm_group_members theirs on theirs.group_id = mine.group_id and theirs.user_id = e.other_id
            where mine.user_id = v_uid) as shared_group_count,
          (select count(*)::integer from public.ppm_attendance a
            join public.ppm_meetings pt on pt.id = a.meeting_id
            where a.user_id in (v_uid, e.other_id)
              and a.status = 'hadir'
              and a.occurrence_date >= current_date - 30
              and exists (
                select 1 from public.ppm_group_members gm
                where gm.group_id = pt.group_id and gm.user_id = v_uid
              )
              and exists (
                select 1 from public.ppm_group_members gm
                where gm.group_id = pt.group_id and gm.user_id = e.other_id
              )) as ppm_present_30d
        from enriched e
      )
      select json_agg(json_build_object(
        'id', s.id,
        'other_id', s.other_id,
        'full_name', s.full_name,
        'avatar_url', s.avatar_url,
        'status', s.status,
        'direction', s.direction,
        'created_at', s.created_at,
        'my_share', s.my_share,
        'my_min_daily_score', s.my_min_daily_score,
        'their_share', s.their_share,
        'their_min_daily_score', s.their_min_daily_score,
        'reciprocal', s.my_share and s.their_share,
        'message_count_30d', s.message_count_30d,
        'unread_count', s.unread_count,
        'pending_reminders', s.pending_reminders,
        'reminders', s.reminders,
        'closeness_score', case when s.status = 'accepted' then least(100,
          10
          + case when s.my_share and s.their_share then 15 else 0 end
          + least(20, s.message_count_30d * 2)
          + least(15, s.reminder_count_30d * 3)
          + least(20, s.ppm_present_30d * 4)
          + least(10, s.shared_group_count * 5)
        ) else 0 end
      ) order by case s.status when 'accepted' then 0 when 'pending' then 1 else 2 end, s.created_at desc)
      from stats s
    ), '[]'::json),
    'groups', coalesce((
      select json_agg(json_build_object(
        'id', g.id,
        'owner_id', g.owner_id,
        'name', g.name,
        'description', g.description,
        'role', gm.role,
        'created_at', g.created_at,
        'members', coalesce((
          select json_agg(json_build_object(
            'user_id', m.user_id,
            'role', m.role,
            'full_name', coalesce(p.full_name, ''),
            'avatar_url', p.avatar_url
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

-- Skor harian partner: hanya statistik agregat (tanggal, terjadwal, selesai, skor).
-- Hanya untuk koneksi accepted yang saling mengaktifkan berbagi skor.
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

-- ---------------------------------------------------------------------------
-- Hak akses tabel dan fungsi
-- ---------------------------------------------------------------------------

revoke all on table public.partner_connections from anon;
revoke all on table public.partner_sharing from anon;
revoke all on table public.partner_messages from anon;
revoke all on table public.partner_reminders from anon;
revoke all on table public.ppm_groups from anon;
revoke all on table public.ppm_group_members from anon;
revoke all on table public.ppm_meetings from anon;
revoke all on table public.ppm_attendance from anon;

grant select, delete on table public.partner_connections to authenticated;
grant select on table public.partner_sharing to authenticated;
grant select, insert on table public.partner_messages to authenticated;
grant update (read_at) on table public.partner_messages to authenticated;
grant select, insert on table public.partner_reminders to authenticated;
grant update (acknowledged_at) on table public.partner_reminders to authenticated;
grant select, insert, update, delete on table public.ppm_groups to authenticated;
grant select, delete on table public.ppm_group_members to authenticated;
grant select, insert, update, delete on table public.ppm_meetings to authenticated;
grant select, insert, update on table public.ppm_attendance to authenticated;

revoke execute on function public.is_ppm_member(uuid) from public, anon;
grant execute on function public.is_ppm_member(uuid) to authenticated;

revoke execute on function public.is_ppm_meeting_member(uuid) from public, anon;
grant execute on function public.is_ppm_meeting_member(uuid) to authenticated;

revoke execute on function public.handle_new_ppm_group() from public, anon, authenticated;

revoke execute on function public.request_partner(text) from public, anon;
grant execute on function public.request_partner(text) to authenticated;

revoke execute on function public.respond_partner_request(uuid, boolean) from public, anon;
grant execute on function public.respond_partner_request(uuid, boolean) to authenticated;

revoke execute on function public.set_partner_sharing(uuid, boolean, integer) from public, anon;
grant execute on function public.set_partner_sharing(uuid, boolean, integer) to authenticated;

revoke execute on function public.add_ppm_group_member(uuid, uuid) from public, anon;
grant execute on function public.add_ppm_group_member(uuid, uuid) to authenticated;

revoke execute on function public.partner_overview() from public, anon;
grant execute on function public.partner_overview() to authenticated;

revoke execute on function public.partner_daily_scores(integer) from public, anon;
grant execute on function public.partner_daily_scores(integer) to authenticated;
