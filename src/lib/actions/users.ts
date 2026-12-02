"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { usernameToEmail } from "@/lib/auth/constants";
import { requireUser } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(40)
  .regex(/^[a-z0-9._-]+$/, "Usuario inválido.");

const createSchema = z.object({
  full_name: z.string().trim().min(2, "Ingresá el nombre completo."),
  username: usernameSchema,
  password: z.string().min(8, "La contraseña debe tener al menos 8 caracteres."),
  role: z.enum(["vendedor", "administrador"]),
});

const updateSchema = z.object({
  id: z.string().uuid(),
  full_name: z.string().trim().min(2).optional(),
  username: usernameSchema.optional(),
  role: z.enum(["vendedor", "administrador"]).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(8).optional(),
});

async function assertAdmin() {
  const session = await requireUser({ role: "administrador" });
  return session;
}

export async function createUserAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await assertAdmin();

  const parsed = createSchema.safeParse({
    full_name: formData.get("full_name"),
    username: formData.get("username"),
    password: formData.get("password"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const admin = createAdminClient();
  const email = usernameToEmail(parsed.data.username);

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password: parsed.data.password,
      email_confirm: true,
      user_metadata: {
        username: parsed.data.username,
        full_name: parsed.data.full_name,
      },
    });

  if (createError || !created.user) {
    return fail(createError?.message ?? "No se pudo crear el usuario.");
  }

  const { error: profileError } = await admin.from("profiles").insert({
    id: created.user.id,
    username: parsed.data.username,
    full_name: parsed.data.full_name,
    role: parsed.data.role,
    is_active: true,
  });

  if (profileError) {
    await admin.auth.admin.deleteUser(created.user.id);
    return fail(profileError.message);
  }

  revalidatePath("/admin/usuarios");
  return ok(undefined, "Usuario creado.");
}

export async function updateUserAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await assertAdmin();

  const parsed = updateSchema.safeParse({
    id: formData.get("id"),
    full_name: formData.get("full_name") || undefined,
    username: formData.get("username") || undefined,
    role: formData.get("role") || undefined,
    is_active:
      formData.get("is_active") === null || formData.get("is_active") === undefined
        ? undefined
        : formData.get("is_active") === "true",
    password: formData.get("password") || undefined,
  });

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  if (parsed.data.id === session.id && parsed.data.is_active === false) {
    return fail("No podés desactivar tu propia cuenta.");
  }

  const admin = createAdminClient();
  const supabase = await createClient();

  if (parsed.data.is_active === false) {
    const { count } = await supabase
      .from("budgets")
      .select("id", { count: "exact", head: true })
      .eq("seller_id", parsed.data.id);

    // Soft-deactivate always allowed; never hard-delete when budgets exist.
    void count;
  }

  const profilePatch: {
    full_name?: string;
    username?: string;
    role?: "vendedor" | "administrador";
    is_active?: boolean;
  } = {};

  if (parsed.data.full_name) profilePatch.full_name = parsed.data.full_name;
  if (parsed.data.username) profilePatch.username = parsed.data.username;
  if (parsed.data.role) profilePatch.role = parsed.data.role;
  if (typeof parsed.data.is_active === "boolean") {
    profilePatch.is_active = parsed.data.is_active;
  }

  if (Object.keys(profilePatch).length > 0) {
    const { error } = await admin
      .from("profiles")
      .update(profilePatch)
      .eq("id", parsed.data.id);
    if (error) return fail(error.message);
  }

  const authPatch: {
    email?: string;
    password?: string;
    ban_duration?: string;
  } = {};

  if (parsed.data.username) {
    authPatch.email = usernameToEmail(parsed.data.username);
  }
  if (parsed.data.password) {
    authPatch.password = parsed.data.password;
  }
  if (typeof parsed.data.is_active === "boolean") {
    authPatch.ban_duration = parsed.data.is_active ? "none" : "876600h";
  }

  if (Object.keys(authPatch).length > 0) {
    const { error } = await admin.auth.admin.updateUserById(
      parsed.data.id,
      authPatch,
    );
    if (error) return fail(error.message);
  }

  revalidatePath("/admin/usuarios");
  return ok(undefined, "Usuario actualizado.");
}
