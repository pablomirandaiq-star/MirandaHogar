import type {
  Appointment,
  AppointmentWithClientPhone,
  VirginLandConnection,
} from "@/types/database";

type BudgetSurveyJoin = {
  client_phone: string | null;
  client_zone: string | null;
  people_count: number | null;
  is_virgin_land: boolean | null;
  virgin_land_connection: VirginLandConnection | null;
  has_cesspool: boolean | null;
  effluent_scope: AppointmentWithClientPhone["effluent_scope"];
  has_housing: boolean | null;
  housing_connection: VirginLandConnection | null;
};

type AppointmentJoin = Appointment & {
  budgets?: BudgetSurveyJoin | BudgetSurveyJoin[] | null;
};

export function withClientPhone(
  appointment: AppointmentJoin | Record<string, unknown>,
): AppointmentWithClientPhone {
  const row = appointment as AppointmentJoin;
  const related = row.budgets;
  const budget = Array.isArray(related) ? (related[0] ?? null) : (related ?? null);

  return {
    id: row.id,
    budget_id: row.budget_id,
    seller_id: row.seller_id,
    kind: row.kind ?? "instalacion",
    title: row.title,
    client_name: row.client_name,
    address: row.address,
    cross_streets: row.cross_streets ?? null,
    maps_url: row.maps_url ?? null,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    client_phone: row.client_phone ?? budget?.client_phone ?? null,
    client_zone: budget?.client_zone ?? null,
    people_count: budget?.people_count ?? null,
    is_virgin_land: budget?.is_virgin_land ?? null,
    virgin_land_connection: budget?.virgin_land_connection ?? null,
    has_cesspool: budget?.has_cesspool ?? null,
    effluent_scope: budget?.effluent_scope ?? null,
    has_housing: budget?.has_housing ?? null,
    housing_connection: budget?.housing_connection ?? null,
  };
}

export const BUDGET_SURVEY_SELECT =
  "client_phone, client_zone, people_count, is_virgin_land, virgin_land_connection, has_cesspool, effluent_scope, has_housing, housing_connection";

export function appointmentKindLabel(kind: "entrevista" | "instalacion"): string {
  return kind === "entrevista" ? "Entrevista" : "Instalación";
}
