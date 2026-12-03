"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { parseClientSurvey } from "@/lib/budgets/survey-schema";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { BudgetStatus } from "@/types/database";

const itemSchema = z.object({
  product_id: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null ? null : value,
    z.string().uuid().nullable(),
  ),
  description: z.string().trim().min(1, "Cada ítem necesita descripción."),
  quantity: z.coerce.number().positive("Cantidad inválida."),
  unit_price: z.coerce.number().min(0, "Precio inválido."),
});

const budgetCoreSchema = z.object({
  title: z.string().trim().min(2, "Ingresá un título."),
  description: z.string().trim().optional(),
  client_email: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null ? undefined : value,
    z.string().trim().email("Email inválido.").optional(),
  ),
  client_address: z.string().trim().optional(),
  client_cross_streets: z.string().trim().optional(),
  client_maps_url: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null
        ? undefined
        : String(value).trim(),
    z.string().url("Link de Google Maps inválido.").optional(),
  ),
  notes: z.string().trim().optional(),
  discount: z.coerce.number().min(0).default(0),
  valid_until: z.string().optional(),
  status: z.enum([
    "borrador",
    "pendiente",
    "rechazado",
    "cancelado",
  ] as const),
  items: z.array(itemSchema).min(1, "Agregá al menos un ítem."),
});

function parseBudgetForm(formData: FormData) {
  const rawItems = formData.get("items_json");
  let items: unknown = [];
  if (typeof rawItems === "string" && rawItems.length > 0) {
    items = JSON.parse(rawItems) as unknown;
  }

  const survey = parseClientSurvey({
    client_name: formData.get("client_name"),
    client_phone: formData.get("client_phone"),
    client_zone: formData.get("client_zone"),
    people_count: formData.get("people_count"),
    is_virgin_land: formData.get("is_virgin_land"),
    virgin_land_connection: formData.get("virgin_land_connection"),
    has_cesspool: formData.get("has_cesspool"),
  });

  if (!survey.success) {
    return {
      success: false as const,
      error: survey.error,
    };
  }

  const core = budgetCoreSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") || undefined,
    client_email: formData.get("client_email") || undefined,
    client_address: formData.get("client_address") || undefined,
    client_cross_streets: formData.get("client_cross_streets") || undefined,
    client_maps_url: formData.get("client_maps_url") || undefined,
    notes: formData.get("notes") || undefined,
    discount: formData.get("discount") || 0,
    valid_until: formData.get("valid_until") || undefined,
    status: formData.get("status") || "pendiente",
    items,
  });

  if (!core.success) {
    return {
      success: false as const,
      error: core.error,
    };
  }

  return {
    success: true as const,
    data: {
      ...core.data,
      ...survey.data,
    },
  };
}

export async function createBudgetAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const session = await requireUser();
  const parsed = parseBudgetForm(formData);

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const payload = parsed.data;

  const { data: budget, error } = await supabase
    .from("budgets")
    .insert({
      seller_id: session.id,
      title: payload.title,
      description: payload.description || null,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_email: payload.client_email || null,
      client_address: payload.client_address || null,
      client_cross_streets: payload.client_cross_streets || null,
      client_maps_url: payload.client_maps_url || null,
      client_zone: payload.client_zone,
      people_count: payload.people_count,
      is_virgin_land: payload.is_virgin_land,
      virgin_land_connection: payload.virgin_land_connection,
      has_cesspool: payload.has_cesspool,
      notes: payload.notes || null,
      discount: payload.discount,
      valid_until: payload.valid_until || null,
      status: payload.status,
    })
    .select("id")
    .single();

  if (error || !budget) {
    return fail(error?.message ?? "No se pudo crear el presupuesto.");
  }

  const { error: itemsError } = await supabase.from("budget_items").insert(
    payload.items.map((item, index) => ({
      budget_id: budget.id,
      product_id: item.product_id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      position: index,
    })),
  );

  if (itemsError) {
    await supabase.from("budgets").delete().eq("id", budget.id);
    return fail(itemsError.message);
  }

  revalidatePath("/presupuestos");
  revalidatePath("/dashboard");
  revalidatePath("/productos");
  redirect(`/presupuestos/${budget.id}`);
}

export async function updateBudgetAction(
  budgetId: string,
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await requireUser();
  const parsed = parseBudgetForm(formData);

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const payload = parsed.data;

  const { data: existing } = await supabase
    .from("budgets")
    .select("id, status")
    .eq("id", budgetId)
    .maybeSingle();

  if (!existing) {
    return fail("Presupuesto no encontrado.");
  }

  if (existing.status === "aprobado") {
    return fail("Un presupuesto aprobado no se puede editar.");
  }

  const { error } = await supabase
    .from("budgets")
    .update({
      title: payload.title,
      description: payload.description || null,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_email: payload.client_email || null,
      client_address: payload.client_address || null,
      client_cross_streets: payload.client_cross_streets || null,
      client_maps_url: payload.client_maps_url || null,
      client_zone: payload.client_zone,
      people_count: payload.people_count,
      is_virgin_land: payload.is_virgin_land,
      virgin_land_connection: payload.virgin_land_connection,
      has_cesspool: payload.has_cesspool,
      notes: payload.notes || null,
      discount: payload.discount,
      valid_until: payload.valid_until || null,
      status: payload.status,
    })
    .eq("id", budgetId);

  if (error) {
    return fail(error.message);
  }

  await supabase.from("budget_items").delete().eq("budget_id", budgetId);

  const { error: itemsError } = await supabase.from("budget_items").insert(
    payload.items.map((item, index) => ({
      budget_id: budgetId,
      product_id: item.product_id,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      position: index,
    })),
  );

  if (itemsError) {
    return fail(itemsError.message);
  }

  revalidatePath("/presupuestos");
  revalidatePath(`/presupuestos/${budgetId}`);
  revalidatePath("/productos");
  redirect(`/presupuestos/${budgetId}`);
}

export async function updateBudgetStatusAction(
  budgetId: string,
  status: Exclude<BudgetStatus, "aprobado" | "entrevista">,
): Promise<ActionResult> {
  await requireUser();
  const supabase = await createClient();

  const { data: existing } = await supabase
    .from("budgets")
    .select("status")
    .eq("id", budgetId)
    .maybeSingle();

  if (!existing) return fail("Presupuesto no encontrado.");
  if (existing.status === "aprobado") {
    return fail("Usá el flujo de aprobación para presupuestos aprobados.");
  }

  const { error } = await supabase
    .from("budgets")
    .update({ status })
    .eq("id", budgetId);

  if (error) return fail(error.message);

  revalidatePath("/presupuestos");
  revalidatePath(`/presupuestos/${budgetId}`);
  return ok(undefined, "Estado actualizado.");
}

const scheduleSchema = z.object({
  budget_id: z.string().uuid(),
  starts_at: z.string().min(1),
  ends_at: z.string().min(1),
  notes: z.string().optional(),
  client_name: z.string().trim().min(2, "Ingresá el nombre del cliente."),
  client_phone: z.string().trim().min(1, "Ingresá el teléfono."),
  address: z.string().trim().min(1, "Ingresá la dirección."),
  cross_streets: z.string().trim().optional(),
  maps_url: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null
        ? undefined
        : String(value).trim(),
    z.string().url("Link de Google Maps inválido.").optional(),
  ),
});

export type SchedulePrefill = {
  client_name: string;
  client_phone: string;
  address: string;
  cross_streets: string;
  maps_url: string;
};

export async function getSchedulePrefillAction(
  budgetId: string,
): Promise<ActionResult<SchedulePrefill>> {
  await requireUser();
  const idParsed = z.string().uuid().safeParse(budgetId);
  if (!idParsed.success) return fail("Presupuesto inválido.");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("budgets")
    .select(
      "client_name, client_phone, client_address, client_cross_streets, client_maps_url",
    )
    .eq("id", budgetId)
    .maybeSingle();

  if (error || !data) {
    return fail(error?.message ?? "Presupuesto no encontrado.");
  }

  return ok({
    client_name: data.client_name ?? "",
    client_phone: data.client_phone ?? "",
    address: data.client_address ?? "",
    cross_streets: data.client_cross_streets ?? "",
    maps_url: data.client_maps_url ?? "",
  });
}

function revalidateSchedule(budgetId: string) {
  revalidatePath("/presupuestos");
  revalidatePath(`/presupuestos/${budgetId}`);
  revalidatePath("/calendario");
  revalidatePath("/dashboard");
  revalidatePath("/admin/dashboard");
}

export async function approveBudgetAction(
  input: z.infer<typeof scheduleSchema>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("approve_budget", {
    p_budget_id: parsed.data.budget_id,
    p_starts_at: parsed.data.starts_at,
    p_ends_at: parsed.data.ends_at,
    p_notes: parsed.data.notes || null,
    p_client_name: parsed.data.client_name,
    p_client_phone: parsed.data.client_phone,
    p_address: parsed.data.address,
    p_cross_streets: parsed.data.cross_streets || null,
    p_maps_url: parsed.data.maps_url || null,
  });

  if (error) {
    return fail(error.message);
  }

  revalidateSchedule(parsed.data.budget_id);
  return ok(undefined, "Presupuesto aprobado e instalación agendada.");
}

export async function scheduleInterviewAction(
  input: z.infer<typeof scheduleSchema>,
): Promise<ActionResult> {
  await requireUser();
  const parsed = scheduleSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("schedule_interview", {
    p_budget_id: parsed.data.budget_id,
    p_starts_at: parsed.data.starts_at,
    p_ends_at: parsed.data.ends_at,
    p_notes: parsed.data.notes || null,
    p_client_name: parsed.data.client_name,
    p_client_phone: parsed.data.client_phone,
    p_address: parsed.data.address,
    p_cross_streets: parsed.data.cross_streets || null,
    p_maps_url: parsed.data.maps_url || null,
  });

  if (error) {
    return fail(error.message);
  }

  revalidateSchedule(parsed.data.budget_id);
  return ok(undefined, "Entrevista agendada.");
}
