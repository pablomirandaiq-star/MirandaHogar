import { z } from "zod";

import { normalizePhoneToWhatsApp } from "@/lib/whatsapp";

export type EffluentScope = "solo_inodoros" | "todos_los_efluentes";
export type HousingConnection = "con_conexion" | "sin_conexion";
/** Alias histórico: la conexión ahora corresponde a la vivienda. */
export type VirginLandConnection = HousingConnection;

export const effluentScopeLabels: Record<EffluentScope, string> = {
  solo_inodoros: "Solo inodoros",
  todos_los_efluentes: "Todos los efluentes",
};

export const housingConnectionLabels: Record<HousingConnection, string> = {
  con_conexion: "Con conexión",
  sin_conexion: "Sin conexión",
};

export const virginLandConnectionLabels = housingConnectionLabels;

const phoneSchema = z
  .string()
  .trim()
  .min(1, "Ingresá el teléfono.")
  .refine((value) => Boolean(normalizePhoneToWhatsApp(value)), {
    message: "Teléfono inválido. Usá un número argentino con código de área.",
  });

const surveyFields = {
  client_name: z.string().trim().min(2, "Ingresá el nombre del cliente."),
  client_phone: phoneSchema,
  client_zone: z.string().trim().min(1, "Ingresá la localidad."),
  people_count: z.coerce
    .number({ error: "Ingresá la cantidad de personas." })
    .int("La cantidad de personas debe ser un entero.")
    .positive("La cantidad de personas debe ser al menos 1."),
  effluent_scope: z.enum(["solo_inodoros", "todos_los_efluentes"], {
    error: "Elegí si es solo para inodoros o para todos los efluentes.",
  }),
  is_virgin_land: z.boolean({
    error: "Indicá si es terreno virgen.",
  }),
  has_cesspool: z.boolean({
    error: "Indicá si actualmente tiene pozo ciego.",
  }),
};

export const clientSurveySchema = z
  .object({
    ...surveyFields,
    has_housing: z.boolean({
      error: "Indicá si tiene vivienda.",
    }),
    housing_connection: z.enum(["con_conexion", "sin_conexion"]).nullable(),
  })
  .superRefine((value, ctx) => {
    if (value.has_housing && value.housing_connection == null) {
      ctx.addIssue({
        code: "custom",
        message: "Elegí si la vivienda es con conexión o sin conexión.",
        path: ["housing_connection"],
      });
    }
  });

export type ClientSurveyInput = z.infer<typeof clientSurveySchema>;

export type SurveyFormRaw = {
  client_name: unknown;
  client_phone: unknown;
  client_zone: unknown;
  people_count: unknown;
  effluent_scope: unknown;
  is_virgin_land: unknown;
  has_housing: unknown;
  housing_connection: unknown;
  has_cesspool: unknown;
};

function parseYesNo(value: unknown): boolean | undefined {
  if (value === true || value === "true" || value === "si" || value === "sí") {
    return true;
  }
  if (value === false || value === "false" || value === "no") {
    return false;
  }
  return undefined;
}

function parseConnection(value: unknown): HousingConnection | undefined {
  if (value === "con_conexion" || value === "sin_conexion") return value;
  return undefined;
}

function parseEffluent(value: unknown): EffluentScope | undefined {
  if (value === "solo_inodoros" || value === "todos_los_efluentes") return value;
  return undefined;
}

/** Parsea valores crudos de formulario (strings / "true"/"false") al shape del relevamiento. */
export function coerceSurveyFormValues(raw: SurveyFormRaw): unknown {
  const hasHousing = parseYesNo(raw.has_housing);
  const connection = parseConnection(raw.housing_connection);

  return {
    client_name: raw.client_name,
    client_phone: raw.client_phone,
    client_zone: raw.client_zone,
    people_count: raw.people_count,
    effluent_scope: parseEffluent(raw.effluent_scope),
    is_virgin_land: parseYesNo(raw.is_virgin_land),
    has_cesspool: parseYesNo(raw.has_cesspool),
    has_housing: hasHousing,
    housing_connection: hasHousing === true ? (connection ?? null) : null,
  };
}

export function parseClientSurvey(raw: SurveyFormRaw) {
  return clientSurveySchema.safeParse(coerceSurveyFormValues(raw));
}

export function formatYesNo(value: boolean | null | undefined): string | null {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return null;
}

export function formatVirginLandLabel(
  isVirgin: boolean | null | undefined,
): string | null {
  return formatYesNo(isVirgin);
}

export function formatConnectionLabel(
  value: string | null | undefined,
): string | null {
  if (value === "con_conexion" || value === "sin_conexion") {
    return housingConnectionLabels[value];
  }
  return null;
}

export function formatVirginConnectionLabel(
  value: string | null | undefined,
): string | null {
  return formatConnectionLabel(value);
}

export function formatCesspoolLabel(
  value: boolean | null | undefined,
): string | null {
  return formatYesNo(value);
}

export function formatEffluentScopeLabel(
  value: string | null | undefined,
): string | null {
  if (value === "solo_inodoros" || value === "todos_los_efluentes") {
    return effluentScopeLabels[value];
  }
  return null;
}
