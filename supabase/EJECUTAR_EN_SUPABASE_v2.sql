-- ============================================================
-- Miranda Hogar — BOOTSTRAP v2 (2026-12-03)
-- SI VES ESTE ENCABEZADO, ES EL ARCHIVO CORRECTO.
-- Borrá todo lo que haya en el SQL Editor antes de pegar.
-- ============================================================

-- Miranda Hogar: esquema inicial (enums, tablas, RLS, RPC)

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('vendedor', 'administrador');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.budget_status as enum (
    'borrador',
    'pendiente',
    'aprobado',
    'rechazado',
    'cancelado'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.appointment_status as enum (
    'agendada',
    'completada',
    'cancelada'
  );
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- updated_at helper
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles (ANTES de helpers LANGUAGE sql: Postgres valida relaciones al CREATE)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  full_name text not null,
  role public.user_role not null default 'vendedor',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint profiles_username_format check (
    username = lower(username)
    and username !~ '\s'
    and char_length(username) between 3 and 40
    and username ~ '^[a-z0-9._-]+$'
  ),
  constraint profiles_username_unique unique (username)
);

create index if not exists profiles_role_idx on public.profiles (role);
create index if not exists profiles_is_active_idx on public.profiles (is_active);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER, schema privado)
-- ---------------------------------------------------------------------------
create or replace function private.is_admin()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (
    select 1
    from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'administrador'::public.user_role
      and p.is_active = true
  );
end;
$$;

create or replace function private.current_role()
returns public.user_role
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role public.user_role;
begin
  select p.role
  into v_role
  from public.profiles p
  where p.id = (select auth.uid())
  limit 1;
  return v_role;
end;
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_admin();
$$;

create or replace function public.current_role()
returns public.user_role
language sql
stable
security definer
set search_path = ''
as $$
  select private.current_role();
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.current_role() from public;
grant execute on function private.is_admin() to authenticated;
grant execute on function private.current_role() to authenticated;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.current_role() to authenticated;

create or replace function public.profiles_guard_sensitive_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_admin() then
    return new;
  end if;

  if new.id is distinct from old.id then
    raise exception 'No podés cambiar el id del perfil.';
  end if;

  if new.role is distinct from old.role then
    raise exception 'No podés cambiar tu rol.';
  end if;

  if new.is_active is distinct from old.is_active then
    raise exception 'No podés activar o desactivar tu cuenta.';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_sensitive_fields on public.profiles;
create trigger profiles_guard_sensitive_fields
before update on public.profiles
for each row
execute function public.profiles_guard_sensitive_fields();

-- ---------------------------------------------------------------------------
-- budgets
-- ---------------------------------------------------------------------------
create sequence if not exists public.budgets_number_seq;

create table if not exists public.budgets (
  id uuid primary key default gen_random_uuid(),
  number bigint not null default nextval('public.budgets_number_seq'),
  seller_id uuid not null references public.profiles (id),
  client_name text not null,
  client_phone text,
  client_email text,
  client_address text,
  title text not null,
  description text,
  status public.budget_status not null default 'pendiente',
  discount numeric(12, 2) not null default 0 check (discount >= 0),
  total numeric(14, 2) not null default 0 check (total >= 0),
  notes text,
  valid_until date,
  approved_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint budgets_number_unique unique (number)
);

alter sequence public.budgets_number_seq owned by public.budgets.number;

create index if not exists budgets_seller_status_created_idx
  on public.budgets (seller_id, status, created_at desc);

create index if not exists budgets_created_at_idx
  on public.budgets (created_at desc);

drop trigger if exists budgets_set_updated_at on public.budgets;
create trigger budgets_set_updated_at
before update on public.budgets
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- budget_items
-- ---------------------------------------------------------------------------
create table if not exists public.budget_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets (id) on delete cascade,
  description text not null,
  quantity numeric(12, 2) not null check (quantity > 0),
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  subtotal numeric(14, 2) generated always as (round(quantity * unit_price, 2)) stored,
  position int not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists budget_items_budget_id_idx
  on public.budget_items (budget_id, position);

drop trigger if exists budget_items_set_updated_at on public.budget_items;
create trigger budget_items_set_updated_at
before update on public.budget_items
for each row
execute function public.set_updated_at();

create or replace function public.recalculate_budget_total(p_budget_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items numeric(14, 2);
  v_discount numeric(12, 2);
begin
  select coalesce(sum(bi.subtotal), 0)
  into v_items
  from public.budget_items bi
  where bi.budget_id = p_budget_id;

  select b.discount
  into v_discount
  from public.budgets b
  where b.id = p_budget_id
  for update;

  if not found then
    return;
  end if;

  update public.budgets
  set total = greatest(v_items - coalesce(v_discount, 0), 0)
  where id = p_budget_id;
end;
$$;

create or replace function public.budget_items_recalculate_total()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recalculate_budget_total(
    coalesce(new.budget_id, old.budget_id)
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists budget_items_recalc_total on public.budget_items;
create trigger budget_items_recalc_total
after insert or update or delete on public.budget_items
for each row
execute function public.budget_items_recalculate_total();

create or replace function public.budgets_recalculate_on_discount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.discount is distinct from old.discount then
    perform public.recalculate_budget_total(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists budgets_recalc_on_discount on public.budgets;
create trigger budgets_recalc_on_discount
after update of discount on public.budgets
for each row
execute function public.budgets_recalculate_on_discount();

-- ---------------------------------------------------------------------------
-- appointments
-- ---------------------------------------------------------------------------
create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null unique references public.budgets (id) on delete restrict,
  seller_id uuid not null references public.profiles (id),
  title text not null,
  client_name text not null,
  address text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.appointment_status not null default 'agendada',
  notes text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint appointments_time_range check (ends_at > starts_at)
);

create index if not exists appointments_seller_starts_idx
  on public.appointments (seller_id, starts_at);

create index if not exists appointments_starts_at_idx
  on public.appointments (starts_at);

drop trigger if exists appointments_set_updated_at on public.appointments;
create trigger appointments_set_updated_at
before update on public.appointments
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- approve_budget RPC (única vía de aprobación)
-- ---------------------------------------------------------------------------
create or replace function public.approve_budget(
  p_budget_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_notes text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_budget public.budgets%rowtype;
  v_appointment public.appointments%rowtype;
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Debés iniciar sesión para aprobar un presupuesto.';
  end if;

  if p_ends_at <= p_starts_at then
    raise exception 'La hora de fin debe ser posterior al inicio.';
  end if;

  select *
  into v_budget
  from public.budgets b
  where b.id = p_budget_id
  for update;

  if not found then
    raise exception 'Presupuesto no encontrado.';
  end if;

  if v_budget.seller_id is distinct from v_uid
     and not private.is_admin() then
    raise exception 'No tenés permiso para aprobar este presupuesto.';
  end if;

  if v_budget.status = 'aprobado'::public.budget_status then
    raise exception 'El presupuesto ya está aprobado.';
  end if;

  if v_budget.status in (
    'cancelado'::public.budget_status,
    'rechazado'::public.budget_status
  ) then
    raise exception 'No se puede aprobar un presupuesto %.', v_budget.status;
  end if;

  if exists (
    select 1 from public.appointments a where a.budget_id = p_budget_id
  ) then
    raise exception 'Este presupuesto ya tiene una cita asociada.';
  end if;

  update public.budgets
  set
    status = 'aprobado'::public.budget_status,
    approved_at = timezone('utc', now())
  where id = p_budget_id
  returning * into v_budget;

  insert into public.appointments (
    budget_id,
    seller_id,
    title,
    client_name,
    address,
    starts_at,
    ends_at,
    status,
    notes
  )
  values (
    v_budget.id,
    v_budget.seller_id,
    coalesce(nullif(trim(v_budget.title), ''), 'Visita / instalación'),
    v_budget.client_name,
    v_budget.client_address,
    p_starts_at,
    p_ends_at,
    'agendada'::public.appointment_status,
    p_notes
  )
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.approve_budget(uuid, timestamptz, timestamptz, text) from public;
grant execute on function public.approve_budget(uuid, timestamptz, timestamptz, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Métricas (SECURITY INVOKER → respeta RLS)
-- ---------------------------------------------------------------------------
create or replace function public.budget_metrics(
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_seller_id uuid default null
)
returns table (
  seller_id uuid,
  seller_name text,
  total_count bigint,
  borrador_count bigint,
  pendiente_count bigint,
  aprobado_count bigint,
  rechazado_count bigint,
  cancelado_count bigint,
  conversion_rate numeric,
  total_amount numeric,
  aprobado_amount numeric,
  citas_agendadas bigint
)
language plpgsql
stable
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_seller uuid;
begin
  if v_uid is null then
    raise exception 'Debés iniciar sesión.';
  end if;

  if private.is_admin() then
    v_seller := p_seller_id;
  else
    v_seller := v_uid;
  end if;

  return query
  with scoped_budgets as (
    select b.*
    from public.budgets b
    where (v_seller is null or b.seller_id = v_seller)
      and (p_from is null or b.created_at >= p_from)
      and (p_to is null or b.created_at < p_to)
  ),
  scoped_appts as (
    select a.*
    from public.appointments a
    where (v_seller is null or a.seller_id = v_seller)
      and a.status = 'agendada'::public.appointment_status
      and (p_from is null or a.starts_at >= p_from)
      and (p_to is null or a.starts_at < p_to)
  ),
  sellers as (
    select distinct sb.seller_id as id
    from scoped_budgets sb
    union
    select distinct sa.seller_id
    from scoped_appts sa
  )
  select
    p.id as seller_id,
    p.full_name as seller_name,
    count(sb.id)::bigint as total_count,
    count(*) filter (where sb.status = 'borrador')::bigint as borrador_count,
    count(*) filter (where sb.status = 'pendiente')::bigint as pendiente_count,
    count(*) filter (where sb.status = 'aprobado')::bigint as aprobado_count,
    count(*) filter (where sb.status = 'rechazado')::bigint as rechazado_count,
    count(*) filter (where sb.status = 'cancelado')::bigint as cancelado_count,
    case
      when count(sb.id) = 0 then 0
      else round(
        (
          count(*) filter (where sb.status = 'aprobado')::numeric
          / count(sb.id)::numeric
        ) * 100,
        2
      )
    end as conversion_rate,
    coalesce(sum(sb.total), 0) as total_amount,
    coalesce(
      sum(sb.total) filter (where sb.status = 'aprobado'),
      0
    ) as aprobado_amount,
    (
      select count(*)::bigint
      from scoped_appts sa
      where sa.seller_id = p.id
    ) as citas_agendadas
  from sellers s
  join public.profiles p on p.id = s.id
  left join scoped_budgets sb on sb.seller_id = p.id
  group by p.id, p.full_name
  order by p.full_name;
end;
$$;

revoke all on function public.budget_metrics(timestamptz, timestamptz, uuid) from public;
grant execute on function public.budget_metrics(timestamptz, timestamptz, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.budgets enable row level security;
alter table public.budget_items enable row level security;
alter table public.appointments enable row level security;

-- profiles
drop policy if exists profiles_select_own_or_admin on public.profiles;
create policy profiles_select_own_or_admin
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists profiles_update_own_or_admin on public.profiles;
create policy profiles_update_own_or_admin
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or (select private.is_admin())
  )
  with check (
    id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists profiles_admin_insert on public.profiles;
create policy profiles_admin_insert
  on public.profiles
  for insert
  to authenticated
  with check ((select private.is_admin()));

-- budgets
drop policy if exists budgets_select on public.budgets;
create policy budgets_select
  on public.budgets
  for select
  to authenticated
  using (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists budgets_insert on public.budgets;
create policy budgets_insert
  on public.budgets
  for insert
  to authenticated
  with check (
    seller_id = (select auth.uid())
    or (
      (select private.is_admin())
      and seller_id is not null
    )
  );

drop policy if exists budgets_update on public.budgets;
create policy budgets_update
  on public.budgets
  for update
  to authenticated
  using (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  )
  with check (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists budgets_delete on public.budgets;
create policy budgets_delete
  on public.budgets
  for delete
  to authenticated
  using (
    (
      seller_id = (select auth.uid())
      and status in (
        'borrador'::public.budget_status,
        'pendiente'::public.budget_status
      )
    )
    or (select private.is_admin())
  );

-- budget_items via parent budget ownership
drop policy if exists budget_items_select on public.budget_items;
create policy budget_items_select
  on public.budget_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and (
          b.seller_id = (select auth.uid())
          or (select private.is_admin())
        )
    )
  );

drop policy if exists budget_items_insert on public.budget_items;
create policy budget_items_insert
  on public.budget_items
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and (
          b.seller_id = (select auth.uid())
          or (select private.is_admin())
        )
        and b.status <> 'aprobado'::public.budget_status
    )
  );

drop policy if exists budget_items_update on public.budget_items;
create policy budget_items_update
  on public.budget_items
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and (
          b.seller_id = (select auth.uid())
          or (select private.is_admin())
        )
        and b.status <> 'aprobado'::public.budget_status
    )
  )
  with check (
    exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and (
          b.seller_id = (select auth.uid())
          or (select private.is_admin())
        )
        and b.status <> 'aprobado'::public.budget_status
    )
  );

drop policy if exists budget_items_delete on public.budget_items;
create policy budget_items_delete
  on public.budget_items
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and (
          b.seller_id = (select auth.uid())
          or (select private.is_admin())
        )
        and b.status <> 'aprobado'::public.budget_status
    )
  );

-- appointments
drop policy if exists appointments_select on public.appointments;
create policy appointments_select
  on public.appointments
  for select
  to authenticated
  using (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  );

drop policy if exists appointments_insert on public.appointments;
create policy appointments_insert
  on public.appointments
  for insert
  to authenticated
  with check (
    (
      seller_id = (select auth.uid())
      or (select private.is_admin())
    )
    and exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and b.seller_id = seller_id
    )
  );

drop policy if exists appointments_update on public.appointments;
create policy appointments_update
  on public.appointments
  for update
  to authenticated
  using (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  )
  with check (
    seller_id = (select auth.uid())
    or (select private.is_admin())
  );

create or replace function public.prevent_seller_id_reassign()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if private.is_admin() then
    return new;
  end if;

  if new.seller_id is distinct from old.seller_id then
    raise exception 'No podés reasignar el vendedor.';
  end if;

  return new;
end;
$$;

drop trigger if exists budgets_prevent_seller_reassign on public.budgets;
create trigger budgets_prevent_seller_reassign
before update on public.budgets
for each row
execute function public.prevent_seller_id_reassign();

drop trigger if exists appointments_prevent_seller_reassign on public.appointments;
create trigger appointments_prevent_seller_reassign
before update on public.appointments
for each row
execute function public.prevent_seller_id_reassign();

drop policy if exists appointments_delete on public.appointments;
create policy appointments_delete
  on public.appointments
  for delete
  to authenticated
  using ((select private.is_admin()));

-- Grants for Data API roles
grant usage on schema public to authenticated;
grant usage on schema private to authenticated;

grant select, update on table public.profiles to authenticated;
grant insert on table public.profiles to authenticated;

grant select, insert, update, delete on table public.budgets to authenticated;
grant select, insert, update, delete on table public.budget_items to authenticated;
grant select, insert, update, delete on table public.appointments to authenticated;

grant usage, select on sequence public.budgets_number_seq to authenticated;

-- ---------------------------------------------------------------------------
-- Primer administrador
-- ---------------------------------------------------------------------------
-- Primer administrador (usuario Auth ya creado)
-- Ejecutá ESTO después de aplicar la migración initial_schema.
--
-- Login en la app:
--   Usuario:    administrador
--   Contraseña: (la que configuraste al crear el usuario Auth)
--
-- Email sintético interno: administrador@mirandahogar.app
-- (el formulario de /login NO usa @mirandahogar.com)

insert into public.profiles (id, username, full_name, role, is_active)
values (
  '75e46080-6001-42c2-9b8e-b9e0a5d5490a',
  'administrador',
  'Administrador',
  'administrador',
  true
)
on conflict (id) do update
set
  username = excluded.username,
  full_name = excluded.full_name,
  role = 'administrador',
  is_active = true;
