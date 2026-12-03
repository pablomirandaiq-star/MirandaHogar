import { ProductsManager } from "@/components/products/products-manager";
import { requireUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import type { Product, ProductCatalogItem } from "@/types/database";

export default async function ProductosPage() {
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

    catalog = (products ?? []).map((product: Product) => ({
      ...product,
      cost_price: costMap.get(product.id) ?? 0,
    }));
  } else {
    // Vendedor: solo productos activos, sin join a product_costs
    const { data: products, error } = await supabase
      .from("products")
      .select("id, name, sku, description, unit, sale_price, is_active, created_at, updated_at")
      .eq("is_active", true)
      .order("name");

    if (error) {
      return (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error.message}
        </div>
      );
    }

    catalog = products ?? [];
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Productos</h1>
        <p className="mt-1 text-sm text-muted">
          {isAdmin
            ? "Catálogo con precios de compra, venta y margen."
            : "Catálogo de productos activos con precio de venta."}
        </p>
      </div>
      <ProductsManager products={catalog} role={session.profile.role} />
    </div>
  );
}
