-- Primer administrador de Miranda Hogar
--
-- 1) En Authentication → Providers, desactivá el registro público (Email signups).
-- 2) En Authentication → Users → Add user, creá un usuario con:
--      Email:    <username>@mirandahogar.app
--      Password: (la que quieras; el admin podrá resetearla después)
--    Marcá "Auto Confirm User".
-- 3) Copiá el UUID del usuario y reemplazá los placeholders abajo.
-- 4) Corré este SQL en el SQL Editor (o vía CLI).

insert into public.profiles (id, username, full_name, role, is_active)
values (
  '<UUID_DEL_USUARIO_AUTH>',
  '<username>',
  'Administrador',
  'administrador',
  true
)
on conflict (id) do update
set
  username = excluded.username,
  full_name = excluded.full_name,
  role = 'administrador',
  is_active = true;
