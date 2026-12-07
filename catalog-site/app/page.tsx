import { PublicCatalog } from "@/components/public-catalog";
import { loadCatalog } from "@/lib/catalog-client";
import { CatalogMaintenance, type MaintenanceView } from "@/components/catalog-maintenance";
export const revalidate = 0;
export default async function CatalogPage() {
  let status: MaintenanceView | null = null;
  try {
    const response = await fetch("https://rznnojrtgolekdkcvxnv.supabase.co/functions/v1/catalog?view=maintenance", { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("Status unavailable");
    status = await response.json() as MaintenanceView;
  } catch {
    return <main className="catalog-page catalog-error"><h1>Catálogo temporariamente indisponível</h1><p>Não foi possível verificar o status da vitrine agora. Nenhum produto foi exibido por segurança.</p><form action="/" method="get"><button className="button primary" type="submit">Tentar novamente</button></form></main>;
  }
  if (status?.maintenance) return <CatalogMaintenance settings={status} />;
  let catalog;
  try { catalog = await loadCatalog(); }
  catch { return <main className="catalog-page catalog-error"><h1>Catálogo temporariamente indisponível</h1><p>Não foi possível conectar à vitrine agora. Tente novamente em alguns instantes.</p><form action="/" method="get"><button className="button primary" type="submit">Tentar novamente</button></form></main>; }
  return <PublicCatalog catalog={catalog} />;
}
