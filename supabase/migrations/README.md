# Migraciones

Las migraciones son archivos SQL con marca de tiempo. El CLI las aplica en orden. Este proyecto no usa esquemas declarativos (`schema_paths` está vacío): cada cambio se escribe en un archivo nuevo.

## Requisitos

Docker tiene que estar corriendo para la base local. La CLI ya está en las dependencias de desarrollo, así que los comandos van con `npx supabase`.

## Crear una migración

Desde la raíz del repo:

```bash
npx supabase migration new nombre_descriptivo
```

Eso crea `supabase/migrations/<timestamp>_nombre_descriptivo.sql`. No armes el nombre del archivo a mano: el formato lo define el CLI.

En cada tabla de `public`, activá Row Level Security en la misma migración. Sin RLS, la clave anon puede leer o escribir todas las filas.

## Aplicar en local

```bash
npx supabase start
npx supabase db reset
```

`db reset` borra la base local, vuelve a aplicar todas las migraciones y, si existe, carga `supabase/seed.sql`.

## Aplicar en el proyecto remoto

```bash
npx supabase login
npx supabase link --project-ref <project-id>
npx supabase db push
```

`db push` aplica solo las migraciones que el remoto todavía no tiene. El id del proyecto está en la URL del dashboard: `https://supabase.com/dashboard/project/<project-id>`.

## Tipos de TypeScript

Con la base local en marcha:

```bash
npm run db:types
```

Ese script corre `supabase gen types typescript --schema public` y escribe `src/types/database.ts`. Para generar desde el proyecto ya linkeado, en lugar de la base local:

```bash
npx supabase gen types typescript --schema public --remote > src/types/database.ts
```
