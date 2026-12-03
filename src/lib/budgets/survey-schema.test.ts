import { describe, expect, it } from "vitest";

import { parseClientSurvey } from "./survey-schema";

describe("parseClientSurvey", () => {
  it("acepta terreno virgen con conexión", () => {
    const result = parseClientSurvey({
      client_name: "Juan Pérez",
      client_phone: "11 1234-5678",
      client_zone: "Pilar",
      people_count: "4",
      is_virgin_land: "true",
      virgin_land_connection: "con_conexion",
      has_cesspool: "true",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.is_virgin_land).toBe(true);
    expect(result.data.virgin_land_connection).toBe("con_conexion");
    expect(result.data.has_cesspool).toBeNull();
  });

  it("acepta terreno virgen sin conexión", () => {
    const result = parseClientSurvey({
      client_name: "Ana",
      client_phone: "011 15 5555-1234",
      client_zone: "Escobar",
      people_count: 2,
      is_virgin_land: true,
      virgin_land_connection: "sin_conexion",
      has_cesspool: null,
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.virgin_land_connection).toBe("sin_conexion");
  });

  it("exige conexión si es terreno virgen", () => {
    const result = parseClientSurvey({
      client_name: "Ana",
      client_phone: "11 1234-5678",
      client_zone: "Pilar",
      people_count: 2,
      is_virgin_land: "true",
      virgin_land_connection: "",
      has_cesspool: null,
    });

    expect(result.success).toBe(false);
  });

  it("acepta no virgen con pozo ciego", () => {
    const result = parseClientSurvey({
      client_name: "Luis",
      client_phone: "11 9999-0000",
      client_zone: "Tigre",
      people_count: "3",
      is_virgin_land: "false",
      virgin_land_connection: "con_conexion",
      has_cesspool: "si",
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.is_virgin_land).toBe(false);
    expect(result.data.virgin_land_connection).toBeNull();
    expect(result.data.has_cesspool).toBe(true);
  });

  it("exige pozo ciego si no es terreno virgen", () => {
    const result = parseClientSurvey({
      client_name: "Luis",
      client_phone: "11 9999-0000",
      client_zone: "Tigre",
      people_count: 1,
      is_virgin_land: false,
      virgin_land_connection: null,
      has_cesspool: undefined,
    });

    expect(result.success).toBe(false);
  });

  it("rechaza teléfono inválido y people_count <= 0", () => {
    const phone = parseClientSurvey({
      client_name: "X",
      client_phone: "12",
      client_zone: "Zona",
      people_count: 1,
      is_virgin_land: false,
      virgin_land_connection: null,
      has_cesspool: false,
    });
    expect(phone.success).toBe(false);

    const people = parseClientSurvey({
      client_name: "X",
      client_phone: "11 1234-5678",
      client_zone: "Zona",
      people_count: 0,
      is_virgin_land: false,
      virgin_land_connection: null,
      has_cesspool: false,
    });
    expect(people.success).toBe(false);
  });
});
