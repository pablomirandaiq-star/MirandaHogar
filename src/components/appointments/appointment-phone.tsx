"use client";

import { ClientPhone } from "@/components/ui/client-phone";

export function AppointmentPhone({
  phone,
  budgetId: _budgetId,
  compact = false,
}: {
  phone: string | null | undefined;
  budgetId?: string | null;
  compact?: boolean;
}) {
  return <ClientPhone phone={phone} compact={compact} />;
}
