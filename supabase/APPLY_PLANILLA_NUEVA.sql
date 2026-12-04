-- Planilla nueva de presupuesto (relevamiento + efluentes/vivienda/adicionales).
-- Pegar completo en: https://supabase.com/dashboard/project/mwemsaforlkpgtlkjmbw/sql/new
-- Idempotente: se puede re-ejecutar.

-- 1) Columnas del relevamiento
alter table public.budgets
  add column if not exists client_zone text,
  add column if not exists people_count integer,
  add column if not exists is_virgin_land boolean,
  add column if not exists virgin_land_connection text,
  add column if not exists has_cesspool boolean;

-- 2) Columnas de la planilla de cotización
alter table public.budgets
  add column if not exists effluent_scope text,
  add column if not exists has_housing boolean,
  add column if not exists housing_connection text,
  add column if not exists additional_cost numeric(12, 2) not null default 0,
  add column if not exists additional_cost_notes text;

create index if not exists budgets_client_zone_idx
  on public.budgets (client_zone);

-- 3) Constraints finales (sin las reglas viejas terreno↔pozo)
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

-- Preguntas independientes en la planilla nueva
alter table public.budgets
  drop constraint if exists budgets_virgin_land_connection_consistency;
alter table public.budgets
  drop constraint if exists budgets_has_cesspool_consistency;

-- 4) Total = ítems − descuento + adicionales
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
