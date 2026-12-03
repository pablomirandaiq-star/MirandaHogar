"use client";

import { useState } from "react";

import { ShareBudgetDialog } from "@/components/budgets/share-budget-modal";
import { ClientPhone } from "@/components/ui/client-phone";

export function AppointmentPhone({
  phone,
  budgetId,
  compact = false,
}: {
  phone: string | null | undefined;
  budgetId?: string | null;
  compact?: boolean;
}) {
  const [shareOpen, setShareOpen] = useState(false);

  return (
    <>
      <ClientPhone
        phone={phone}
        compact={compact}
        onShare={budgetId ? () => setShareOpen(true) : undefined}
      />
      {budgetId && shareOpen ? (
        <ShareBudgetDialog
          budgetId={budgetId}
          open
          onClose={() => setShareOpen(false)}
        />
      ) : null}
    </>
  );
}
