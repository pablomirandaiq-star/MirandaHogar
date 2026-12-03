import { z } from "zod";

import { normalizePhoneToWhatsApp } from "@/lib/whatsapp";

export type VirginLandConnection = "con_conexion" | "sin_conexion";

export const virginLandConnectionLabels: Record<VirginLandConnection, string> =
  {
    con_conexion: "Con conexión",
    sin_conexion: "Sin conexión",
  };

const phoneSchema = z
  .string()
  .trim()
  .min(1, "Ingresá el teléfono.")
  .refine((value) => Boolean(normalizePhoneToWhatsApp(value)), {
    message: "Teléfono inválido. Usá un número argentino con código de área.",
  });

const baseSurveyFields = {
  client_name: z.string().trim().min(2, "Ingresá el nombre del cliente."),
  client_phone: phoneSchema,
  client_zone: z.string().trim().min(1, "Ingresá la zona."),
  people_count: z.coerce
    .number({ error: "Ingresá la cantidad de personas." })
    .int("La cantidad de personas debe ser un entero.")
    .positive("La cantidad de personas debe ser al menos 1."),
};

const virginYesSchema = z.object({
  ...baseSurveyFields,
  is_virgin_land: z.literal(true),
  virgin_land_connection: z.enum(["con_conexion", "sin_conexion"], {
    error: "Elegí si el terreno es con o sin conexión.",
  }),
  has_cesspool: z.null(),
});

const virginNoSchema = z.object({
  ...baseSurveyFields,
  is_virgin_land: z.literal(false),
  virgin_land_connection: z.null(),
  has_cesspool: z.boolean({
    error: "Indicá si actualmente tiene pozo ciego.",
  }),
});

export const clientSurveySchema = z.discriminatedUnion("is_virgin_land", [
  virginYesSchema,
  virginNoSchema,
]);

export type ClientSurveyInput = z.infer<typeof clientSurveySchema>;

/** Parsea valores crudos de formulario (strings / "true"/"false") al shape del survey. */
export function coerceSurveyFormValues(raw: {
  client_name: unknown;
  client_phone: unknown;
  client_zone: unknown;
  people_count: unknown;
  is_virgin_land: unknown;
  virgin_land_connection: unknown;
  has_cesspool: unknown;
}): unknown {
  const virginRaw = raw.is_virgin_land;
  let isVirgin: boolean | undefined;
  if (virginRaw === true || virginRaw === "true" || virginRaw === "si") {
    isVirgin = true;
  } else if (
    virginRaw === false ||
    virginRaw === "false" ||
    virginRaw === "no"
  ) {
    isVirgin = false;
  }

  if (isVirgin === true) {
    const connection =
      raw.virgin_land_connection === "con_conexion" ||
      raw.virgin_land_connection === "sin_conexion"
        ? raw.virgin_land_connection
        : undefined;
    return {
      client_name: raw.client_name,
      client_phone: raw.client_phone,
      client_zone: raw.client_zone,
      people_count: raw.people_count,
      is_virgin_land: true,
      virgin_land_connection: connection,
      has_cesspool: null,
    };
  }

  if (isVirgin === false) {
    let cesspool: boolean | undefined;
    if (
      raw.has_cesspool === true ||
      raw.has_cesspool === "true" ||
      raw.has_cesspool === "si"
    ) {
      cesspool = true;
    } else if (
      raw.has_cesspool === false ||
      raw.has_cesspool === "false" ||
      raw.has_cesspool === "no"
    ) {
      cesspool = false;
    }
    return {
      client_name: raw.client_name,
      client_phone: raw.client_phone,
      client_zone: raw.client_zone,
      people_count: raw.people_count,
      is_virgin_land: false,
      virgin_land_connection: null,
      has_cesspool: cesspool,
    };
  }

  return {
    client_name: raw.client_name,
    client_phone: raw.client_phone,
    client_zone: raw.client_zone,
    people_count: raw.people_count,
    is_virgin_land: virginRaw,
    virgin_land_connection: raw.virgin_land_connection,
    has_cesspool: raw.has_cesspool,
  };
}

export function parseClientSurvey(raw: {
  client_name: unknown;
  client_phone: unknown;
  client_zone: unknown;
  people_count: unknown;
  is_virgin_land: unknown;
  virgin_land_connection: unknown;
  has_cesspool: unknown;
}) {
  return clientSurveySchema.safeParse(coerceSurveyFormValues(raw));
}

export function formatVirginLandLabel(
  isVirgin: boolean | null | undefined,
): string | null {
  if (isVirgin === true) return "Sí";
  if (isVirgin === false) return "No";
  return null;
}

export function formatVirginConnectionLabel(
  value: string | null | undefined,
): string | null {
  if (value === "con_conexion" || value === "sin_conexion") {
    return virginLandConnectionLabels[value];
  }
  return null;
}

export function formatCesspoolLabel(
  value: boolean | null | undefined,
): string | null {
  if (value === true) return "Sí";
  if (value === false) return "No";
  return null;
}
