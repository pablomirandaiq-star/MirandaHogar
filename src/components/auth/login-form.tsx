"use client";

import { useActionState } from "react";

import { loginAction } from "@/lib/actions/auth";
import { Button } from "@/components/ui/button";
import { FieldError, Input, Label } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/result";

const initialState: ActionResult | null = null;

export function LoginForm({
  errorFromQuery,
}: {
  errorFromQuery?: string | null;
}) {
  const [state, formAction, pending] = useActionState(loginAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      {(errorFromQuery === "inactive" || (state && !state.ok)) && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {errorFromQuery === "inactive"
            ? "Tu cuenta está desactivada."
            : state && !state.ok
              ? state.error
              : null}
        </div>
      )}

      <div>
        <Label htmlFor="username">Usuario</Label>
        <Input
          id="username"
          name="username"
          autoComplete="username"
          placeholder="ej. juan.perez"
          required
        />
        <p className="mt-1 text-xs text-muted">
          Sin email: usá tu nombre de usuario.
        </p>
      </div>

      <div>
        <Label htmlFor="password">Contraseña</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
        <FieldError />
      </div>

      <Button type="submit" className="w-full" disabled={pending} size="lg">
        {pending ? "Ingresando…" : "Ingresar"}
      </Button>
    </form>
  );
}
