-- Primer administrador (usuario Auth ya creado)
-- Ejecutá ESTO después de aplicar la migración initial_schema.
--
-- Login en la app:
--   Usuario:    administrador
--   Contraseña: (la que configuraste al crear el usuario Auth)
--
-- Email sintético interno: administrador@mirandahogar.app
-- (el formulario de /login NO usa @mirandahogar.com)

insert into public.profiles (id, username, full_name, role, is_active)
values (
  '75e46080-6001-42c2-9b8e-b9e0a5d5490a',
  'administrador',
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
