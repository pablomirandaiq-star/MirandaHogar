import Link from "next/link";
import { Suspense } from "react";

import { AppointmentPhone } from "@/components/appointments/appointment-phone";
import { PeriodFilter } from "@/components/filters/period-filter";
import { AppointmentStatusBadge } from "@/components/ui/badge";
import { MetricCard } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/skeleton";
import {
  BUDGET_SURVEY_SELECT,
  withClientPhone,
} from "@/lib/appointments/phone";
import { requireUser } from "@/lib/auth/session";
import { formatDateTime, formatMoney, formatPercent } from "@/lib/format";
import { resolvePeriod } from "@/lib/periods";
import { sumApprovedBudgetMargin } from "@/lib/products/margin";
import { requestTime } from "@/lib/request-time";
import { createClient } from "@/lib/supabase/server";

export default function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Dashboard admin
        </h1>
        <p className="mt-1 text-sm text-muted">
          Métricas globales y por vendedor.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <AdminFilters />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-80 w-full" />}>
        <AdminDashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function AdminFilters() {
  const supabase = await createClient();
  const { data: sellers } = await supabase
    .from("profiles")
    .select("id, full_name")
    .eq("role", "vendedor")
    .order("full_name");

  return <PeriodFilter showSellerFilter sellers={sellers ?? []} />;
}

async function AdminDashboardContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireUser({ role: "administrador" });
  const now = await requestTime();
  const params = await searchParams;
  const period = resolvePeriod(
    {
      periodo: params.periodo,
      desde: params.desde,
      hasta: params.hasta,
      mes: params.mes,
    },
    now,
  );
  const supabase = await createClient();

  const [{ data: metrics, error }, appointmentsResult] = await Promise.all([
    supabase.rpc("budget_metrics", {
      p_from: period.from,
      p_to: period.to,
      p_seller_id: params.vendedor || null,
    }),
    (() => {
      let query = supabase
        .from("appointments")
        .select(`*, budgets(${BUDGET_SURVEY_SELECT})`)
        .eq("status", "agendada")
        .gte("starts_at", now.toISOString())
        .order("starts_at", { ascending: true })
        .limit(5);
      if (params.vendedor) {
        query = query.eq("seller_id", params.vendedor);
      }
      return query;
    })(),
  ]);

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error.message}
      </div>
    );
  }

  const upcoming = (appointmentsResult.data ?? []).map((row) =>
    withClientPhone(row),
  );

  let approvedQuery = supabase
    .from("budgets")
    .select(
      "id, budget_items(quantity, unit_price, budget_item_costs(unit_cost))",
    )
    .eq("status", "aprobado")
    .gte("created_at", period.from)
    .lt("created_at", period.to);

  if (params.vendedor) {
    approvedQuery = approvedQuery.eq("seller_id", params.vendedor);
  }

  const { data: approvedBudgets } = await approvedQuery;

  const marginLines =
    approvedBudgets?.flatMap((budget) =>
      (budget.budget_items ?? []).map((item) => {
        const costRow = Array.isArray(item.budget_item_costs)
          ? item.budget_item_costs[0]
          : item.budget_item_costs;
        return {
          quantity: Number(item.quantity),
          unit_price: Number(item.unit_price),
          unit_cost:
            costRow && typeof costRow === "object" && "unit_cost" in costRow
              ? Number(costRow.unit_cost)
              : null,
        };
      }),
    ) ?? [];

  const approvedMargin = sumApprovedBudgetMargin(marginLines);

  const rows = metrics ?? [];
  const totals = rows.reduce(
    (acc, row) => {
      acc.total += Number(row.total_count);
      acc.aprobado += Number(row.aprobado_count);
      acc.pendiente += Number(row.pendiente_count);
      acc.rechazado += Number(row.rechazado_count);
      acc.monto += Number(row.total_amount);
      acc.montoAprobado += Number(row.aprobado_amount);
      acc.citas += Number(row.citas_agendadas);
      return acc;
    },
    {
      total: 0,
      aprobado: 0,
      pendiente: 0,
      rechazado: 0,
      monto: 0,
      montoAprobado: 0,
      citas: 0,
    },
  );

  const conversion =
    totals.total === 0 ? 0 : (totals.aprobado / totals.total) * 100;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard label="Presupuestos" value={String(totals.total)} />
        <MetricCard
          label="Aprobados"
          value={String(totals.aprobado)}
          highlight
        />
        <MetricCard label="Pendientes" value={String(totals.pendiente)} />
        <MetricCard label="Rechazados" value={String(totals.rechazado)} />
        <MetricCard label="Conversión" value={formatPercent(conversion)} />
        <MetricCard label="Monto total" value={formatMoney(totals.monto)} />
        <MetricCard
          label="Monto aprobado"
          value={formatMoney(totals.montoAprobado)}
          highlight
        />
        <MetricCard label="Citas agendadas" value={String(totals.citas)} />
        <MetricCard
          label="Margen estimado (aprobados)"
          value={formatMoney(approvedMargin.margin)}
          highlight
        />
        <MetricCard
          label="Margen % (aprobados)"
          value={
            approvedMargin.percent === null
              ? "—"
              : formatPercent(approvedMargin.percent)
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="Sin datos en el período"
          description="Cuando los vendedores carguen presupuestos, van a aparecer acá."
        />
      ) : (
        <>
          <div className="hidden overflow-hidden rounded-2xl border border-border md:block">
            <table className="min-w-full divide-y divide-border text-sm">
              <thead className="bg-celeste-claro/60">
                <tr>
                  <th className="px-4 py-3 text-left font-medium">Vendedor</th>
                  <th className="px-4 py-3 text-left font-medium">Creados</th>
                  <th className="px-4 py-3 text-left font-medium">Aprobados</th>
                  <th className="px-4 py-3 text-left font-medium">Pendientes</th>
                  <th className="px-4 py-3 text-left font-medium">Rechazados</th>
                  <th className="px-4 py-3 text-left font-medium">Conversión</th>
                  <th className="px-4 py-3 text-left font-medium">Monto aprob.</th>
                  <th className="px-4 py-3 text-left font-medium">Citas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-white">
                {rows.map((row) => (
                  <tr key={row.seller_id}>
                    <td className="px-4 py-3 font-medium">{row.seller_name}</td>
                    <td className="px-4 py-3">{row.total_count}</td>
                    <td className="px-4 py-3">{row.aprobado_count}</td>
                    <td className="px-4 py-3">{row.pendiente_count}</td>
                    <td className="px-4 py-3">{row.rechazado_count}</td>
                    <td className="px-4 py-3">
                      {formatPercent(Number(row.conversion_rate))}
                    </td>
                    <td className="px-4 py-3">
                      {formatMoney(row.aprobado_amount)}
                    </td>
                    <td className="px-4 py-3">{row.citas_agendadas}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {rows.map((row) => (
              <div
                key={row.seller_id}
                className="rounded-2xl border border-border bg-white p-4"
              >
                <p className="font-semibold">{row.seller_name}</p>
                <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <dt className="text-muted">Creados</dt>
                    <dd>{row.total_count}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Aprobados</dt>
                    <dd>{row.aprobado_count}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Pendientes</dt>
                    <dd>{row.pendiente_count}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Rechazados</dt>
                    <dd>{row.rechazado_count}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Conversión</dt>
                    <dd>{formatPercent(Number(row.conversion_rate))}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">Monto aprob.</dt>
                    <dd>{formatMoney(row.aprobado_amount)}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Próximas citas</h2>
          <Link href="/calendario" className="text-sm font-medium text-celeste">
            Ver calendario
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState
            title="No hay citas próximas"
            description="Las citas agendadas aparecen acá."
          />
        ) : (
          <div className="grid gap-3">
            {upcoming.map((appointment) => (
              <div
                key={appointment.id}
                className="flex flex-col gap-2 rounded-2xl border border-border bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{appointment.title}</p>
                  <p className="text-sm text-muted">{appointment.client_name}</p>
                  <div className="mt-1">
                    <AppointmentPhone
                      phone={appointment.client_phone}
                      budgetId={appointment.budget_id}
                      compact
                    />
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {formatDateTime(appointment.starts_at)}
                  </p>
                </div>
                <AppointmentStatusBadge status={appointment.status} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
