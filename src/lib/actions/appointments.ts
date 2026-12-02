"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const updateSchema = z.object({
  id: z.string().uuid(),
  starts_at: z.string().min(1).optional(),
  ends_at: z.string().min(1).optional(),
  status: z.enum(["agendada", "completada", "cancelada"]).optional(),
  notes: z.string().optional(),
  title: z.string().optional(),
  address: z.string().optional(),
});

export async function updateAppointmentAction(
  input: z.infer<typeof updateSchema>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const { id, ...rest } = parsed.data;
  if (
    rest.starts_at &&
    rest.ends_at &&
    new Date(rest.ends_at) <= new Date(rest.starts_at)
  ) {
    return fail("La hora de fin debe ser posterior al inicio.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("appointments").update(rest).eq("id", id);

  if (error) return fail(error.message);

  revalidatePath("/calendario");
  revalidatePath("/dashboard");
  revalidatePath("/admin/dashboard");
  return ok(undefined, "Cita actualizada.");
}
