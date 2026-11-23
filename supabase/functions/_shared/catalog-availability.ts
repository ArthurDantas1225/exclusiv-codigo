type VariantColor = { product_id: string; color: string; stock: number };
type ColorImage = { product_id?: string; color: string };

export function imagesAvailableInStock<T extends ColorImage>(images: T[], variants: VariantColor[], productId?: string) {
  const colors = new Map<string, Set<string>>();
  for (const variant of variants) {
    const color = variant.color.trim().toLocaleLowerCase("pt-BR");
    if (variant.stock <= 0 || !color) continue;
    const productColors = colors.get(variant.product_id) ?? new Set<string>();
    productColors.add(color);
    colors.set(variant.product_id, productColors);
  }
  return images.filter((image) => {
    const color = image.color.trim();
    return !color || colors.get(image.product_id ?? productId ?? "")?.has(color.toLocaleLowerCase("pt-BR"));
  });
}
