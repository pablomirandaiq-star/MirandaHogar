import { describe, expect, it } from "vitest";

import { buildBudgetWhatsAppMessage, matchesBudgetSearch } from "./budget-message";

describe("buildBudgetWhatsAppMessage", () => {
  it("arma mensaje sin costos ni datos internos", () => {
    const message = buildBudgetWhatsAppMessage({
      number: 1,
      client_name: "Juan Pérez",
      client_zone: "Pilar",
      people_count: 4,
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
    expect(message).toContain("Localidad: Pilar");
    expect(message).toContain("Personas: 4");
    expect(message).toContain("Producto A");
    expect(message).toContain("*TOTAL:");
    expect(message).toContain("Visita agendada:");
    expect(message).toContain("Vendedor: Ana Vendedora");
    expect(message.toLowerCase()).not.toContain("costo");
    expect(message.toLowerCase()).not.toContain("margen");
    expect(message.toLowerCase()).not.toContain("pozo");
    expect(message.toLowerCase()).not.toContain("virgen");
  });

  it("omite zona y personas si no hay datos", () => {
    const message = buildBudgetWhatsAppMessage({
      number: 2,
      client_name: "Ana",
      created_at: "2024-06-15T15:00:00.000Z",
      valid_until: null,
      discount: 0,
      total: 1000,
      notes: null,
      status: "pendiente",
      seller_name: "Ana",
      items: [{ description: "X", quantity: 1, unit_price: 1000 }],
    });
    expect(message).not.toContain("Localidad:");
    expect(message).not.toContain("Personas:");
  });

  it("suma descuento y adicionales sin datos internos del terreno", () => {
    const message = buildBudgetWhatsAppMessage({
      number: 3,
      client_name: "Luis",
      client_zone: "Tigre",
      people_count: 3,
      effluent_scope: "solo_inodoros",
      created_at: "2024-06-15T15:00:00.000Z",
      valid_until: null,
      discount: 500,
      additional_cost: 2000,
      additional_cost_notes: "Viaje",
      total: 2500,
      notes: "Coordinar horario",
      status: "pendiente",
      seller_name: "Ana",
      items: [{ description: "Equipo", quantity: 1, unit_price: 1000 }],
    });

    expect(message).toContain("Alcance: Solo inodoros");
    expect(message).toContain("Descuento:");
    expect(message).toContain("Adicionales:");
    expect(message).toContain("Viaje");
    expect(message).toContain("Observaciones:");
    expect(message.toLowerCase()).not.toContain("pozo");
    expect(message.toLowerCase()).not.toContain("virgen");
    expect(message.toLowerCase()).not.toContain("margen");
  });
});

describe("matchesBudgetSearch", () => {
  const budget = {
    client_name: "María López",
    title: "Cocina",
    number: 42,
    client_phone: "11 5555-1234",
    client_zone: "San Isidro",
  };

  it("busca por cliente, título, número, teléfono y zona", () => {
    expect(matchesBudgetSearch(budget, "maría")).toBe(true);
    expect(matchesBudgetSearch(budget, "cocina")).toBe(true);
    expect(matchesBudgetSearch(budget, "42")).toBe(true);
    expect(matchesBudgetSearch(budget, "555512")).toBe(true);
    expect(matchesBudgetSearch(budget, "isidro")).toBe(true);
    expect(matchesBudgetSearch(budget, "zzzz")).toBe(false);
  });
});
