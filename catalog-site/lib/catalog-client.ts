import { imagesForAvailableStock } from "./catalog-selection.ts";

export type CatalogImage = { id: string; url: string; color: string; view: string; is_primary: boolean };
export type CatalogVariant = { id: string; product_id: string; size: string; color: string; model: string; stock: number };
export type CatalogMaintenanceStatus = { maintenance: boolean; title: string; message: string; buttonText: string; showWhatsApp: boolean; whatsapp: string; whatsappMessage: string };
export type CatalogProduct = { id: string; name: string; category: string; subcategory?: string; style?: string; collection: string; price: number; image: string | null; images: CatalogImage[]; variants: CatalogVariant[]; publishedAt?: string };
export type CatalogData = { shop: string; products: CatalogProduct[]; settings?: { whatsapp: string; instagram: string; headline: string }; promotionVersion?: number; promotions?: import("./promotions").Campaign[]; maintenance?: CatalogMaintenanceStatus };

type Rows = {
  settings: { shop_name: string; whatsapp: string; instagram: string; headline: string } | null;
  products: { source_id: string; name: string; category: string; subcategory: string; style?: string; collection: string; price: number; published: boolean }[];
  variants: { source_id: string; product_id: string; size: string; color: string; model: string; stock: number }[];
  images: { source_id: string; product_id: string; url: string; color: string; view: string; is_primary: boolean; position: number }[];
};

export function buildCatalogData(rows: Rows): CatalogData {
  return {
    shop: rows.settings?.shop_name ?? "EXCLUSIV",
    settings: rows.settings ? { whatsapp: rows.settings.whatsapp, instagram: rows.settings.instagram, headline: rows.settings.headline } : undefined,
    products: rows.products.filter((product) => product.published).flatMap((product) => {
      const variants = rows.variants.filter((variant) => variant.product_id === product.source_id)
        .map((variant) => ({ id: variant.source_id, product_id: variant.product_id, size: variant.size, color: variant.color, model: variant.model, stock: variant.stock }));
      const availableVariants = variants.filter((variant) => variant.stock > 0);
      if (!availableVariants.length) return [];
      const images = imagesForAvailableStock(rows.images.filter((image) => image.product_id === product.source_id), availableVariants)
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.position - b.position)
        .map((image) => ({ id: image.source_id, url: image.url, color: image.color, view: image.view, is_primary: image.is_primary }));
      return {
        id: product.source_id, name: product.name, category: product.category,
        subcategory: product.subcategory, style: product.style ?? "", collection: product.collection, price: product.price,
        image: images[0]?.url ?? null, images,
        variants,
      };
    }),
  };
}

async function loadErpFallback(fetcher: typeof fetch): Promise<CatalogData | null> {
  try {
    const response = await fetcher("https://rznnojrtgolekdkcvxnv.supabase.co/functions/v1/catalog", {
      cache: "no-store", signal: AbortSignal.timeout(8000),
    });
    const fallback = await response.json() as Omit<CatalogData, "maintenance"> & { maintenance?: boolean } & Partial<Omit<CatalogMaintenanceStatus, "maintenance">> & { version?: number; campaigns?: import("./promotions").Campaign[] };
    if (response.status === 423 && fallback.maintenance === true) return { shop: fallback.shop ?? "EXCLUSIV", products: [], maintenance: fallback as CatalogMaintenanceStatus };
    if (!response.ok) return null;
    if (fallback.maintenance !== false) return null;
    if (!Array.isArray(fallback.products)) return null;
    return {
      shop: fallback.shop,
      settings: fallback.settings,
      products: fallback.products.flatMap((product) => {
        const variants = product.variants.filter((variant) => variant.stock > 0);
        if (!variants.length) return [];
        const images = imagesForAvailableStock(product.images ?? [], variants);
        return [{ ...product, variants, images, image: images[0]?.url ?? null }];
      }),
      promotionVersion: fallback.promotionVersion ?? fallback.version ?? 0,
      promotions: fallback.promotions ?? fallback.campaigns ?? [],
    };
  } catch {
    return null;
  }
}

export async function loadCatalog(fetcher: typeof fetch = fetch): Promise<CatalogData> {
  const base = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  if (!base || !key) {
    const fallback = await loadErpFallback(fetcher);
    if (fallback) return fallback;
    throw new Error("Catálogo não configurado.");
  }
  const get = async <T,>(path: string, live = false): Promise<T> => {
    const response = await fetcher(`${base}/rest/v1/${path}`, {
      headers: { apikey: key }, ...(live ? { cache: "no-store" as const } : { next: { revalidate: 300 } }), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) throw new Error("Catálogo temporariamente indisponível.");
    return response.json() as Promise<T>;
  };
  try {
    const promotionsRequest = fetcher("https://rznnojrtgolekdkcvxnv.supabase.co/functions/v1/catalog?view=promotions&include_dates=true", { cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
    const [settings, products, variants, images, promoResponse] = await Promise.all([
      get<NonNullable<Rows["settings"]>[]>("catalog_settings?id=eq.exclusiv&select=shop_name,whatsapp,instagram,headline"),
      get<Rows["products"]>("catalog_products?published=eq.true&select=source_id,name,category,subcategory,style,collection,price,published&order=updated_at.desc", true),
      get<Rows["variants"]>("catalog_variants?select=source_id,product_id,size,color,model,stock", true),
      get<Rows["images"]>("catalog_images?select=source_id,product_id,url,color,view,is_primary,position&order=position.asc"),
      promotionsRequest,
    ]);
    const promotionData = await promoResponse?.json().catch(() => null) as ({ version?: number; campaigns?: import("./promotions").Campaign[]; maintenance?: boolean; productDates?: Record<string, string> } & Partial<Omit<CatalogMaintenanceStatus, "maintenance">>) | null;
    if (promoResponse?.status === 423 && promotionData?.maintenance === true) {
      return { shop: "EXCLUSIV", products: [], maintenance: promotionData as CatalogMaintenanceStatus };
    }
    if (!promoResponse?.ok || !promotionData || promotionData.maintenance !== false) {
      const fallback = await loadErpFallback(fetcher);
      if (fallback) return fallback;
      throw new Error("Não foi possível confirmar o status atual do catálogo.");
    }
    const rawCatalog = buildCatalogData({ settings: settings[0] ?? null, products, variants, images });
    const catalog: CatalogData = {
      ...rawCatalog,
      products: rawCatalog.products.map((product) => ({ ...product, publishedAt: promotionData.productDates?.[product.id] ?? product.publishedAt })),
      promotionVersion: promotionData.version ?? 0,
      promotions: promotionData.campaigns ?? [],
    };
    if (!products.length) return catalog;
    if (catalog.products.some((product) => product.images.length)) {
      if (promoResponse?.ok) return catalog;
      const fallback = await loadErpFallback(fetcher);
      return fallback ? {
        ...catalog,
        promotionVersion: fallback.promotionVersion,
        promotions: fallback.promotions,
      } : catalog;
    }
    const fallback = await loadErpFallback(fetcher);
    return fallback?.products.length ? {
      ...fallback,
      settings: catalog.settings ?? fallback.settings,
      promotionVersion: promotionData.version ?? fallback.promotionVersion,
      promotions: promotionData.campaigns ?? fallback.promotions,
    } : catalog;
  } catch {
    const fallback = await loadErpFallback(fetcher);
    if (fallback) return fallback;
    throw new Error("Catálogo temporariamente indisponível.");
  }
}
