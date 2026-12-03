/**
 * Margen sobre precio de venta (es-AR / negocio):
 * monto = venta - costo
 * % = (venta - costo) / venta * 100  (si venta > 0)
 */
export type MarginResult = {
  amount: number;
  percent: number | null;
};

export function calculateMargin(
  salePrice: number,
  costPrice: number,
): MarginResult {
  const sale = Number(salePrice);
  const cost = Number(costPrice);

  if (!Number.isFinite(sale) || !Number.isFinite(cost)) {
    return { amount: 0, percent: null };
  }

  const amount = sale - cost;
  if (sale <= 0) {
    return { amount, percent: null };
  }

  return {
    amount,
    percent: (amount / sale) * 100,
  };
}

export function sumApprovedBudgetMargin(
  lines: Array<{
    quantity: number;
    unit_price: number;
    unit_cost: number | null;
  }>,
): { revenue: number; cost: number; margin: number; percent: number | null } {
  let revenue = 0;
  let cost = 0;

  for (const line of lines) {
    const qty = Number(line.quantity) || 0;
    const price = Number(line.unit_price) || 0;
    const unitCost =
      line.unit_cost === null || line.unit_cost === undefined
        ? 0
        : Number(line.unit_cost) || 0;
    revenue += qty * price;
    cost += qty * unitCost;
  }

  const margin = revenue - cost;
  return {
    revenue,
    cost,
    margin,
    percent: revenue > 0 ? (margin / revenue) * 100 : null,
  };
}
