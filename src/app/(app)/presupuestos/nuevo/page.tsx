import { BudgetForm } from "@/components/budgets/budget-form";
import { createBudgetAction } from "@/lib/actions/budgets";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export default async function NuevoPresupuestoPage() {
  await requireUser();
  const supabase = await createClient();
  const { data: products } = await supabase
    .from("products")
    .select("id, name, sku, sale_price, unit")
    .eq("is_active", true)
    .order("name");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nuevo presupuesto
        </h1>
        <p className="mt-1 text-sm text-muted">
          Completá los datos del cliente y los ítems. Podés elegir productos
          del catálogo o cargar un ítem libre.
        </p>
      </div>
      <BudgetForm
        action={createBudgetAction}
        products={products ?? []}
        submitLabel="Crear presupuesto"
      />
    </div>
  );
}
