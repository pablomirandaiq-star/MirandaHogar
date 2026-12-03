"use client";

import { useActionState, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import { formatMoney } from "@/lib/format";
import type { ActionResult } from "@/lib/actions/result";
import type {
  Budget,
  BudgetItem,
  BudgetStatus,
  Product,
} from "@/types/database";

type DraftItem = {
  key: string;
  product_id: string | null;
  description: string;
  quantity: string;
  unit_price: string;
};

type BudgetFormProps = {
  action: (
    prev: ActionResult | null,
    formData: FormData,
  ) => Promise<ActionResult>;
  initialBudget?: Budget | null;
  initialItems?: BudgetItem[];
  products?: Pick<Product, "id" | "name" | "sku" | "sale_price" | "unit">[];
  submitLabel: string;
};

function blankItem(): DraftItem {
  return {
    key: crypto.randomUUID(),
    product_id: null,
    description: "",
    quantity: "1",
    unit_price: "0",
  };
}

export function BudgetForm({
  action,
  initialBudget,
  initialItems = [],
  products = [],
  submitLabel,
}: BudgetFormProps) {
  const [items, setItems] = useState<DraftItem[]>(
    initialItems.length > 0
      ? initialItems.map((item) => ({
          key: item.id,
          product_id: item.product_id,
          description: item.description,
          quantity: String(item.quantity),
          unit_price: String(item.unit_price),
        }))
      : [blankItem()],
  );
  const [discount, setDiscount] = useState(String(initialBudget?.discount ?? 0));
  const [status, setStatus] = useState<Exclude<BudgetStatus, "aprobado">>(
    initialBudget && initialBudget.status !== "aprobado"
      ? initialBudget.status
      : "pendiente",
  );
  const [productQueryByRow, setProductQueryByRow] = useState<
    Record<string, string>
  >({});

  const [state, formAction, pending] = useActionState(action, null);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      return sum + qty * price;
    }, 0);
  }, [items]);

  const total = Math.max(subtotal - (Number(discount) || 0), 0);

  function applyProduct(index: number, productId: string) {
    if (productId === "") {
      setItems((current) =>
        current.map((row, i) =>
          i === index
            ? {
                ...row,
                product_id: null,
              }
            : row,
        ),
      );
      return;
    }

    const product = products.find((entry) => entry.id === productId);
    if (!product) return;

    setItems((current) =>
      current.map((row, i) =>
        i === index
          ? {
              ...row,
              product_id: product.id,
              description: product.name,
              unit_price: String(product.sale_price),
            }
          : row,
      ),
    );
  }

  return (
    <form action={formAction} className="space-y-6">
      {state && !state.ok ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {state.error}
        </div>
      ) : null}

      <input
        type="hidden"
        name="items_json"
        value={JSON.stringify(
          items.map((item) => ({
            product_id: item.product_id,
            description: item.description,
            quantity: Number(item.quantity) || 0,
            unit_price: Number(item.unit_price) || 0,
          })),
        )}
      />

      <section className="grid gap-4 rounded-2xl border border-border bg-white p-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="title">Título</Label>
          <Input
            id="title"
            name="title"
            required
            defaultValue={initialBudget?.title ?? ""}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="description">Descripción</Label>
          <Textarea
            id="description"
            name="description"
            rows={3}
            defaultValue={initialBudget?.description ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="client_name">Cliente</Label>
          <Input
            id="client_name"
            name="client_name"
            required
            defaultValue={initialBudget?.client_name ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="client_phone">Teléfono</Label>
          <Input
            id="client_phone"
            name="client_phone"
            defaultValue={initialBudget?.client_phone ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="client_email">Email</Label>
          <Input
            id="client_email"
            name="client_email"
            type="email"
            defaultValue={initialBudget?.client_email ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="valid_until">Válido hasta</Label>
          <Input
            id="valid_until"
            name="valid_until"
            type="date"
            defaultValue={initialBudget?.valid_until ?? ""}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="client_address">Dirección</Label>
          <Input
            id="client_address"
            name="client_address"
            defaultValue={initialBudget?.client_address ?? ""}
          />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="notes">Notas</Label>
          <Textarea
            id="notes"
            name="notes"
            rows={2}
            defaultValue={initialBudget?.notes ?? ""}
          />
        </div>
        <div>
          <Label htmlFor="status">Estado</Label>
          <Select
            id="status"
            name="status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value as Exclude<BudgetStatus, "aprobado">)
            }
          >
            <option value="borrador">Borrador</option>
            <option value="pendiente">Pendiente</option>
            <option value="rechazado">Rechazado</option>
            <option value="cancelado">Cancelado</option>
          </Select>
        </div>
        <div>
          <Label htmlFor="discount">Descuento (ARS)</Label>
          <Input
            id="discount"
            name="discount"
            type="number"
            min="0"
            step="0.01"
            value={discount}
            onChange={(event) => setDiscount(event.target.value)}
          />
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Ítems</h2>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setItems((current) => [...current, blankItem()])}
          >
            <Plus className="h-4 w-4" />
            Agregar
          </Button>
        </div>

        <div className="space-y-3">
          {items.map((item, index) => {
            const query = (productQueryByRow[item.key] ?? "").toLowerCase();
            const options = products.filter((product) => {
              if (!query) return true;
              return (
                product.name.toLowerCase().includes(query) ||
                (product.sku?.toLowerCase().includes(query) ?? false)
              );
            });

            return (
              <div
                key={item.key}
                className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-[1.2fr_1fr_90px_110px_auto]"
              >
                <div className="sm:col-span-2">
                  <Label>Producto</Label>
                  <Input
                    className="mb-2"
                    placeholder="Buscar producto…"
                    value={productQueryByRow[item.key] ?? ""}
                    onChange={(event) =>
                      setProductQueryByRow((current) => ({
                        ...current,
                        [item.key]: event.target.value,
                      }))
                    }
                  />
                  <Select
                    value={item.product_id ?? ""}
                    onChange={(event) => applyProduct(index, event.target.value)}
                  >
                    <option value="">Ítem libre</option>
                    {options.map((product) => (
                      <option key={product.id} value={product.id}>
                        {product.name}
                        {product.sku ? ` (${product.sku})` : ""} —{" "}
                        {formatMoney(product.sale_price)}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="sm:col-span-2">
                  <Label>Descripción</Label>
                  <Input
                    value={item.description}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((row, i) =>
                          i === index
                            ? { ...row, description: event.target.value }
                            : row,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div>
                  <Label>Cant.</Label>
                  <Input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={item.quantity}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((row, i) =>
                          i === index
                            ? { ...row, quantity: event.target.value }
                            : row,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div>
                  <Label>P. unitario</Label>
                  <Input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.unit_price}
                    onChange={(event) =>
                      setItems((current) =>
                        current.map((row, i) =>
                          i === index
                            ? { ...row, unit_price: event.target.value }
                            : row,
                        ),
                      )
                    }
                    required
                  />
                </div>
                <div className="flex items-end justify-between gap-2 sm:flex-col sm:items-stretch">
                  <p className="text-sm font-medium">
                    {formatMoney(
                      (Number(item.quantity) || 0) *
                        (Number(item.unit_price) || 0),
                    )}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={items.length === 1}
                    onClick={() =>
                      setItems((current) =>
                        current.filter((_, i) => i !== index),
                      )
                    }
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col items-end gap-1 border-t border-border pt-3 text-sm">
          <p>Subtotal: {formatMoney(subtotal)}</p>
          <p>Descuento: {formatMoney(Number(discount) || 0)}</p>
          <p className="text-base font-semibold">Total: {formatMoney(total)}</p>
        </div>
      </section>

      <Button type="submit" disabled={pending} size="lg">
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}
