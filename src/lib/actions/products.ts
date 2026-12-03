"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { fail, ok, type ActionResult } from "@/lib/actions/result";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, "Ingresá el nombre del producto."),
  sku: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null
        ? undefined
        : String(value).trim(),
    z.string().trim().min(1).max(64).optional(),
  ),
  description: z.preprocess(
    (value) =>
      value === "" || value === undefined || value === null
        ? undefined
        : String(value).trim(),
    z.string().trim().max(2000).optional(),
  ),
  unit: z.string().trim().min(1).max(40).default("unidad"),
  sale_price: z.coerce.number().min(0, "El precio de venta no puede ser negativo."),
  cost_price: z.coerce.number().min(0, "El precio de compra no puede ser negativo."),
  is_active: z.preprocess((value) => {
    if (value === true || value === "true" || value === "on" || value === "1") {
      return true;
    }
    if (value === false || value === "false" || value === "0") {
      return false;
    }
    return true;
  }, z.boolean()),
});

async function assertAdmin() {
  return requireUser({ role: "administrador" });
}

export async function createProductAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await assertAdmin();

  const parsed = productSchema.safeParse({
    name: formData.get("name"),
    sku: formData.get("sku"),
    description: formData.get("description"),
    unit: formData.get("unit") || "unidad",
    sale_price: formData.get("sale_price"),
    cost_price: formData.get("cost_price"),
    is_active: formData.get("is_active") ?? true,
  });

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const supabase = await createClient();
  const payload = parsed.data;

  const { data: product, error } = await supabase
    .from("products")
    .insert({
      name: payload.name,
      sku: payload.sku ?? null,
      description: payload.description ?? null,
      unit: payload.unit,
      sale_price: payload.sale_price,
      is_active: payload.is_active,
    })
    .select("id")
    .single();

  if (error || !product) {
    return fail(error?.message ?? "No se pudo crear el producto.");
  }

  const { error: costError } = await supabase.from("product_costs").insert({
    product_id: product.id,
    cost_price: payload.cost_price,
  });

  if (costError) {
    await supabase.from("products").delete().eq("id", product.id);
    return fail(costError.message);
  }

  revalidatePath("/productos");
  return ok(undefined, "Producto creado.");
}

export async function updateProductAction(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  await assertAdmin();

  const parsed = productSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    sku: formData.get("sku"),
    description: formData.get("description"),
    unit: formData.get("unit") || "unidad",
    sale_price: formData.get("sale_price"),
    cost_price: formData.get("cost_price"),
    is_active: formData.get("is_active") ?? true,
  });

  if (!parsed.success) {
    return fail(parsed.error.issues[0]?.message ?? "Datos inválidos.");
  }

  const productId = parsed.data.id;
  if (!productId) {
    return fail("Falta el id del producto.");
  }

  const supabase = await createClient();
  const payload = parsed.data;

  const { error } = await supabase
    .from("products")
    .update({
      name: payload.name,
      sku: payload.sku ?? null,
      description: payload.description ?? null,
      unit: payload.unit,
      sale_price: payload.sale_price,
      is_active: payload.is_active,
    })
    .eq("id", productId);

  if (error) {
    return fail(error.message);
  }

  const { error: costError } = await supabase.from("product_costs").upsert({
    product_id: productId,
    cost_price: payload.cost_price,
  });

  if (costError) {
    return fail(costError.message);
  }

  revalidatePath("/productos");
  return ok(undefined, "Producto actualizado.");
}

export async function setProductActiveAction(
  productId: string,
  isActive: boolean,
): Promise<ActionResult> {
  await assertAdmin();

  const idParsed = z.string().uuid().safeParse(productId);
  if (!idParsed.success) {
    return fail("Producto inválido.");
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("products")
    .update({ is_active: isActive })
    .eq("id", productId);

  if (error) {
    return fail(error.message);
  }

  revalidatePath("/productos");
  return ok(
    undefined,
    isActive ? "Producto activado." : "Producto desactivado.",
  );
}
