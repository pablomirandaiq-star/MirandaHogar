"use client";

import { MessageCircle } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatPhoneDisplay, telHref } from "@/lib/whatsapp";

export function ClientPhone({
  phone,
  onShare,
  className,
  compact = false,
}: {
  phone: string | null | undefined;
  onShare?: () => void;
  className?: string;
  compact?: boolean;
}) {
  const display = formatPhoneDisplay(phone);
  const href = telHref(phone);

  if (!display || !href) {
    return (
      <span className={cn("text-sm text-muted", className)}>Sin teléfono</span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", className)}>
      <a
        href={href}
        className="font-medium text-celeste hover:underline"
        onClick={(event) => event.stopPropagation()}
      >
        {display}
      </a>
      {onShare ? (
        <button
          type="button"
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onShare();
          }}
          className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          aria-label="Compartir por WhatsApp"
          title="Compartir por WhatsApp"
        >
          <MessageCircle className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
        </button>
      ) : null}
    </span>
  );
}
