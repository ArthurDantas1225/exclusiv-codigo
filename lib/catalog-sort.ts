export type CatalogSort = "recentes" | "menor-preco" | "maior-preco" | "nome";

type SortableCatalogProduct = {
  id: string;
  name: string;
  price: number;
  publishedAt?: string;
};

export function sortCatalogProducts<T extends SortableCatalogProduct>(products: readonly T[], sort: CatalogSort): T[] {
  return [...products].sort((a, b) => {
    if (sort === "menor-preco") return a.price - b.price || a.id.localeCompare(b.id);
    if (sort === "maior-preco") return b.price - a.price || a.id.localeCompare(b.id);
    if (sort === "nome") return a.name.localeCompare(b.name, "pt-BR") || a.id.localeCompare(b.id);
    const publishedA = Date.parse(a.publishedAt ?? "");
    const publishedB = Date.parse(b.publishedAt ?? "");
    const validA = Number.isFinite(publishedA);
    const validB = Number.isFinite(publishedB);
    if (validA && validB && publishedA !== publishedB) return publishedB - publishedA;
    if (validA !== validB) return validA ? -1 : 1;
    return a.id.localeCompare(b.id);
  });
}
