"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";

import { AppointmentPhone } from "@/components/appointments/appointment-phone";
import { updateAppointmentAction } from "@/lib/actions/appointments";
import {
  AppointmentKindBadge,
  AppointmentStatusBadge,
} from "@/components/ui/badge";
import { appointmentKindLabel } from "@/lib/appointments/phone";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  formatCesspoolLabel,
  formatConnectionLabel,
  formatEffluentScopeLabel,
  formatVirginConnectionLabel,
  formatVirginLandLabel,
  formatYesNo,
} from "@/lib/budgets/survey-schema";
import { formatDateTime } from "@/lib/format";
import {
  APP_TIME_ZONE,
  addDaysToDateKey,
  zonedDateKey,
  zonedWallTimeToUtcIso,
} from "@/lib/periods";
import type { AppointmentWithClientPhone } from "@/types/database";

type ViewMode = "mes" | "semana" | "dia";

function startOfWeek(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  const day = utc.getUTCDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDaysToDateKey(dateKey, diff);
}

function monthMatrix(monthKey: string): string[][] {
  const first = `${monthKey}-01`;
  const start = startOfWeek(first);
  const weeks: string[][] = [];
  let cursor = start;
  for (let w = 0; w < 6; w += 1) {
    const week: string[] = [];
    for (let d = 0; d < 7; d += 1) {
      week.push(cursor);
      cursor = addDaysToDateKey(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function CalendarView({
  appointments,
  initialAnchor,
}: {
  appointments: AppointmentWithClientPhone[];
  /** Fecha ancla del request (YYYY-MM-DD); evita `new Date()` en el prerender. */
  initialAnchor: string;
}) {
  const [mode, setMode] = useState<ViewMode>("mes");
  const [anchor, setAnchor] = useState(initialAnchor);
  const [selected, setSelected] = useState<AppointmentWithClientPhone | null>(
    null,
  );
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const monthKey = anchor.slice(0, 7);
  const weekStart = startOfWeek(anchor);

  const byDay = useMemo(() => {
    const map = new Map<string, AppointmentWithClientPhone[]>();
    for (const appointment of appointments) {
      const key = zonedDateKey(new Date(appointment.starts_at), APP_TIME_ZONE);
      const list = map.get(key) ?? [];
      list.push(appointment);
      map.set(key, list);
    }
    return map;
  }, [appointments]);

  const visibleDays =
    mode === "mes"
      ? monthMatrix(monthKey).flat()
      : mode === "semana"
        ? Array.from({ length: 7 }, (_, i) => addDaysToDateKey(weekStart, i))
        : [anchor];

  function shift(amount: number) {
    if (mode === "mes") {
      const [y, m] = monthKey.split("-").map(Number);
      const next = new Date(Date.UTC(y, m - 1 + amount, 1));
      setAnchor(
        `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-01`,
      );
      return;
    }
    setAnchor(addDaysToDateKey(anchor, mode === "semana" ? amount * 7 : amount));
  }

  function saveSelected(form: FormData) {
    if (!selected) return;
    setError(null);
    const date = String(form.get("date") ?? "");
    const startTime = String(form.get("start") ?? "");
    const endTime = String(form.get("end") ?? "");
    const status = String(form.get("status") ?? selected.status);
    const notes = String(form.get("notes") ?? "");

    startTransition(async () => {
      const startsAt = zonedWallTimeToUtcIso(date, `${startTime}:00`);
      let endsAt = zonedWallTimeToUtcIso(date, `${endTime}:00`);
      if (endsAt <= startsAt) {
        endsAt = zonedWallTimeToUtcIso(addDaysToDateKey(date, 1), `${endTime}:00`);
      }

      const result = await updateAppointmentAction({
        id: selected.id,
        starts_at: startsAt,
        ends_at: endsAt,
        status: status as AppointmentWithClientPhone["status"],
        notes,
      });

      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSelected(null);
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2">
          {(["mes", "semana", "dia"] as ViewMode[]).map((item) => (
            <Button
              key={item}
              size="sm"
              variant={mode === item ? "primary" : "secondary"}
              onClick={() => setMode(item)}
            >
              {item === "mes" ? "Mes" : item === "semana" ? "Semana" : "Día"}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => shift(-1)}>
            Anterior
          </Button>
          <p className="min-w-28 text-center text-sm font-medium capitalize">
            {mode === "mes" ? monthKey : anchor}
          </p>
          <Button size="sm" variant="secondary" onClick={() => shift(1)}>
            Siguiente
          </Button>
        </div>
      </div>

      {mode === "mes" ? (
        <div className="overflow-hidden rounded-2xl border border-border bg-white">
          <div className="grid grid-cols-7 border-b border-border bg-celeste-claro/50 text-center text-xs font-medium">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((day) => (
              <div key={day} className="px-1 py-2">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7">
            {monthMatrix(monthKey)
              .flat()
              .map((day) => {
                const items = byDay.get(day) ?? [];
                const inMonth = day.startsWith(monthKey);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setMode("dia");
                      setAnchor(day);
                    }}
                    className={`min-h-24 border-r border-b border-border p-2 text-left align-top ${
                      inMonth ? "bg-white" : "bg-slate-50 text-muted"
                    }`}
                  >
                    <p className="text-xs font-medium">{day.slice(8)}</p>
                    <div className="mt-1 space-y-1">
                      {items.slice(0, 3).map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          className={`block w-full truncate rounded-md px-1.5 py-0.5 text-[10px] text-white ${
                            item.kind === "entrevista"
                              ? "bg-violet-600"
                              : "bg-brand-gradient"
                          }`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelected(item);
                          }}
                        >
                          {appointmentKindLabel(item.kind)} · {item.client_name}
                        </button>
                      ))}
                      {items.length > 3 ? (
                        <p className="text-[10px] text-muted">
                          +{items.length - 3} más
                        </p>
                      ) : null}
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      ) : (
        <div className="grid gap-3">
          {visibleDays.map((day) => {
            const items = byDay.get(day) ?? [];
            return (
              <section
                key={day}
                className="rounded-2xl border border-border bg-white p-4"
              >
                <h3 className="text-sm font-semibold">{day}</h3>
                {items.length === 0 ? (
                  <p className="mt-2 text-sm text-muted">Sin citas</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelected(item)}
                        className="flex w-full items-start justify-between gap-3 rounded-xl border border-border px-3 py-3 text-left hover:bg-celeste-claro/50"
                      >
                        <div>
                          <p className="font-medium">{item.title}</p>
                          <p className="text-sm text-muted">{item.client_name}</p>
                          <p className="text-xs text-muted">
                            {formatDateTime(item.starts_at)} —{" "}
                            {formatDateTime(item.ends_at)}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1">
                          <AppointmentKindBadge kind={item.kind} />
                          <AppointmentStatusBadge status={item.status} />
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.title ?? "Cita"}
        description={selected?.client_name}
      >
        {selected ? (
          <form action={saveSelected} className="space-y-4">
            {error ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
                {error}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <AppointmentKindBadge kind={selected.kind} />
              <AppointmentStatusBadge status={selected.status} />
            </div>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-xs text-muted">Nombre</dt>
                <dd className="font-medium">{selected.client_name}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Teléfono</dt>
                <dd>
                  <AppointmentPhone
                    phone={selected.client_phone}
                    budgetId={selected.budget_id}
                  />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Dirección</dt>
                <dd>{selected.address || "Sin dirección"}</dd>
              </div>
              {selected.cross_streets ? (
                <div>
                  <dt className="text-xs text-muted">Entrecalles</dt>
                  <dd>{selected.cross_streets}</dd>
                </div>
              ) : null}
              {selected.maps_url ? (
                <div>
                  <dt className="text-xs text-muted">Google Maps</dt>
                  <dd>
                    <a
                      href={selected.maps_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-celeste hover:underline"
                    >
                      Abrir mapa
                    </a>
                  </dd>
                </div>
              ) : null}
              {selected.client_zone ? (
                <div>
                  <dt className="text-xs text-muted">Localidad</dt>
                  <dd>{selected.client_zone}</dd>
                </div>
              ) : null}
              {selected.people_count != null ? (
                <div>
                  <dt className="text-xs text-muted">Cantidad de personas</dt>
                  <dd>{selected.people_count}</dd>
                </div>
              ) : null}
              {formatEffluentScopeLabel(selected.effluent_scope) ? (
                <div>
                  <dt className="text-xs text-muted">Efluentes</dt>
                  <dd>{formatEffluentScopeLabel(selected.effluent_scope)}</dd>
                </div>
              ) : null}
              {formatVirginLandLabel(selected.is_virgin_land) ? (
                <div>
                  <dt className="text-xs text-muted">Terreno virgen</dt>
                  <dd>{formatVirginLandLabel(selected.is_virgin_land)}</dd>
                </div>
              ) : null}
              {formatYesNo(selected.has_housing) ? (
                <div>
                  <dt className="text-xs text-muted">Vivienda</dt>
                  <dd>{formatYesNo(selected.has_housing)}</dd>
                </div>
              ) : null}
              {selected.has_housing === true &&
              formatConnectionLabel(selected.housing_connection) ? (
                <div>
                  <dt className="text-xs text-muted">Conexión</dt>
                  <dd>{formatConnectionLabel(selected.housing_connection)}</dd>
                </div>
              ) : null}
              {selected.has_housing == null &&
              formatVirginConnectionLabel(selected.virgin_land_connection) ? (
                <div>
                  <dt className="text-xs text-muted">Conexión</dt>
                  <dd>
                    {formatVirginConnectionLabel(
                      selected.virgin_land_connection,
                    )}
                  </dd>
                </div>
              ) : null}
              {formatCesspoolLabel(selected.has_cesspool) ? (
                <div>
                  <dt className="text-xs text-muted">Pozo ciego</dt>
                  <dd>{formatCesspoolLabel(selected.has_cesspool)}</dd>
                </div>
              ) : null}
            </dl>
            <Link
              href={`/presupuestos/${selected.budget_id}`}
              className="text-sm font-medium text-celeste"
            >
              Ver presupuesto
            </Link>
            <div>
              <Label htmlFor="date">Fecha</Label>
              <Input
                id="date"
                name="date"
                type="date"
                defaultValue={zonedDateKey(
                  new Date(selected.starts_at),
                  APP_TIME_ZONE,
                )}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="start">Inicio</Label>
                <Input
                  id="start"
                  name="start"
                  type="time"
                  defaultValue={new Intl.DateTimeFormat("en-GB", {
                    timeZone: APP_TIME_ZONE,
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  }).format(new Date(selected.starts_at))}
                />
              </div>
              <div>
                <Label htmlFor="end">Fin</Label>
                <Input
                  id="end"
                  name="end"
                  type="time"
                  defaultValue={new Intl.DateTimeFormat("en-GB", {
                    timeZone: APP_TIME_ZONE,
                    hour: "2-digit",
                    minute: "2-digit",
                    hour12: false,
                  }).format(new Date(selected.ends_at))}
                />
              </div>
            </div>
            <div>
              <Label htmlFor="status">Estado</Label>
              <Select id="status" name="status" defaultValue={selected.status}>
                <option value="agendada">Agendada</option>
                <option value="completada">Completada</option>
                <option value="cancelada">Cancelada</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="notes">Notas</Label>
              <Textarea
                id="notes"
                name="notes"
                rows={3}
                defaultValue={selected.notes ?? ""}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setSelected(null)}
              >
                Cerrar
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Guardando…" : "Guardar"}
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
