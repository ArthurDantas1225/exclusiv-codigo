import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { imagesAvailableInStock } from "../_shared/catalog-availability.ts";
import { normalizeCatalogWhatsApp, parseCatalogPublication } from "../_shared/catalog-publication.ts";

const site = "https://exclusiv-codigo.vercel.app";
const origins = new Set([site, "https://exclusiv-catalogo.vercel.app", "http://localhost:3000"]);

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin") ?? "";
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": origins.has(origin) ? origin : site,
    "access-control-allow-headers": "apikey, content-type",
    "access-control-allow-methods": "GET, OPTIONS",
    "cache-control": "no-store",
    vary: "Origin",
  };
  const reply = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "GET" || (origin && !origins.has(origin)))
    return reply(403, { error: "Método ou origem não permitido." });

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return reply(503, { error: "Catálogo indisponível." });
  const admin = createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: shop, error: shopError } = await admin.from("organizations")
    .select("id,name").eq("public_slug", "exclusiv").maybeSingle();
  if (shopError || !shop) return reply(503, { error: "Loja indisponível." });
  const { data: publicationRows, error: publicationError } = await admin.from("app_settings")
    .select("key,value").eq("organization_id", shop.id).in("key", ["catalog_publication", "whatsapp"]);
  if (publicationError) return reply(503, { error: "Não foi possível verificar o status do catálogo." });
  const settings = new Map((publicationRows ?? []).map((row) => [row.key, row.value]));
  const publication = parseCatalogPublication(settings.get("catalog_publication"));
  const whatsapp = normalizeCatalogWhatsApp(settings.get("whatsapp"));
  const maintenance = {
    maintenance: !publication.active,
    title: publication.title,
    message: publication.message,
    buttonText: publication.buttonText,
    showWhatsApp: publication.showWhatsApp && !!whatsapp,
    whatsapp,
    whatsappMessage: "Olá! Vi que o catálogo da Exclusiv está em manutenção e gostaria de saber mais sobre os produtos disponíveis.",
  };
  const view = new URL(request.url).searchParams.get("view");
  if (view === "maintenance") return reply(200, maintenance);
  if (!publication.active) return reply(423, maintenance);
  const promotions = async () => {
    const { data, error } = await admin.from("app_settings").select("value").eq("organization_id", shop.id).eq("key", "promotions").maybeSingle();
    if (error) throw error;
    let config: { version?: number; campaigns?: Record<string, unknown>[] } = {};
    try { config = JSON.parse(data?.value ?? "{}"); } catch { /* Invalid settings are never published. */ }
    const project = (campaign: Record<string, unknown>) => ({
      id: campaign.id, createdAt: campaign.createdAt, name: campaign.name, active: campaign.active === true,
      channels: Array.isArray(campaign.channels) ? campaign.channels.filter((channel) => channel === "app" || channel === "catalog") : [],
      startsAt: typeof campaign.startsAt === "string" ? campaign.startsAt : undefined,
      endsAt: typeof campaign.endsAt === "string" ? campaign.endsAt : undefined,
      productIds: Array.isArray(campaign.productIds) ? campaign.productIds.filter((id) => typeof id === "string") : [],
      categories: Array.isArray(campaign.categories) ? campaign.categories.filter((value) => typeof value === "string") : [],
      requirements: Array.isArray(campaign.requirements) ? campaign.requirements.filter((item) => item && typeof item === "object" && ["category", "subcategory", "product"].includes(String((item as Record<string, unknown>).kind)) && typeof (item as Record<string, unknown>).value === "string" && Number.isSafeInteger((item as Record<string, unknown>).quantity)).map((item) => ({ kind: (item as Record<string, unknown>).kind, value: (item as Record<string, unknown>).value, quantity: (item as Record<string, unknown>).quantity })) : [],
      priority: Number.isSafeInteger(campaign.priority) ? campaign.priority : 0,
      type: ["percent_tiers", "fixed", "bundle", "buy_get"].includes(String(campaign.type)) ? campaign.type : "invalid",
      tiers: Array.isArray(campaign.tiers) ? campaign.tiers.filter((tier) => tier && typeof tier === "object" && Number.isSafeInteger((tier as Record<string, unknown>).quantity) && typeof (tier as Record<string, unknown>).percent === "number").map((tier) => ({ quantity: (tier as Record<string, number>).quantity, percent: (tier as Record<string, number>).percent })) : [], minQuantity: campaign.minQuantity,
      discountCents: campaign.discountCents, bundleQuantity: campaign.bundleQuantity,
      bundlePriceCents: campaign.bundlePriceCents, buyQuantity: campaign.buyQuantity, freeQuantity: campaign.freeQuantity,
    });
    return { version: Number.isSafeInteger(config.version) ? config.version : 0,
      campaigns: Array.isArray(config.campaigns) ? config.campaigns.filter((campaign) => campaign && typeof campaign === "object").map(project) : [] };
  };
  let promotionData: Awaited<ReturnType<typeof promotions>>;
  try { promotionData = await promotions(); }
  catch { return reply(503, { error: "Promoções temporariamente indisponíveis." }); }
  if (view === "promotions") {
    let productDates: Record<string, string> | undefined;
    if (new URL(request.url).searchParams.get("include_dates") === "true") {
      const { data: datedProducts, error: dateError } = await admin.from("products")
        .select("id,created_at").eq("organization_id", shop.id).eq("active", true).eq("catalog_visible", true)
        .order("created_at", { ascending: false }).order("id", { ascending: true }).limit(1000);
      if (dateError) return reply(503, { error: "Não foi possível ordenar as peças do catálogo." });
      productDates = Object.fromEntries((datedProducts ?? []).map((product) => [product.id, product.created_at]));
    }
    return reply(200, { ...promotionData, maintenance: false, ...(productDates ? { productDates } : {}) });
  }
  const { data: products, error: productError } = await admin.from("products")
    .select("id,name,category,subcategory,style,collection,price,created_at")
    .eq("organization_id", shop.id).eq("active", true).eq("catalog_visible", true)
    .order("created_at", { ascending: false }).order("id", { ascending: true }).limit(100);
  if (productError) return reply(503, { error: "Catálogo indisponível." });
  if (!products?.length) return reply(200, { shop: shop.name, products: [] });
  const ids = products.map((p) => p.id);
  const [{ data: variants, error: variantError }, { data: images, error: imageError }] = await Promise.all([
    admin.from("product_variants").select("id,product_id,size,color,model,stock")
      .eq("organization_id", shop.id).in("product_id", ids).gt("stock", 0).limit(1000),
    admin.from("product_images").select("id,product_id,path,color,view,is_primary")
      .eq("organization_id", shop.id).in("product_id", ids).is("hidden_at", null)
      .order("is_primary", { ascending: false }).order("created_at", { ascending: true }).limit(500),
  ]);
  if (variantError || imageError) return reply(503, { error: "Catálogo indisponível." });
  const availableVariants = variants ?? [];
  const availableProductIds = new Set(availableVariants.map((variant) => variant.product_id));
  const selectedImages: NonNullable<typeof images> = [];
  const photoCounts = new Map<string, number>();
  for (const image of imagesAvailableInStock(images ?? [], availableVariants)) {
    if (!image.path.startsWith(`${shop.id}/${image.product_id}/`) ||
      (photoCounts.get(image.product_id) ?? 0) >= 30) continue;
    selectedImages.push(image);
    photoCounts.set(image.product_id, (photoCounts.get(image.product_id) ?? 0) + 1);
  }
  const media = new Map<string, { id: string; url: string; color: string; view: string; is_primary: boolean }[]>();
  if (selectedImages.length) {
    selectedImages.forEach((image) => {
      const { data } = admin.storage.from("products").getPublicUrl(image.path);
      const url = data.publicUrl;
      media.set(image.product_id, [...(media.get(image.product_id) ?? []), {
        id: image.id, url, color: image.color, view: image.view, is_primary: image.is_primary,
      }]);
    });
  }
  return reply(200, {
    shop: shop.name,
    maintenance: false,
    ...promotionData,
    products: products.filter((product) => availableProductIds.has(product.id)).map((p) => ({
      id: p.id,
      name: p.name,
      category: p.category,
      subcategory: p.subcategory,
      style: p.style ?? "",
      collection: p.collection,
      price: p.price,
      publishedAt: p.created_at,
      image: media.get(p.id)?.[0]?.url ?? null,
      images: media.get(p.id) ?? [],
      variants: availableVariants.filter((v) => v.product_id === p.id),
    })),
  });
});
