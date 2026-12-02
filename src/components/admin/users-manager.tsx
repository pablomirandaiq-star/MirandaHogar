"use client";

import { useActionState, useState } from "react";

import { createUserAction, updateUserAction } from "@/lib/actions/users";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import type { ActionResult } from "@/lib/actions/result";
import type { Profile } from "@/types/database";

export function UsersManager({ users }: { users: Profile[] }) {
  const [createState, createAction, createPending] = useActionState(
    createUserAction,
    null as ActionResult | null,
  );
  const [editUser, setEditUser] = useState<Profile | null>(null);
  const [updateState, updateAction, updatePending] = useActionState(
    updateUserAction,
    null as ActionResult | null,
  );

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Crear usuario</h2>
        <form action={createAction} className="mt-4 grid gap-3 sm:grid-cols-2">
          {createState && !createState.ok ? (
            <div className="sm:col-span-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {createState.error}
            </div>
          ) : null}
          {createState && createState.ok ? (
            <div className="sm:col-span-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {createState.message}
            </div>
          ) : null}
          <div>
            <Label htmlFor="full_name">Nombre completo</Label>
            <Input id="full_name" name="full_name" required />
          </div>
          <div>
            <Label htmlFor="username">Usuario</Label>
            <Input id="username" name="username" required />
          </div>
          <div>
            <Label htmlFor="password">Contraseña inicial</Label>
            <Input id="password" name="password" type="password" required />
          </div>
          <div>
            <Label htmlFor="role">Rol</Label>
            <Select id="role" name="role" defaultValue="vendedor">
              <option value="vendedor">Vendedor</option>
              <option value="administrador">Administrador</option>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={createPending}>
              {createPending ? "Creando…" : "Crear usuario"}
            </Button>
          </div>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Usuarios</h2>
        <div className="grid gap-3">
          {users.map((user) => (
            <div
              key={user.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{user.full_name}</p>
                <p className="text-sm text-muted">@{user.username}</p>
                <p className="text-xs capitalize text-muted">
                  {user.role} · {user.is_active ? "activo" : "inactivo"}
                </p>
              </div>
              <Button variant="secondary" onClick={() => setEditUser(user)}>
                Editar
              </Button>
            </div>
          ))}
        </div>
      </section>

      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Editar usuario"
        description={editUser ? `@${editUser.username}` : undefined}
      >
        {editUser ? (
          <form action={updateAction} className="space-y-3">
            <input type="hidden" name="id" value={editUser.id} />
            {updateState && !updateState.ok ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {updateState.error}
              </div>
            ) : null}
            {updateState && updateState.ok ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
                {updateState.message}
              </div>
            ) : null}
            <div>
              <Label htmlFor="edit_full_name">Nombre completo</Label>
              <Input
                id="edit_full_name"
                name="full_name"
                defaultValue={editUser.full_name}
              />
            </div>
            <div>
              <Label htmlFor="edit_username">Usuario</Label>
              <Input
                id="edit_username"
                name="username"
                defaultValue={editUser.username}
              />
            </div>
            <div>
              <Label htmlFor="edit_role">Rol</Label>
              <Select id="edit_role" name="role" defaultValue={editUser.role}>
                <option value="vendedor">Vendedor</option>
                <option value="administrador">Administrador</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit_active">Estado</Label>
              <Select
                id="edit_active"
                name="is_active"
                defaultValue={editUser.is_active ? "true" : "false"}
              >
                <option value="true">Activo</option>
                <option value="false">Inactivo</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="edit_password">Nueva contraseña (opcional)</Label>
              <Input id="edit_password" name="password" type="password" />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setEditUser(null)}
              >
                Cerrar
              </Button>
              <Button type="submit" disabled={updatePending}>
                {updatePending ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
