"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { PackagePlus, Sparkles } from "lucide-react";

import {
  createProductAction,
  seedDemoProductsAction,
  setProductActiveAction,
  updateProductAction,
} from "@/lib/actions/products";
import type { ActionResult } from "@/lib/actions/result";
import { calculateMargin } from "@/lib/products/margin";
import { formatMoney, formatPercent } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { EmptyState } from "@/components/ui/skeleton";
import type { ProductCatalogItem, UserRole } from "@/types/database";

type FilterMode = "activos" | "inactivos" | "todos";

export function ProductsManager({
  products,
  role,
  schemaReady = true,
}: {
  products: ProductCatalogItem[];
  role: UserRole;
  schemaReady?: boolean;
}) {
  const isAdmin = role === "administrador";
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<FilterMode>("activos");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<ProductCatalogItem | null>(null);
  const [pendingToggle, startToggle] = useTransition();
  const [seedState, setSeedState] = useState<ActionResult | null>(null);
  const [seedPending, startSeed] = useTransition();

  const [createState, createAction, createPending] = useActionState(
    async (prev: ActionResult | null, formData: FormData) => {
      const result = await createProductAction(prev, formData);
      if (result.ok) setEditorOpen(false);
      return result;
    },
    null as ActionResult | null,
  );
  const [updateState, updateAction, updatePending] = useActionState(
    async (prev: ActionResult | null, formData: FormData) => {
      const result = await updateProductAction(prev, formData);
      if (result.ok) setEditorOpen(false);
      return result;
    },
    null as ActionResult | null,
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      if (filter === "activos" && !product.is_active) return false;
      if (filter === "inactivos" && product.is_active) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        (product.sku?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [products, query, filter]);

  function openCreate() {
    setEditing(null);
    setEditorOpen(true);
  }

  function openEdit(product: ProductCatalogItem) {
    setEditing(product);
    setEditorOpen(true);
  }

  if (!schemaReady) {
    return (
      <div className="space-y-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
        <h2 className="text-lg font-semibold">Falta armar las tablas</h2>
        <p>
          Todavía no existen <code>products</code>, <code>product_costs</code> ni
          los permisos RLS. Un botón de la app no puede crear tablas en
          Postgres: hay que correr el SQL una vez.
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>
            Abrí el SQL Editor:{" "}
            <a
              className="underline"
              href="https://supabase.com/dashboard/project/mwemsaforlkpgtlkjmbw/sql/new"
              target="_blank"
              rel="noreferrer"
            >
              proyecto mwemsaforlkpgtlkjmbw
            </a>
          </li>
          <li>
            Copiá TODO este archivo:{" "}
            <a
              className="underline break-all"
              href="https://raw.githubusercontent.com/pablomirandaiq-star/MirandaHogar/prueba/supabase/APPLY_PRODUCTS.sql"
              target="_blank"
              rel="noreferrer"
            >
              APPLY_PRODUCTS.sql
            </a>
          </li>
          <li>Pegá → Run → Success</li>
          <li>Recargá esta página</li>
        </ol>
        <p className="text-xs text-amber-900/80">
          Ese script crea tablas, RLS y 5 productos de ejemplo.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="grid flex-1 gap-3 sm:grid-cols-[1fr_auto]">
          <div>
            <Label htmlFor="product-search">Buscar</Label>
            <Input
              id="product-search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Nombre o SKU"
            />
          </div>
          {isAdmin ? (
            <div>
              <Label htmlFor="product-filter">Estado</Label>
              <select
                id="product-filter"
                className="flex h-10 w-full rounded-xl border border-border bg-white px-3 text-sm"
                value={filter}
                onChange={(event) =>
                  setFilter(event.target.value as FilterMode)
                }
              >
                <option value="activos">Activos</option>
                <option value="inactivos">Inactivos</option>
                <option value="todos">Todos</option>
              </select>
            </div>
          ) : null}
        </div>
        {isAdmin ? (
          <div className="flex flex-wrap gap-2">
            {products.length === 0 ? (
              <Button
                type="button"
                variant="secondary"
                disabled={seedPending}
                onClick={() =>
                  startSeed(async () => {
                    setSeedState(await seedDemoProductsAction());
                  })
                }
              >
                <Sparkles className="h-4 w-4" />
                {seedPending ? "Cargando…" : "Cargar 5 de ejemplo"}
              </Button>
            ) : null}
            <Button type="button" onClick={openCreate}>
              <PackagePlus className="h-4 w-4" />
              Nuevo producto
            </Button>
          </div>
        ) : null}
      </div>

      {seedState && !seedState.ok ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {seedState.error}
        </div>
      ) : null}
      {seedState?.ok ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {seedState.message}
        </div>
      ) : null}

      {isAdmin && products.length === 0 ? (
        <section className="rounded-2xl border border-border bg-white p-4 sm:p-5">
          <h2 className="text-lg font-semibold">Crear primer producto</h2>
          <p className="mt-1 text-sm text-muted">
            Completá nombre, precio de compra y precio de venta.
          </p>
          <div className="mt-4">
            <ProductForm
              key="inline-create"
              product={null}
              formAction={createAction}
              state={createState}
              pending={createPending}
            />
          </div>
        </section>
      ) : null}

      {filtered.length === 0 && products.length > 0 ? (
        <EmptyState
          title="Sin resultados"
          description="Probá otro filtro o búsqueda."
        />
      ) : null}

      {filtered.length === 0 && products.length === 0 && !isAdmin ? (
        <EmptyState
          title="Sin productos"
          description="Todavía no hay productos activos en el catálogo."
        />
      ) : null}

      {filtered.length > 0 ? (
        <div className="overflow-x-auto rounded-2xl border border-border bg-white">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-border bg-slate-50 text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">SKU</th>
                <th className="px-4 py-3 font-medium">Unidad</th>
                {isAdmin ? (
                  <th className="px-4 py-3 font-medium">Compra</th>
                ) : null}
                <th className="px-4 py-3 font-medium">Venta</th>
                {isAdmin ? (
                  <>
                    <th className="px-4 py-3 font-medium">Margen $</th>
                    <th className="px-4 py-3 font-medium">Margen %</th>
                    <th className="px-4 py-3 font-medium">Estado</th>
                    <th className="px-4 py-3 font-medium">Acciones</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => {
                const cost = Number(product.cost_price ?? 0);
                const margin = calculateMargin(Number(product.sale_price), cost);
                return (
                  <tr
                    key={product.id}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-4 py-3 font-medium">{product.name}</td>
                    <td className="px-4 py-3 text-muted">
                      {product.sku || "—"}
                    </td>
                    <td className="px-4 py-3">{product.unit}</td>
                    {isAdmin ? (
                      <td className="px-4 py-3">{formatMoney(cost)}</td>
                    ) : null}
                    <td className="px-4 py-3">
                      {formatMoney(product.sale_price)}
                    </td>
                    {isAdmin ? (
                      <>
                        <td className="px-4 py-3">
                          {formatMoney(margin.amount)}
                        </td>
                        <td className="px-4 py-3">
                          {margin.percent === null
                            ? "—"
                            : formatPercent(margin.percent)}
                        </td>
                        <td className="px-4 py-3">
                          {product.is_active ? "Activo" : "Inactivo"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => openEdit(product)}
                            >
                              Editar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={pendingToggle}
                              onClick={() =>
                                startToggle(async () => {
                                  await setProductActiveAction(
                                    product.id,
                                    !product.is_active,
                                  );
                                })
                              }
                            >
                              {product.is_active ? "Desactivar" : "Activar"}
                            </Button>
                          </div>
                        </td>
                      </>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      {isAdmin ? (
        <Modal
          open={editorOpen}
          onClose={() => setEditorOpen(false)}
          title={editing ? "Editar producto" : "Nuevo producto"}
          description="El precio de compra solo lo ve el administrador."
        >
          <ProductForm
            key={editing?.id ?? "new"}
            product={editing}
            formAction={editing ? updateAction : createAction}
            state={editing ? updateState : createState}
            pending={editing ? updatePending : createPending}
          />
        </Modal>
      ) : null}
    </div>
  );
}

function ProductForm({
  product,
  formAction,
  state,
  pending,
}: {
  product: ProductCatalogItem | null;
  formAction: (formData: FormData) => void;
  state: ActionResult | null;
  pending: boolean;
}) {
  const [salePrice, setSalePrice] = useState(
    String(product?.sale_price ?? "0"),
  );
  const [costPrice, setCostPrice] = useState(
    String(product?.cost_price ?? "0"),
  );
  const [isActive, setIsActive] = useState(product?.is_active ?? true);

  const sale = Number(salePrice) || 0;
  const cost = Number(costPrice) || 0;
  const belowCost = sale < cost;
  const margin = calculateMargin(sale, cost);

  return (
    <form action={formAction} className="space-y-3">
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <input
        type="hidden"
        name="is_active"
        value={isActive ? "true" : "false"}
      />
      {state && !state.ok ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
          {state.error}
        </div>
      ) : null}
      {state?.ok ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {state.message}
        </div>
      ) : null}
      <div>
        <Label htmlFor="name">Nombre</Label>
        <Input
          id="name"
          name="name"
          required
          defaultValue={product?.name ?? ""}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="sku">SKU (opcional)</Label>
          <Input id="sku" name="sku" defaultValue={product?.sku ?? ""} />
        </div>
        <div>
          <Label htmlFor="unit">Unidad</Label>
          <Input
            id="unit"
            name="unit"
            defaultValue={product?.unit ?? "unidad"}
            required
          />
        </div>
      </div>
      <div>
        <Label htmlFor="description">Descripción</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={product?.description ?? ""}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="cost_price">Precio de compra (ARS)</Label>
          <Input
            id="cost_price"
            name="cost_price"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            required
            value={costPrice}
            onChange={(event) => setCostPrice(event.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="sale_price">Precio de venta (ARS)</Label>
          <Input
            id="sale_price"
            name="sale_price"
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            required
            value={salePrice}
            onChange={(event) => setSalePrice(event.target.value)}
          />
        </div>
      </div>
      <p className="text-sm text-muted">
        Margen estimado: {formatMoney(margin.amount)}
        {margin.percent === null ? "" : ` (${formatPercent(margin.percent)})`}
      </p>
      {belowCost ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          El precio de venta es menor al de compra. Se permite, pero el margen
          queda negativo.
        </div>
      ) : null}
      <div className="flex items-center gap-2">
        <input
          id="is_active"
          type="checkbox"
          checked={isActive}
          onChange={(event) => setIsActive(event.target.checked)}
          className="h-4 w-4 rounded border-border"
        />
        <Label htmlFor="is_active">Producto activo</Label>
      </div>
      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending
          ? "Guardando…"
          : product
            ? "Guardar cambios"
            : "Crear producto"}
      </Button>
    </form>
  );
}
