import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { ok } from "@/lib/actions/result";
import type { Budget } from "@/types/database";

import { BudgetForm } from "./budget-form";

const action = async () => ok();

function markup(budget?: Partial<Budget>) {
  return renderToStaticMarkup(
    <BudgetForm
      action={action}
      submitLabel="Crear presupuesto"
      initialBudget={budget as Budget | undefined}
      products={[
        {
          id: "11111111-1111-1111-1111-111111111111",
          name: "Biodigestor",
          sku: "BD-1",
          sale_price: 150000,
          unit: "u",
        },
      ]}
    />,
  );
}

describe("BudgetForm", () => {
  it("muestra solo los datos para pasar el presupuesto", () => {
    const html = markup();

    expect(html).toContain("Nombre de cliente");
    expect(html).toContain("Nro. de teléfono");
    expect(html).toContain("Localidad");
    expect(html).toContain("Cantidad de personas");
    expect(html).toContain(
      "¿Es solo para inodoros o para todos los efluentes?",
    );
    expect(html).toContain("Solo inodoros");
    expect(html).toContain("Todos los efluentes");
    expect(html).toContain("¿Es terreno virgen?");
    expect(html).toContain("¿Tiene vivienda?");
    expect(html).toContain("¿Actualmente tiene pozo ciego?");
    expect(html).toContain("Observaciones");
    expect(html).toContain("Productos");
    expect(html).toContain("Biodigestor");
    expect(html).toContain("Descuento (ARS)");
    expect(html).toContain("Costo adicional (ARS)");
    expect(html).toContain("Observación del costo adicional");
    expect(html).not.toContain("¿Con conexión o sin conexión?");
    expect(html).not.toContain("Email");
    expect(html).not.toContain("Dirección");
    expect(html).not.toContain("Entrecalles");
    expect(html).not.toContain("Google Maps");
    expect(html).not.toContain("Válido hasta");
    expect(html).not.toContain(">Título<");
  });

  it("pide conexión solo cuando tiene vivienda", () => {
    const html = markup({
      has_housing: true,
      housing_connection: "sin_conexion",
    });

    expect(html).toContain("¿Con conexión o sin conexión?");
    expect(html).toContain("Con conexión");
    expect(html).toContain("Sin conexión");
  });
});
