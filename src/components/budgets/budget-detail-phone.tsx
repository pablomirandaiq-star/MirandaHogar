"use client";

import { useState } from "react";

import { ShareBudgetDialog } from "@/components/budgets/share-budget-modal";
import { ClientPhone } from "@/components/ui/client-phone";

export function BudgetDetailPhone({
  phone,
  budgetId,
}: {
  phone: string | null | undefined;
  budgetId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ClientPhone phone={phone} onShare={() => setOpen(true)} />
      <ShareBudgetDialog
        budgetId={budgetId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
