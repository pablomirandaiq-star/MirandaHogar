import { Suspense } from "react";

import { CalendarView } from "@/components/calendar/calendar-view";
import { PeriodFilter } from "@/components/filters/period-filter";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BUDGET_SURVEY_SELECT,
  withClientPhone,
} from "@/lib/appointments/phone";
import { requireUser } from "@/lib/auth/session";
import {
  APP_TIME_ZONE,
  periodTarget,
  resolvePeriod,
  zonedDateKey,
} from "@/lib/periods";
import { requestTime } from "@/lib/request-time";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentKind } from "@/types/database";

export default function CalendarioPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Calendario</h1>
        <p className="mt-1 text-sm text-muted">
          Entrevistas e instalaciones en vistas mes, semana y día.
        </p>
      </div>

      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <CalendarioFilters />
      </Suspense>

      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <CalendarioContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function CalendarioFilters() {
  const session = await requireUser();
  const supabase = await createClient();
  const sellersResult =
    session.profile.role === "administrador"
      ? await supabase
          .from("profiles")
          .select("id, full_name")
          .eq("role", "vendedor")
          .order("full_name")
      : { data: [] as Array<{ id: string; full_name: string }> };

  return (
    <PeriodFilter
      showSellerFilter={session.profile.role === "administrador"}
      sellers={sellersResult.data ?? []}
      showAppointmentKindFilter
    />
  );
}

async function CalendarioContent({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const session = await requireUser();
  const now = await requestTime();
  const params = await searchParams;
  const period = resolvePeriod(
    {
      periodo: params.periodo ?? "proximos_14",
      desde: params.desde,
      hasta: params.hasta,
      mes: params.mes,
    },
    now,
  );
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

  const { data: appointments, error } = await request;
  const withPhone = (appointments ?? []).map((row) => withClientPhone(row));

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error.message}
      </div>
    );
  }

  return (
    <CalendarView
      appointments={withPhone}
      initialAnchor={zonedDateKey(now, APP_TIME_ZONE)}
    />
  );
}
