import { describe, expect, it } from "vitest";

import { buildBudgetWhatsAppMessage, matchesBudgetSearch } from "./budget-message";

describe("buildBudgetWhatsAppMessage", () => {
  it("arma mensaje sin costos ni datos internos", () => {
    const message = buildBudgetWhatsAppMessage({
      number: 1,
      client_name: "Juan Pérez",
      created_at: "2024-06-15T15:00:00.000Z",
      valid_until: "2024-06-30",
      discount: 1000,
      total: 19000,
      notes: "Incluye instalación",
      status: "aprobado",
      seller_name: "Ana Vendedora",
      appointment_starts_at: "2024-06-20T13:00:00.000Z",
      items: [
        {
          description: "Producto A",
          quantity: 2,
          unit_price: 10000,
          subtotal: 20000,
        },
      ],
    });

    expect(message).toContain("*Miranda Hogar* - Presupuesto P-0001");
    expect(message).toContain("Cliente: Juan Pérez");
    expect(message).toContain("Producto A");
    expect(message).toContain("*TOTAL:");
    expect(message).toContain("Visita agendada:");
    expect(message).toContain("Vendedor: Ana Vendedora");
    expect(message.toLowerCase()).not.toContain("costo");
    expect(message.toLowerCase()).not.toContain("margen");
  });
});

describe("matchesBudgetSearch", () => {
  const budget = {
    client_name: "María López",
    title: "Cocina",
    number: 42,
    client_phone: "11 5555-1234",
  };

  it("busca por cliente, título, número y teléfono", () => {
    expect(matchesBudgetSearch(budget, "maría")).toBe(true);
    expect(matchesBudgetSearch(budget, "cocina")).toBe(true);
    expect(matchesBudgetSearch(budget, "42")).toBe(true);
    expect(matchesBudgetSearch(budget, "555512")).toBe(true);
    expect(matchesBudgetSearch(budget, "zzzz")).toBe(false);
  });
});
