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
