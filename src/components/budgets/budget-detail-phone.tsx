"use client";

import { ClientPhone } from "@/components/ui/client-phone";

export function BudgetDetailPhone({
  phone,
}: {
  phone: string | null | undefined;
  budgetId: string;
}) {
  return <ClientPhone phone={phone} />;
}
