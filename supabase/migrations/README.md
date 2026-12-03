# Migraciones

Archivos SQL con timestamp. Este proyecto usa migraciones imperativas (sin `schema_paths` declarativos).

## Crear

```bash
npx supabase migration new nombre_descriptivo
```

Activá RLS en toda tabla nueva de `public`.

## Aplicar en local

```bash
npx supabase start
npx supabase db reset
```

## Aplicar en remoto

```bash
npx supabase link --project-ref <project-id>
npx supabase db push
```

O pegá el SQL en el SQL Editor del dashboard.

Migraciones actuales:

1. `20261202235318_initial_schema.sql` — esquema base
2. `20261203010000_products.sql` — productos, costos y vínculo con presupuestos
3. `20261203120000_budget_shares.sql` — registro de compartidos por WhatsApp (`budget_shares` + enum `share_channel`)
4. `20261203140000_budget_client_survey.sql` — zona, personas, terreno virgen / conexión / pozo ciego en `budgets`
5. `20261203150000_interview_and_appointment_kind.sql` — estado `entrevista`, `appointment_kind`, datos de ubicación en citas
6. `20261203180000_budget_quote_sheet.sql` — efluentes, vivienda/conexión, pozo independiente y costos adicionales

Si el remoto solo tiene el esquema base + products, aplicá de una `../APPLY_ALL_PENDING.sql` en el SQL Editor (incluye 3–6, idempotente).

No edites migraciones ya aplicadas: creá una nueva con timestamp posterior.

## Tipos

```bash
npm run db:types
```

Requiere stack local. Para remoto linkeado:

```bash
npx supabase gen types typescript --schema public --remote > src/types/database.ts
```

## Primer admin

Ver `../SEED_FIRST_ADMIN.md`.
