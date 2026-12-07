export type StockSummaryProduct = { id: string; active: boolean };
export type StockSummaryVariant = { product_id: string; stock: number; minimum: number };

export function stockSummary(products: StockSummaryProduct[], variants: StockSummaryVariant[]) {
  const activeIds = new Set(products.filter((product) => product.active).map((product) => product.id));
  const activeVariants = variants.filter((variant) => activeIds.has(variant.product_id));
  const configuredIds = new Set(activeVariants.map((variant) => variant.product_id));
  return {
    products: activeIds.size,
    available: activeVariants.filter((variant) => variant.stock > variant.minimum).length,
    low: activeVariants.filter((variant) => variant.stock > 0 && variant.stock <= variant.minimum).length,
    empty: activeVariants.filter((variant) => variant.stock === 0).length,
    unconfigured: [...activeIds].filter((id) => !configuredIds.has(id)).length,
  };
}
