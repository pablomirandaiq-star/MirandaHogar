"use client";

import { startTransition, useEffect, useState, useTransition } from "react";

import {
  approveBudgetAction,
  getSchedulePrefillAction,
  scheduleInterviewAction,
} from "@/lib/actions/budgets";
import { ShareBudgetButton } from "@/components/budgets/share-budget-modal";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  APP_TIME_ZONE,
  addDaysToDateKey,
  zonedDateKey,
  zonedWallTimeToUtcIso,
} from "@/lib/periods";
import type { AppointmentKind } from "@/types/database";

function ScheduleAppointmentBody({
  budgetId,
  kind,
  onClose,
  onScheduled,
}: {
  budgetId: string;
  kind: AppointmentKind;
  onClose: () => void;
  onScheduled?: () => void;
}) {
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startPending] = useTransition();
  const [loaded, setLoaded] = useState(false);

  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [notes, setNotes] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPhone, setClientPhone] = useState("");
  const [address, setAddress] = useState("");
  const [crossStreets, setCrossStreets] = useState("");
  const [mapsUrl, setMapsUrl] = useState("");

  const isInterview = kind === "entrevista";

  useEffect(() => {
    startTransition(() => {
      setDate(zonedDateKey(new Date(), APP_TIME_ZONE));
    });
  }, []);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const result = await getSchedulePrefillAction(budgetId);
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        setLoaded(true);
        return;
      }
      setClientName(result.data.client_name);
      setClientPhone(result.data.client_phone);
      setAddress(result.data.address);
      setCrossStreets(result.data.cross_streets);
      setMapsUrl(result.data.maps_url);
      setLoaded(true);
    })();

    return () => {
      cancelled = true;
    };
  }, [budgetId]);

  function submit() {
    setError(null);
    startPending(async () => {
      try {
        const startsAt = zonedWallTimeToUtcIso(date, `${startTime}:00`);
        let endsAt = zonedWallTimeToUtcIso(date, `${endTime}:00`);
        if (endsAt <= startsAt) {
          endsAt = zonedWallTimeToUtcIso(
            addDaysToDateKey(date, 1),
            `${endTime}:00`,
          );
        }

        const payload = {
          budget_id: budgetId,
          starts_at: startsAt,
          ends_at: endsAt,
          notes,
          client_name: clientName,
          client_phone: clientPhone,
          address,
          cross_streets: crossStreets || undefined,
          maps_url: mapsUrl || undefined,
        };

        const result = isInterview
          ? await scheduleInterviewAction(payload)
          : await approveBudgetAction(payload);

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setSuccess(true);
        onScheduled?.();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "No se pudo agendar la cita.",
        );
      }
    });
  }

  if (success) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          ¿Querés enviarle el presupuesto al cliente por WhatsApp?
        </p>
        <ShareBudgetButton
          budgetId={budgetId}
          label="Compartir con el cliente"
          variant="primary"
          size="lg"
          className="w-full"
        />
        <Button variant="secondary" className="w-full" onClick={onClose}>
          Cerrar
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {!loaded ? (
        <p className="text-sm text-muted">Cargando datos del cliente…</p>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`sched-name-${budgetId}`}>Nombre</Label>
              <Input
                id={`sched-name-${budgetId}`}
                value={clientName}
                onChange={(event) => setClientName(event.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor={`sched-phone-${budgetId}`}>Teléfono</Label>
              <Input
                id={`sched-phone-${budgetId}`}
                value={clientPhone}
                onChange={(event) => setClientPhone(event.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`sched-address-${budgetId}`}>Dirección</Label>
              <Input
                id={`sched-address-${budgetId}`}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                required
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`sched-cross-${budgetId}`}>Entrecalles</Label>
              <Input
                id={`sched-cross-${budgetId}`}
                value={crossStreets}
                onChange={(event) => setCrossStreets(event.target.value)}
                placeholder="Ej: entre San Martín y Belgrano"
              />
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor={`sched-maps-${budgetId}`}>
                Link de Google Maps
              </Label>
              <Input
                id={`sched-maps-${budgetId}`}
                type="url"
                value={mapsUrl}
                onChange={(event) => setMapsUrl(event.target.value)}
                placeholder="https://maps.google.com/…"
              />
            </div>
          </div>

          <div>
            <Label htmlFor={`sched-date-${budgetId}`}>Fecha</Label>
            <Input
              id={`sched-date-${budgetId}`}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`sched-start-${budgetId}`}>Inicio</Label>
              <Input
                id={`sched-start-${budgetId}`}
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`sched-end-${budgetId}`}>Fin</Label>
              <Input
                id={`sched-end-${budgetId}`}
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`sched-notes-${budgetId}`}>Notas de la cita</Label>
            <Textarea
              id={`sched-notes-${budgetId}`}
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={pending || !date}>
              {pending
                ? "Confirmando…"
                : isInterview
                  ? "Confirmar entrevista"
                  : "Confirmar instalación"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function ScheduleAppointmentDialog({
  budgetId,
  kind,
  open,
  onClose,
  onScheduled,
}: {
  budgetId: string;
  kind: AppointmentKind;
  open: boolean;
  onClose: () => void;
  onScheduled?: () => void;
}) {
  const isInterview = kind === "entrevista";

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isInterview ? "Agendar entrevista" : "Aprobar e instalar"}
      description="Completá los datos del cliente y la fecha. Se agenda en el calendario."
    >
      {open ? (
        <ScheduleAppointmentBody
          key={`${budgetId}-${kind}`}
          budgetId={budgetId}
          kind={kind}
          onClose={onClose}
          onScheduled={onScheduled}
        />
      ) : null}
    </Modal>
  );
}

export function ApproveBudgetDialog({
  budgetId,
  open,
  onClose,
  onApproved,
}: {
  budgetId: string;
  open: boolean;
  onClose: () => void;
  onApproved?: () => void;
}) {
  return (
    <ScheduleAppointmentDialog
      budgetId={budgetId}
      kind="instalacion"
      open={open}
      onClose={onClose}
      onScheduled={onApproved}
    />
  );
}

export function ApproveBudgetButton({ budgetId }: { budgetId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>Aprobar y agendar</Button>
      <ScheduleAppointmentDialog
        budgetId={budgetId}
        kind="instalacion"
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

export function ScheduleInterviewButton({ budgetId }: { budgetId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Agendar entrevista
      </Button>
      <ScheduleAppointmentDialog
        budgetId={budgetId}
        kind="entrevista"
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
