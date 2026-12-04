"use client";

import { useState, type MouseEvent } from "react";
import { MessageCircle } from "lucide-react";

import { cn } from "@/lib/cn";
import {
  formatPhoneDisplay,
  openClientWhatsAppBusiness,
  telHref,
} from "@/lib/whatsapp";

export function ClientPhone({
  phone,
  className,
  compact = false,
}: {
  phone: string | null | undefined;
  /** @deprecated El ícono abre WhatsApp Business directo. */
  onShare?: () => void;
  className?: string;
  compact?: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const display = formatPhoneDisplay(phone);
  const href = telHref(phone);

  if (!display || !href) {
    return (
      <span className={cn("text-sm text-muted", className)}>Sin teléfono</span>
    );
  }

  function openWhatsApp(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();
    setError(null);
    const result = openClientWhatsAppBusiness(phone);
    if (!result.ok) setError(result.error);
  }

  return (
    <span className={cn("inline-flex flex-col items-start gap-0.5 text-sm", className)}>
      <span className="inline-flex items-center gap-1.5">
        <a
          href={href}
          className="font-medium text-celeste hover:underline"
          onClick={(event) => event.stopPropagation()}
        >
          {display}
        </a>
        <button
          type="button"
          onClick={openWhatsApp}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          aria-label="Abrir WhatsApp Business del cliente"
          title="Abrir WhatsApp Business"
        >
          <MessageCircle className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      </span>
      {error ? <span className="text-xs text-rose-600">{error}</span> : null}
    </span>
  );
}
