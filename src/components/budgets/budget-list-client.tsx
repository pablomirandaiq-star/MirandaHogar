"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Share2 } from "lucide-react";

import { BudgetStatusSelect } from "@/components/budgets/budget-status-select";
import { ShareBudgetDialog } from "@/components/budgets/share-budget-modal";
import { ClientPhone } from "@/components/ui/client-phone";
import { BudgetStatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { matchesBudgetSearch } from "@/lib/budget-message";
import { formatBudgetNumber, formatDate, formatMoney } from "@/lib/format";
import type { Budget, BudgetStatus } from "@/types/database";

export function BudgetListClient({
  budgets,
  initialQuery,
  initialStatus,
  initialZone,
}: {
  budgets: Budget[];
  initialQuery: string;
  initialStatus: string;
  initialZone: string;
}) {
  const [shareBudgetId, setShareBudgetId] = useState<string | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<
    Record<string, BudgetStatus>
  >({});

  const filtered = useMemo(() => {
    const zoneFilter = initialZone.trim().toLowerCase();
    return budgets.filter((budget) => {
      if (zoneFilter) {
        if (!(budget.client_zone ?? "").toLowerCase().includes(zoneFilter)) {
          return false;
        }
      }
      return matchesBudgetSearch(budget, initialQuery);
    });
  }, [budgets, initialQuery, initialZone]);

  function currentStatus(budget: Budget): BudgetStatus {
    return statusOverrides[budget.id] ?? (budget.status as BudgetStatus);
  }

  function Actions({ budget }: { budget: Budget }) {
    const status = currentStatus(budget);
    return (
      <div className="flex flex-col gap-2 sm:min-w-[160px]">
        <BudgetStatusSelect
          budgetId={budget.id}
          status={status}
          onStatusChange={(next) =>
            setStatusOverrides((current) => ({
              ...current,
              [budget.id]: next,
            }))
          }
        />
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setShareBudgetId(budget.id)}
        >
          <Share2 className="h-4 w-4" />
          Compartir
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <form className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <input
          name="q"
          defaultValue={initialQuery}
          placeholder="Buscar por cliente, teléfono, localidad, título o número"
          className="w-full rounded-xl border border-border px-3 py-2.5 text-sm sm:min-w-[240px] sm:flex-1"
        />
        <input
          name="zona"
          defaultValue={initialZone}
          placeholder="Filtrar por localidad"
          className="w-full rounded-xl border border-border px-3 py-2.5 text-sm sm:w-48"
        />
        <select
          name="estado"
          defaultValue={initialStatus}
          className="rounded-xl border border-border px-3 py-2.5 text-sm"
        >
          <option value="">Todos los estados</option>
          <option value="borrador">Borrador</option>
          <option value="pendiente">Pendiente</option>
          <option value="entrevista">Entrevista</option>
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

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-celeste-claro/40 px-6 py-10 text-center text-sm text-muted">
          No hay presupuestos que coincidan con la búsqueda.
        </div>
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-border md:block">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-celeste-claro/60">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Número</th>
                  <th className="px-4 py-3 text-left font-medium">Cliente</th>
                  <th className="px-4 py-3 text-left font-medium">Teléfono</th>
                  <th className="px-4 py-3 text-left font-medium">Localidad</th>
                  <th className="px-4 py-3 text-left font-medium">Título</th>
                  <th className="px-4 py-3 text-left font-medium">Estado</th>
                  <th className="px-4 py-3 text-left font-medium">Total</th>
                  <th className="px-4 py-3 text-left font-medium">Creado</th>
                  <th className="px-4 py-3 text-left font-medium">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {filtered.map((budget) => {
                  const status = currentStatus(budget);
                  return (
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
                      <td className="px-4 py-3">
                        <ClientPhone
                          phone={budget.client_phone}
                          onShare={() => setShareBudgetId(budget.id)}
                          compact
                        />
                      </td>
                      <td className="px-4 py-3">
                        {budget.client_zone ? (
                          <span className="inline-flex rounded-lg bg-celeste-claro px-2 py-0.5 text-xs font-medium text-celeste">
                            {budget.client_zone}
                          </span>
                        ) : (
                          <span className="text-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">{budget.title}</td>
                      <td className="px-4 py-3">
                        <BudgetStatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3">
                        {formatMoney(budget.total)}
                      </td>
                      <td className="px-4 py-3">
                        {formatDate(budget.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <Actions budget={budget} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {filtered.map((budget) => {
              const status = currentStatus(budget);
              return (
                <div
                  key={budget.id}
                  className="rounded-2xl border border-border bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Link
                        href={`/presupuestos/${budget.id}`}
                        className="text-sm font-semibold text-celeste"
                      >
                        {formatBudgetNumber(budget.number)}
                      </Link>
                      <p className="mt-1 font-medium">{budget.client_name}</p>
                      <div className="mt-1">
                        <ClientPhone
                          phone={budget.client_phone}
                          onShare={() => setShareBudgetId(budget.id)}
                          compact
                        />
                      </div>
                      {budget.client_zone ? (
                        <span className="mt-2 inline-flex rounded-lg bg-celeste-claro px-2 py-0.5 text-xs font-medium text-celeste">
                          {budget.client_zone}
                        </span>
                      ) : null}
                      <p className="mt-1 text-sm text-muted">{budget.title}</p>
                    </div>
                    <BudgetStatusBadge status={status} />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 text-sm">
                    <span>{formatMoney(budget.total)}</span>
                    <span className="text-muted">
                      {formatDate(budget.created_at)}
                    </span>
                  </div>
                  <div className="mt-3">
                    <Actions budget={budget} />
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {shareBudgetId ? (
        <ShareBudgetDialog
          budgetId={shareBudgetId}
          open
          onClose={() => setShareBudgetId(null)}
        />
      ) : null}
    </div>
  );
}
