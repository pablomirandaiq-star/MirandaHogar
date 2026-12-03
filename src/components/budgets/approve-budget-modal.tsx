"use client";

import { useState, useTransition } from "react";

import { approveBudgetAction } from "@/lib/actions/budgets";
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
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const today = zonedDateKey(new Date(), APP_TIME_ZONE);
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("11:00");
  const [notes, setNotes] = useState("");

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const startsAt = zonedWallTimeToUtcIso(date, `${startTime}:00`);
        let endsAt = zonedWallTimeToUtcIso(date, `${endTime}:00`);
        if (endsAt <= startsAt) {
          endsAt = zonedWallTimeToUtcIso(
            addDaysToDateKey(date, 1),
            `${endTime}:00`,
          );
        }

        const result = await approveBudgetAction({
          budget_id: budgetId,
          starts_at: startsAt,
          ends_at: endsAt,
          notes,
        });

        if (!result.ok) {
          setError(result.error);
          return;
        }

        setSuccess(true);
        onApproved?.();
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo aprobar el presupuesto.",
        );
      }
    });
  }

  function close() {
    onClose();
    setSuccess(false);
    setError(null);
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={success ? "Presupuesto aprobado" : "Aprobar presupuesto"}
      description={
        success
          ? "La cita ya está en el calendario."
          : "Elegí la fecha de instalación. Se crea la cita automáticamente."
      }
    >
      {success ? (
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
          <Button variant="secondary" className="w-full" onClick={close}>
            Cerrar
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </div>
          ) : null}
          <div>
            <Label htmlFor={`approve-date-${budgetId}`}>Fecha</Label>
            <Input
              id={`approve-date-${budgetId}`}
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor={`approve-start-${budgetId}`}>Inicio</Label>
              <Input
                id={`approve-start-${budgetId}`}
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>
            <div>
              <Label htmlFor={`approve-end-${budgetId}`}>Fin</Label>
              <Input
                id={`approve-end-${budgetId}`}
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </div>
          </div>
          <div>
            <Label htmlFor={`approve-notes-${budgetId}`}>Notas de la cita</Label>
            <Textarea
              id={`approve-notes-${budgetId}`}
              rows={3}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={close}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={pending}>
              {pending ? "Confirmando…" : "Confirmar aprobación"}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

export function ApproveBudgetButton({ budgetId }: { budgetId: string }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        onClick={() => {
          setOpen(true);
        }}
      >
        Aprobar y agendar
      </Button>
      <ApproveBudgetDialog
        budgetId={budgetId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
