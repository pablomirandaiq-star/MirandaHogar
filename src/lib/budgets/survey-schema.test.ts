import { describe, expect, it } from "vitest";

import { parseClientSurvey } from "./survey-schema";

const base = {
  client_name: "Juan Pérez",
  client_phone: "11 1234-5678",
  client_zone: "Pilar",
  people_count: "4",
  effluent_scope: "todos_los_efluentes",
  is_virgin_land: "true",
  has_cesspool: "no",
};

describe("parseClientSurvey", () => {
  it("acepta vivienda con conexión y terreno virgen", () => {
    const result = parseClientSurvey({
      ...base,
      has_housing: "true",
      housing_connection: "con_conexion",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.effluent_scope).toBe("todos_los_efluentes");
    expect(result.data.is_virgin_land).toBe(true);
    expect(result.data.has_housing).toBe(true);
    expect(result.data.housing_connection).toBe("con_conexion");
    expect(result.data.has_cesspool).toBe(false);
  });

  it("acepta vivienda sin conexión y solo inodoros", () => {
    const result = parseClientSurvey({
      ...base,
      effluent_scope: "solo_inodoros",
      is_virgin_land: false,
      has_housing: "si",
      housing_connection: "sin_conexion",
      has_cesspool: "sí",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.effluent_scope).toBe("solo_inodoros");
    expect(result.data.housing_connection).toBe("sin_conexion");
    expect(result.data.has_cesspool).toBe(true);
  });

  it("exige conexión si tiene vivienda", () => {
    const result = parseClientSurvey({
      ...base,
      has_housing: "true",
      housing_connection: "",
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toMatch(/conexión/i);
  });

  it("pide si tiene vivienda", () => {
    const result = parseClientSurvey({
      ...base,
      has_housing: "",
      housing_connection: null,
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.map((issue) => issue.message).join(" ")).toMatch(
      /vivienda/i,
    );
  });

  it("acepta sin vivienda y descarta la conexión", () => {
    const result = parseClientSurvey({
      ...base,
      has_housing: "false",
      housing_connection: "con_conexion",
      has_cesspool: "si",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.has_housing).toBe(false);
    expect(result.data.housing_connection).toBeNull();
    expect(result.data.has_cesspool).toBe(true);
  });

  it("exige alcance, terreno virgen y pozo ciego", () => {
    const missingScope = parseClientSurvey({
      ...base,
      effluent_scope: "",
      has_housing: false,
      housing_connection: null,
    });
    expect(missingScope.success).toBe(false);

    const missingVirgin = parseClientSurvey({
      ...base,
      is_virgin_land: "",
      has_housing: false,
      housing_connection: null,
    });
    expect(missingVirgin.success).toBe(false);

    const missingCesspool = parseClientSurvey({
      ...base,
      has_cesspool: undefined,
      has_housing: false,
      housing_connection: null,
    });
    expect(missingCesspool.success).toBe(false);
  });

  it("rechaza teléfono inválido y people_count <= 0", () => {
    const phone = parseClientSurvey({
      ...base,
      client_name: "Ana",
      client_phone: "12",
      has_housing: false,
      housing_connection: null,
    });
    expect(phone.success).toBe(false);

    const people = parseClientSurvey({
      ...base,
      people_count: 0,
      has_housing: false,
      housing_connection: null,
    });
    expect(people.success).toBe(false);
  });

  it("pide la localidad", () => {
    const result = parseClientSurvey({
      ...base,
      client_zone: "  ",
      has_housing: false,
      housing_connection: null,
    });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues[0]?.message).toBe("Ingresá la localidad.");
  });
});
