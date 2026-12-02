import Link from "next/link";
import { Suspense } from "react";

import { PeriodFilter } from "@/components/filters/period-filter";
import { BudgetStatusBadge } from "@/components/ui/badge";
import { EmptyState, Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { formatBudgetNumber, formatDate, formatMoney } from "@/lib/format";
import { periodTarget, resolvePeriod } from "@/lib/periods";
import { createClient } from "@/lib/supabase/server";
import type { BudgetStatus } from "@/types/database";

export default async function PresupuestosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Presupuestos</h1>
          <p className="mt-1 text-sm text-muted">
            Creá, editá y aprobá presupuestos.
          </p>
        </div>
        <Link
          href="/presupuestos/nuevo"
          className="inline-flex items-center justify-center rounded-xl bg-brand-gradient px-4 py-2.5 text-sm font-medium text-white"
        >
          Nuevo presupuesto
        </Link>
      </div>

      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <PeriodFilter />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <BudgetList searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function BudgetList({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireUser();
  const params = await searchParams;
  const period = resolvePeriod({
    periodo: params.periodo,
    desde: params.desde,
    hasta: params.hasta,
    mes: params.mes,
  });
  const status = params.estado as BudgetStatus | undefined;
  const query = params.q?.trim() ?? "";
  const supabase = await createClient();

  let request = supabase
    .from("budgets")
    .select("*")
    .order("created_at", { ascending: false });

  if (periodTarget(period.preset) === "budgets") {
    request = request.gte("created_at", period.from).lt("created_at", period.to);
  }

  if (status) {
    request = request.eq("status", status);
  }

  if (session.profile.role !== "administrador") {
    request = request.eq("seller_id", session.id);
  } else if (params.vendedor) {
    request = request.eq("seller_id", params.vendedor);
  }

  if (query) {
    request = request.or(
      `client_name.ilike.%${query}%,title.ilike.%${query}%,number.eq.${Number(query) || 0}`,
    );
  }

  const { data, error } = await request;

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error.message}
      </div>
    );
  }

  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="No hay presupuestos"
        description="Probá otro filtro o creá el primero."
        action={
          <Link
            href="/presupuestos/nuevo"
            className="rounded-xl bg-brand-gradient px-4 py-2 text-sm font-medium text-white"
          >
            Nuevo presupuesto
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      <form className="flex flex-col gap-2 sm:flex-row">
        <input
          name="q"
          defaultValue={query}
          placeholder="Buscar por cliente, título o número"
          className="w-full rounded-xl border border-border px-3 py-2.5 text-sm"
        />
        <select
          name="estado"
          defaultValue={status ?? ""}
          className="rounded-xl border border-border px-3 py-2.5 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="borrador">Borrador</option>
          <option value="pendiente">Pendiente</option>
          <option value="aprobado">Aprobado</option>
          <option value="rechazado">Rechazado</option>
          <option value="cancelado">Cancelado</option>
        </select>
        <button
          type="submit"
          className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-celeste-claro"
        >
          Filtrar
        </button>
      </form>

      <div className="hidden overflow-hidden rounded-2xl border border-border md:block">
        <table className="min-w-full divide-y divide-border text-sm">
          <thead className="bg-celeste-claro/60">
            <tr>
              <th className="px-4 py-3 text-left font-medium">Número</th>
              <th className="px-4 py-3 text-left font-medium">Cliente</th>
              <th className="px-4 py-3 text-left font-medium">Título</th>
              <th className="px-4 py-3 text-left font-medium">Estado</th>
              <th className="px-4 py-3 text-left font-medium">Total</th>
              <th className="px-4 py-3 text-left font-medium">Creado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-white">
            {data.map((budget) => (
              <tr key={budget.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link
                    href={`/presupuestos/${budget.id}`}
                    className="font-medium text-celeste"
                  >
                    {formatBudgetNumber(budget.number)}
                  </Link>
                </td>
                <td className="px-4 py-3">{budget.client_name}</td>
                <td className="px-4 py-3">{budget.title}</td>
                <td className="px-4 py-3">
                  <BudgetStatusBadge status={budget.status} />
                </td>
                <td className="px-4 py-3">{formatMoney(budget.total)}</td>
                <td className="px-4 py-3">{formatDate(budget.created_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="grid gap-3 md:hidden">
        {data.map((budget) => (
          <Link
            key={budget.id}
            href={`/presupuestos/${budget.id}`}
            className="rounded-2xl border border-border bg-white p-4 shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-celeste">
                  {formatBudgetNumber(budget.number)}
                </p>
                <p className="mt-1 font-medium">{budget.client_name}</p>
                <p className="text-sm text-muted">{budget.title}</p>
              </div>
              <BudgetStatusBadge status={budget.status} />
            </div>
            <div className="mt-3 flex items-center justify-between text-sm">
              <span>{formatMoney(budget.total)}</span>
              <span className="text-muted">{formatDate(budget.created_at)}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
