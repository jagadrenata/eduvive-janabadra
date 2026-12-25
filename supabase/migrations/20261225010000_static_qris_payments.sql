-- ---------------------------------------------------------------------------
-- Pembayaran paket via QRIS statis + verifikasi manual admin
-- ---------------------------------------------------------------------------
-- Dipakai sebagai fallback saat Midtrans belum dikonfigurasi atau gagal membuat
-- transaksi. Pengguna mengunggah bukti pembayaran (screenshot), lalu admin
-- menyetujui atau menolak lewat halaman Keuangan.

alter table public.package_payments
  add column if not exists payment_method text not null default 'midtrans',
  add column if not exists proof_path text,
  add column if not exists proof_name text,
  add column if not exists qris_submitted_at timestamptz,
  add column if not exists review_note text,
  add column if not exists reviewed_by uuid references auth.users (id) on delete set null,
  add column if not exists reviewed_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'package_payments_payment_method_check'
      and conrelid = 'public.package_payments'::regclass
  ) then
    alter table public.package_payments
      add constraint package_payments_payment_method_check
      check (payment_method in ('midtrans', 'qris_static'));
  end if;
end;
$$;

create index if not exists package_payments_qris_review
  on public.package_payments (created_at desc)
  where payment_method = 'qris_static' and status = 'pending';

-- Pengguna hanya boleh membuat baris pending baru; kolom review dan bukti
-- diisi lewat RPC di bawah. Metode QRIS tidak boleh membawa data Midtrans.
drop policy if exists "pembayaran paket buat" on public.package_payments;
create policy "pembayaran paket buat" on public.package_payments for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and status = 'pending'
    and package_code in ('junior', 'senior')
    and amount = (select price_rupiah from public.packages where code = package_code)
    and payment_method in ('midtrans', 'qris_static')
    and reviewed_by is null
    and reviewed_at is null
    and review_note is null
    and (
      payment_method = 'midtrans'
      or (
        midtrans_order_id is null
        and snap_token is null
        and redirect_url is null
        and proof_path is null
        and proof_name is null
        and qris_submitted_at is null
      )
    )
  );

-- ---------------------------------------------------------------------------
-- Pengguna mengirim/mengganti bukti pembayaran QRIS untuk pembayaran miliknya.
-- ---------------------------------------------------------------------------
create or replace function public.submit_package_payment_proof(
  p_payment_id uuid,
  p_proof_path text,
  p_proof_name text
)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_pay public.package_payments%rowtype;
  v_path text := btrim(coalesce(p_proof_path, ''));
  v_name text := left(nullif(btrim(coalesce(p_proof_name, '')), ''), 200);
begin
  if v_uid is null then
    raise exception 'Belum login.' using errcode = '42501';
  end if;

  select * into v_pay
  from public.package_payments
  where id = p_payment_id and user_id = v_uid
  for update;

  if not found then
    raise exception 'Pembayaran tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_pay.status <> 'pending' then
    raise exception 'Pembayaran ini sudah tidak menunggu verifikasi.' using errcode = '22023';
  end if;
  if v_pay.payment_method <> 'qris_static' then
    raise exception 'Pembayaran Midtrans tidak memakai bukti QRIS.' using errcode = '22023';
  end if;
  if v_path = '' or length(v_path) > 300 or position('..' in v_path) > 0
     or left(v_path, length(v_uid::text) + 1) <> v_uid::text || '/' then
    raise exception 'Lokasi bukti pembayaran tidak valid.' using errcode = '22023';
  end if;

  update public.package_payments
  set proof_path = v_path,
      proof_name = coalesce(v_name, 'bukti-pembayaran'),
      qris_submitted_at = now(),
      review_note = null,
      reviewed_by = null,
      reviewed_at = null
  where id = v_pay.id;

  return json_build_object('ok', true, 'payment_id', v_pay.id, 'submitted_at', now());
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin menyetujui atau menolak bukti QRIS statis. Persetujuan memakai logika
-- aktivasi paket yang sama dengan settlement Midtrans.
-- ---------------------------------------------------------------------------
create or replace function public.admin_review_package_payment(
  p_payment_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns json
language plpgsql security definer
set search_path = ''
as $$
declare
  v_pay public.package_payments%rowtype;
  v_pkg public.packages%rowtype;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_active_code text;
  v_active_name text;
  v_preserved boolean;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;

  select * into v_pay
  from public.package_payments
  where id = p_payment_id
  for update;

  if not found then
    raise exception 'Pembayaran tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_pay.status = 'paid' then
    return json_build_object('ok', true, 'status', 'paid', 'already', true);
  end if;
  if v_pay.status <> 'pending' then
    raise exception 'Pembayaran ini sudah tidak menunggu verifikasi.' using errcode = '22023';
  end if;
  if v_pay.payment_method <> 'qris_static' then
    raise exception 'Hanya pembayaran QRIS statis yang bisa direview manual.' using errcode = '22023';
  end if;

  if p_approve then
    if v_pay.proof_path is null or v_pay.qris_submitted_at is null then
      raise exception 'Pengguna belum mengirim bukti pembayaran.' using errcode = '22023';
    end if;

    select * into v_pkg from public.packages where code = v_pay.package_code;
    if not found then
      raise exception 'Paket tidak ditemukan.' using errcode = 'P0002';
    end if;

    update public.package_payments
    set status = 'paid',
        paid_at = coalesce(paid_at, now()),
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        review_note = nullif(v_reason, '')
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
        else 'Pembayaran QRIS disetujui admin. Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai.'
      end,
      case when v_preserved then '/dompet' else '/dashboard?langkah=mulai' end,
      'package:' || v_pay.id::text
    );

    insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
    values (
      auth.uid(),
      'package_payment_approve',
      v_pay.user_id,
      'QRIS statis ' || v_pay.package_code || ' Rp' || v_pay.amount::text
        || case when v_reason <> '' then ' - ' || v_reason else '' end
    );

    return json_build_object(
      'ok', true,
      'status', 'paid',
      'package_code', v_active_code,
      'paid_package_code', v_pkg.code,
      'preserved', v_preserved
    );
  end if;

  if length(v_reason) < 3 then
    raise exception 'Tulis alasan penolakan minimal 3 karakter.' using errcode = '22023';
  end if;

  update public.package_payments
  set status = 'cancelled',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_note = v_reason
  where id = v_pay.id;

  insert into public.admin_audit_logs (admin_id, action, target_user_id, reason)
  values (auth.uid(), 'package_payment_reject', v_pay.user_id, v_reason || ' (' || v_pay.package_code || ')');

  perform public.notify_user(
    v_pay.user_id,
    'package',
    'Bukti pembayaran QRIS ditolak',
    'Alasan: ' || v_reason || '. Silakan buat pembayaran ulang atau hubungi admin.',
    '/paket',
    'package_reject:' || v_pay.id::text
  );

  return json_build_object('ok', true, 'status', 'cancelled');
end;
$$;

-- Daftar pembayaran admin kini membawa metode, bukti, dan catatan review.
drop function if exists public.admin_package_payments();
create function public.admin_package_payments()
returns table (
  id uuid,
  email text,
  package_code text,
  amount integer,
  status text,
  midtrans_order_id text,
  paid_at timestamptz,
  created_at timestamptz,
  payment_method text,
  proof_path text,
  proof_name text,
  qris_submitted_at timestamptz,
  review_note text,
  reviewed_at timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select p.id, coalesce(u.email, ''), p.package_code, p.amount, p.status,
         p.midtrans_order_id, p.paid_at, p.created_at,
         p.payment_method, p.proof_path, p.proof_name, p.qris_submitted_at,
         p.review_note, p.reviewed_at
  from public.package_payments p
  left join auth.users u on u.id = p.user_id
  where public.is_admin()
  order by case
             when p.status = 'pending' and p.payment_method = 'qris_static' and p.proof_path is not null then 0
             when p.status = 'pending' then 1
             else 2
           end,
           p.created_at desc
  limit 200
$$;

-- ---------------------------------------------------------------------------
-- Bucket privat bukti pembayaran QRIS: hanya pemilik dan admin.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "bukti pembayaran: baca sendiri atau admin" on storage.objects;
drop policy if exists "bukti pembayaran: unggah folder sendiri" on storage.objects;
drop policy if exists "bukti pembayaran: hapus sendiri" on storage.objects;

create policy "bukti pembayaran: baca sendiri atau admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'payment-proofs'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or public.is_admin())
  );

create policy "bukti pembayaran: unggah folder sendiri" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "bukti pembayaran: hapus sendiri" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'payment-proofs'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

revoke execute on function public.submit_package_payment_proof(uuid, text, text) from public, anon;
grant execute on function public.submit_package_payment_proof(uuid, text, text) to authenticated;
revoke execute on function public.admin_review_package_payment(uuid, boolean, text) from public, anon;
grant execute on function public.admin_review_package_payment(uuid, boolean, text) to authenticated;
revoke execute on function public.admin_package_payments() from public, anon;
grant execute on function public.admin_package_payments() to authenticated;
