-- Miranda Hogar: catálogo de productos + costos (solo admin) + vínculo con budget_items

-- ---------------------------------------------------------------------------
-- products
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  sku text,
  description text,
  unit text not null default 'unidad',
  sale_price numeric(12, 2) not null check (sale_price >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint products_sku_unique unique (sku),
  constraint products_name_not_blank check (char_length(trim(name)) > 0)
);

create index if not exists products_name_idx on public.products (name);
create index if not exists products_is_active_idx on public.products (is_active);

drop trigger if exists products_set_updated_at on public.products;
create trigger products_set_updated_at
before update on public.products
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- product_costs (precio de compra: fila aparte → RLS por tabla)
-- ---------------------------------------------------------------------------
create table if not exists public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  cost_price numeric(12, 2) not null check (cost_price >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists product_costs_set_updated_at on public.product_costs;
create trigger product_costs_set_updated_at
before update on public.product_costs
for each row
execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- budget_items.product_id (snapshot: description + unit_price se copian en la app)
-- ---------------------------------------------------------------------------
alter table public.budget_items
  add column if not exists product_id uuid references public.products (id) on delete set null;

create index if not exists budget_items_product_id_idx
  on public.budget_items (product_id);

-- ---------------------------------------------------------------------------
-- budget_item_costs (snapshot de costo al crear el ítem; solo admin)
-- ---------------------------------------------------------------------------
create table if not exists public.budget_item_costs (
  item_id uuid primary key references public.budget_items (id) on delete cascade,
  unit_cost numeric(12, 2) not null check (unit_cost >= 0),
  created_at timestamptz not null default timezone('utc', now())
);

create or replace function public.budget_items_snapshot_cost()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cost numeric(12, 2);
begin
  -- Solo en INSERT: no recalcular en updates de cantidad/descripción/precio.
  if new.product_id is null then
    return new;
  end if;

  select pc.cost_price
  into v_cost
  from public.product_costs pc
  where pc.product_id = new.product_id;

  if found then
    insert into public.budget_item_costs (item_id, unit_cost)
    values (new.id, v_cost)
    on conflict (item_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists budget_items_snapshot_cost on public.budget_items;
create trigger budget_items_snapshot_cost
after insert on public.budget_items
for each row
execute function public.budget_items_snapshot_cost();

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.budget_item_costs enable row level security;

-- products: autenticado activo lee activos; admin lee todos; solo admin escribe
drop policy if exists products_select on public.products;
create policy products_select
  on public.products
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.is_active = true
    )
    and (
      is_active = true
      or (select private.is_admin())
    )
  );

drop policy if exists products_insert_admin on public.products;
create policy products_insert_admin
  on public.products
  for insert
  to authenticated
  with check ((select private.is_admin()));

drop policy if exists products_update_admin on public.products;
create policy products_update_admin
  on public.products
  for update
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

drop policy if exists products_delete_admin on public.products;
create policy products_delete_admin
  on public.products
  for delete
  to authenticated
  using ((select private.is_admin()));

-- product_costs: SOLO admin (sin policies para vendedores)
drop policy if exists product_costs_admin_all on public.product_costs;
create policy product_costs_admin_all
  on public.product_costs
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- budget_item_costs: SOLO admin
drop policy if exists budget_item_costs_admin_all on public.budget_item_costs;
create policy budget_item_costs_admin_all
  on public.budget_item_costs
  for all
  to authenticated
  using ((select private.is_admin()))
  with check ((select private.is_admin()));

-- Grants (RLS sigue limitando)
grant select, insert, update, delete on table public.products to authenticated;
grant select, insert, update, delete on table public.product_costs to authenticated;
grant select, insert, update, delete on table public.budget_item_costs to authenticated;

-- ---------------------------------------------------------------------------
-- Productos de ejemplo (solo si la tabla quedó vacía)
-- ---------------------------------------------------------------------------
insert into public.products (name, sku, description, unit, sale_price, is_active)
select * from (
  values
    ('Placard 2 puertas', 'PLA-2P', 'Placard melamina 2 puertas', 'unidad', 450000.00::numeric, true),
    ('Mesa ratona', 'MES-RAT', 'Mesa ratona living', 'unidad', 120000.00::numeric, true),
    ('Silla comedor', 'SIL-COM', 'Silla tapizada comedor', 'unidad', 65000.00::numeric, true),
    ('Cortina blackout', 'COR-BLK', 'Cortina blackout por paño', 'unidad', 85000.00::numeric, true),
    ('Instalación estándar', 'INS-STD', 'Mano de obra instalación', 'servicio', 50000.00::numeric, true)
) as v(name, sku, description, unit, sale_price, is_active)
where not exists (select 1 from public.products limit 1);

insert into public.product_costs (product_id, cost_price)
select p.id, c.cost
from public.products p
join (
  values
    ('PLA-2P', 280000.00::numeric),
    ('MES-RAT', 70000.00::numeric),
    ('SIL-COM', 35000.00::numeric),
    ('COR-BLK', 45000.00::numeric),
    ('INS-STD', 20000.00::numeric)
) as c(sku, cost) on c.sku = p.sku
on conflict (product_id) do nothing;
