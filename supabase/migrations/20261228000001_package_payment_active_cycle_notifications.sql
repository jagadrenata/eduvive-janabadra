-- ---------------------------------------------------------------------------
-- Notifikasi pembayaran paket menyesuaikan siklus aktif
-- ---------------------------------------------------------------------------
-- Siklus yang diimpor di tengah jalan sudah aktif sebelum pengguna memilih
-- paket. Setelah pembayaran paket terverifikasi, notifikasi tidak boleh lagi
-- menyuruh pengguna memilih tanggal mulai; arahkan ke halaman Hari ini.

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
  v_has_active_cycle boolean;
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

  select exists(
    select 1 from public.cycles c
    where c.user_id = v_pay.user_id and c.status = 'active'
  ) into v_has_active_cycle;

  perform public.notify_user(
    v_pay.user_id,
    'package',
    case when v_preserved
      then 'Pembayaran paket ' || v_pkg.name || ' tercatat'
      else 'Paket ' || v_pkg.name || ' aktif'
    end,
    case when v_preserved
      then 'Paket aktifmu tetap ' || coalesce(v_active_name, 'yang lebih tinggi') || '. Pembayaran paket ' || v_pkg.name || ' menjadi biaya layanan platform.'
      when v_has_active_cycle
        then 'Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai. Lanjutkan mencatat taktik di halaman Hari ini.'
      else 'Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai. Lanjutkan memilih tanggal mulai.'
    end,
    case
      when v_preserved then '/dompet'
      when v_has_active_cycle then '/hari-ini'
      else '/dashboard?langkah=mulai'
    end,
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
  v_has_active_cycle boolean;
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

    select exists(
      select 1 from public.cycles c
      where c.user_id = v_pay.user_id and c.status = 'active'
    ) into v_has_active_cycle;

    perform public.notify_user(
      v_pay.user_id,
      'package',
      case when v_preserved
        then 'Pembayaran paket ' || v_pkg.name || ' tercatat'
        else 'Paket ' || v_pkg.name || ' aktif'
      end,
      case when v_preserved
        then 'Paket aktifmu tetap ' || coalesce(v_active_name, 'yang lebih tinggi') || '. Pembayaran paket ' || v_pkg.name || ' menjadi biaya layanan platform.'
        when v_has_active_cycle
          then 'Pembayaran QRIS disetujui admin. Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai. Lanjutkan mencatat taktik di halaman Hari ini.'
        else 'Pembayaran QRIS disetujui admin. Fitur paket ' || v_pkg.name || ' sudah bisa kamu pakai. Lanjutkan memilih tanggal mulai.'
      end,
      case
        when v_preserved then '/dompet'
        when v_has_active_cycle then '/hari-ini'
        else '/dashboard?langkah=mulai'
      end,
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
