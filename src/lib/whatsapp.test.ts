import { describe, expect, it } from "vitest";

import {
  buildWhatsAppBusinessIntentUrl,
  buildWhatsAppMeUrl,
  digitsOnly,
  formatPhoneDisplay,
  normalizePhoneToWhatsApp,
  phoneMatchesSearch,
} from "./whatsapp";

describe("digitsOnly", () => {
  it("quita espacios y guiones", () => {
    expect(digitsOnly("11 1234-5678")).toBe("1112345678");
  });
});

describe("normalizePhoneToWhatsApp", () => {
  it("normaliza celular AR con 0 y 15", () => {
    expect(normalizePhoneToWhatsApp("011 15 1234-5678")).toBe("5491112345678");
  });

  it("normaliza 11 sin 15", () => {
    expect(normalizePhoneToWhatsApp("11 1234-5678")).toBe("5491112345678");
  });

  it("respeta código de país ya presente", () => {
    expect(normalizePhoneToWhatsApp("5491112345678")).toBe("5491112345678");
    expect(normalizePhoneToWhatsApp("+54 9 11 1234-5678")).toBe("5491112345678");
  });

  it("devuelve null si vacío", () => {
    expect(normalizePhoneToWhatsApp("")).toBeNull();
    expect(normalizePhoneToWhatsApp(null)).toBeNull();
  });
});

describe("formatPhoneDisplay", () => {
  it("formatea CABA", () => {
    expect(formatPhoneDisplay("5491112345678")).toBe("11 1234-5678");
    expect(formatPhoneDisplay("11 1234-5678")).toBe("11 1234-5678");
  });
});

describe("phoneMatchesSearch", () => {
  it("compara solo dígitos", () => {
    expect(phoneMatchesSearch("11 1234-5678", "111234")).toBe(true);
    expect(phoneMatchesSearch("11 1234-5678", "999")).toBe(false);
  });
});

describe("whatsapp urls", () => {
  it("arma wa.me", () => {
    expect(buildWhatsAppMeUrl("5491112345678", "Hola")).toBe(
      "https://wa.me/5491112345678?text=Hola",
    );
  });

  it("arma wa.me sin texto", () => {
    expect(buildWhatsAppMeUrl("5491112345678", "")).toBe(
      "https://wa.me/5491112345678",
    );
  });

  it("arma intent Business", () => {
    const url = buildWhatsAppBusinessIntentUrl("5491112345678", "Hola mundo");
    expect(url).toContain("package=com.whatsapp.w4b");
    expect(url).toContain("phone=5491112345678");
    expect(url).toContain("scheme=smsto");
  });
});
