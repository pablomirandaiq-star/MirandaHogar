export const APP_TIME_ZONE = "America/Argentina/Buenos_Aires";

export type PeriodPreset =
  | "hoy"
  | "manana"
  | "ultimos_7"
  | "ultimos_14"
  | "ultimos_30"
  | "proximos_7"
  | "proximos_14"
  | "proximo_mes"
  | "mes"
  | "rango";

export type PeriodTarget = "budgets" | "appointments";

export type PeriodValue = {
  preset: PeriodPreset;
  from: string;
  to: string;
  month?: string;
};

export type PeriodSearchParams = {
  periodo?: string;
  desde?: string;
  hasta?: string;
  mes?: string;
};

const PRESET_LABELS: Record<PeriodPreset, string> = {
  hoy: "Hoy",
  manana: "Mañana",
  ultimos_7: "Últimos 7 días",
  ultimos_14: "Últimos 14 días",
  ultimos_30: "Últimos 30 días",
  proximos_7: "Próximos 7 días",
  proximos_14: "Próximos 14 días",
  proximo_mes: "Próximo mes (30 días)",
  mes: "Elegir mes",
  rango: "Rango personalizado",
};

export const PERIOD_PRESETS: PeriodPreset[] = [
  "hoy",
  "manana",
  "ultimos_7",
  "ultimos_14",
  "ultimos_30",
  "proximos_7",
  "proximos_14",
  "proximo_mes",
  "mes",
  "rango",
];

export function periodLabel(preset: PeriodPreset): string {
  return PRESET_LABELS[preset];
}

export function periodTarget(preset: PeriodPreset): PeriodTarget {
  if (
    preset === "manana" ||
    preset === "proximos_7" ||
    preset === "proximos_14" ||
    preset === "proximo_mes"
  ) {
    return "appointments";
  }

  return "budgets";
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Fecha civil YYYY-MM-DD en la zona de la app. */
export function zonedDateKey(date: Date, timeZone = APP_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;

  if (!year || !month || !day) {
    throw new Error("No se pudo calcular la fecha local.");
  }

  return `${year}-${month}-${day}`;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day));
  utc.setUTCDate(utc.getUTCDate() + days);
  return `${utc.getUTCFullYear()}-${pad(utc.getUTCMonth() + 1)}-${pad(utc.getUTCDate())}`;
}

/** Inicio del día local como instante ISO (UTC). */
export function startOfZonedDayIso(
  dateKey: string,
  timeZone = APP_TIME_ZONE,
): string {
  return zonedWallTimeToUtcIso(dateKey, "00:00:00", timeZone);
}

/** Inicio del día siguiente local (límite exclusivo). */
export function endExclusiveOfZonedDayIso(
  dateKey: string,
  timeZone = APP_TIME_ZONE,
): string {
  return startOfZonedDayIso(addDaysToDateKey(dateKey, 1), timeZone);
}

export function zonedWallTimeToUtcIso(
  dateKey: string,
  time: string,
  timeZone = APP_TIME_ZONE,
): string {
  const [year, month, day] = dateKey.split("-").map(Number);
  const [hour, minute, second = "0"] = time.split(":");
  const asUtc = Date.UTC(
    year,
    month - 1,
    day,
    Number(hour),
    Number(minute),
    Number(second),
  );

  const offsetMs = getTimeZoneOffsetMs(new Date(asUtc), timeZone);
  return new Date(asUtc - offsetMs).toISOString();
}

function getTimeZoneOffsetMs(date: Date, timeZone: string): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  const parts = dtf.formatToParts(date);
  const values: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = part.value;
    }
  }

  const asUtc = Date.UTC(
    Number(values.year),
    Number(values.month) - 1,
    Number(values.day),
    Number(values.hour === "24" ? "0" : values.hour),
    Number(values.minute),
    Number(values.second),
  );

  return asUtc - date.getTime();
}

export function resolvePeriod(
  params: PeriodSearchParams,
  now: Date = new Date(),
): PeriodValue {
  const today = zonedDateKey(now);
  const preset = (PERIOD_PRESETS.includes(params.periodo as PeriodPreset)
    ? params.periodo
    : "ultimos_30") as PeriodPreset;

  switch (preset) {
    case "hoy": {
      return {
        preset,
        from: startOfZonedDayIso(today),
        to: endExclusiveOfZonedDayIso(today),
      };
    }
    case "manana": {
      const tomorrow = addDaysToDateKey(today, 1);
      return {
        preset,
        from: startOfZonedDayIso(tomorrow),
        to: endExclusiveOfZonedDayIso(tomorrow),
      };
    }
    case "ultimos_7": {
      const fromDay = addDaysToDateKey(today, -6);
      return {
        preset,
        from: startOfZonedDayIso(fromDay),
        to: endExclusiveOfZonedDayIso(today),
      };
    }
    case "ultimos_14": {
      const fromDay = addDaysToDateKey(today, -13);
      return {
        preset,
        from: startOfZonedDayIso(fromDay),
        to: endExclusiveOfZonedDayIso(today),
      };
    }
    case "ultimos_30": {
      const fromDay = addDaysToDateKey(today, -29);
      return {
        preset,
        from: startOfZonedDayIso(fromDay),
        to: endExclusiveOfZonedDayIso(today),
      };
    }
    case "proximos_7": {
      const toDay = addDaysToDateKey(today, 6);
      return {
        preset,
        from: startOfZonedDayIso(today),
        to: endExclusiveOfZonedDayIso(toDay),
      };
    }
    case "proximos_14": {
      const toDay = addDaysToDateKey(today, 13);
      return {
        preset,
        from: startOfZonedDayIso(today),
        to: endExclusiveOfZonedDayIso(toDay),
      };
    }
    case "proximo_mes": {
      const toDay = addDaysToDateKey(today, 29);
      return {
        preset,
        from: startOfZonedDayIso(today),
        to: endExclusiveOfZonedDayIso(toDay),
      };
    }
    case "mes": {
      const month =
        params.mes && /^\d{4}-\d{2}$/.test(params.mes)
          ? params.mes
          : today.slice(0, 7);
      const [year, mon] = month.split("-").map(Number);
      const first = `${year}-${pad(mon)}-01`;
      const nextMonthDate = new Date(Date.UTC(year, mon, 1));
      const nextMonth = `${nextMonthDate.getUTCFullYear()}-${pad(nextMonthDate.getUTCMonth() + 1)}-01`;
      return {
        preset,
        month,
        from: startOfZonedDayIso(first),
        to: startOfZonedDayIso(nextMonth),
      };
    }
    case "rango": {
      const fromDay =
        params.desde && /^\d{4}-\d{2}-\d{2}$/.test(params.desde)
          ? params.desde
          : addDaysToDateKey(today, -29);
      const toDay =
        params.hasta && /^\d{4}-\d{2}-\d{2}$/.test(params.hasta)
          ? params.hasta
          : today;
      const orderedFrom = fromDay <= toDay ? fromDay : toDay;
      const orderedTo = fromDay <= toDay ? toDay : fromDay;
      return {
        preset,
        from: startOfZonedDayIso(orderedFrom),
        to: endExclusiveOfZonedDayIso(orderedTo),
      };
    }
    default: {
      const fromDay = addDaysToDateKey(today, -29);
      return {
        preset: "ultimos_30",
        from: startOfZonedDayIso(fromDay),
        to: endExclusiveOfZonedDayIso(today),
      };
    }
  }
}
