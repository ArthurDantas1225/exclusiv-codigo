import { PublicCatalog } from "@/components/public-catalog";
import { loadCatalog } from "@/lib/catalog-client";
import { CatalogMaintenance } from "@/components/catalog-maintenance";
export const revalidate = 0;
export default async function CatalogPage() {
  let catalog;
  try { catalog = await loadCatalog(); }
  catch { return <main className="catalog-page catalog-error"><h1>Catálogo temporariamente indisponível</h1><p>Não foi possível conectar à vitrine agora. Tente novamente em alguns instantes.</p><form action="/" method="get"><button className="button primary" type="submit">Tentar novamente</button></form></main>; }
  if (catalog.maintenance?.maintenance) return <CatalogMaintenance settings={catalog.maintenance} />;
  return <PublicCatalog catalog={catalog} />;
}
