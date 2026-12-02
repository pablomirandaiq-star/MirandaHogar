# Crear el primer administrador

No se puede crear desde la app porque el alta de usuarios exige un admin ya autenticado.

## Pasos

1. Aplicá las migraciones (`supabase db push` o el SQL Editor con el archivo de `migrations/`).
2. En el dashboard de Auth, deshabilitá el registro público.
3. Creá un usuario en Authentication → Users:
   - Email sintético: `{username}@mirandahogar.app` (ejemplo: `admin@mirandahogar.app`)
   - Contraseña inicial
   - Auto Confirm User: sí
4. Copiá el UUID del usuario.
5. Ejecutá `supabase/seed-first-admin.sql` reemplazando `<UUID_DEL_USUARIO_AUTH>` y `<username>`.

Después podés entrar en `/login` con ese username (sin el dominio) y la contraseña.
