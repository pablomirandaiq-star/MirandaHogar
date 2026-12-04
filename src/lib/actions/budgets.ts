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
  notes: z.string().trim().optional(),
  discount: z.coerce.number().min(0).default(0),
  additional_cost: z.coerce.number().min(0).default(0),
  additional_cost_notes: z.string().trim().optional(),
  status: z.enum([
    "borrador",
    "pendiente",
    "entrevista",
    "rechazado",
    "cancelado",
  ] as const),
  items: z.array(itemSchema).min(1, "Agregá al menos un producto."),
});

function budgetSaveError(message: string | undefined, fallback: string) {
  const text = message ?? fallback;
  if (
    text.includes("schema cache") ||
    text.includes("effluent_scope") ||
    text.includes("has_housing") ||
    text.includes("housing_connection") ||
    text.includes("additional_cost")
  ) {
    return "Falta aplicar la planilla nueva. Ejecutá supabase/APPLY_BUDGET_QUOTE_SHEET.sql en el SQL Editor.";
  }
  return text;
}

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
    effluent_scope: formData.get("effluent_scope"),
    is_virgin_land: formData.get("is_virgin_land"),
    has_housing: formData.get("has_housing"),
    housing_connection: formData.get("housing_connection"),
    has_cesspool: formData.get("has_cesspool"),
  });

  if (!survey.success) {
    return {
      success: false as const,
      error: survey.error,
    };
  }

  const core = budgetCoreSchema.safeParse({
    notes: formData.get("notes") || undefined,
    discount: formData.get("discount") || 0,
    additional_cost: formData.get("additional_cost") || 0,
    additional_cost_notes: formData.get("additional_cost_notes") || undefined,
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
      title: payload.client_name,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_zone: payload.client_zone,
      people_count: payload.people_count,
      effluent_scope: payload.effluent_scope,
      is_virgin_land: payload.is_virgin_land,
      virgin_land_connection: null,
      has_housing: payload.has_housing,
      housing_connection: payload.housing_connection,
      has_cesspool: payload.has_cesspool,
      notes: payload.notes || null,
      discount: payload.discount,
      additional_cost: payload.additional_cost,
      additional_cost_notes: payload.additional_cost_notes || null,
      status: payload.status,
    })
    .select("id")
    .single();

  if (error || !budget) {
    return fail(
      budgetSaveError(error?.message, "No se pudo crear el presupuesto."),
    );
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
      title: payload.client_name,
      client_name: payload.client_name,
      client_phone: payload.client_phone,
      client_zone: payload.client_zone,
      people_count: payload.people_count,
      effluent_scope: payload.effluent_scope,
      is_virgin_land: payload.is_virgin_land,
      virgin_land_connection: null,
      has_housing: payload.has_housing,
      housing_connection: payload.housing_connection,
      has_cesspool: payload.has_cesspool,
      notes: payload.notes || null,
      discount: payload.discount,
      additional_cost: payload.additional_cost,
      additional_cost_notes: payload.additional_cost_notes || null,
      status: payload.status,
    })
    .eq("id", budgetId);

  if (error) {
    return fail(budgetSaveError(error.message, "No se pudo guardar el presupuesto."));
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
