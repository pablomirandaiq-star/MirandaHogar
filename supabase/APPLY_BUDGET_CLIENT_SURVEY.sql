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
