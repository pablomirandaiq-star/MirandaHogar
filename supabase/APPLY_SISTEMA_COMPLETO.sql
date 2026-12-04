-- =============================================================================
-- Miranda Hogar — SQL ÚNICO para dejar el sistema listo
-- =============================================================================
-- Proyecto: https://supabase.com/dashboard/project/mwemsaforlkpgtlkjmbw
-- Pegá TODO este archivo en SQL Editor → Run (una sola vez; es idempotente).
--
-- Incluye:
--   1) budget_shares + RLS (compartir por WhatsApp)
--   2) Relevamiento en budgets (zona, personas, terreno, pozo)
--   3) Entrevista / tipo de cita + funciones approve_budget y schedule_interview
--   4) Planilla de cotización (efluentes, vivienda, adicionales, total)
--
-- Ya asumido en tu DB (no hace falta re-aplicar):
--   - esquema base (profiles, budgets, appointments, RLS inicial)
--   - products / product_costs / budget_item_costs
--
-- Después (solo si todavía no tenés admin):
--   ver supabase/SEED_FIRST_ADMIN.md y seed-first-admin.sql
-- =============================================================================


-- ========== 1) budget_shares ==========
-- Registro de compartidos de presupuesto (WhatsApp / WhatsApp Business / otro)

do $$ begin
  create type public.share_channel as enum (
    'whatsapp',
    'whatsapp_business',
    'otro'
  );
exception when duplicate_object then null;
end $$;

create table if not exists public.budget_shares (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references public.budgets (id) on delete cascade,
  shared_by uuid not null references public.profiles (id),
  channel public.share_channel not null,
  phone text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists budget_shares_budget_id_idx
  on public.budget_shares (budget_id, created_at desc);

create index if not exists budget_shares_shared_by_idx
  on public.budget_shares (shared_by, created_at desc);

alter table public.budget_shares enable row level security;

-- Vendedor: ve e inserta solo los de sus presupuestos; admin ve/inserta todo
drop policy if exists budget_shares_select on public.budget_shares;
create policy budget_shares_select
  on public.budget_shares
  for select
  to authenticated
  using (
    (select private.is_admin())
    or exists (
      select 1
      from public.budgets b
      where b.id = budget_id
        and b.seller_id = (select auth.uid())
    )
  );

drop policy if exists budget_shares_insert on public.budget_shares;
create policy budget_shares_insert
  on public.budget_shares
  for insert
  to authenticated
  with check (
    shared_by = (select auth.uid())
    and (
      (select private.is_admin())
      or exists (
        select 1
        from public.budgets b
        where b.id = budget_id
          and b.seller_id = (select auth.uid())
      )
    )
  );

grant select, insert on table public.budget_shares to authenticated;

-- ========== 2) budget_client_survey ==========
-- Relevamiento del cliente / terreno en presupuestos

alter table public.budgets
  add column if not exists client_zone text,
  add column if not exists people_count integer,
  add column if not exists is_virgin_land boolean,
  add column if not exists virgin_land_connection text,
  add column if not exists has_cesspool boolean;

alter table public.budgets
  drop constraint if exists budgets_people_count_positive;
alter table public.budgets
  add constraint budgets_people_count_positive
  check (people_count is null or people_count > 0);

alter table public.budgets
  drop constraint if exists budgets_virgin_land_connection_values;
alter table public.budgets
  add constraint budgets_virgin_land_connection_values
  check (
    virgin_land_connection is null
    or virgin_land_connection in ('con_conexion', 'sin_conexion')
  );

-- Solo tiene valor si is_virgin_land = true; si es false/null debe ser NULL
alter table public.budgets
  drop constraint if exists budgets_virgin_land_connection_consistency;
alter table public.budgets
  add constraint budgets_virgin_land_connection_consistency
  check (
    (
      is_virgin_land = true
      and virgin_land_connection in ('con_conexion', 'sin_conexion')
    )
    or (
      is_virgin_land is distinct from true
      and virgin_land_connection is null
    )
  );

-- Pozo ciego solo si is_virgin_land = false; si es virgen/null debe ser NULL
alter table public.budgets
  drop constraint if exists budgets_has_cesspool_consistency;
alter table public.budgets
  add constraint budgets_has_cesspool_consistency
  check (
    (
      is_virgin_land = false
      and has_cesspool is not null
    )
    or (
      is_virgin_land is distinct from false
      and has_cesspool is null
    )
  );

create index if not exists budgets_client_zone_idx
  on public.budgets (client_zone);

-- ========== 3) interview_and_appointment_kind ==========
-- Estado "entrevista", tipo de cita (entrevista / instalación) y datos de ubicación en la agenda

-- budget_status: entrevista
alter type public.budget_status add value if not exists 'entrevista';

do $$ begin
  create type public.appointment_kind as enum ('entrevista', 'instalacion');
exception when duplicate_object then null;
end $$;

-- Datos de ubicación también en el presupuesto (para precargar al agendar)
alter table public.budgets
  add column if not exists client_cross_streets text,
  add column if not exists client_maps_url text;

-- Citas: tipo + datos del cliente al agendar
alter table public.appointments
  add column if not exists kind public.appointment_kind,
  add column if not exists client_phone text,
  add column if not exists cross_streets text,
  add column if not exists maps_url text;

-- Filas existentes = instalación
update public.appointments
set kind = 'instalacion'::public.appointment_kind
where kind is null;

alter table public.appointments
  alter column kind set default 'instalacion'::public.appointment_kind,
  alter column kind set not null;

-- Permitir entrevista + instalación por presupuesto
alter table public.appointments
  drop constraint if exists appointments_budget_id_key;

do $$
declare
  c_name text;
begin
  select con.conname into c_name
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public'
    and rel.relname = 'appointments'
    and con.contype = 'u'
    and pg_get_constraintdef(con.oid) ilike '%budget_id%'
    and pg_get_constraintdef(con.oid) not ilike '%kind%';
  if c_name is not null then
    execute format('alter table public.appointments drop constraint %I', c_name);
  end if;
end $$;

alter table public.appointments
  drop constraint if exists appointments_budget_kind_unique;
alter table public.appointments
  add constraint appointments_budget_kind_unique unique (budget_id, kind);

create index if not exists appointments_kind_starts_idx
  on public.appointments (kind, starts_at);

-- ---------------------------------------------------------------------------
-- approve_budget → instalación (puede coexistir con una entrevista previa)
-- ---------------------------------------------------------------------------
drop function if exists public.approve_budget(uuid, timestamptz, timestamptz, text);
drop function if exists public.approve_budget(
  uuid, timestamptz, timestamptz, text, text, text, text, text, text
);

create or replace function public.approve_budget(
  p_budget_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_notes text default null,
  p_client_name text default null,
  p_client_phone text default null,
  p_address text default null,
  p_cross_streets text default null,
  p_maps_url text default null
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
  v_client_name text;
  v_client_phone text;
  v_address text;
  v_cross_streets text;
  v_maps_url text;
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
    select 1
    from public.appointments a
    where a.budget_id = p_budget_id
      and a.kind = 'instalacion'::public.appointment_kind
  ) then
    raise exception 'Este presupuesto ya tiene una instalación agendada.';
  end if;

  v_client_name := coalesce(nullif(trim(p_client_name), ''), v_budget.client_name);
  v_client_phone := coalesce(nullif(trim(p_client_phone), ''), v_budget.client_phone);
  v_address := coalesce(nullif(trim(p_address), ''), v_budget.client_address);
  v_cross_streets := coalesce(nullif(trim(p_cross_streets), ''), v_budget.client_cross_streets);
  v_maps_url := coalesce(nullif(trim(p_maps_url), ''), v_budget.client_maps_url);

  if v_client_name is null or length(trim(v_client_name)) = 0 then
    raise exception 'Ingresá el nombre del cliente.';
  end if;
  if v_client_phone is null or length(trim(v_client_phone)) = 0 then
    raise exception 'Ingresá el teléfono del cliente.';
  end if;
  if v_address is null or length(trim(v_address)) = 0 then
    raise exception 'Ingresá la dirección.';
  end if;

  update public.budgets
  set
    status = 'aprobado'::public.budget_status,
    approved_at = timezone('utc', now()),
    client_name = v_client_name,
    client_phone = v_client_phone,
    client_address = v_address,
    client_cross_streets = v_cross_streets,
    client_maps_url = v_maps_url
  where id = p_budget_id
  returning * into v_budget;

  insert into public.appointments (
    budget_id,
    seller_id,
    kind,
    title,
    client_name,
    client_phone,
    address,
    cross_streets,
    maps_url,
    starts_at,
    ends_at,
    status,
    notes
  )
  values (
    v_budget.id,
    v_budget.seller_id,
    'instalacion'::public.appointment_kind,
    coalesce(nullif(trim(v_budget.title), ''), 'Instalación'),
    v_client_name,
    v_client_phone,
    v_address,
    v_cross_streets,
    v_maps_url,
    p_starts_at,
    p_ends_at,
    'agendada'::public.appointment_status,
    p_notes
  )
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.approve_budget(
  uuid, timestamptz, timestamptz, text, text, text, text, text, text
) from public;
grant execute on function public.approve_budget(
  uuid, timestamptz, timestamptz, text, text, text, text, text, text
) to authenticated;

-- ---------------------------------------------------------------------------
-- schedule_interview → estado entrevista + cita tipo entrevista
-- ---------------------------------------------------------------------------
create or replace function public.schedule_interview(
  p_budget_id uuid,
  p_starts_at timestamptz,
  p_ends_at timestamptz,
  p_notes text default null,
  p_client_name text default null,
  p_client_phone text default null,
  p_address text default null,
  p_cross_streets text default null,
  p_maps_url text default null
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
  v_client_name text;
  v_client_phone text;
  v_address text;
  v_cross_streets text;
  v_maps_url text;
begin
  if v_uid is null then
    raise exception 'Debés iniciar sesión para agendar una entrevista.';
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
    raise exception 'No tenés permiso para agendar este presupuesto.';
  end if;

  if v_budget.status = 'aprobado'::public.budget_status then
    raise exception 'El presupuesto ya está aprobado.';
  end if;

  if v_budget.status in (
    'cancelado'::public.budget_status,
    'rechazado'::public.budget_status
  ) then
    raise exception 'No se puede agendar una entrevista en un presupuesto %.', v_budget.status;
  end if;

  if exists (
    select 1
    from public.appointments a
    where a.budget_id = p_budget_id
      and a.kind = 'entrevista'::public.appointment_kind
  ) then
    raise exception 'Este presupuesto ya tiene una entrevista agendada.';
  end if;

  v_client_name := coalesce(nullif(trim(p_client_name), ''), v_budget.client_name);
  v_client_phone := coalesce(nullif(trim(p_client_phone), ''), v_budget.client_phone);
  v_address := coalesce(nullif(trim(p_address), ''), v_budget.client_address);
  v_cross_streets := coalesce(nullif(trim(p_cross_streets), ''), v_budget.client_cross_streets);
  v_maps_url := coalesce(nullif(trim(p_maps_url), ''), v_budget.client_maps_url);

  if v_client_name is null or length(trim(v_client_name)) = 0 then
    raise exception 'Ingresá el nombre del cliente.';
  end if;
  if v_client_phone is null or length(trim(v_client_phone)) = 0 then
    raise exception 'Ingresá el teléfono del cliente.';
  end if;
  if v_address is null or length(trim(v_address)) = 0 then
    raise exception 'Ingresá la dirección.';
  end if;

  update public.budgets
  set
    status = 'entrevista'::public.budget_status,
    client_name = v_client_name,
    client_phone = v_client_phone,
    client_address = v_address,
    client_cross_streets = v_cross_streets,
    client_maps_url = v_maps_url
  where id = p_budget_id
  returning * into v_budget;

  insert into public.appointments (
    budget_id,
    seller_id,
    kind,
    title,
    client_name,
    client_phone,
    address,
    cross_streets,
    maps_url,
    starts_at,
    ends_at,
    status,
    notes
  )
  values (
    v_budget.id,
    v_budget.seller_id,
    'entrevista'::public.appointment_kind,
    'Entrevista',
    v_client_name,
    v_client_phone,
    v_address,
    v_cross_streets,
    v_maps_url,
    p_starts_at,
    p_ends_at,
    'agendada'::public.appointment_status,
    p_notes
  )
  returning * into v_appointment;

  return v_appointment;
end;
$$;

revoke all on function public.schedule_interview(
  uuid, timestamptz, timestamptz, text, text, text, text, text, text
) from public;
grant execute on function public.schedule_interview(
  uuid, timestamptz, timestamptz, text, text, text, text, text, text
) to authenticated;

-- ========== 4) budget_quote_sheet ==========
-- Planilla de presupuesto: alcance de efluentes, vivienda, pozo independiente y adicionales.

alter table public.budgets
  add column if not exists effluent_scope text,
  add column if not exists has_housing boolean,
  add column if not exists housing_connection text,
  add column if not exists additional_cost numeric(12, 2) not null default 0,
  add column if not exists additional_cost_notes text;

alter table public.budgets
  drop constraint if exists budgets_additional_cost_nonnegative;
alter table public.budgets
  add constraint budgets_additional_cost_nonnegative
  check (additional_cost >= 0);

alter table public.budgets
  drop constraint if exists budgets_effluent_scope_values;
alter table public.budgets
  add constraint budgets_effluent_scope_values
  check (
    effluent_scope is null
    or effluent_scope in ('solo_inodoros', 'todos_los_efluentes')
  );

alter table public.budgets
  drop constraint if exists budgets_housing_connection_values;
alter table public.budgets
  add constraint budgets_housing_connection_values
  check (
    housing_connection is null
    or housing_connection in ('con_conexion', 'sin_conexion')
  );

-- Conexión solo si tiene vivienda. Filas viejas (has_housing null) quedan en null.
alter table public.budgets
  drop constraint if exists budgets_housing_connection_consistency;
alter table public.budgets
  add constraint budgets_housing_connection_consistency
  check (
    (
      has_housing = true
      and housing_connection in ('con_conexion', 'sin_conexion')
    )
    or (
      has_housing is distinct from true
      and housing_connection is null
    )
  );

-- Terreno virgen, conexión y pozo ciego ahora son preguntas independientes.
alter table public.budgets
  drop constraint if exists budgets_virgin_land_connection_consistency;
alter table public.budgets
  drop constraint if exists budgets_has_cesspool_consistency;

create or replace function public.recalculate_budget_total(p_budget_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_items numeric(14, 2);
  v_discount numeric(12, 2);
  v_additional numeric(12, 2);
begin
  select coalesce(sum(bi.subtotal), 0)
  into v_items
  from public.budget_items bi
  where bi.budget_id = p_budget_id;

  select b.discount, b.additional_cost
  into v_discount, v_additional
  from public.budgets b
  where b.id = p_budget_id
  for update;

  if not found then
    return;
  end if;

  update public.budgets
  set total = greatest(
    v_items - coalesce(v_discount, 0) + coalesce(v_additional, 0),
    0
  )
  where id = p_budget_id;
end;
$$;

create or replace function public.budgets_recalculate_on_discount()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.discount is distinct from old.discount
    or new.additional_cost is distinct from old.additional_cost
  ) then
    perform public.recalculate_budget_total(new.id);
  end if;
  return new;
end;
$$;

drop trigger if exists budgets_recalc_on_discount on public.budgets;
create trigger budgets_recalc_on_discount
after update of discount, additional_cost on public.budgets
for each row
execute function public.budgets_recalculate_on_discount();

-- ========== verification helper ==========
-- Opcional: verificar objetos clave
do $$
begin
  if to_regclass('public.budget_shares') is null then
    raise exception 'Falta public.budget_shares';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'budgets' and column_name = 'effluent_scope'
  ) then
    raise exception 'Falta budgets.effluent_scope';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'appointments' and column_name = 'kind'
  ) then
    raise exception 'Falta appointments.kind';
  end if;
  if to_regprocedure('public.schedule_interview(uuid,timestamptz,timestamptz,text,text,text,text,text,text)') is null then
    raise exception 'Falta public.schedule_interview';
  end if;
  raise notice 'OK: tablas, columnas y funciones pendientes aplicadas.';
end $$;
