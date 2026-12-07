import type { Metadata } from "next";
import { PublicCatalog, type CatalogData } from "@/components/public-catalog";
import { CatalogMaintenance, type MaintenanceView } from "@/components/catalog-maintenance";

export const revalidate = 0;
export const metadata: Metadata = {
  title: "Catálogo EXCLUSIV",
  description: "Escolha peças, tamanhos e cores e envie seu pedido para a EXCLUSIV pelo WhatsApp.",
};

export default async function CatalogPage() {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let catalog: CatalogData | null = null;
  let maintenance: MaintenanceView | null = null;
  if (base && key) {
    try {
      const response = await fetch(`${base}/functions/v1/catalog`, {
        headers: { apikey: key },
        cache: "no-store",
        signal: AbortSignal.timeout(8000),
      });
      const payload = await response.json() as CatalogData & { maintenance?: boolean } & Partial<MaintenanceView>;
      if (response.status === 423 && payload.maintenance) maintenance = payload as MaintenanceView;
      if (response.ok && payload.maintenance === false) catalog = payload;
    } catch { /* A visible retry link is shown below. */ }
  }
  if (maintenance) return <CatalogMaintenance settings={maintenance} />;
  if (!catalog) return <main className="catalog-page catalog-error">
    <h1>Catálogo temporariamente indisponível</h1>
    <p>Tente novamente em alguns instantes.</p>
    <a className="button primary" href="/catalogo">Tentar novamente</a>
  </main>;
  return <PublicCatalog catalog={catalog} />;
}
