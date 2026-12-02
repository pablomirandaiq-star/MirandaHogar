import { BudgetForm } from "@/components/budgets/budget-form";
import { createBudgetAction } from "@/lib/actions/budgets";

export default function NuevoPresupuestoPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Nuevo presupuesto
        </h1>
        <p className="mt-1 text-sm text-muted">
          Completá los datos del cliente y los ítems.
        </p>
      </div>
      <BudgetForm action={createBudgetAction} submitLabel="Crear presupuesto" />
    </div>
  );
}
