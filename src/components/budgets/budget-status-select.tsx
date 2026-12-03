"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ScheduleAppointmentDialog } from "@/components/budgets/approve-budget-modal";
import { Select } from "@/components/ui/input";
import { updateBudgetStatusAction } from "@/lib/actions/budgets";
import type { AppointmentKind, BudgetStatus } from "@/types/database";

const EDITABLE_STATUSES = [
  "borrador",
  "pendiente",
  "rechazado",
  "cancelado",
] as const;

type EditableStatus = (typeof EDITABLE_STATUSES)[number];

export function BudgetStatusSelect({
  budgetId,
  status,
  onStatusChange,
  className,
}: {
  budgetId: string;
  status: BudgetStatus;
  onStatusChange?: (status: BudgetStatus) => void;
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [scheduleKind, setScheduleKind] = useState<AppointmentKind | null>(
    null,
  );
  const [selectKey, setSelectKey] = useState(0);

  const locked = status === "aprobado";

  function handleChange(next: string) {
    setError(null);

    if (next === status) return;

    if (next === "aprobado") {
      setScheduleKind("instalacion");
      setSelectKey((value) => value + 1);
      return;
    }

    if (next === "entrevista") {
      setScheduleKind("entrevista");
      setSelectKey((value) => value + 1);
      return;
    }

    if (!EDITABLE_STATUSES.includes(next as EditableStatus)) {
      setSelectKey((value) => value + 1);
      return;
    }

    startTransition(async () => {
      const result = await updateBudgetStatusAction(
        budgetId,
        next as EditableStatus,
      );
      if (!result.ok) {
        setError(result.error);
        setSelectKey((value) => value + 1);
        return;
      }
      onStatusChange?.(next as BudgetStatus);
      router.refresh();
    });
  }

  return (
    <div className={className}>
      <Select
        key={selectKey}
        aria-label="Cambiar estado"
        disabled={locked || pending}
        defaultValue={status}
        onChange={(event) => handleChange(event.target.value)}
        className="min-w-[140px] py-2 text-xs sm:text-sm"
      >
        {locked ? (
          <option value="aprobado">Aprobado</option>
        ) : (
          <>
            <option value="borrador">Borrador</option>
            <option value="pendiente">Pendiente</option>
            <option value="entrevista">Entrevista…</option>
            <option value="aprobado">Aprobado…</option>
            <option value="rechazado">Rechazado</option>
            <option value="cancelado">Cancelado</option>
          </>
        )}
      </Select>
      {error ? <p className="mt-1 text-xs text-rose-700">{error}</p> : null}
      {locked ? (
        <p className="mt-1 text-xs text-muted">Ya está aprobado</p>
      ) : null}

      {scheduleKind ? (
        <ScheduleAppointmentDialog
          budgetId={budgetId}
          kind={scheduleKind}
          open
          onClose={() => setScheduleKind(null)}
          onScheduled={() => {
            onStatusChange?.(
              scheduleKind === "entrevista" ? "entrevista" : "aprobado",
            );
            router.refresh();
          }}
        />
      ) : null}
    </div>
  );
}
