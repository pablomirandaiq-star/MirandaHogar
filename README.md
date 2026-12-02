# Miranda Hogar

App web interna para gestionar **presupuestos** y **agenda de ventas**.  
Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS + Supabase (Auth + Postgres) + Vercel.

Interfaz en **español (es-AR)**, moneda **ARS**, zona horaria **America/Argentina/Buenos_Aires**.

## Arquitectura

- `src/app/(app)`: rutas autenticadas (dashboard, presupuestos, calendario, admin).
- `src/app/login`: ingreso con usuario y contraseña.
- `src/proxy.ts`: refresca la sesión de Supabase y protege rutas.
- `src/lib/supabase`: clientes browser / server / admin (service role solo servidor).
- `src/lib/actions`: Server Actions con validación Zod.
- `src/lib/periods.ts`: rangos de fechas centralizados (con tests Vitest).
- `supabase/migrations`: esquema, RLS, RPC `approve_budget` y métricas.
- `public/brand/`: logo y assets de marca (placeholder hasta que cargues los definitivos).

### Roles

| Rol | Acceso |
| --- | --- |
| `vendedor` | Sus presupuestos, su calendario y sus métricas |
| `administrador` | Todo lo anterior de todos + `/admin/dashboard` y `/admin/usuarios` |

### Login con username (no email)

Cada usuario de Auth tiene un email sintético: `{username}@mirandahogar.app`.  
El formulario de `/login` pide solo el usuario y arma ese email internamente.  
No hay registro público ni “olvidé mi contraseña”: el admin crea usuarios y resetea claves.

## Requisitos

- Node.js 20.9+ (CI usa 22)
- npm
- Proyecto Supabase
- Docker solo si corrés Supabase en local
- Cuenta Vercel

## Cómo correrlo en local

```bash
npm install
cp .env.example .env.local
# Completá las tres variables (ver abajo)
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).

### Scripts

```bash
npm run lint
npm run typecheck
npm test
npm run format
npm run db:types
```

## Variables de entorno

Copiá `.env.example` → `.env.local` (no se commitea).

| Variable | Uso |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Anon key o publishable (`sb_publishable_...`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role o secret (`sb_secret_...`). Solo servidor. Nunca `NEXT_PUBLIC_` |

En Vercel: Project Settings → Environment Variables, para Production / Preview / Development.

## Base de datos

### Aplicar migraciones

Opción A — CLI (proyecto linkeado):

```bash
npx supabase login
npx supabase link --project-ref <project-id>
npx supabase db push
```

Opción B — SQL Editor: pegá el contenido de  
`supabase/migrations/20261202235318_initial_schema.sql`.

Detalle del flujo en `supabase/migrations/README.md`.

### Primer administrador

No se puede crear desde la app (hace falta un admin previo).  
Seguí `supabase/SEED_FIRST_ADMIN.md` y el SQL `supabase/seed-first-admin.sql`.

También deshabilitá el registro público en Authentication → Providers.

### Regenerar tipos

Con la base local arriba:

```bash
npm run db:types
```

Si no podés conectar, los tipos actuales en `src/types/database.ts` ya reflejan el esquema inicial.

## Flujo de ramas

1. Trabajo diario en la rama `prueba`.
2. Abrí un PR de `prueba` → `main` cuando esté listo.
3. Merge a `main` para producción / deploy estable.

El CI corre lint, tests y typecheck en `main` y `prueba`.

## Deploy en Vercel

1. Importá el repo de GitHub.
2. Framework: Next.js (`npm run build`).
3. Cargá las tres variables de entorno.
4. Deploy. Conectá Auth → URL Configuration con el dominio de Vercel cuando uses login en producción.
