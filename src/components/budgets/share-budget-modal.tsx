"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { toJpeg } from "html-to-image";
import { ImageIcon, Share2 } from "lucide-react";

import {
  BudgetQuoteSheet,
  type BudgetQuoteSheetData,
} from "@/components/budgets/budget-quote-sheet";
import {
  getBudgetSharePayloadAction,
  recordBudgetShareAction,
} from "@/lib/actions/shares";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { openClientWhatsAppBusiness } from "@/lib/whatsapp";

function canShareFiles(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.share === "function" &&
    typeof navigator.canShare === "function"
  );
}

async function sheetToJpegBlob(node: HTMLElement): Promise<Blob> {
  const dataUrl = await toJpeg(node, {
    quality: 0.95,
    pixelRatio: 2,
    cacheBust: true,
    backgroundColor: "#ffffff",
  });

  const response = await fetch(dataUrl);
  return response.blob();
}

function ShareBudgetDialogBody({
  budgetId,
}: {
  budgetId: string;
  onClose: () => void;
}) {
  const exportRef = useRef<HTMLDivElement>(null);
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phone, setPhone] = useState("");
  const [sheet, setSheet] = useState<BudgetQuoteSheetData | null>(null);
  const [numberLabel, setNumberLabel] = useState("presupuesto");

  useEffect(() => {
    let cancelled = false;
    startTransition(async () => {
      const result = await getBudgetSharePayloadAction(budgetId);
      if (cancelled) return;
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setPhone(result.data.phone ?? "");
      setSheet(result.data.sheet);
      setNumberLabel(result.data.number_label);
    });
    return () => {
      cancelled = true;
    };
  }, [budgetId]);

  async function buildFile(): Promise<File> {
    const node = exportRef.current?.querySelector(
      "[data-budget-quote-sheet]",
    ) as HTMLElement | null;
    if (!node) {
      throw new Error("No se pudo preparar el presupuesto.");
    }
    const blob = await sheetToJpegBlob(node);
    return new File([blob], `${numberLabel}-Miranda-Hogar.jpg`, {
      type: "image/jpeg",
    });
  }

  async function shareImage() {
    setError(null);
    setBusy(true);
    try {
      const file = await buildFile();
      const caption = `Presupuesto ${numberLabel} — Miranda Hogar`;

      if (canShareFiles() && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: caption,
          text: caption,
        });
        await recordBudgetShareAction({
          budget_id: budgetId,
          channel: "whatsapp_business",
          phone: phone.trim() || null,
        });
        return;
      }

      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = file.name;
      anchor.click();
      URL.revokeObjectURL(url);

      await recordBudgetShareAction({
        budget_id: budgetId,
        channel: "otro",
        phone: phone.trim() || null,
      });

      if (phone.trim()) {
        openClientWhatsAppBusiness(
          phone,
          `Hola! Te comparto el presupuesto ${numberLabel} de Miranda Hogar.`,
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo generar o compartir la imagen.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function openWhatsAppOnly() {
    setError(null);
    const result = openClientWhatsAppBusiness(phone);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await recordBudgetShareAction({
      budget_id: budgetId,
      channel: "whatsapp_business",
      phone: phone.trim() || null,
    });
  }

  return (
    <div className="space-y-4">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {error}
        </div>
      ) : null}

      {pending && !sheet ? (
        <p className="text-sm text-muted">Preparando presupuesto…</p>
      ) : sheet ? (
        <>
          <div className="rounded-2xl border border-border bg-celeste-claro/40 p-3">
            <p className="text-sm font-medium text-foreground">
              Se genera un JPG con membrete Miranda Hogar para enviárselo al
              cliente.
            </p>
            <p className="mt-1 text-xs text-muted">
              En el celular elegí WhatsApp Business al compartir. En escritorio
              se descarga la imagen y se abre el chat.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-border bg-slate-100">
            <div className="max-h-72 overflow-auto p-3">
              <div
                className="origin-top-left scale-[0.42] sm:scale-[0.48]"
                style={{ width: 794 }}
              >
                <BudgetQuoteSheet
                  data={sheet}
                  logoSrc="/brand/logo-mark.png"
                />
              </div>
            </div>
          </div>

          <div
            aria-hidden
            className="pointer-events-none fixed top-0 left-[-10000px] opacity-0"
          >
            <div ref={exportRef}>
              <BudgetQuoteSheet data={sheet} logoSrc="/brand/logo-mark.png" />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={openWhatsAppOnly}
              disabled={!phone.trim()}
            >
              Abrir WhatsApp Business
            </Button>
            <Button type="button" onClick={shareImage} disabled={busy}>
              <ImageIcon className="h-4 w-4" />
              {busy ? "Generando…" : "Compartir JPG"}
            </Button>
          </div>
        </>
      ) : null}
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
      description="JPG profesional con logo Miranda Hogar para enviarle al cliente."
    >
      {open ? (
        <ShareBudgetDialogBody
          key={budgetId}
          budgetId={budgetId}
          onClose={onClose}
        />
      ) : null}
      {open ? (
        <div className="mt-3 flex justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cerrar
          </Button>
        </div>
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
