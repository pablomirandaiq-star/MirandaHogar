import { cn } from "@/lib/cn";
import type {
  AppointmentKind,
  AppointmentStatus,
  BudgetStatus,
} from "@/types/database";

const budgetTone: Record<BudgetStatus, string> = {
  borrador: "bg-slate-100 text-slate-700",
  pendiente: "bg-amber-100 text-amber-800",
  entrevista: "bg-violet-100 text-violet-800",
  aprobado: "bg-emerald-100 text-emerald-800",
  rechazado: "bg-rose-100 text-rose-800",
  cancelado: "bg-stone-100 text-stone-600",
};

const budgetLabel: Record<BudgetStatus, string> = {
  borrador: "Borrador",
  pendiente: "Pendiente",
  entrevista: "Entrevista",
  aprobado: "Aprobado",
  rechazado: "Rechazado",
  cancelado: "Cancelado",
};

const appointmentTone: Record<AppointmentStatus, string> = {
  agendada: "bg-sky-100 text-sky-800",
  completada: "bg-emerald-100 text-emerald-800",
  cancelada: "bg-stone-100 text-stone-600",
};

const kindTone: Record<AppointmentKind, string> = {
  entrevista: "bg-violet-100 text-violet-800",
  instalacion: "bg-celeste-claro text-celeste",
};

export function BudgetStatusBadge({ status }: { status: BudgetStatus }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
        budgetTone[status],
      )}
    >
      {budgetLabel[status]}
    </span>
  );
}

export function AppointmentStatusBadge({
  status,
}: {
  status: AppointmentStatus;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium capitalize",
        appointmentTone[status],
      )}
    >
      {status}
    </span>
  );
}

export function AppointmentKindBadge({ kind }: { kind: AppointmentKind }) {
  return (
    <span
      className={cn(
        "inline-flex rounded-full px-2.5 py-1 text-xs font-medium",
        kindTone[kind],
      )}
    >
      {kind === "entrevista" ? "Entrevista" : "Instalación"}
    </span>
  );
}
