import Link from "next/link";
import { Suspense } from "react";

import { AppointmentPhone } from "@/components/appointments/appointment-phone";
import { PeriodFilter } from "@/components/filters/period-filter";
import { AppointmentStatusBadge } from "@/components/ui/badge";
import { MetricCard } from "@/components/ui/card";
import { EmptyState, Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import {
  BUDGET_SURVEY_SELECT,
  withClientPhone,
} from "@/lib/appointments/phone";
import { formatDateTime, formatMoney, formatPercent } from "@/lib/format";
import { resolvePeriod } from "@/lib/periods";
import { requestTime } from "@/lib/request-time";
import { createClient } from "@/lib/supabase/server";

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">
          Tus métricas y próximas citas.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <PeriodFilter />
      </Suspense>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <DashboardContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireUser({ role: "vendedor" });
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

  const [{ data: metrics }, { data: appointments }] = await Promise.all([
    supabase.rpc("budget_metrics", {
      p_from: period.from,
      p_to: period.to,
      p_seller_id: session.id,
    }),
    supabase
      .from("appointments")
      .select(`*, budgets(${BUDGET_SURVEY_SELECT})`)
      .eq("seller_id", session.id)
      .eq("status", "agendada")
      .gte("starts_at", now.toISOString())
      .order("starts_at", { ascending: true })
      .limit(5),
  ]);

  const mine = metrics?.[0];
  const upcoming = (appointments ?? []).map((row) => withClientPhone(row));

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Presupuestos creados"
          value={String(mine?.total_count ?? 0)}
        />
        <MetricCard
          label="Aprobados"
          value={String(mine?.aprobado_count ?? 0)}
          highlight
        />
        <MetricCard
          label="Pendientes"
          value={String(mine?.pendiente_count ?? 0)}
        />
        <MetricCard
          label="Rechazados"
          value={String(mine?.rechazado_count ?? 0)}
        />
        <MetricCard
          label="Conversión"
          value={formatPercent(Number(mine?.conversion_rate ?? 0))}
        />
        <MetricCard
          label="Monto presupuestado"
          value={formatMoney(mine?.total_amount ?? 0)}
        />
        <MetricCard
          label="Monto aprobado"
          value={formatMoney(mine?.aprobado_amount ?? 0)}
          highlight
        />
        <MetricCard
          label="Citas agendadas"
          value={String(mine?.citas_agendadas ?? 0)}
        />
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Próximas citas</h2>
          <Link href="/calendario" className="text-sm font-medium text-celeste">
            Ver calendario
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState
            title="No tenés citas próximas"
            description="Cuando apruebes un presupuesto, la cita aparece acá."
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
