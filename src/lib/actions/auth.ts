"use server";

import { redirect } from "next/navigation";
import { z } from "zod";

import { usernameToEmail } from "@/lib/auth/constants";
import { homePathForRole } from "@/lib/auth/session";
import { fail, type ActionResult } from "@/lib/actions/result";
import { createClient } from "@/lib/supabase/server";

const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .toLowerCase()
    .min(3, "Ingresá tu usuario.")
    .regex(/^[a-z0-9._-]+$/, "Usuario inválido."),
  password: z.string().min(1, "Ingresá tu contraseña."),
});

export async function loginAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    username: formData.get("username"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const email = usernameToEmail(parsed.data.username);

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return fail("Usuario o contraseña incorrectos.");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profileError) {
    await supabase.auth.signOut();
    // Schema still missing (migration not applied) shows up as a relation/cache error.
    if (
      profileError.code === "PGRST205" ||
      profileError.message.toLowerCase().includes("schema cache") ||
      profileError.message.toLowerCase().includes("could not find the table")
    ) {
      return fail(
        "La base todavía no está inicializada. Aplicá supabase/BOOTSTRAP.sql en el SQL Editor de Supabase y volvé a intentar.",
      );
    }
    return fail(`No se pudo leer el perfil: ${profileError.message}`);
  }

  if (!profile) {
    await supabase.auth.signOut();
    return fail(
      "Tu usuario de Auth existe, pero no tenés perfil. Ejecutá supabase/seed-first-admin.sql (o BOOTSTRAP.sql) en Supabase.",
    );
  }

  if (!profile.is_active) {
    await supabase.auth.signOut();
    return fail(
      "Tu cuenta está desactivada. Pedile al administrador que la reactive.",
    );
  }

  redirect(homePathForRole(profile.role));
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
