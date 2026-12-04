import { notFound } from "next/navigation";

import { BudgetForm } from "@/components/budgets/budget-form";
import { updateBudgetAction } from "@/lib/actions/budgets";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function EditarPresupuestoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;
  const supabase = await createClient();

  const { data: budget } = await supabase
    .from("budgets")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!budget) notFound();
  if (budget.status === "aprobado") {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
        Este presupuesto ya está aprobado y no se puede editar.
      </div>
    );
  }

  const [{ data: items }, { data: products }] = await Promise.all([
    supabase
      .from("budget_items")
      .select("*")
      .eq("budget_id", id)
      .order("position"),
    supabase
      .from("products")
      .select("id, name, sku, sale_price, unit")
      .eq("is_active", true)
      .order("name"),
  ]);

  const action = updateBudgetAction.bind(null, id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Editar presupuesto
        </h1>
        <p className="mt-1 text-sm text-muted">{budget.client_name}</p>
      </div>
      <BudgetForm
        action={action}
        initialBudget={budget}
        initialItems={items ?? []}
        products={products ?? []}
        submitLabel="Guardar cambios"
      />
    </div>
  );
}
