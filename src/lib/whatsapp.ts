/**
 * Normalización y deep links de WhatsApp (es-AR).
 *
 * - WhatsApp común / iOS / desktop: https://wa.me/{digits}?text=...
 * - WhatsApp Business (Android): intent://send/?phone=...&text=...#Intent;scheme=smsto;package=com.whatsapp.w4b;end
 *   Si el intent no abre, el caller debe caer a wa.me.
 */

export const WHATSAPP_TEXT_SAFE_LIMIT = 1500;

export type WhatsAppApp = "whatsapp" | "whatsapp_business";

export function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D+/g, "");
}

/**
 * Formato internacional sin "+" ni espacios.
 * Default AR: 549 + área + número (quita 0 inicial y 15 de celular).
 * Si ya trae código de país (54..., 1..., 34..., etc. con ≥11 dígitos y no empieza como local AR), se respeta.
 */
export function normalizePhoneToWhatsApp(
  raw: string | null | undefined,
  defaultCountry: "AR" = "AR",
): string | null {
  let digits = digitsOnly(raw);
  if (!digits) return null;

  if (defaultCountry === "AR") {
    // Ya internacional AR con 54...
    if (digits.startsWith("549") && digits.length >= 12) {
      return digits;
    }
    if (digits.startsWith("54") && !digits.startsWith("549") && digits.length >= 12) {
      // 54 + área + número sin el 9 de móvil → agregar 9 después de 54 si parece celular local
      const rest = digits.slice(2);
      if (rest.startsWith("9")) return digits;
      return `549${rest}`;
    }

    // Otros países ya con código (ej US 1..., ES 34...) si es largo y no parece local AR
    if (
      !digits.startsWith("0") &&
      !digits.startsWith("15") &&
      digits.length >= 11 &&
      !digits.startsWith("54")
    ) {
      return digits;
    }

    // Quitar 00 internacional
    if (digits.startsWith("00")) {
      digits = digits.slice(2);
      if (digits.startsWith("54")) {
        return normalizePhoneToWhatsApp(digits, defaultCountry);
      }
      return digits.length >= 8 ? digits : null;
    }

    // 0 + área + (15) + número
    if (digits.startsWith("0")) {
      digits = digits.slice(1);
    }
    // 15 después del código de área (2 o 3 o 4 dígitos). Heurística común: 11 + 15 + 8
    // Patrones: 11 15 XXXXXXXX → 1115XXXXXXXX → quitar 15 tras área 11
    if (/^\d{2,4}15\d{6,8}$/.test(digits)) {
      digits = digits.replace(/^(\d{2,4})15/, "$1");
    }

    if (!digits.startsWith("549")) {
      digits = `549${digits}`;
    }
  }

  return digits.length >= 10 ? digits : null;
}

/** Formato legible es-AR para mostrar (ej: 11 1234-5678). */
export function formatPhoneDisplay(
  raw: string | null | undefined,
): string | null {
  const digits = digitsOnly(raw);
  if (!digits) return null;

  let local = digits;
  if (local.startsWith("549")) local = local.slice(3);
  else if (local.startsWith("54")) local = local.slice(2);
  if (local.startsWith("9") && local.length >= 10) local = local.slice(1);

  // Área 11 (CABA/GBA) + 8 dígitos
  if (local.length === 10 && local.startsWith("11")) {
    return `11 ${local.slice(2, 6)}-${local.slice(6)}`;
  }
  // Área 3 dígitos + 7
  if (local.length === 10) {
    return `${local.slice(0, 3)} ${local.slice(3, 6)}-${local.slice(6)}`;
  }
  // Área 4 + 6
  if (local.length === 10) {
    return `${local.slice(0, 4)} ${local.slice(4, 6)}-${local.slice(6)}`;
  }
  if (local.length === 8) {
    return `${local.slice(0, 4)}-${local.slice(4)}`;
  }
  return local;
}

export function phoneMatchesSearch(
  phone: string | null | undefined,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if ((phone ?? "").toLowerCase().includes(q)) return true;
  const qDigits = digitsOnly(q);
  if (qDigits.length < 3) return false;
  return digitsOnly(phone).includes(qDigits);
}

export function buildWhatsAppMeUrl(
  phoneDigits: string | null,
  message: string,
): string {
  if (!message.trim()) {
    return phoneDigits ? `https://wa.me/${phoneDigits}` : "https://wa.me/";
  }
  const text = encodeURIComponent(message);
  if (phoneDigits) {
    return `https://wa.me/${phoneDigits}?text=${text}`;
  }
  return `https://wa.me/?text=${text}`;
}

/**
 * Android WhatsApp Business deep link.
 * Documentado: intent smsto + package com.whatsapp.w4b
 */
export function buildWhatsAppBusinessIntentUrl(
  phoneDigits: string | null,
  message: string,
): string {
  const text = encodeURIComponent(message);
  const phone = phoneDigits ?? "";
  return `intent://send/?phone=${phone}&text=${text}#Intent;scheme=smsto;package=com.whatsapp.w4b;end`;
}

export function buildWhatsAppOpenUrl(options: {
  app: WhatsAppApp;
  phoneRaw: string | null | undefined;
  message?: string;
  preferBusinessIntent?: boolean;
}): { url: string; usedBusinessIntent: boolean; tooLong: boolean } {
  const phone = normalizePhoneToWhatsApp(options.phoneRaw);
  const rawMessage = options.message ?? "";
  const tooLong = rawMessage.length > WHATSAPP_TEXT_SAFE_LIMIT;
  const message = tooLong
    ? `${rawMessage.slice(0, WHATSAPP_TEXT_SAFE_LIMIT - 20)}…`
    : rawMessage;

  const preferBusiness =
    options.app === "whatsapp_business" &&
    (options.preferBusinessIntent ?? isAndroidClient());

  if (preferBusiness) {
    return {
      url: buildWhatsAppBusinessIntentUrl(phone, message),
      usedBusinessIntent: true,
      tooLong,
    };
  }

  return {
    url: buildWhatsAppMeUrl(phone, message),
    usedBusinessIntent: false,
    tooLong,
  };
}

export function isAndroidClient(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

/**
 * Abre el chat del cliente priorizando WhatsApp Business (Android intent;
 * en iOS/desktop cae a wa.me y el sistema puede ofrecer Business).
 */
export function openClientWhatsAppBusiness(
  phoneRaw: string | null | undefined,
  message = "",
): { ok: true; url: string } | { ok: false; error: string } {
  const phone = normalizePhoneToWhatsApp(phoneRaw);
  if (!phone) {
    return { ok: false, error: "El cliente no tiene un teléfono válido." };
  }

  const plan = buildWhatsAppOpenUrl({
    app: "whatsapp_business",
    phoneRaw: phone,
    message,
    preferBusinessIntent: isAndroidClient(),
  });

  window.open(plan.url, "_blank", "noopener,noreferrer");
  return { ok: true, url: plan.url };
}

export function telHref(raw: string | null | undefined): string | null {
  const digits = digitsOnly(raw);
  if (!digits) return null;
  const normalized = normalizePhoneToWhatsApp(raw);
  return `tel:+${normalized ?? digits}`;
}
