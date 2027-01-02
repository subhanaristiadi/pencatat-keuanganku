-- Jalankan di Supabase SQL Editor pada project baru.
-- RLS membatasi semua transaksi ke pemilik data yang sedang login.

create extension if not exists pgcrypto;

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tanggal date not null default (now() at time zone 'Asia/Makassar')::date,
  tipe text not null check (tipe in ('pemasukan', 'pengeluaran')),
  jumlah numeric(14,2) not null check (jumlah > 0),
  deskripsi text not null check (char_length(trim(deskripsi)) between 1 and 500),
  kategori text not null check (kategori in ('Makanan', 'Transport', 'Belanja', 'Tagihan', 'Gaji', 'Lainnya')),
  created_at timestamptz not null default now()
);

create index if not exists transactions_user_date_idx
  on public.transactions (user_id, tanggal desc, created_at desc);

-- Kategori kini dipersonalisasi per pengguna (lihat public.categories di bawah).
-- Batasan daftar tetap pada kolom kategori dilepas agar kategori buatan pengguna dapat disimpan.
alter table public.transactions
  drop constraint if exists transactions_kategori_check;

-- Saldo awal disimpan per pengguna dan per bulan.
-- Saldo akhir dihitung oleh aplikasi: saldo awal + pemasukan - pengeluaran.
create table if not exists public.monthly_balances (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null check (extract(day from month) = 1),
  opening_balance numeric(14,2) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month)
);

create index if not exists monthly_balances_user_month_idx
  on public.monthly_balances (user_id, month desc);

alter table public.monthly_balances enable row level security;

drop policy if exists "Users can read their own monthly balances" on public.monthly_balances;
create policy "Users can read their own monthly balances"
  on public.monthly_balances for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own monthly balances" on public.monthly_balances;
create policy "Users can insert their own monthly balances"
  on public.monthly_balances for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own monthly balances" on public.monthly_balances;
create policy "Users can update their own monthly balances"
  on public.monthly_balances for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own monthly balances" on public.monthly_balances;
create policy "Users can delete their own monthly balances"
  on public.monthly_balances for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Berikan privilege tabel kepada pengguna yang sudah login.
-- RLS tetap membatasi akses hanya ke baris milik pengguna tersebut.
grant select, insert, update, delete
  on table public.monthly_balances
  to authenticated;

-- ============================================================================
-- Profil pengguna: username, limit pengeluaran bulanan, cooldown username.
-- Aturan username di sini harus selaras dengan lib/profile.ts.
-- ============================================================================

create or replace function public.is_valid_username(p_username text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select
    p_username is not null
    and p_username = lower(p_username)
    and char_length(p_username) between 4 and 20
    and p_username ~ '^[a-z][a-z0-9_]{2,18}[a-z0-9]$'
    and position('__' in p_username) = 0
    and p_username <> all (array[
      'admin', 'administrator', 'support', 'help', 'bantuan', 'api',
      'login', 'logout', 'daftar', 'profil', 'profile', 'pengaturan',
      'settings', 'dashboard', 'system', 'sistem', 'pencatatkeuanganku',
      'pencatat', 'keuanganku', 'official', 'resmi'
    ]::text[]);
$$;

-- Fungsi ini dipanggil check constraint saat pengguna memperbarui profil.
revoke all on function public.is_valid_username(text) from public, anon;
grant execute on function public.is_valid_username(text) to authenticated;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  username text,
  monthly_limit numeric(14,2),
  username_changed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format check (
    username is null or public.is_valid_username(username)
  ),
  constraint profiles_monthly_limit_positive check (
    monthly_limit is null or monthly_limit > 0
  )
);

-- Username selalu disimpan huruf kecil, sehingga indeks unik ini juga
-- menjamin keunikan tanpa membedakan huruf besar/kecil.
create unique index if not exists profiles_username_key
  on public.profiles (username)
  where username is not null;

-- Profil untuk pengguna yang sudah terdaftar sebelum fitur ini ada.
-- Username dibiarkan kosong agar dapat diatur dari halaman profil.
insert into public.profiles (user_id)
select u.id from auth.users as u
on conflict (user_id) do nothing;

alter table public.profiles enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
-- Login dengan username memakai service role di server untuk mencari user_id
-- berdasarkan username. Role ini melewati RLS, jadi hanya dipakai di route server.
grant select on table public.profiles to service_role;
-- Hanya username dan limit yang dapat diubah langsung dari browser.
grant update (username, monthly_limit) on table public.profiles to authenticated;

-- ============================================================================
-- Kategori transaksi per pengguna: pengeluaran dan pemasukan.
-- ============================================================================

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tipe text not null check (tipe in ('pemasukan', 'pengeluaran')),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  system_key text check (
    system_key is null or system_key ~ '^[a-z][a-z0-9_]*$'
  ),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists categories_user_tipe_idx
  on public.categories (user_id, tipe, sort_order, name);

create unique index if not exists categories_user_tipe_name_key
  on public.categories (user_id, tipe, lower(btrim(name)));

create unique index if not exists categories_user_tipe_system_key_key
  on public.categories (user_id, tipe, system_key)
  where system_key is not null;

-- Isi kategori default untuk tiap tipe pada pengguna lama yang belum memiliki
-- kategori untuk tipe tersebut. Kategori yang sudah ada tidak diubah saat
-- skrip dijalankan ulang, sehingga perubahan atau penghapusan tidak dibatalkan.
insert into public.categories (user_id, tipe, name, system_key, sort_order)
select p.user_id, d.tipe, d.name, d.system_key, d.sort_order
from public.profiles as p
cross join (
  values
    ('pengeluaran', 'Makanan', 'makanan', 1),
    ('pengeluaran', 'Transport', 'transport', 2),
    ('pengeluaran', 'Belanja', 'belanja', 3),
    ('pengeluaran', 'Tagihan', 'tagihan', 4),
    ('pengeluaran', 'Lainnya', 'lainnya', 5),
    ('pemasukan', 'Gaji', 'gaji', 1),
    ('pemasukan', 'Lainnya', 'lainnya', 2)
) as d(tipe, name, system_key, sort_order)
where not exists (
  select 1
  from public.categories as c
  where c.user_id = p.user_id
    and c.tipe = d.tipe
)
on conflict do nothing;

alter table public.categories enable row level security;

drop policy if exists "Users can read their own categories" on public.categories;
create policy "Users can read their own categories"
  on public.categories for select to authenticated
  using ((select auth.uid()) = user_id);

-- Perubahan data kategori hanya lewat RPC di bawah agar rename/hapus selalu
-- memperbarui transaksi terkait dan aturan minimal satu kategori terjaga.
revoke all on table public.categories from public, anon, authenticated;
grant select on table public.categories to authenticated;
grant all on table public.categories to service_role;

-- Menambah kategori baru untuk pengguna yang sedang login.
create or replace function public.create_category(
  p_tipe text,
  p_name text
)
returns table (
  id uuid,
  user_id uuid,
  tipe text,
  name text,
  system_key text,
  sort_order integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;

  if p_tipe not in ('pemasukan', 'pengeluaran') then
    raise exception 'invalid_type' using errcode = 'P0001';
  end if;

  if char_length(v_name) not between 1 and 30 or v_name ~ '[[:cntrl:]]' then
    raise exception 'invalid_category_name' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.categories as c
    where c.user_id = v_user_id
      and c.tipe = p_tipe
      and lower(btrim(c.name)) = lower(v_name)
  ) then
    raise exception 'category_name_taken' using errcode = 'P0001';
  end if;

  insert into public.categories as c (user_id, tipe, name, sort_order)
  values (
    v_user_id,
    p_tipe,
    v_name,
    coalesce(
      (
        select max(c2.sort_order)
        from public.categories as c2
        where c2.user_id = v_user_id and c2.tipe = p_tipe
      ),
      0
    ) + 1
  )
  returning c.id into v_id;

  return query
    select c.id, c.user_id, c.tipe, c.name, c.system_key, c.sort_order
    from public.categories as c
    where c.id = v_id;
end;
$$;

-- Mengganti nama kategori dan memperbarui transaksi pengguna dengan tipe yang
-- sama dari nama lama ke nama baru dalam satu transaksi database.
create or replace function public.rename_category(
  p_category_id uuid,
  p_name text
)
returns table (
  id uuid,
  user_id uuid,
  tipe text,
  name text,
  system_key text,
  sort_order integer
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_category public.categories%rowtype;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;

  if char_length(v_name) not between 1 and 30 or v_name ~ '[[:cntrl:]]' then
    raise exception 'invalid_category_name' using errcode = 'P0001';
  end if;

  select *
    into v_category
    from public.categories as c
   where c.id = p_category_id
     and c.user_id = v_user_id
   for update;

  if not found then
    raise exception 'category_not_found' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.categories as c
    where c.user_id = v_user_id
      and c.tipe = v_category.tipe
      and c.id <> v_category.id
      and lower(btrim(c.name)) = lower(v_name)
  ) then
    raise exception 'category_name_taken' using errcode = 'P0001';
  end if;

  if v_category.name is distinct from v_name then
    update public.categories as c
       set name = v_name,
           updated_at = now()
     where c.id = v_category.id;

    update public.transactions as t
       set kategori = v_name
     where t.user_id = v_user_id
       and t.tipe = v_category.tipe
       and t.kategori = v_category.name;
  end if;

  return query
    select c.id, c.user_id, c.tipe, c.name, c.system_key, c.sort_order
    from public.categories as c
    where c.id = v_category.id;
end;
$$;

-- Menghapus kategori. Jika masih dipakai transaksi, transaksi dipindahkan ke
-- kategori tujuan pada tipe yang sama (p_reassign_to wajib diisi). Kategori
-- terakhir pada suatu tipe tidak dapat dihapus.
create or replace function public.delete_category(
  p_category_id uuid,
  p_reassign_to uuid default null
)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_category public.categories%rowtype;
  v_target public.categories%rowtype;
  v_remaining integer;
  v_in_use boolean;
  v_moved integer := 0;
begin
  if v_user_id is null then
    raise exception 'not_authenticated' using errcode = 'P0001';
  end if;

  select *
    into v_category
    from public.categories as c
   where c.id = p_category_id
     and c.user_id = v_user_id
   for update;

  if not found then
    raise exception 'category_not_found' using errcode = 'P0001';
  end if;

  select count(*)
    into v_remaining
    from public.categories as c
   where c.user_id = v_user_id
     and c.tipe = v_category.tipe;

  if v_remaining <= 1 then
    raise exception 'last_category' using errcode = 'P0001';
  end if;

  select exists (
    select 1
    from public.transactions as t
    where t.user_id = v_user_id
      and t.tipe = v_category.tipe
      and t.kategori = v_category.name
  ) into v_in_use;

  if v_in_use then
    if p_reassign_to is null or p_reassign_to = p_category_id then
      raise exception 'category_in_use' using errcode = 'P0001';
    end if;

    select *
      into v_target
      from public.categories as c
     where c.id = p_reassign_to
       and c.user_id = v_user_id
       and c.tipe = v_category.tipe;

    if not found then
      raise exception 'invalid_reassign_target' using errcode = 'P0001';
    end if;

    update public.transactions as t
       set kategori = v_target.name
     where t.user_id = v_user_id
       and t.tipe = v_category.tipe
       and t.kategori = v_category.name;

    get diagnostics v_moved = row_count;
  end if;

  delete from public.categories as c where c.id = v_category.id;

  return v_moved;
end;
$$;

revoke all on function public.create_category(text, text) from public, anon;
revoke all on function public.rename_category(uuid, text) from public, anon;
revoke all on function public.delete_category(uuid, uuid) from public, anon;
grant execute on function public.create_category(text, text) to authenticated;
grant execute on function public.rename_category(uuid, text) to authenticated;
grant execute on function public.delete_category(uuid, uuid) to authenticated;

-- Membuat profil otomatis saat pendaftaran akun baru.
-- Username wajib dikirim lewat options.data.username pada supabase.auth.signUp.
create or replace function public.handle_new_user_profile()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_username text;
begin
  v_username := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));

  if v_username = '' then
    raise exception 'username_required' using errcode = 'P0001';
  end if;

  insert into public.profiles (user_id, username)
  values (new.id, v_username);

  insert into public.categories (user_id, tipe, name, system_key, sort_order)
  values
    (new.id, 'pengeluaran', 'Makanan', 'makanan', 1),
    (new.id, 'pengeluaran', 'Transport', 'transport', 2),
    (new.id, 'pengeluaran', 'Belanja', 'belanja', 3),
    (new.id, 'pengeluaran', 'Tagihan', 'tagihan', 4),
    (new.id, 'pengeluaran', 'Lainnya', 'lainnya', 5),
    (new.id, 'pemasukan', 'Gaji', 'gaji', 1),
    (new.id, 'pemasukan', 'Lainnya', 'lainnya', 2);

  return new;
end;
$$;

revoke all on function public.handle_new_user_profile() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_user_profile();

-- Menjaga aturan perubahan username:
-- - username tidak dapat dihapus setelah diatur;
-- - perubahan berikutnya menunggu 7 hari sejak perubahan terakhir
--   (selaras dengan USERNAME_CHANGE_COOLDOWN_DAYS di lib/profile.ts);
-- - kolom waktu perubahan tidak dapat dimanipulasi langsung.
create or replace function public.profiles_before_update()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  v_username text;
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'user_id_immutable' using errcode = 'P0001';
  end if;

  v_username := lower(btrim(new.username));

  if v_username is distinct from old.username then
    if v_username is null or v_username = '' then
      raise exception 'username_required' using errcode = 'P0001';
    end if;

    if old.username is not null
       and old.username_changed_at is not null
       and old.username_changed_at > now() - interval '7 days' then
      raise exception 'username_cooldown' using errcode = 'P0001';
    end if;

    new.username := v_username;
    new.username_changed_at := now();
  else
    new.username := old.username;
    new.username_changed_at := old.username_changed_at;
  end if;

  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.profiles_before_update() from public, anon, authenticated;

drop trigger if exists profiles_before_update on public.profiles;
create trigger profiles_before_update
  before update on public.profiles
  for each row execute function public.profiles_before_update();

-- Cek ketersediaan username dari aplikasi (termasuk saat pendaftaran).
-- Hanya mengembalikan boolean, bukan data profil pengguna lain.
create or replace function public.is_username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    public.is_valid_username(v.username)
    and not exists (
      select 1 from public.profiles as p where p.username = v.username
    )
  from (
    select lower(btrim(coalesce(p_username, ''))) as username
  ) as v;
$$;

revoke all on function public.is_username_available(text) from public;
grant execute on function public.is_username_available(text) to anon, authenticated;

alter table public.transactions enable row level security;

drop policy if exists "Users can read their own transactions" on public.transactions;
create policy "Users can read their own transactions"
  on public.transactions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own transactions" on public.transactions;
create policy "Users can insert their own transactions"
  on public.transactions for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own transactions" on public.transactions;
create policy "Users can update their own transactions"
  on public.transactions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own transactions" on public.transactions;
create policy "Users can delete their own transactions"
  on public.transactions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Ringkasan dihitung di database agar tidak terpengaruh batas jumlah transaksi yang ditampilkan UI.
-- SECURITY INVOKER mempertahankan hak akses pemanggil dan kebijakan RLS.
create or replace function public.get_monthly_transaction_summary(p_month date)
returns table (
  total_pemasukan numeric,
  total_pengeluaran numeric,
  jumlah_transaksi bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    coalesce(sum(t.jumlah) filter (where t.tipe = 'pemasukan'), 0) as total_pemasukan,
    coalesce(sum(t.jumlah) filter (where t.tipe = 'pengeluaran'), 0) as total_pengeluaran,
    count(*) as jumlah_transaksi
  from public.transactions as t
  where t.user_id = (select auth.uid())
    and t.tanggal >= date_trunc('month', p_month)::date
    and t.tanggal < (date_trunc('month', p_month) + interval '1 month')::date;
$$;

revoke all on function public.get_monthly_transaction_summary(date) from public;
revoke all on function public.get_monthly_transaction_summary(date) from anon;
grant execute on function public.get_monthly_transaction_summary(date) to authenticated;

-- Saldo awal efektif untuk satu bulan:
-- - baris monthly_balances pada bulan tersebut dianggap override manual;
-- - jika tidak ada, hitung dari saldo awal tersimpan terakhir sebelum bulan itu
--   ditambah seluruh transaksi sejak bulan tersebut sampai akhir bulan sebelumnya
--   (saldo akhir bulan sebelumnya);
-- - jika belum ada saldo awal tersimpan, mulai dari 0 dan jumlahkan seluruh
--   transaksi sebelum bulan itu.
-- SECURITY INVOKER mempertahankan RLS milik pemanggil.
create or replace function public.get_effective_opening_balance(p_month date)
returns table (
  opening_balance numeric,
  is_manual boolean
)
language sql
stable
security invoker
set search_path = public
as $$
  with target as (
    select date_trunc('month', p_month)::date as month
  ),
  manual as (
    select b.opening_balance
    from public.monthly_balances as b
    join target as t on b.month = t.month
    where b.user_id = (select auth.uid())
  ),
  anchor as (
    select b.month, b.opening_balance
    from public.monthly_balances as b
    join target as t on b.month < t.month
    where b.user_id = (select auth.uid())
    order by b.month desc
    limit 1
  ),
  bounds as (
    select coalesce((select a.month from anchor as a), '-infinity'::date) as start_month
  ),
  net as (
    select coalesce(
      sum(case when tx.tipe = 'pemasukan' then tx.jumlah else -tx.jumlah end),
      0
    ) as amount
    from public.transactions as tx
    join target as t on true
    join bounds as bd on true
    where tx.user_id = (select auth.uid())
      and tx.tanggal < t.month
      and tx.tanggal >= bd.start_month
  )
  select
    case
      when exists (select 1 from manual) then (select m.opening_balance from manual as m)
      else coalesce((select a.opening_balance from anchor as a), 0)
        + (select n.amount from net as n)
    end as opening_balance,
    exists (select 1 from manual) as is_manual;
$$;

revoke all on function public.get_effective_opening_balance(date) from public;
revoke all on function public.get_effective_opening_balance(date) from anon;
grant execute on function public.get_effective_opening_balance(date) to authenticated;

-- Jangan menonaktifkan RLS dan jangan menaruh service_role key di frontend.

-- ============================================================================
-- Integrasi Telegram
-- Tabel di bawah hanya diakses oleh route server (service_role).
-- Tidak ada policy untuk anon/authenticated; akses langsung dari browser ditolak.
-- ============================================================================

create table if not exists public.telegram_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  telegram_chat_id text not null unique check (char_length(telegram_chat_id) between 1 and 32),
  telegram_username text check (telegram_username is null or char_length(telegram_username) <= 64),
  telegram_first_name text check (telegram_first_name is null or char_length(telegram_first_name) <= 255),
  linked_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.telegram_link_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  token_hash text not null unique check (char_length(token_hash) = 64),
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists telegram_link_requests_user_idx
  on public.telegram_link_requests (user_id, created_at desc);

create index if not exists telegram_link_requests_expires_idx
  on public.telegram_link_requests (expires_at);

create table if not exists public.telegram_pending_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  chat_id text not null check (char_length(chat_id) between 1 and 32),
  tanggal date not null,
  tipe text not null check (tipe in ('pemasukan', 'pengeluaran')),
  jumlah numeric(14,2) not null check (jumlah > 0),
  deskripsi text not null check (char_length(trim(deskripsi)) between 1 and 500),
  kategori text not null check (kategori in ('Makanan', 'Transport', 'Belanja', 'Tagihan', 'Gaji', 'Lainnya')),
  status text not null default 'pending' check (status in ('pending', 'saved', 'cancelled', 'expired')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  saved_transaction_id uuid references public.transactions(id) on delete set null
);

create index if not exists telegram_pending_user_status_idx
  on public.telegram_pending_transactions (user_id, status);

create index if not exists telegram_pending_expires_idx
  on public.telegram_pending_transactions (expires_at);

create table if not exists public.telegram_updates (
  update_id bigint primary key,
  chat_id text,
  kind text not null check (kind in ('message', 'callback_query')),
  status text not null default 'processing' check (status in ('processing', 'processed', 'ignored', 'failed')),
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create index if not exists telegram_updates_received_idx
  on public.telegram_updates (received_at);

-- Satu baris per pengguna per tanggal WITA. Baris ini mencegah pengingat
-- harian terkirim dua kali pada hari yang sama.
create table if not exists public.telegram_reminder_deliveries (
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_date date not null,
  message_kind text not null check (message_kind in ('nudge', 'thanks')),
  transaction_count integer not null default 0 check (transaction_count >= 0),
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  claimed_at timestamptz not null default now(),
  sent_at timestamptz,
  error_code text check (error_code is null or char_length(error_code) <= 100),
  primary key (user_id, reminder_date)
);

create index if not exists telegram_reminder_deliveries_date_idx
  on public.telegram_reminder_deliveries (reminder_date);

alter table public.telegram_links enable row level security;
alter table public.telegram_link_requests enable row level security;
alter table public.telegram_pending_transactions enable row level security;
alter table public.telegram_updates enable row level security;
alter table public.telegram_reminder_deliveries enable row level security;

revoke all on table public.telegram_links from public, anon, authenticated;
revoke all on table public.telegram_link_requests from public, anon, authenticated;
revoke all on table public.telegram_pending_transactions from public, anon, authenticated;
revoke all on table public.telegram_updates from public, anon, authenticated;
revoke all on table public.telegram_reminder_deliveries from public, anon, authenticated;

grant all on table public.telegram_links to service_role;
grant all on table public.telegram_link_requests to service_role;
grant all on table public.telegram_pending_transactions to service_role;
grant all on table public.telegram_updates to service_role;
grant all on table public.telegram_reminder_deliveries to service_role;

-- Mencatat update_id Telegram untuk mencegah pemrosesan ganda.
-- Update berstatus failed, atau processing yang macet lebih dari 5 menit,
-- boleh diproses ulang saat Telegram mengirim ulang update.
create or replace function public.telegram_receive_update(
  p_update_id bigint,
  p_chat_id text,
  p_kind text
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_claimed bigint;
begin
  delete from public.telegram_updates
  where received_at < now() - interval '30 days';

  insert into public.telegram_updates (update_id, chat_id, kind, status, received_at, processed_at)
  values (p_update_id, p_chat_id, p_kind, 'processing', now(), null)
  on conflict (update_id) do update
    set status = 'processing',
        chat_id = excluded.chat_id,
        kind = excluded.kind,
        received_at = now(),
        processed_at = null
    where telegram_updates.status = 'failed'
       or (
         telegram_updates.status = 'processing'
         and telegram_updates.received_at < now() - interval '5 minutes'
       )
  returning update_id into v_claimed;

  return v_claimed is not null;
end;
$$;

-- Menyelesaikan tautan sekali pakai dari /start <token>.
-- Mengembalikan linked_user_id pemilik tautan, atau kosong jika token tidak
-- valid, sudah dipakai, atau kedaluwarsa. Chat yang sudah tertaut ke akun lain
-- akan memicu unique violation dan seluruh transaksi di-rollback.
--
-- Nama kolom hasil sengaja linked_user_id agar tidak bentrok dengan kolom
-- user_id di dalam body PL/pgSQL (error 42702: column reference is ambiguous).
drop function if exists public.telegram_link_complete(text, text, text, text);
create function public.telegram_link_complete(
  p_token_hash text,
  p_chat_id text,
  p_username text,
  p_first_name text
)
returns table (linked_user_id uuid)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.telegram_link_requests%rowtype;
  v_user_id uuid;
  v_username text;
  v_first_name text;
begin
  select r.*
    into v_request
    from public.telegram_link_requests as r
   where r.token_hash = p_token_hash
   for update;

  if not found or v_request.used_at is not null or v_request.expires_at <= now() then
    return;
  end if;

  v_user_id := v_request.user_id;
  v_username := nullif(left(btrim(coalesce(p_username, '')), 64), '');
  v_first_name := nullif(left(btrim(coalesce(p_first_name, '')), 255), '');

  insert into public.telegram_links as l (
    user_id,
    telegram_chat_id,
    telegram_username,
    telegram_first_name,
    linked_at,
    updated_at
  )
  values (
    v_user_id,
    p_chat_id,
    v_username,
    v_first_name,
    now(),
    now()
  )
  on conflict (user_id) do update
    set telegram_chat_id = excluded.telegram_chat_id,
        telegram_username = excluded.telegram_username,
        telegram_first_name = excluded.telegram_first_name,
        linked_at = now(),
        updated_at = now();

  update public.telegram_link_requests as r
     set used_at = now()
   where r.id = v_request.id;

  delete from public.telegram_link_requests as r
   where r.user_id = v_user_id
     and r.id <> v_request.id
     and r.used_at is null;

  return query select v_user_id;
end;
$$;

-- Menyimpan transaksi dari draft Telegram yang masih pending.
-- Pengecekan chat_id dan tautan aktif mencegah tombol lama menyimpan transaksi
-- setelah akun diputus atau draft dimiliki chat lain.
create or replace function public.telegram_confirm_transaction(
  p_pending_id uuid,
  p_chat_id text
)
returns table (
  status text,
  transaction_id uuid,
  tipe text,
  jumlah numeric,
  deskripsi text,
  kategori text,
  tanggal date
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pending public.telegram_pending_transactions%rowtype;
  v_transaction_id uuid;
begin
  select *
    into v_pending
    from public.telegram_pending_transactions
   where id = p_pending_id
     and chat_id = p_chat_id
   for update;

  if not found then
    return query select 'not_found'::text, null::uuid, null::text, null::numeric, null::text, null::text, null::date;
    return;
  end if;

  if v_pending.status = 'saved' then
    return query select 'already_saved'::text, v_pending.saved_transaction_id, v_pending.tipe, v_pending.jumlah, v_pending.deskripsi, v_pending.kategori, v_pending.tanggal;
    return;
  end if;

  if v_pending.status = 'cancelled' then
    return query select 'cancelled'::text, v_pending.saved_transaction_id, v_pending.tipe, v_pending.jumlah, v_pending.deskripsi, v_pending.kategori, v_pending.tanggal;
    return;
  end if;

  if v_pending.status = 'expired' or v_pending.expires_at <= now() then
    update public.telegram_pending_transactions
       set status = 'expired',
           resolved_at = coalesce(resolved_at, now())
     where id = v_pending.id;

    return query select 'expired'::text, v_pending.saved_transaction_id, v_pending.tipe, v_pending.jumlah, v_pending.deskripsi, v_pending.kategori, v_pending.tanggal;
    return;
  end if;

  if not exists (
    select 1
      from public.telegram_links
     where user_id = v_pending.user_id
       and telegram_chat_id = p_chat_id
  ) then
    return query select 'not_linked'::text, null::uuid, v_pending.tipe, v_pending.jumlah, v_pending.deskripsi, v_pending.kategori, v_pending.tanggal;
    return;
  end if;

  insert into public.transactions (user_id, tanggal, tipe, jumlah, deskripsi, kategori)
  values (
    v_pending.user_id,
    v_pending.tanggal,
    v_pending.tipe,
    v_pending.jumlah,
    v_pending.deskripsi,
    v_pending.kategori
  )
  returning id into v_transaction_id;

  update public.telegram_pending_transactions
     set status = 'saved',
         resolved_at = now(),
         saved_transaction_id = v_transaction_id
   where id = v_pending.id;

  return query select 'saved'::text, v_transaction_id, v_pending.tipe, v_pending.jumlah, v_pending.deskripsi, v_pending.kategori, v_pending.tanggal;
end;
$$;

-- Membatalkan draft yang masih pending.
create or replace function public.telegram_cancel_transaction(
  p_pending_id uuid,
  p_chat_id text
)
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_pending public.telegram_pending_transactions%rowtype;
begin
  select *
    into v_pending
    from public.telegram_pending_transactions
   where id = p_pending_id
     and chat_id = p_chat_id
   for update;

  if not found then
    return 'not_found';
  end if;

  if v_pending.status = 'saved' then
    return 'already_saved';
  end if;

  if v_pending.status = 'cancelled' then
    return 'cancelled';
  end if;

  if v_pending.status = 'expired' or v_pending.expires_at <= now() then
    update public.telegram_pending_transactions
       set status = 'expired',
           resolved_at = coalesce(resolved_at, now())
     where id = v_pending.id;
    return 'expired';
  end if;

  update public.telegram_pending_transactions
     set status = 'cancelled',
         resolved_at = now()
   where id = v_pending.id;

  return 'cancelled';
end;
$$;

-- Mengklaim pengiriman pengingat harian untuk satu pengguna dan tanggal.
-- Klaim baru atau klaim ulang (hanya untuk status 'failed') mengembalikan true.
-- Baris 'sent' atau 'sending' tidak dapat diklaim lagi, sehingga retry tidak
-- mengirim pesan ganda.
create or replace function public.telegram_claim_reminder(
  p_user_id uuid,
  p_reminder_date date,
  p_message_kind text,
  p_transaction_count integer
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_affected integer;
begin
  if p_message_kind not in ('nudge', 'thanks') then
    raise exception 'invalid reminder message kind' using errcode = '22023';
  end if;

  if p_transaction_count is null or p_transaction_count < 0 then
    raise exception 'invalid reminder transaction count' using errcode = '22023';
  end if;

  insert into public.telegram_reminder_deliveries (
    user_id,
    reminder_date,
    message_kind,
    transaction_count,
    status,
    claimed_at
  ) values (
    p_user_id,
    p_reminder_date,
    p_message_kind,
    p_transaction_count,
    'sending',
    now()
  )
  on conflict (user_id, reminder_date) do update
    set message_kind = excluded.message_kind,
        transaction_count = excluded.transaction_count,
        status = 'sending',
        claimed_at = now(),
        sent_at = null,
        error_code = null
    where public.telegram_reminder_deliveries.status = 'failed';

  get diagnostics v_affected = row_count;
  return v_affected > 0;
end;
$$;

revoke all on function public.telegram_receive_update(bigint, text, text) from public, anon, authenticated;
revoke all on function public.telegram_link_complete(text, text, text, text) from public, anon, authenticated;
revoke all on function public.telegram_confirm_transaction(uuid, text) from public, anon, authenticated;
revoke all on function public.telegram_cancel_transaction(uuid, text) from public, anon, authenticated;
revoke all on function public.telegram_claim_reminder(uuid, date, text, integer) from public, anon, authenticated;

grant execute on function public.telegram_receive_update(bigint, text, text) to service_role;
grant execute on function public.telegram_link_complete(text, text, text, text) to service_role;
grant execute on function public.telegram_confirm_transaction(uuid, text) to service_role;
grant execute on function public.telegram_cancel_transaction(uuid, text) to service_role;
grant execute on function public.telegram_claim_reminder(uuid, date, text, integer) to service_role;
