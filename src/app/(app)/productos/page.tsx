import { Suspense } from "react";
import { connection } from "next/server";

import { ProductsManager } from "@/components/products/products-manager";
import { Skeleton } from "@/components/ui/skeleton";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Product, ProductCatalogItem } from "@/types/database";

export const instant = false;

export default function ProductosPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Productos</h1>
        <p className="mt-1 text-sm text-muted">
          Catálogo de productos del negocio.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="h-64 w-full" />}>
        <ProductosContent />
      </Suspense>
    </div>
  );
}

function isMissingProductsTable(message: string | undefined): boolean {
  if (!message) return false;
  const lower = message.toLowerCase();
  return (
    lower.includes("public.products") ||
    lower.includes("schema cache") ||
    lower.includes("pgrst205")
  );
}

async function ProductosContent() {
  await connection();
  const session = await requireUser();
  const isAdmin = session.profile.role === "administrador";
  const supabase = await createClient();

  let catalog: ProductCatalogItem[] = [];

  if (isAdmin) {
    const { data: products, error } = await supabase
      .from("products")
      .select("*")
      .order("name");

    if (error) {
      return <ProductsSchemaError message={error.message} />;
    }

    const { data: costs } = await supabase
      .from("product_costs")
      .select("product_id, cost_price");

    const costMap = new Map(
      (costs ?? []).map((row) => [row.product_id, Number(row.cost_price)]),
    );

    catalog = (products ?? []).map((product: Product) => ({
      ...product,
      cost_price: costMap.get(product.id) ?? 0,
    }));
  } else {
    // Vendedor: solo productos activos, sin join a product_costs
    const { data: products, error } = await supabase
      .from("products")
      .select(
        "id, name, sku, description, unit, sale_price, is_active, created_at, updated_at",
      )
      .eq("is_active", true)
      .order("name");

    if (error) {
      return <ProductsSchemaError message={error.message} />;
    }

    catalog = products ?? [];
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">
        {isAdmin
          ? "Catálogo con precios de compra, venta y margen."
          : "Catálogo de productos activos con precio de venta."}
      </p>
      <ProductsManager products={catalog} role={session.profile.role} />
    </div>
  );
}

function ProductsSchemaError({ message }: { message: string }) {
  if (isMissingProductsTable(message)) {
    return (
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
        <p className="font-medium">Falta aplicar la migración de productos.</p>
        <p className="mt-2">
          Pegá y ejecutá en el SQL Editor de Supabase el archivo{" "}
          <code className="rounded bg-white/70 px-1">
            supabase/migrations/20261203010000_products.sql
          </code>
          .
        </p>
        <p className="mt-2 break-all text-xs">
          https://raw.githubusercontent.com/pablomirandaiq-star/MirandaHogar/prueba/supabase/migrations/20261203010000_products.sql
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      {message}
    </div>
  );
}
