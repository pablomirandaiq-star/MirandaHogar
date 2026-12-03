"use client";

import { useActionState, useMemo, useState } from "react";
import { Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/input";
import {
  parseClientSurvey,
  type EffluentScope,
  type HousingConnection,
} from "@/lib/budgets/survey-schema";
import { formatMoney } from "@/lib/format";
import { formatPhoneDisplay } from "@/lib/whatsapp";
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

const effluentOptions: { value: EffluentScope; label: string }[] = [
  { value: "solo_inodoros", label: "Solo inodoros" },
  { value: "todos_los_efluentes", label: "Todos los efluentes" },
];

const connectionOptions: { value: HousingConnection; label: string }[] = [
  { value: "con_conexion", label: "Con conexión" },
  { value: "sin_conexion", label: "Sin conexión" },
];

function blankItem(): DraftItem {
  return {
    key: crypto.randomUUID(),
    product_id: null,
    description: "",
    quantity: "1",
    unit_price: "0",
  };
}

function choiceClass(selected: boolean) {
  return `rounded-xl border px-3 py-2 text-sm font-medium ${
    selected
      ? "border-transparent bg-brand-gradient text-white"
      : "border-border bg-white"
  }`;
}

function YesNoField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-foreground">{label}</legend>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <button
          type="button"
          className={choiceClass(value === true)}
          aria-pressed={value === true}
          onClick={() => onChange(true)}
        >
          Sí
        </button>
        <button
          type="button"
          className={choiceClass(value === false)}
          aria-pressed={value === false}
          onClick={() => onChange(false)}
        >
          No
        </button>
      </div>
    </fieldset>
  );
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
  const [additionalCost, setAdditionalCost] = useState(
    String(initialBudget?.additional_cost ?? 0),
  );
  const [additionalCostNotes, setAdditionalCostNotes] = useState(
    initialBudget?.additional_cost_notes ?? "",
  );
  const [notes, setNotes] = useState(initialBudget?.notes ?? "");
  const status: Exclude<BudgetStatus, "aprobado"> =
    initialBudget && initialBudget.status !== "aprobado"
      ? initialBudget.status
      : "pendiente";
  const [productQueryByRow, setProductQueryByRow] = useState<
    Record<string, string>
  >({});

  const [clientName, setClientName] = useState(
    initialBudget?.client_name ?? "",
  );
  const [clientPhone, setClientPhone] = useState(
    initialBudget?.client_phone
      ? (formatPhoneDisplay(initialBudget.client_phone) ??
          initialBudget.client_phone)
      : "",
  );
  const [clientZone, setClientZone] = useState(
    initialBudget?.client_zone ?? "",
  );
  const [peopleCount, setPeopleCount] = useState(
    initialBudget?.people_count != null
      ? String(initialBudget.people_count)
      : "",
  );
  const [effluentScope, setEffluentScope] = useState<EffluentScope | "">(
    initialBudget?.effluent_scope ?? "",
  );
  const [isVirginLand, setIsVirginLand] = useState<boolean | null>(
    typeof initialBudget?.is_virgin_land === "boolean"
      ? initialBudget.is_virgin_land
      : null,
  );
  const [hasHousing, setHasHousing] = useState<boolean | null>(
    typeof initialBudget?.has_housing === "boolean"
      ? initialBudget.has_housing
      : null,
  );
  const [housingConnection, setHousingConnection] = useState<
    HousingConnection | ""
  >(initialBudget?.housing_connection ?? "");
  const [hasCesspool, setHasCesspool] = useState<boolean | null>(
    typeof initialBudget?.has_cesspool === "boolean"
      ? initialBudget.has_cesspool
      : null,
  );
  const [clientErrors, setClientErrors] = useState<string | null>(null);

  const [state, formAction, pending] = useActionState(action, null);

  const subtotal = useMemo(() => {
    return items.reduce((sum, item) => {
      const qty = Number(item.quantity) || 0;
      const price = Number(item.unit_price) || 0;
      return sum + qty * price;
    }, 0);
  }, [items]);

  const discountAmount = Number(discount) || 0;
  const additionalAmount = Number(additionalCost) || 0;
  const total = Math.max(subtotal - discountAmount + additionalAmount, 0);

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

  function setHousing(value: boolean) {
    setHasHousing(value);
    if (!value) setHousingConnection("");
  }

  function validateClientBeforeSubmit(): boolean {
    const result = parseClientSurvey({
      client_name: clientName,
      client_phone: clientPhone,
      client_zone: clientZone,
      people_count: peopleCount,
      effluent_scope: effluentScope,
      is_virgin_land:
        isVirginLand === null ? undefined : isVirginLand ? "true" : "false",
      has_housing:
        hasHousing === null ? undefined : hasHousing ? "true" : "false",
      housing_connection: hasHousing === true ? housingConnection : null,
      has_cesspool:
        hasCesspool === null ? undefined : hasCesspool ? "true" : "false",
    });
    if (!result.success) {
      setClientErrors(result.error.issues[0]?.message ?? "Datos inválidos.");
      return false;
    }
    setClientErrors(null);
    return true;
  }

  return (
    <form
      action={formAction}
      className="space-y-6"
      onSubmit={(event) => {
        if (!validateClientBeforeSubmit()) {
          event.preventDefault();
        }
      }}
    >
      {state && !state.ok ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {state.error}
        </div>
      ) : null}
      {clientErrors ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {clientErrors}
        </div>
      ) : null}

      <input type="hidden" name="status" value={status} />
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
      <input type="hidden" name="client_name" value={clientName} />
      <input type="hidden" name="client_phone" value={clientPhone} />
      <input type="hidden" name="client_zone" value={clientZone} />
      <input type="hidden" name="people_count" value={peopleCount} />
      <input type="hidden" name="effluent_scope" value={effluentScope} />
      <input
        type="hidden"
        name="is_virgin_land"
        value={isVirginLand === null ? "" : isVirginLand ? "true" : "false"}
      />
      <input
        type="hidden"
        name="has_housing"
        value={hasHousing === null ? "" : hasHousing ? "true" : "false"}
      />
      <input
        type="hidden"
        name="housing_connection"
        value={hasHousing === true ? housingConnection : ""}
      />
      <input
        type="hidden"
        name="has_cesspool"
        value={
          hasCesspool === null ? "" : hasCesspool ? "true" : "false"
        }
      />

      <section className="space-y-4 rounded-2xl border border-border bg-white p-4">
        <div>
          <h2 className="text-base font-semibold">Datos para el presupuesto</h2>
          <p className="mt-1 text-sm text-muted">
            Relevamiento del cliente para armar y pasar el presupuesto.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="client_name_ui">Nombre de cliente</Label>
            <Input
              id="client_name_ui"
              required
              value={clientName}
              onChange={(event) => setClientName(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="client_phone_ui">Nro. de teléfono</Label>
            <Input
              id="client_phone_ui"
              required
              value={clientPhone}
              placeholder="11 1234-5678"
              onChange={(event) => setClientPhone(event.target.value)}
              onBlur={() => {
                const formatted = formatPhoneDisplay(clientPhone);
                if (formatted) setClientPhone(formatted);
              }}
            />
          </div>
          <div>
            <Label htmlFor="client_zone_ui">Localidad</Label>
            <Input
              id="client_zone_ui"
              required
              value={clientZone}
              onChange={(event) => setClientZone(event.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="people_count_ui">Cantidad de personas</Label>
            <Input
              id="people_count_ui"
              type="number"
              min={1}
              step={1}
              required
              value={peopleCount}
              onChange={(event) => setPeopleCount(event.target.value)}
            />
          </div>
        </div>

        <fieldset>
          <legend className="text-sm font-medium text-foreground">
            ¿Es solo para inodoros o para todos los efluentes?
          </legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {effluentOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                className={choiceClass(effluentScope === option.value)}
                aria-pressed={effluentScope === option.value}
                onClick={() => setEffluentScope(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </fieldset>

        <YesNoField
          label="¿Es terreno virgen?"
          value={isVirginLand}
          onChange={setIsVirginLand}
        />

        <YesNoField
          label="¿Tiene vivienda?"
          value={hasHousing}
          onChange={setHousing}
        />

        {hasHousing === true ? (
          <fieldset>
            <legend className="text-sm font-medium text-foreground">
              ¿Con conexión o sin conexión?
            </legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {connectionOptions.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={choiceClass(housingConnection === option.value)}
                  aria-pressed={housingConnection === option.value}
                  onClick={() => setHousingConnection(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        <YesNoField
          label="¿Actualmente tiene pozo ciego?"
          value={hasCesspool}
          onChange={setHasCesspool}
        />

        <div>
          <Label htmlFor="notes">Observaciones</Label>
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border border-border bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold">Productos</h2>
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
      </section>

      <section className="space-y-4 rounded-2xl border border-border bg-white p-4">
        <h2 className="text-base font-semibold">Descuentos y costos adicionales</h2>
        <div className="grid gap-4 sm:grid-cols-2">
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
          <div>
            <Label htmlFor="additional_cost">Costo adicional (ARS)</Label>
            <Input
              id="additional_cost"
              name="additional_cost"
              type="number"
              min="0"
              step="0.01"
              value={additionalCost}
              onChange={(event) => setAdditionalCost(event.target.value)}
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="additional_cost_notes">
              Observación del costo adicional
            </Label>
            <Textarea
              id="additional_cost_notes"
              name="additional_cost_notes"
              rows={2}
              value={additionalCostNotes}
              onChange={(event) => setAdditionalCostNotes(event.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col items-end gap-1 border-t border-border pt-3 text-sm">
          <p>Subtotal: {formatMoney(subtotal)}</p>
          <p>Descuento: {formatMoney(discountAmount)}</p>
          <p>Costos adicionales: {formatMoney(additionalAmount)}</p>
          <p className="text-base font-semibold">Total: {formatMoney(total)}</p>
        </div>
      </section>

      <Button type="submit" disabled={pending} size="lg">
        {pending ? "Guardando…" : submitLabel}
      </Button>
    </form>
  );
}
