import { describe, expect, it } from "vitest";

import {
  addDaysToDateKey,
  periodTarget,
  resolvePeriod,
  zonedDateKey,
  zonedWallTimeToUtcIso,
} from "@/lib/periods";

describe("periods", () => {
  it("calcula la fecha civil en Argentina", () => {
    // 2024-01-01 03:30 UTC = 2023-12-31 00:30 en AR (UTC-3)
    const date = new Date("2024-01-01T03:30:00.000Z");
    expect(zonedDateKey(date)).toBe("2024-01-01");

    const prev = new Date("2024-01-01T02:30:00.000Z");
    expect(zonedDateKey(prev)).toBe("2023-12-31");
  });

  it("suma días sobre claves de fecha", () => {
    expect(addDaysToDateKey("2024-01-31", 1)).toBe("2024-02-01");
    expect(addDaysToDateKey("2024-03-01", -1)).toBe("2024-02-29");
  });

  it("clasifica presets por destino de filtro", () => {
    expect(periodTarget("ultimos_30")).toBe("budgets");
    expect(periodTarget("manana")).toBe("appointments");
    expect(periodTarget("proximos_7")).toBe("appointments");
  });

  it("resuelve últimos 7 días inclusivos desde un instante fijo", () => {
    const now = new Date("2024-06-15T15:00:00.000Z");
    const period = resolvePeriod({ periodo: "ultimos_7" }, now);
    expect(period.from).toBe(zonedWallTimeToUtcIso("2024-06-09", "00:00:00"));
    expect(period.to).toBe(zonedWallTimeToUtcIso("2024-06-16", "00:00:00"));
  });

  it("resuelve elegir mes", () => {
    const now = new Date("2024-06-15T15:00:00.000Z");
    const period = resolvePeriod({ periodo: "mes", mes: "2024-02" }, now);
    expect(period.month).toBe("2024-02");
    expect(period.from).toBe(zonedWallTimeToUtcIso("2024-02-01", "00:00:00"));
    expect(period.to).toBe(zonedWallTimeToUtcIso("2024-03-01", "00:00:00"));
  });
});
