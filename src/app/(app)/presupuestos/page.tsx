import Link from "next/link";
import { Suspense } from "react";

import { BudgetListClient } from "@/components/budgets/budget-list-client";
import { PeriodFilter } from "@/components/filters/period-filter";
import { EmptyState, Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { periodTarget, resolvePeriod } from "@/lib/periods";
import { requestTime } from "@/lib/request-time";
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
            Creá, editá, aprobá y compartí presupuestos.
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
  const status = params.estado as BudgetStatus | undefined;
  const query = params.q?.trim() ?? "";
  const zone = params.zona?.trim() ?? "";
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

  if (zone) {
    request = request.ilike("client_zone", `%${zone}%`);
  }

  if (session.profile.role !== "administrador") {
    request = request.eq("seller_id", session.id);
  } else if (params.vendedor) {
    request = request.eq("seller_id", params.vendedor);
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
    <BudgetListClient
      budgets={data}
      initialQuery={query}
      initialStatus={status ?? ""}
      initialZone={zone}
    />
  );
}
