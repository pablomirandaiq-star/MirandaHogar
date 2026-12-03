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

  if (isAdmin) {
    const { data: products, error } = await supabase
      .from("products")
      .select("*")
      .order("name");

    if (error) {
      if (isMissingProductsTable(error.message)) {
        return (
          <ProductsManager
            products={[]}
            role={session.profile.role}
            schemaReady={false}
          />
        );
      }
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error.message}
        </div>
      );
    }

    const { data: costs } = await supabase
      .from("product_costs")
      .select("product_id, cost_price");

    const costMap = new Map(
      (costs ?? []).map((row) => [row.product_id, Number(row.cost_price)]),
    );

    const catalog: ProductCatalogItem[] = (products ?? []).map(
      (product: Product) => ({
        ...product,
        cost_price: costMap.get(product.id) ?? 0,
      }),
    );

    return (
      <div className="space-y-2">
        <p className="text-sm text-muted">
          Catálogo con precios de compra, venta y margen.
        </p>
        <ProductsManager
          products={catalog}
          role={session.profile.role}
          schemaReady
        />
      </div>
    );
  }

  const { data: products, error } = await supabase
    .from("products")
    .select(
      "id, name, sku, description, unit, sale_price, is_active, created_at, updated_at",
    )
    .eq("is_active", true)
    .order("name");

  if (error) {
    if (isMissingProductsTable(error.message)) {
      return (
        <ProductsManager
          products={[]}
          role={session.profile.role}
          schemaReady={false}
        />
      );
    }
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
        {error.message}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <p className="text-sm text-muted">
        Catálogo de productos activos con precio de venta.
      </p>
      <ProductsManager
        products={products ?? []}
        role={session.profile.role}
        schemaReady
      />
    </div>
  );
}
