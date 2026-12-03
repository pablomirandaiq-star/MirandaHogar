"use client";

import { useMemo, useState, useTransition } from "react";
import { Share2 } from "lucide-react";

import {
  getBudgetSharePayloadAction,
  recordBudgetShareAction,
} from "@/lib/actions/shares";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import {
  WHATSAPP_TEXT_SAFE_LIMIT,
  buildWhatsAppOpenUrl,
  type WhatsAppApp,
} from "@/lib/whatsapp";

const STORAGE_KEY = "miranda.whatsapp.app";

function readSavedApp(): WhatsAppApp {
  if (typeof window === "undefined") return "whatsapp";
  const saved = window.localStorage.getItem(STORAGE_KEY);
  if (saved === "whatsapp" || saved === "whatsapp_business") return saved;
  return "whatsapp";
}

function detectAndroid(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android/i.test(navigator.userAgent);
}

function canUseWebShare(): boolean {
  return (
    typeof navigator !== "undefined" && typeof navigator.share === "function"
  );
}

function ShareBudgetDialogBody({
  budgetId,
  onClose,
}: {
  budgetId: string;
  onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [phone, setPhone] = useState("");
  const [app, setApp] = useState<WhatsAppApp>(readSavedApp);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [loadStarted, setLoadStarted] = useState(false);

  if (!loadStarted) {
    setLoadStarted(true);
    startTransition(async () => {
      const result = await getBudgetSharePayloadAction(budgetId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(result.data.message);
      setPhone(result.data.phone ?? "");
      setLoaded(true);
    });
  }

  const tooLong = message.length > WHATSAPP_TEXT_SAFE_LIMIT;
  const android = useMemo(() => detectAndroid(), []);
  const showIosDesktopBusinessHint = app === "whatsapp_business" && !android;

  async function send() {
    setError(null);
    window.localStorage.setItem(STORAGE_KEY, app);

    const openPlan = buildWhatsAppOpenUrl({
      app,
      phoneRaw: phone,
      message,
      preferBusinessIntent: android && app === "whatsapp_business",
    });

    await recordBudgetShareAction({
      budget_id: budgetId,
      channel: app,
      phone: phone.trim() || null,
    });

    window.open(openPlan.url, "_blank", "noopener,noreferrer");
  }

  async function shareViaSystem() {
    if (!canUseWebShare()) {
      setError("Tu navegador no soporta compartir nativo.");
      return;
    }
    try {
      await navigator.share({
        text: message,
        title: "Presupuesto Miranda Hogar",
      });
      await recordBudgetShareAction({
        budget_id: budgetId,
        channel: "otro",
        phone: phone.trim() || null,
      });
    } catch {
      // cancelado
    }
  }

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setError("No se pudo copiar el mensaje.");
    }
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {pending && !loaded ? (
        <p className="text-sm text-muted">Preparando mensaje…</p>
      ) : (
        <>
          <div>
            <Label htmlFor="share-message">Vista previa del mensaje</Label>
            <Textarea
              id="share-message"
              rows={10}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>

          <div>
            <Label>App</Label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                  app === "whatsapp"
                    ? "border-transparent bg-brand-gradient text-white"
                    : "border-border bg-white"
                }`}
                onClick={() => setApp("whatsapp")}
              >
                WhatsApp
              </button>
              <button
                type="button"
                className={`rounded-xl border px-3 py-2 text-sm font-medium ${
                  app === "whatsapp_business"
                    ? "border-transparent bg-brand-gradient text-white"
                    : "border-border bg-white"
                }`}
                onClick={() => setApp("whatsapp_business")}
              >
                WhatsApp Business
              </button>
            </div>
            {showIosDesktopBusinessHint ? (
              <p className="mt-2 text-xs text-muted">
                En iOS y escritorio no se puede forzar WhatsApp Business por
                link. Se abrirá WhatsApp (wa.me). Usá «Más opciones» para elegir
                la app del sistema.
              </p>
            ) : null}
          </div>

          <div>
            <Label htmlFor="share-phone">Teléfono del cliente</Label>
            <Input
              id="share-phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="Opcional: si está vacío, elegís el contacto en WhatsApp"
            />
          </div>

          {tooLong ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              El mensaje es largo (más de {WHATSAPP_TEXT_SAFE_LIMIT} caracteres).
              Podés acortarlo o copiarlo.
              <div className="mt-2">
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={copyMessage}
                >
                  {copied ? "Copiado" : "Copiar mensaje"}
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            {canUseWebShare() ? (
              <Button type="button" variant="secondary" onClick={shareViaSystem}>
                Más opciones
              </Button>
            ) : null}
            <Button type="button" onClick={send} disabled={!message.trim()}>
              Enviar por WhatsApp
            </Button>
            <Button type="button" variant="ghost" onClick={onClose}>
              Cerrar
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function ShareBudgetDialog({
  budgetId,
  open,
  onClose,
}: {
  budgetId: string;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Compartir presupuesto"
      description="Se registra la apertura de WhatsApp, no la confirmación de envío."
    >
      {open ? (
        <ShareBudgetDialogBody
          key={budgetId}
          budgetId={budgetId}
          onClose={onClose}
        />
      ) : null}
    </Modal>
  );
}

export function ShareBudgetButton({
  budgetId,
  label = "Compartir",
  variant = "secondary",
  size = "sm",
  className,
}: {
  budgetId: string;
  label?: string;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen(true);
        }}
      >
        <Share2 className="h-4 w-4" />
        {label}
      </Button>
      <ShareBudgetDialog
        budgetId={budgetId}
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
