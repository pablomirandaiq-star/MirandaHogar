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
