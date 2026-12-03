import { describe, expect, it } from "vitest";

import { calculateMargin, sumApprovedBudgetMargin } from "./margin";

describe("calculateMargin", () => {
  it("calcula monto y porcentaje sobre venta", () => {
    expect(calculateMargin(100, 60)).toEqual({ amount: 40, percent: 40 });
    expect(calculateMargin(200, 50)).toEqual({ amount: 150, percent: 75 });
  });

  it("permite margen negativo si vende bajo costo", () => {
    expect(calculateMargin(80, 100)).toEqual({
      amount: -20,
      percent: -25,
    });
  });

  it("sin precio de venta no calcula porcentaje", () => {
    expect(calculateMargin(0, 40)).toEqual({ amount: -40, percent: null });
  });
});

describe("sumApprovedBudgetMargin", () => {
  it("suma margen de líneas con costo snapshot", () => {
    const result = sumApprovedBudgetMargin([
      { quantity: 2, unit_price: 100, unit_cost: 40 },
      { quantity: 1, unit_price: 50, unit_cost: 10 },
    ]);
    expect(result.revenue).toBe(250);
    expect(result.cost).toBe(90);
    expect(result.margin).toBe(160);
    expect(result.percent).toBeCloseTo(64);
  });

  it("trata costo ausente como 0", () => {
    const result = sumApprovedBudgetMargin([
      { quantity: 1, unit_price: 100, unit_cost: null },
    ]);
    expect(result).toEqual({
      revenue: 100,
      cost: 0,
      margin: 100,
      percent: 100,
    });
  });
});
