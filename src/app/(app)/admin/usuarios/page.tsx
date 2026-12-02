import { UsersManager } from "@/components/admin/users-manager";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function AdminUsuariosPage() {
  await requireUser({ role: "administrador" });
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .order("full_name");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Usuarios</h1>
        <p className="mt-1 text-sm text-muted">
          Alta, roles, activación y reset de contraseñas. No se borran usuarios
          con historial: solo se desactivan.
        </p>
      </div>
      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error.message}
        </div>
      ) : (
        <UsersManager users={data ?? []} />
      )}
    </div>
  );
}
