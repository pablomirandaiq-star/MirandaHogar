import { formatEffluentScopeLabel } from "@/lib/budgets/survey-schema";
import { formatBudgetNumber, formatDate, formatDateTime, formatMoney } from "@/lib/format";
import { phoneMatchesSearch } from "@/lib/whatsapp";

export type BudgetMessageItem = {
  description: string;
  quantity: number;
  unit_price: number;
  subtotal?: number;
};

export type BudgetMessageInput = {
  number: number;
  client_name: string;
  client_zone?: string | null;
  people_count?: number | null;
  effluent_scope?: string | null;
  created_at: string;
  valid_until: string | null;
  discount: number;
  additional_cost?: number;
  additional_cost_notes?: string | null;
  total: number;
  notes: string | null;
  status: string;
  items: BudgetMessageItem[];
  seller_name: string;
  appointment_starts_at?: string | null;
};

export function buildBudgetWhatsAppMessage(input: BudgetMessageInput): string {
  const lines: string[] = [];
  lines.push(`*Miranda Hogar* - Presupuesto ${formatBudgetNumber(input.number)}`);
  lines.push(`Cliente: ${input.client_name}`);
  if (input.client_zone?.trim()) {
    lines.push(`Localidad: ${input.client_zone.trim()}`);
  }
  if (input.people_count != null && Number(input.people_count) > 0) {
    lines.push(`Personas: ${input.people_count}`);
  }
  const alcance = formatEffluentScopeLabel(input.effluent_scope);
  if (alcance) {
    lines.push(`Alcance: ${alcance}`);
  }
  lines.push(
    `Fecha: ${formatDate(input.created_at)}${
      input.valid_until ? `  Válido hasta: ${formatDate(input.valid_until)}` : ""
    }`,
  );
  lines.push("");
  lines.push("Detalle:");

  for (const item of input.items) {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    const sub = item.subtotal ?? qty * price;
    lines.push(
      `• ${qty} x ${item.description} - ${formatMoney(price)} c/u = ${formatMoney(sub)}`,
    );
  }

  const itemsTotal = input.items.reduce((sum, item) => {
    const qty = Number(item.quantity) || 0;
    const price = Number(item.unit_price) || 0;
    return sum + (item.subtotal ?? qty * price);
  }, 0);

  lines.push("");
  lines.push(`Subtotal: ${formatMoney(itemsTotal)}`);
  if (Number(input.discount) > 0) {
    lines.push(`Descuento: ${formatMoney(input.discount)}`);
  }
  if (Number(input.additional_cost) > 0) {
    lines.push(`Adicionales: ${formatMoney(input.additional_cost)}`);
    if (input.additional_cost_notes?.trim()) {
      lines.push(input.additional_cost_notes.trim());
    }
  }
  lines.push(`*TOTAL: ${formatMoney(input.total)}*`);

  if (input.notes?.trim()) {
    lines.push("");
    lines.push("Observaciones:");
    lines.push(input.notes.trim());
  }

  if (input.status === "aprobado" && input.appointment_starts_at) {
    lines.push("");
    lines.push(
      `Visita agendada: ${formatDateTime(input.appointment_starts_at)}`,
    );
  }

  lines.push("");
  lines.push(`Vendedor: ${input.seller_name}`);

  return lines.join("\n");
}

export function matchesBudgetSearch(
  budget: {
    client_name: string;
    title: string;
    number: number;
    client_phone: string | null;
    client_zone?: string | null;
  },
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (budget.client_name.toLowerCase().includes(q)) return true;
  if (budget.title.toLowerCase().includes(q)) return true;
  if (budget.client_zone?.toLowerCase().includes(q)) return true;
  if (String(budget.number).includes(q.replace(/\D/g, "") || q)) return true;
  if (formatBudgetNumber(budget.number).toLowerCase().includes(q)) return true;
  return phoneMatchesSearch(budget.client_phone, query);
}
