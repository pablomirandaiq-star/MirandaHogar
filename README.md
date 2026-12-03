# Miranda Hogar

App web interna para gestionar **presupuestos**, **productos** y **agenda de ventas**.  
Stack: Next.js 16 (App Router) + TypeScript + Tailwind CSS + Supabase (Auth + Postgres) + Vercel.

Interfaz en **español (es-AR)**, moneda **ARS**, zona horaria **America/Argentina/Buenos_Aires**.

## Arquitectura

- `src/app/(app)`: rutas autenticadas (dashboard, presupuestos, productos, calendario, admin).
- `src/app/login`: ingreso con usuario y contraseña.
- `src/proxy.ts`: refresca la sesión de Supabase y protege rutas.
- `src/lib/supabase`: clientes browser / server / admin (service role solo servidor).
- `src/lib/actions`: Server Actions con validación Zod.
- `src/lib/periods.ts`: rangos de fechas centralizados (con tests Vitest).
- `src/lib/products/margin.ts`: cálculo de margen (tests Vitest).
- `src/lib/whatsapp.ts`: normalización de teléfonos AR, `tel:`, wa.me e intent de WhatsApp Business (tests Vitest).
- `src/lib/budget-message.ts`: armado del mensaje de presupuesto para WhatsApp (tests Vitest).
- `supabase/migrations`: esquema, RLS, RPC `approve_budget`, métricas y `budget_shares`.
- `public/brand/`: logo oficial de Miranda Hogar (`BrandLogo` en header y login).

### Teléfono del cliente y WhatsApp

- En listados (`/presupuestos`), detalle, dashboards (próximas citas) y calendario se muestra el teléfono formateado (es-AR), con link `tel:` e ícono para compartir.
- Cualquier presupuesto se puede compartir por WhatsApp / WhatsApp Business desde el listado, el detalle o tras aprobar.
- El registro en `budget_shares` anota la **apertura** de WhatsApp, no la confirmación de envío.
- **Pendiente (opcional):** PDF con logo/colores de marca + `navigator.share({ files })`, y enlace público solo con token largo/aleatorio/revocable. No se expone presupuesto sin autenticación.

### Roles

| Rol | Acceso |
| --- | --- |
| `vendedor` | Sus presupuestos, su calendario, sus métricas y catálogo de productos (solo lectura: nombre, SKU, unidad, precio de venta). **Nunca ve costos.** |
| `administrador` | Todo lo anterior de todos + `/admin/dashboard`, `/admin/usuarios` y ABM de productos con precio de compra / margen |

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

Opción B — SQL Editor: pegá el contenido de cada migración pendiente.  
Esquema inicial: `supabase/migrations/20261202235318_initial_schema.sql`.  
Productos / costos: `supabase/migrations/20261203010000_products.sql`.  
Compartidos WhatsApp: `supabase/migrations/20261203120000_budget_shares.sql`.  
Relevamiento cliente/terreno: `supabase/migrations/20261203140000_budget_client_survey.sql`.  
Entrevista / tipo de cita: `supabase/migrations/20261203150000_interview_and_appointment_kind.sql`.

Detalle del flujo en `supabase/migrations/README.md`.

### Modelo de datos (productos y costos)

| Tabla | Quién lee | Quién escribe | Notas |
| --- | --- | --- | --- |
| `products` | Autenticados activos (solo `is_active`); admin ve todos | Solo admin | Precio de venta público para el equipo |
| `product_costs` | Solo admin (`is_admin()`) | Solo admin | Precio de compra en tabla aparte (RLS por fila) |
| `budget_items.product_id` | Según RLS del presupuesto | Según RLS del presupuesto | Snapshot: `description` y `unit_price` se copian al elegir producto |
| `budget_item_costs` | Solo admin | Trigger SECURITY DEFINER al insertar ítem con producto | Snapshot de costo para margen real; no se recalcula en edits de cantidad |
| `budget_shares` | Vendedor: solo de sus presupuestos; admin: todos | Insert autenticado (vendedor de su presupuesto / admin) | Auditoría de compartidos WhatsApp; sin acceso anónimo |

### Relevamiento en `budgets`

Columnas de cliente/terreno (además de `client_name` / `client_phone`):

| Columna | Tipo | Notas |
| --- | --- | --- |
| `client_zone` | text | Zona (texto libre) |
| `people_count` | integer | Cantidad de personas (`> 0` si no es null) |
| `is_virgin_land` | boolean | ¿Terreno virgen? |
| `virgin_land_connection` | text | Solo si virgen: `con_conexion` / `sin_conexion`; si no, NULL |
| `has_cesspool` | boolean | Solo si no es virgen; si es virgen, NULL |
| `client_cross_streets` | text | Entrecalles |
| `client_maps_url` | text | Link de Google Maps |

Constraints en DB refuerzan la coherencia condicional. Migración: `20261203140000_budget_client_survey.sql` (atajo `APPLY_BUDGET_CLIENT_SURVEY.sql`).

### Citas: entrevista e instalación

- Estado de presupuesto `entrevista` (además de borrador/pendiente/aprobado/…).
- Cada cita tiene `kind`: `entrevista` | `instalacion` (puede haber una de cada una por presupuesto).
- Al agendar se guardan nombre, teléfono, dirección, entrecalles y link de Maps en la cita.
- Migración: `20261203150000_interview_and_appointment_kind.sql` (atajo `APPLY_INTERVIEW_APPOINTMENT_KIND.sql`).

Los vendedores **no** deben hacer join a `product_costs` ni a `budget_item_costs`.

### Primer administrador

No se puede crear desde la app (hace falta un admin previo).  
Seguí `supabase/SEED_FIRST_ADMIN.md` y el SQL `supabase/seed-first-admin.sql`.

También deshabilitá el registro público en Authentication → Providers.

### Regenerar tipos

Con la base local arriba:

```bash
npm run db:types
```

Si no podés conectar, los tipos actuales en `src/types/database.ts` ya reflejan el esquema (incluye productos).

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
