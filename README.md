# Miranda Hogar

Aplicación web con Next.js (App Router), TypeScript y Tailwind CSS. Supabase es el backend: base de datos Postgres y autenticación. El código vive en GitHub y el deploy previsto es Vercel.

La página de inicio arma el cliente de servidor y consulta `GET /auth/v1/health`. Si responde, la conexión con el proyecto está bien. Si faltan variables, la página lo dice en lugar de romperse.

## Requisitos

- Node.js 20.9 o superior. El workflow de CI usa Node 22.
- npm
- Un proyecto en [Supabase](https://supabase.com/dashboard)
- Docker, solo para levantar Supabase en tu máquina
- Una cuenta de Vercel para publicar

## Cómo correrlo en local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Completá `.env.local` con la URL y la clave anon del proyecto. Abrí [http://localhost:3000](http://localhost:3000).

Para una base local, con Docker encendido:

```bash
npx supabase start
npx supabase db reset
```

Las URLs y claves locales las imprime `supabase start`. Cómo crear y aplicar migraciones está en [supabase/migrations/README.md](supabase/migrations/README.md).

Otros comandos:

```bash
npm run lint
npm run format
npm run typecheck
npm run db:types
```

`db:types` regenera `src/types/database.ts` desde la base local. Necesita `supabase start` antes.

## Variables de entorno

Copiá `.env.example` a `.env.local`. Ese archivo no se commitea.

| Variable                        | Qué es                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | URL del proyecto, por ejemplo `https://<ref>.supabase.co`. Dashboard → Project Settings → Data API.                  |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Clave pública anon (o la publishable key nueva). Viaja al navegador. Row Level Security es lo que protege los datos. |

No agregues la clave `service_role` ni la secret key con prefijo `NEXT_PUBLIC_`. Next.js las incluiría en el bundle del cliente, y esa clave ignora RLS. Este repo no la usa.

En Vercel, cargá las dos variables en Project Settings → Environment Variables, para Production, Preview y Development.

## Cómo deployar en Vercel

1. En [Vercel](https://vercel.com/new), importá el repositorio de GitHub.
2. El framework detectado es Next.js. Dejá el comando de build en `npm run build` y el de install en `npm install`.
3. Antes del primer deploy, cargá `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
4. Deploy. Cada push a la rama de producción vuelve a publicar si el proyecto queda conectado al repo.

En el dashboard de Supabase, agregá la URL de Vercel (producción y previews) en Authentication → URL Configuration cuando empieces a usar login.
