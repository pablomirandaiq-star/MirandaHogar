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
