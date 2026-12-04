"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fail, ok, type ActionResult } from "@/lib/actions/result";
import {
  buildBudgetWhatsAppMessage,
  type BudgetMessageInput,
} from "@/lib/budget-message";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { ShareChannel } from "@/types/database";

const shareSchema = z.object({
  budget_id: z.string().uuid(),
  channel: z.enum(["whatsapp", "whatsapp_business", "otro"]),
  phone: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null
        ? null
        : String(value).trim(),
    z.string().trim().max(40).nullable(),
  ),
});

export type BudgetSharePayload = {
  budget_id: string;
  phone: string | null;
  message: string;
  number_label: string;
  sheet: {
    number: number;
    client_name: string;
    client_phone: string | null;
    client_zone: string | null;
    people_count: number | null;
    effluent_scope: string | null;
    created_at: string;
    valid_until: string | null;
    notes: string | null;
    discount: number;
    additional_cost: number;
    additional_cost_notes: string | null;
    total: number;
    seller_name: string;
    items: Array<{
      description: string;
      quantity: number;
      unit_price: number;
      subtotal: number;
    }>;
  };
};

export async function getBudgetSharePayloadAction(
  budgetId: string,
): Promise<ActionResult<BudgetSharePayload>> {
  const session = await requireUser();
  const idParsed = z.string().uuid().safeParse(budgetId);
  if (!idParsed.success) {
    return fail("Presupuesto inválido.");
  }

  const supabase = await createClient();
  const { data: budget, error } = await supabase
    .from("budgets")
    .select("*")
    .eq("id", budgetId)
    .maybeSingle();

  if (error || !budget) {
    return fail(error?.message ?? "Presupuesto no encontrado.");
  }

  const [{ data: items }, { data: appointment }, { data: seller }] =
    await Promise.all([
      supabase
        .from("budget_items")
        .select("description, quantity, unit_price, subtotal")
        .eq("budget_id", budgetId)
        .order("position"),
      supabase
        .from("appointments")
        .select("starts_at")
        .eq("budget_id", budgetId)
        .maybeSingle(),
      supabase
        .from("profiles")
        .select("full_name")
        .eq("id", budget.seller_id)
        .maybeSingle(),
    ]);

  const input: BudgetMessageInput = {
    number: budget.number,
    client_name: budget.client_name,
    client_zone: budget.client_zone,
    people_count: budget.people_count,
    effluent_scope: budget.effluent_scope,
    created_at: budget.created_at,
    valid_until: budget.valid_until,
    discount: Number(budget.discount),
    additional_cost: Number(budget.additional_cost ?? 0),
    additional_cost_notes: budget.additional_cost_notes,
    total: Number(budget.total),
    notes: budget.notes,
    status: budget.status,
    items: (items ?? []).map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      subtotal: Number(item.subtotal),
    })),
    seller_name: seller?.full_name ?? session.profile.full_name,
    appointment_starts_at: appointment?.starts_at ?? null,
  };

  return ok({
    budget_id: budget.id,
    phone: budget.client_phone,
    message: buildBudgetWhatsAppMessage(input),
    number_label: `P-${String(budget.number).padStart(4, "0")}`,
    sheet: {
      number: budget.number,
      client_name: budget.client_name,
      client_phone: budget.client_phone,
      client_zone: budget.client_zone,
      people_count: budget.people_count,
      effluent_scope: budget.effluent_scope,
      created_at: budget.created_at,
      valid_until: budget.valid_until,
      notes: budget.notes,
      discount: Number(budget.discount),
      additional_cost: Number(budget.additional_cost ?? 0),
      additional_cost_notes: budget.additional_cost_notes,
      total: Number(budget.total),
      seller_name: seller?.full_name ?? session.profile.full_name,
      items: input.items.map((item) => ({
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        subtotal: item.subtotal ?? item.quantity * item.unit_price,
      })),
    },
  });
}

export async function recordBudgetShareAction(input: {
  budget_id: string;
  channel: ShareChannel;
  phone?: string | null;
}): Promise<ActionResult> {
  const session = await requireUser();
  const parsed = shareSchema.safeParse(input);
  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const { error } = await supabase.from("budget_shares").insert({
    budget_id: parsed.data.budget_id,
    shared_by: session.id,
    channel: parsed.data.channel,
    phone: parsed.data.phone,
  });

  if (error) {
    if (error.code === "PGRST205" || error.message.includes("schema cache")) {
      return fail(
        "Falta aplicar la migración budget_shares. Ejecutá supabase/migrations/20261203120000_budget_shares.sql en el SQL Editor.",
      );
    }
    return fail(error.message);
  }

  revalidatePath(`/presupuestos/${parsed.data.budget_id}`);
  revalidatePath("/presupuestos");
  return ok(undefined, "Compartido registrado.");
}
