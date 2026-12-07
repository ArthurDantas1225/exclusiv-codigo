import assert from "node:assert/strict";
import test from "node:test";
import { buildCatalogData, loadCatalog, type CatalogData } from "../lib/catalog-client.ts";

test("catalog data contains only published products and available variants", () => {
  const catalog = buildCatalogData({
    settings: { shop_name: "EXCLUSIV", whatsapp: "5584996008220", instagram: "@exclusiv_streetwear", headline: "Escolha suas peças exclusivas" },
    products: [
      { source_id: "p1", name: "Camisa", category: "Camisa", subcategory: "Básica", collection: "Essenciais", price: 7990, published: true },
      { source_id: "p2", name: "Oculta", category: "Outros", subcategory: "", collection: "", price: 1000, published: false },
      { source_id: "p3", name: "Esgotada", category: "Camisa", subcategory: "Básica", collection: "Essenciais", price: 5000, published: true },
    ],
    variants: [
      { source_id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 2 },
      { source_id: "v2", product_id: "p1", size: "G", color: "Preta", model: "Padrão", stock: 0 },
      { source_id: "v5", product_id: "p1", size: "M", color: "Off White", model: "Padrão", stock: 0 },
      { source_id: "v3", product_id: "p2", size: "M", color: "Azul", model: "Padrão", stock: 3 },
      { source_id: "v4", product_id: "p3", size: "M", color: "Azul", model: "Padrão", stock: 0 },
    ],
    images: [
      { source_id: "i1", product_id: "p1", url: "https://img.test/camisa.webp", color: "Preta", view: "front", is_primary: true, position: 0 },
      { source_id: "i2", product_id: "p1", url: "https://img.test/off-white.webp", color: "Off White", view: "front", is_primary: false, position: 1 },
    ],
  });

  assert.equal(catalog.shop, "EXCLUSIV");
  assert.equal(catalog.products.length, 1);
  assert.equal(catalog.products[0].variants.length, 3);
  assert.equal(catalog.products[0].variants[0].id, "v1");
  assert.equal(catalog.products[0].variants.find((variant) => variant.size === "G")?.stock, 0);
  assert.equal(catalog.products[0].image, "https://img.test/camisa.webp");
  assert.deepEqual(catalog.products[0].images.map((image) => image.color), ["Preta"]);
});

test("a color photo returns to the catalog after its stock is replenished", () => {
  const rows = {
    settings: null,
    products: [{ source_id: "p1", name: "Short Linho", category: "Short", subcategory: "Linho", collection: "", price: 4000, published: true }],
    variants: [{ source_id: "v1", product_id: "p1", size: "M", color: "Off White", model: "Padrão", stock: 0 }],
    images: [{ source_id: "i1", product_id: "p1", url: "https://img.test/short.webp", color: "OFF WHITE", view: "front", is_primary: true, position: 0 }],
  };

  assert.equal(buildCatalogData(rows).products.length, 0);
  rows.variants[0].stock = 1;
  const catalog = buildCatalogData(rows);
  assert.equal(catalog.products[0].images[0].id, "i1");
});

test("catalog keeps a published in-stock product without a photo", () => {
  const catalog = buildCatalogData({
    settings: null,
    products: [{ source_id: "p1", name: "Calça", category: "Calça", subcategory: "", collection: "", price: 12000, published: true }],
    variants: [{ source_id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 1 }],
    images: [],
  });

  assert.equal(catalog.products[0].image, null);
  assert.equal(catalog.products[0].variants[0].id, "v1");
});

test("catalog builds a large product list without publishing sold-out products or photos", () => {
  const products = Array.from({ length: 80 }, (_, index) => ({ source_id: `p${index}`, name: `Produto ${index}`, category: "Camisa", subcategory: "Básica", collection: "", price: 7000, published: true }));
  const variants = products.flatMap((product, index) => [
    { source_id: `v${index}-available`, product_id: product.source_id, size: "M", color: "Preta", model: "Padrão", stock: 1 },
    { source_id: `v${index}-sold-out`, product_id: product.source_id, size: "G", color: "Branca", model: "Padrão", stock: 0 },
  ]);
  const images = products.flatMap((product, index) => [
    { source_id: `i${index}-available`, product_id: product.source_id, url: `https://img.test/${index}-black.webp`, color: "Preta", view: "front", is_primary: true, position: 0 },
    { source_id: `i${index}-sold-out`, product_id: product.source_id, url: `https://img.test/${index}-white.webp`, color: "Branca", view: "front", is_primary: false, position: 1 },
  ]);
  variants[0].stock = 0;
  const catalog = buildCatalogData({ settings: null, products, variants, images });
  assert.equal(catalog.products.length, 79);
  assert.ok(catalog.products.every((product) => product.images.every((image) => image.color === "Preta")));
  assert.ok(catalog.products.every((product) => product.variants.some((variant) => variant.stock === 0)));
});

test("ERP photo fallback preserves the promotion version and campaigns used by checkout", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  const fallback: CatalogData = {
    shop: "EXCLUSIV",
    products: [{ id: "p1", name: "Camisa", category: "Camisa", subcategory: "Básica", collection: "", price: 7000, publishedAt: "2026-12-06T15:00:00Z", image: "https://erp.test/photo.webp", images: [{ id: "i1", url: "https://erp.test/photo.webp", color: "Preta", view: "front", is_primary: true }, { id: "i2", url: "https://erp.test/off-white.webp", color: "Off White", view: "front", is_primary: false }], variants: [{ id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 1 }, { id: "v2", product_id: "p1", size: "M", color: "Off White", model: "Padrão", stock: 0 }] }],
  };
  const campaigns = [{ id:"campaign-current", name:"Promoção real", active:true, channels:["catalog"], productIds:[], categories:[], priority:0, type:"fixed", minQuantity:2, discountCents:100 }];
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("functions/v1/catalog?view=promotions")) return Response.json({ version: 2, campaigns, maintenance: false, productDates: { p1: "2026-12-06T15:00:00Z" } });
    if (url.endsWith("functions/v1/catalog")) return Response.json({ ...fallback, version:2, campaigns, maintenance: false });
    if (url.includes("catalog_settings")) return Response.json([]);
    if (url.includes("catalog_products")) return Response.json([{ source_id: "p1", name: "Camisa", category: "Camisa", subcategory: "Básica", collection: "", price: 7000, published: true }]);
    return Response.json([]);
  };

  try {
    const catalog = await loadCatalog(fetcher as typeof fetch);
    assert.equal(catalog.products[0].image, "https://erp.test/photo.webp");
    assert.deepEqual(catalog.products[0].images.map((image) => image.color), ["Preta"]);
    assert.deepEqual(catalog.products[0].variants.map((variant) => variant.color), ["Preta"]);
    assert.equal(catalog.promotionVersion, 2);
    assert.deepEqual(catalog.promotions, campaigns);
    assert.equal(catalog.products[0].publishedAt, "2026-12-06T15:00:00Z");
    // Older ERP snapshots may omit promotion fields entirely.
    const legacy = await loadCatalog((async (input) => String(input).endsWith("functions/v1/catalog")
      ? Response.json({ ...fallback, maintenance: false }) : fetcher(input)) as typeof fetch);
    assert.equal(legacy.promotionVersion, 2);
    assert.deepEqual(legacy.promotions, campaigns);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

test("catalog products inherit the ERP inclusion date without depending on local edit time", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("functions/v1/catalog?view=promotions")) return Response.json({ version: 3, campaigns: [], maintenance: false, productDates: { p1: "2026-12-06T15:00:00Z" } });
    if (url.includes("catalog_products")) return Response.json([{ source_id: "p1", name: "Camisa", category: "Camisa", subcategory: "Básica", collection: "", price: 7000, published: true }]);
    if (url.includes("catalog_variants")) return Response.json([{ source_id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 1 }]);
    if (url.includes("catalog_images")) return Response.json([{ source_id: "i1", product_id: "p1", url: "https://catalog.test/photo.webp", color: "Preta", view: "front", is_primary: true, position: 0 }]);
    return Response.json([{ shop_name: "EXCLUSIV", whatsapp: "5584996008220", instagram: "@exclusiv_streetwear", headline: "Escolha suas peças exclusivas" }]);
  };
  try {
    const catalog = await loadCatalog(fetcher as typeof fetch);
    assert.equal(catalog.products[0].publishedAt, "2026-12-06T15:00:00Z");
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

test("catalog read failures fall back to current ERP data instead of blanking the storefront", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  const fallback: CatalogData = {
    shop: "EXCLUSIV",
    products: [{ id: "p1", name: "Short", category: "Short", subcategory: "Linho", collection: "", price: 4000, image: null, images: [
      { id: "black", url: "https://erp.test/black.webp", color: "Preta", view: "front", is_primary: true },
      { id: "white", url: "https://erp.test/white.webp", color: "Off White", view: "front", is_primary: false },
    ], variants: [
      { id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 1 },
      { id: "v2", product_id: "p1", size: "M", color: "Off White", model: "Padrão", stock: 0 },
    ] }],
  };
  let fallbackRequests = 0;
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("functions/v1/catalog?view=promotions")) return Response.json({ version: 4, campaigns: [], maintenance: false });
    if (url.endsWith("functions/v1/catalog")) { fallbackRequests++; return Response.json({ ...fallback, version: 4, campaigns: [], maintenance: false }); }
    return new Response("temporarily unavailable", { status: 503 });
  };

  try {
    const catalog = await loadCatalog(fetcher as typeof fetch);
    assert.equal(fallbackRequests, 1);
    assert.equal(catalog.products[0].image, "https://erp.test/black.webp");
    assert.deepEqual(catalog.products[0].images.map((image) => image.color), ["Preta"]);
    assert.deepEqual(catalog.products[0].variants.map((variant) => variant.color), ["Preta"]);
    assert.equal(catalog.promotionVersion, 4);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

test("an empty catalog is not confused with a connection error or replaced by old fallback data", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  let fallbackRequests = 0;
  const fetcher = async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes("functions/v1/catalog?view=promotions")) return Response.json({ version: 1, campaigns: [], maintenance: false });
    if (url.endsWith("functions/v1/catalog")) { fallbackRequests++; return Response.json({ maintenance: false, shop: "EXCLUSIV", products: [{ id: "old", name: "Old", category: "Camisa", price: 5000, image: null, images: [], variants: [{ id: "v", product_id: "old", size: "M", color: "Preta", model: "", stock: 1 }] }] }); }
    return Response.json([]);
  };
  try {
    const catalog = await loadCatalog(fetcher as typeof fetch);
    assert.equal(catalog.products.length, 0);
    assert.equal(fallbackRequests, 0);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

test("maintenance returned with promotions suppresses every catalog product before rendering", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  const settings = { maintenance: true, title: "Pausa", message: "Novidades em breve", buttonText: "Falar", showWhatsApp: false, whatsapp: "", whatsappMessage: "" };
  const fetcher = async (input: string | URL | Request) => String(input).includes("functions/v1/catalog?view=promotions")
    ? Response.json(settings, { status: 423 })
    : Response.json([{ id: "should-not-render" }]);
  try {
    const catalog = await loadCatalog(fetcher as typeof fetch);
    assert.deepEqual(catalog.products, []);
    assert.equal(catalog.maintenance?.maintenance, true);
    assert.equal(catalog.maintenance?.title, "Pausa");
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});

test("price and variant reads bypass shared cache while image metadata stays revalidated", async () => {
  const previousUrl = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
  const previousKey = process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = "https://catalog.test";
  process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = "public-key";
  const requests = new Map<string, RequestInit>();
  const fetcher = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    requests.set(url, init ?? {});
    if (url.includes("functions/v1/catalog?view=promotions")) return Response.json({ version: 1, campaigns: [], maintenance: false });
    if (url.includes("catalog_settings")) return Response.json([]);
    if (url.includes("catalog_products")) return Response.json([{ source_id: "p1", name: "Camisa", category: "Camisa", subcategory: "Básica", collection: "", price: 7000, published: true }]);
    if (url.includes("catalog_variants")) return Response.json([{ source_id: "v1", product_id: "p1", size: "M", color: "Preta", model: "Padrão", stock: 1 }]);
    if (url.includes("catalog_images")) return Response.json([{ source_id: "i1", product_id: "p1", url: "https://img.test/black.webp", color: "Preta", view: "front", is_primary: true, position: 0 }]);
    return Response.json([]);
  };
  try {
    await loadCatalog(fetcher as typeof fetch);
    const productRequest = [...requests].find(([url]) => url.includes("catalog_products"))?.[1];
    const variantRequest = [...requests].find(([url]) => url.includes("catalog_variants"))?.[1];
    const imageRequest = [...requests].find(([url]) => url.includes("catalog_images"))?.[1];
    assert.equal(productRequest?.cache, "no-store");
    assert.equal(variantRequest?.cache, "no-store");
    assert.equal((imageRequest as RequestInit & { next?: { revalidate?: number } })?.next?.revalidate, 300);
  } finally {
    if (previousUrl === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_URL = previousUrl;
    if (previousKey === undefined) delete process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY;
    else process.env.NEXT_PUBLIC_CATALOG_SUPABASE_PUBLISHABLE_KEY = previousKey;
  }
});
