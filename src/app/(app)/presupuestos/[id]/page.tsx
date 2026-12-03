import Link from "next/link";
import { notFound } from "next/navigation";

import {
  ApproveBudgetButton,
  ScheduleInterviewButton,
} from "@/components/budgets/approve-budget-modal";
import { BudgetDetailPhone } from "@/components/budgets/budget-detail-phone";
import { ShareBudgetButton } from "@/components/budgets/share-budget-modal";
import {
  AppointmentKindBadge,
  AppointmentStatusBadge,
  BudgetStatusBadge,
} from "@/components/ui/badge";
import { appointmentKindLabel } from "@/lib/appointments/phone";
import { Card } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/session";
import {
  formatCesspoolLabel,
  formatConnectionLabel,
  formatEffluentScopeLabel,
  formatVirginConnectionLabel,
  formatVirginLandLabel,
  formatYesNo,
} from "@/lib/budgets/survey-schema";
import {
  formatBudgetNumber,
  formatDate,
  formatDateTime,
  formatDayMonthTime,
  formatMoney,
} from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export default async function PresupuestoDetailPage({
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

  const [itemsResult, appointmentsResult, shareResult] = await Promise.all([
    supabase
      .from("budget_items")
      .select("*")
      .eq("budget_id", id)
      .order("position"),
    supabase
      .from("appointments")
      .select("*")
      .eq("budget_id", id)
      .order("starts_at", { ascending: true }),
    supabase
      .from("budget_shares")
      .select("created_at, channel")
      .eq("budget_id", id)
      .in("channel", ["whatsapp", "whatsapp_business"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const items = itemsResult.data;
  const appointments = appointmentsResult.data ?? [];
  const hasInterview = appointments.some((item) => item.kind === "entrevista");
  const hasInstall = appointments.some((item) => item.kind === "instalacion");
  const lastShare = shareResult.error ? null : shareResult.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-medium text-celeste">
            {formatBudgetNumber(budget.number)}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {budget.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <BudgetStatusBadge status={budget.status} />
            <span className="text-sm text-muted">
              Creado {formatDate(budget.created_at)}
            </span>
          </div>
          {lastShare ? (
            <p className="mt-2 text-sm text-muted">
              Compartido por WhatsApp el{" "}
              {formatDayMonthTime(lastShare.created_at)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <ShareBudgetButton budgetId={budget.id} />
          {budget.status !== "aprobado" ? (
            <>
              <Link
                href={`/presupuestos/${budget.id}/editar`}
                className="rounded-xl border border-border px-4 py-2.5 text-sm font-medium hover:bg-celeste-claro"
              >
                Editar
              </Link>
              {!hasInterview ? (
                <ScheduleInterviewButton budgetId={budget.id} />
              ) : null}
              {!hasInstall ? (
                <ApproveBudgetButton budgetId={budget.id} />
              ) : null}
            </>
          ) : null}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">Cliente</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted">Nombre</dt>
              <dd>{budget.client_name}</dd>
            </div>
            <div>
              <dt className="text-muted">Teléfono</dt>
              <dd className="mt-1">
                <BudgetDetailPhone
                  phone={budget.client_phone}
                  budgetId={budget.id}
                />
              </dd>
            </div>
            {budget.client_email ? (
              <div>
                <dt className="text-muted">Email</dt>
                <dd>{budget.client_email}</dd>
              </div>
            ) : null}
            {budget.client_zone ? (
              <div>
                <dt className="text-muted">Localidad</dt>
                <dd>{budget.client_zone}</dd>
              </div>
            ) : null}
            {budget.client_address ? (
              <div>
                <dt className="text-muted">Dirección</dt>
                <dd>{budget.client_address}</dd>
              </div>
            ) : null}
            {budget.client_cross_streets ? (
              <div>
                <dt className="text-muted">Entrecalles</dt>
                <dd>{budget.client_cross_streets}</dd>
              </div>
            ) : null}
            {budget.client_maps_url ? (
              <div>
                <dt className="text-muted">Google Maps</dt>
                <dd>
                  <a
                    href={budget.client_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-celeste hover:underline"
                  >
                    Abrir mapa
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card>
          <h2 className="font-semibold">Datos del terreno</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted">Cantidad de personas</dt>
              <dd>
                {budget.people_count != null ? budget.people_count : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Efluentes</dt>
              <dd>
                {formatEffluentScopeLabel(budget.effluent_scope) ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Terreno virgen</dt>
              <dd>{formatVirginLandLabel(budget.is_virgin_land) ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted">Vivienda</dt>
              <dd>{formatYesNo(budget.has_housing) ?? "—"}</dd>
            </div>
            {budget.has_housing === true ? (
              <div>
                <dt className="text-muted">Conexión</dt>
                <dd>
                  {formatConnectionLabel(budget.housing_connection) ?? "—"}
                </dd>
              </div>
            ) : null}
            {budget.has_housing == null &&
            formatVirginConnectionLabel(budget.virgin_land_connection) ? (
              <div>
                <dt className="text-muted">Conexión</dt>
                <dd>
                  {formatVirginConnectionLabel(budget.virgin_land_connection)}
                </dd>
              </div>
            ) : null}
            <div>
              <dt className="text-muted">Pozo ciego actual</dt>
              <dd>{formatCesspoolLabel(budget.has_cesspool) ?? "—"}</dd>
            </div>
            {budget.notes ? (
              <div>
                <dt className="text-muted">Observaciones</dt>
                <dd className="whitespace-pre-wrap">{budget.notes}</dd>
              </div>
            ) : null}
          </dl>
        </Card>

        <Card>
          <h2 className="font-semibold">Totales</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted">Descuento</dt>
              <dd>{formatMoney(budget.discount)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted">Costos adicionales</dt>
              <dd>{formatMoney(budget.additional_cost ?? 0)}</dd>
            </div>
            {budget.additional_cost_notes ? (
              <div>
                <dt className="text-muted">Observación del adicional</dt>
                <dd className="whitespace-pre-wrap">
                  {budget.additional_cost_notes}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatMoney(budget.total)}</dd>
            </div>
            {budget.approved_at ? (
              <div>
                <dt className="text-muted">Aprobado</dt>
                <dd>{formatDateTime(budget.approved_at)}</dd>
              </div>
            ) : null}
          </dl>
        </Card>
      </div>

      <Card>
        <h2 className="font-semibold">Ítems</h2>
        <div className="mt-3 divide-y divide-border">
          {(items ?? []).map((item) => (
            <div
              key={item.id}
              className="flex flex-col gap-1 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="font-medium">{item.description}</p>
                <p className="text-muted">
                  {item.quantity} × {formatMoney(item.unit_price)}
                </p>
              </div>
              <p className="font-medium">{formatMoney(item.subtotal)}</p>
            </div>
          ))}
        </div>
      </Card>

      {appointments.length > 0 ? (
        <div className="space-y-3">
          {appointments.map((appointment) => (
            <Card key={appointment.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-semibold">
                    {appointmentKindLabel(appointment.kind)}
                  </h2>
                  <p className="mt-1 text-sm text-muted">{appointment.title}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <AppointmentKindBadge kind={appointment.kind} />
                  <AppointmentStatusBadge status={appointment.status} />
                </div>
              </div>
              <dl className="mt-3 space-y-2 text-sm">
                <div>
                  <dt className="text-muted">Inicio</dt>
                  <dd>{formatDateTime(appointment.starts_at)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Fin</dt>
                  <dd>{formatDateTime(appointment.ends_at)}</dd>
                </div>
                {appointment.client_phone ? (
                  <div>
                    <dt className="text-muted">Teléfono</dt>
                    <dd>{appointment.client_phone}</dd>
                  </div>
                ) : null}
                {appointment.address ? (
                  <div>
                    <dt className="text-muted">Dirección</dt>
                    <dd>{appointment.address}</dd>
                  </div>
                ) : null}
                {appointment.cross_streets ? (
                  <div>
                    <dt className="text-muted">Entrecalles</dt>
                    <dd>{appointment.cross_streets}</dd>
                  </div>
                ) : null}
                {appointment.maps_url ? (
                  <div>
                    <dt className="text-muted">Google Maps</dt>
                    <dd>
                      <a
                        href={appointment.maps_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-celeste hover:underline"
                      >
                        Abrir mapa
                      </a>
                    </dd>
                  </div>
                ) : null}
                {appointment.notes ? (
                  <div>
                    <dt className="text-muted">Notas</dt>
                    <dd>{appointment.notes}</dd>
                  </div>
                ) : null}
              </dl>
              <Link
                href="/calendario"
                className="mt-4 inline-flex text-sm font-medium text-celeste"
              >
                Ver en calendario
              </Link>
            </Card>
          ))}
        </div>
      ) : null}
    </div>
  );
}
