import type { Appointment, AppointmentWithClientPhone } from "@/types/database";

type AppointmentJoin = Appointment & {
  budgets?:
    | { client_phone: string | null }
    | { client_phone: string | null }[]
    | null;
};

export function withClientPhone(
  appointment: AppointmentJoin | Record<string, unknown>,
): AppointmentWithClientPhone {
  const row = appointment as AppointmentJoin;
  const related = row.budgets;
  const phone = Array.isArray(related)
    ? (related[0]?.client_phone ?? null)
    : (related?.client_phone ?? null);

  return {
    id: row.id,
    budget_id: row.budget_id,
    seller_id: row.seller_id,
    title: row.title,
    client_name: row.client_name,
    address: row.address,
    starts_at: row.starts_at,
    ends_at: row.ends_at,
    status: row.status,
    notes: row.notes,
    created_at: row.created_at,
    updated_at: row.updated_at,
    client_phone: phone,
  };
}
