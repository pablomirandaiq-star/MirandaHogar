import { Suspense } from "react";

import { CalendarView } from "@/components/calendar/calendar-view";
import { PeriodFilter } from "@/components/filters/period-filter";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BUDGET_SURVEY_SELECT,
  withClientPhone,
} from "@/lib/appointments/phone";
import { requireUser } from "@/lib/auth/session";
import { periodTarget, resolvePeriod } from "@/lib/periods";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentKind } from "@/types/database";

export default async function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireUser();
  const params = await searchParams;
  const period = resolvePeriod({
    periodo: params.periodo ?? "proximos_14",
    desde: params.desde,
    hasta: params.hasta,
    mes: params.mes,
  });
  const tipo = params.tipo as AppointmentKind | "todos" | undefined;

  const supabase = await createClient();
  let request = supabase
    .from("appointments")
    .select(`*, budgets(${BUDGET_SURVEY_SELECT})`)
    .order("starts_at", { ascending: true });

  if (
    periodTarget(period.preset) === "appointments" ||
    params.periodo === "rango" ||
    params.periodo === "mes" ||
    params.periodo === "hoy"
  ) {
    request = request.gte("starts_at", period.from).lt("starts_at", period.to);
  }

  if (tipo === "entrevista" || tipo === "instalacion") {
    request = request.eq("kind", tipo);
  }

  if (session.profile.role !== "administrador") {
    request = request.eq("seller_id", session.id);
  } else if (params.vendedor) {
    request = request.eq("seller_id", params.vendedor);
  }

  const [{ data: appointments, error }, sellersResult] = await Promise.all([
    request,
    session.profile.role === "administrador"
      ? supabase
          .from("profiles")
          .select("id, full_name")
          .eq("role", "vendedor")
          .order("full_name")
      : Promise.resolve({
          data: [] as Array<{ id: string; full_name: string }>,
        }),
  ]);

  const withPhone = (appointments ?? []).map((row) => withClientPhone(row));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Calendario</h1>
        <p className="mt-1 text-sm text-muted">
          Entrevistas e instalaciones en vistas mes, semana y día.
        </p>
      </div>

      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <PeriodFilter
          showSellerFilter={session.profile.role === "administrador"}
          sellers={sellersResult.data ?? []}
          showAppointmentKindFilter
        />
      </Suspense>

      {error ? (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error.message}
        </div>
      ) : (
        <CalendarView appointments={withPhone} />
      )}
    </div>
  );
}
