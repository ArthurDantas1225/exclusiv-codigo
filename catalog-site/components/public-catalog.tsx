"use client";
import Image from "./catalog-image";
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ImageOff, Instagram, Maximize2, MessageCircle, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, Tag, Trash2, X } from "lucide-react";
import { money } from "@/lib/format";
import { galleryForColor, sizesForSelection, sortedColors } from "@/lib/catalog-selection";
import { catalogCategories, categoryForProduct, categoryNames, searchable, type CatalogCategory } from "@/lib/catalog-taxonomy";
import { CatalogOrderError, hasPixPayment, submitCatalogOrder, type CatalogOrderReceipt } from "@/lib/order-client";
import { calculate, promotionProductIds } from "@/lib/promotions";
import { matchesAvailableOptions } from "@/lib/catalog-filter";
import { CatalogProductCard } from "./catalog-product-card";
import { useCatalogDialog } from "./use-catalog-dialog";
import { sortCatalogProducts, type CatalogSort } from "@/lib/catalog-sort";

type CatalogVariant = { id: string; product_id: string; size: string; color: string; model: string; stock: number };
type CatalogProduct = import("@/lib/catalog-client").CatalogProduct;
export type CatalogData = { shop: string; products: CatalogProduct[]; promotionVersion?: number; promotions?: import("@/lib/promotions").Campaign[]; maintenance?: import("@/lib/catalog-client").CatalogMaintenanceStatus };
type CartLine = { variant: CatalogVariant; product: CatalogProduct; quantity: number };
type Selection = { productId: string; model: string; color: string; size: string; quantity: number; imageIndex: number };
const viewLabels: Record<string,string> = { front:"Frente", back:"Costas", detail:"Detalhe", other:"Foto" };
const instagram = "https://www.instagram.com/exclusiv_streetwear/";
const directWhatsApp = "https://wa.me/5584996008220?text=" + encodeURIComponent("Olá, EXCLUSIV! Gostaria de falar com a loja.");
const PixPayment = dynamic(() => import("./pix-payment").then((module) => module.PixPayment), {
  loading: () => <p className="fine" role="status">Carregando pagamento Pix…</p>,
});

export function PublicCatalog({ catalog }: { catalog: CatalogData }) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [removed, setRemoved] = useState<CartLine | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [name, setName] = useState("");
  const [payment, setPayment] = useState("Pix");
  const [delivery, setDelivery] = useState("Retirada na loja");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<CatalogCategory | "Todos" | "Promoções">("Todos");
  const [subcategory, setSubcategory] = useState("");
  const [sizeFilter, setSizeFilter] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [sort, setSort] = useState<CatalogSort>("recentes");
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [draftLocked, setDraftLocked] = useState(false);
  const [orderError, setOrderError] = useState("");
  const [confirmedCode, setConfirmedCode] = useState("");
  const [pixReceipt, setPixReceipt] = useState<CatalogOrderReceipt | null>(null);
  const orderKey = useRef<string | null>(null);
  const sending = useRef(false);
  useCatalogDialog(!!selection, lightboxIndex === null ? ".catalog-detail" : ".catalog-lightbox");
  const subtotal = cart.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
  const promotion = calculate(catalog.promotions ?? [], cart.map((line) => ({ productId: line.product.id, category: line.product.category, subcategory: line.product.subcategory, unitPrice: line.product.price, quantity: line.quantity })));
  const total = subtotal - promotion.discount;
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);
  useEffect(() => {
    let checking = false;
    const refreshStatus = async () => {
      if (checking || !navigator.onLine) return;
      checking = true;
      try {
        const response = await fetch("https://rznnojrtgolekdkcvxnv.supabase.co/functions/v1/catalog?view=maintenance", { cache: "no-store" });
        if (response.ok && (await response.json()).maintenance) window.location.reload();
      } catch { /* Checkout independently enforces the latest status. */ }
      finally { checking = false; }
    };
    const timer = window.setInterval(() => void refreshStatus(), 15000);
    document.addEventListener("visibilitychange", refreshStatus);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refreshStatus); };
  }, []);
  const selectedProduct = catalog.products.find((product) => product.id === selection?.productId);
  const productVariants = selectedProduct?.variants ?? [];
  const availableVariants = productVariants.filter((variant) => variant.stock > 0);
  const models = [...new Set(availableVariants.map((variant) => variant.model))];
  const modelVariants = productVariants.filter((variant) => variant.model === selection?.model);
  const colors = sortedColors(modelVariants);
  const sizes = sizesForSelection(modelVariants, selection?.model ?? "", selection?.color ?? "");
  const selectedVariant = modelVariants.find((variant) => variant.color === selection?.color && variant.size === selection?.size);
  const photos = selectedProduct && selection ? galleryForColor(selectedProduct.images ?? [],selection.color) : [];
  const image = photos[selection?.imageIndex ?? 0];
  const genericPhoto = !!image && !image.color.trim();
  const allColors = [...new Set(catalog.products.flatMap((product) => product.variants.map((variant) => variant.color.trim()).filter(Boolean)))].sort();
  const allSizes = [...new Set(catalog.products.flatMap((product) => product.variants.map((variant) => variant.size.trim()).filter(Boolean)))].sort();
  const promotedIds = promotionProductIds(catalog.products, catalog.promotions ?? []);
  const subcategories = category === "Todos" || category === "Promoções"
    ? [...new Set(catalog.products.filter((product) => category !== "Promoções" || promotedIds.has(product.id)).map((product) => product.subcategory?.trim()).filter((value): value is string => !!value))].sort()
    : [...new Set([...catalogCategories[category],...catalog.products.filter((product) => categoryForProduct(product.category,product.name) === category).map((product) => product.subcategory?.trim()).filter((value): value is string => !!value)])];
  const visibleProducts = sortCatalogProducts(catalog.products.filter((product) => {
    if (!matchesAvailableOptions(product.variants, "", "")) return false;
    if (category === "Promoções" && !promotedIds.has(product.id)) return false;
    if (category !== "Todos" && category !== "Promoções" && categoryForProduct(product.category,product.name) !== category) return false;
    if (subcategory && product.subcategory?.trim() !== subcategory) return false;
    if (!matchesAvailableOptions(product.variants, sizeFilter, colorFilter)) return false;
    const haystack = searchable([product.name,product.category,product.subcategory ?? "",product.collection,...product.variants.flatMap((variant) => [variant.model,variant.color,variant.size])].join(" "));
    return haystack.includes(searchable(query));
  }), sort);
  const priorityProducts = new Set(visibleProducts.slice(0, 2));
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 2000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => { orderKey.current = null; }, [cart, name, payment, delivery]);
  useEffect(() => {
    if (!removed) return;
    const timer = window.setTimeout(() => setRemoved(null), 4000);
    return () => window.clearTimeout(timer);
  }, [removed]);
  useEffect(() => {
    if (!selection) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { if (lightboxIndex !== null) setLightboxIndex(null); else setSelection(null); }
      if (lightboxIndex !== null && selectedProduct?.images.length) {
        if (event.key === "ArrowLeft") setLightboxIndex((index) => ((index ?? 0)-1+selectedProduct.images.length)%selectedProduct.images.length);
        if (event.key === "ArrowRight") setLightboxIndex((index) => ((index ?? 0)+1)%selectedProduct.images.length);
      }
    };
    window.addEventListener("keydown",onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown",onKey); };
  }, [selection,lightboxIndex,selectedProduct]);
  function open(product: CatalogProduct) {
    if (draftLocked) return;
    const first = product.variants.find((variant) => variant.stock > 0);
    if (!first) return;
    setLightboxIndex(null);
    setSelection({ productId:product.id, model:first.model, color:first.color, size:first.size, quantity:1, imageIndex:0 });
  }
  function openLightbox() {
    if (!selectedProduct || !image) return;
    setLightboxIndex(Math.max(0,selectedProduct.images.findIndex((photo) => photo.id === image.id)));
  }
  function add() {
    if (!selection || !selectedProduct || !selectedVariant) return;
    const existing = cart.find((item) => item.variant.id === selectedVariant.id);
    if (selectedVariant.stock <= 0) { setNotice("Este tamanho está esgotado."); return; }
    const available = selectedVariant.stock - (existing?.quantity ?? 0);
    if (available < selection.quantity) { setNotice(`Restam ${available} unidade${available === 1 ? "" : "s"} desta opção.`); return; }
    setCart(existing
      ? cart.map((line) => line === existing ? { ...line, quantity:line.quantity + selection.quantity } : line)
      : [...cart,{variant:selectedVariant,product:selectedProduct,quantity:selection.quantity}]);
    setNotice(`${selectedProduct.name} adicionado ao pedido.`);
    setSelection(null);
  }
  function changeCart(id: string, delta: number) {
    if (draftLocked) return;
    const line = cart.find((item) => item.variant.id === id);
    if (line && line.quantity + delta <= 0) setRemoved(line);
    setCart(cart.flatMap((line) => line.variant.id !== id ? [line] :
      line.quantity + delta <= 0 ? [] : [{ ...line, quantity:Math.min(line.variant.stock,line.quantity + delta) }]));
  }
  function removeFromCart(line: CartLine) {
    if (draftLocked) return;
    setRemoved(line);
    setCart((current) => current.filter((item) => item.variant.id !== line.variant.id));
  }
  function undoCartRemoval() {
    if (draftLocked) return;
    if (!removed) return;
    const restored = removed;
    setCart((current) => {
      const existing = current.find((item) => item.variant.id === restored.variant.id);
      return existing ? current.map((item) => item === existing ? { ...item,quantity:Math.min(item.variant.stock,item.quantity + restored.quantity) } : item) : [...current,restored];
    });
    setRemoved(null);
  }
  const canSubmit = !!cart.length && !!name.trim() && !submitting;
  async function persistOrder() {
    if (!cart.length || !name.trim()) { setNotice("Informe seu nome e adicione uma peça."); return; }
    if (sending.current) return;
    sending.current = true;
    setDraftLocked(true);
    setOrderError("");
    orderKey.current ??= crypto.randomUUID();
    setSubmitting(true);
    try {
      const receipt = await submitCatalogOrder({
        idempotencyKey: orderKey.current,
        customerName: name.trim(), payment, delivery,
        promotionVersion: catalog.promotionVersion ?? 0,
        items: cart.map((line) => ({ variantId: line.variant.id, quantity: line.quantity })),
      });
      setConfirmedCode(receipt.code);
      if (hasPixPayment(payment, receipt)) setPixReceipt(receipt);
      else window.location.assign(receipt.whatsappUrl);
    } catch (error) {
      if (error instanceof CatalogOrderError && !error.uncertain) {
        setDraftLocked(false);
      }
      setOrderError(error instanceof Error ? error.message : "Não foi possível registrar o pedido. Tente novamente para recuperar o mesmo pedido.");
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }
  return <main className="catalog-page">
    <a className="catalog-skip" href="#catalogo">Pular para o catálogo</a>
    <header className="catalog-header"><a className="catalog-brand" href="#inicio" aria-label="EXCLUSIV Streetwear, início"><b aria-hidden="true">E</b><span>EXCLUSIV<small>STREETWEAR</small></span></a><nav aria-label="Navegação do catálogo"><a href="#catalogo">Catálogo</a><a href={instagram} target="_blank" rel="noopener noreferrer">Instagram <Instagram size={14} /></a></nav><a className="catalog-header-cart" href="#pedido" aria-label={`Ver meu pedido, ${count} peças`}><ShoppingBag size={17} /> Pedido · {count}</a></header>
    <section className="catalog-intro" id="inicio" aria-labelledby="catalog-title">
      <span className="catalog-brand-label"><i />EXCLUSIV STREETWEAR</span>
      <h1 id="catalog-title">Streetwear que combina<br />com <em>seu estilo.</em></h1>
      <p>Explore as peças. Escolha a sua combinação.<br />Converse com a EXCLUSIV pelo WhatsApp.</p>
      <a className="catalog-hero-panel" href="#catalogo"><span><ArrowRight size={17} /> Seu próximo look começa aqui<small>CATÁLOGO</small></span><strong>Encontre a peça que tem a sua cara.<ArrowRight size={22} /></strong></a>
      <a href="#catalogo" className="button primary catalog-hero-cta">Explorar catálogo <ArrowRight size={18} /></a>
    </section>
    <section className="catalog-discovery" id="catalogo" aria-label="Pesquisar e filtrar produtos">
      <div className="catalog-section-heading"><span>EXPLORE AS PEÇAS</span><h2>O próximo look<br />começa aqui<em>.</em></h2></div>
      <label className="catalog-search"><Search size={19} aria-hidden="true" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar peça, modelo, cor ou tamanho" aria-label="Pesquisar produtos" /></label>
      <div className="catalog-categories" role="group" aria-label="Categorias principais e promoções">
        {(["Todos",...categoryNames] as const).map((item) => <button key={item} className={category === item ? "selected" : ""} onClick={() => { setCategory(item); setSubcategory(""); }}>{item}</button>)}
        <button className={category === "Promoções" ? "selected" : ""} onClick={() => { setCategory("Promoções"); setSubcategory(""); }}><Tag size={15} /> Promoções{promotedIds.size ? ` · ${promotedIds.size}` : ""}</button>
      </div>
      <details className="catalog-filters"><summary><SlidersHorizontal size={17} /> Mais filtros{[subcategory,sizeFilter,colorFilter].filter(Boolean).length ? ` · ${[subcategory,sizeFilter,colorFilter].filter(Boolean).length} ativos` : ""}</summary>
        <div className="catalog-filter-grid">
          <label>Subcategoria<select value={subcategory} onChange={(event) => setSubcategory(event.target.value)}><option value="">Todas</option>{subcategories.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Tamanho<select value={sizeFilter} onChange={(event) => setSizeFilter(event.target.value)}><option value="">Todos</option>{allSizes.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Cor<select value={colorFilter} onChange={(event) => setColorFilter(event.target.value)}><option value="">Todas</option>{allColors.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
          <label>Ordenar<select value={sort} onChange={(event) => setSort(event.target.value as CatalogSort)}><option value="recentes">Mais recentes</option><option value="menor-preco">Menor preço</option><option value="maior-preco">Maior preço</option><option value="nome">Nome</option></select></label>
        </div>
        <button className="ghost catalog-clear" onClick={() => { setQuery(""); setCategory("Todos"); setSubcategory(""); setSizeFilter(""); setColorFilter(""); setSort("recentes"); }}>Limpar filtros</button>
      </details>
      {(query || category !== "Todos" || subcategory || sizeFilter || colorFilter) && <div className="catalog-active-filters" aria-label="Filtros aplicados">
        {query && <button onClick={() => setQuery("")}>Busca: {query} <X size={13} /></button>}
        {category !== "Todos" && <button onClick={() => { setCategory("Todos"); setSubcategory(""); }}>Categoria: {category} <X size={13} /></button>}
        {subcategory && <button onClick={() => setSubcategory("")}>Tipo: {subcategory} <X size={13} /></button>}
        {sizeFilter && <button onClick={() => setSizeFilter("")}>Tamanho: {sizeFilter} <X size={13} /></button>}
        {colorFilter && <button onClick={() => setColorFilter("")}>Cor: {colorFilter} <X size={13} /></button>}
      </div>}
      <p className="fine">{visibleProducts.length} {visibleProducts.length === 1 ? "produto encontrado" : "produtos encontrados"}</p>
    </section>
    <div className="catalog-layout">
      <section className="catalog-grid" aria-label="Produtos disponíveis">
        {!catalog.products.length && <div className="catalog-empty"><ShoppingBag size={28} /><h2>Sem peças disponíveis</h2><p>As peças voltarão ao catálogo quando houver estoque.</p></div>}
        {!!catalog.products.length && !visibleProducts.length && <div className="catalog-empty">{category === "Promoções" ? <Tag size={28} /> : <Search size={28} />}<h2>{category === "Promoções" ? "Nenhuma peça em promoção" : "Nenhuma peça encontrada"}</h2><p>{category === "Promoções" ? "As peças participantes das promoções ativas aparecerão aqui." : "Experimente outro termo ou limpe os filtros."}</p><button className="ghost" onClick={() => { setQuery(""); setCategory("Todos"); setSubcategory(""); setSizeFilter(""); setColorFilter(""); }}>Ver todo o catálogo</button></div>}
        {visibleProducts.map((product) => (
          <CatalogProductCard key={product.id} product={product} promoted={promotedIds.has(product.id)} priority={priorityProducts.has(product)} disabled={draftLocked} onOpen={() => open(product)} />
        ))}
      </section>
      <aside className="catalog-cart" id="pedido">
        <div className="card-head"><h2>Meu pedido</h2><ShoppingBag size={21} /></div>
        {!cart.length ? <p className="muted">Abra uma peça, escolha cor, tamanho e quantidade.</p> : cart.map((line) => <div className="catalog-cart-line" key={line.variant.id}>
          <div><strong>{line.product.name}</strong><small>{line.variant.model ? `${line.variant.model} · ` : ""}{line.variant.color} · {line.variant.size}</small><b>{money(line.product.price * line.quantity)}</b></div>
          <div className="catalog-qty"><button aria-label={`Diminuir ${line.product.name}`} disabled={draftLocked} onClick={() => changeCart(line.variant.id,-1)}><Minus size={16} /></button><span>{line.quantity}</span><button aria-label={`Aumentar ${line.product.name}`} disabled={draftLocked || line.quantity >= line.variant.stock} onClick={() => changeCart(line.variant.id,1)}><Plus size={16} /></button><button aria-label={`Remover ${line.product.name}`} disabled={draftLocked} onClick={() => removeFromCart(line)}><Trash2 size={16} /></button></div>
        </div>)}
        <div className="total-row"><span>Subtotal</span><span>{money(subtotal)}</span></div>
        {!!promotion.discount && <div className="total-row"><span>Promoção por quantidade</span><span>− {money(promotion.discount)}</span></div>}
        <div className="total-row total"><span>Total estimado</span><span>{money(total)}</span></div>
        <label htmlFor="buyer-name">Seu nome</label><input id="buyer-name" disabled={draftLocked} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="Como podemos chamar você?" />
        <label htmlFor="buyer-payment">Como prefere pagar?</label><select id="buyer-payment" disabled={draftLocked} value={payment} onChange={(e) => setPayment(e.target.value)}>{["Pix","Dinheiro","Cartão de débito","Cartão de crédito","A combinar"].map((item) => <option key={item}>{item}</option>)}</select>
        <label htmlFor="buyer-delivery">Como quer receber?</label><select id="buyer-delivery" disabled={draftLocked} value={delivery} onChange={(e) => setDelivery(e.target.value)}>{["Retirada na loja","Entrega a combinar"].map((item) => <option key={item}>{item}</option>)}</select>
        {!pixReceipt && <button className="primary full" disabled={!canSubmit} onClick={() => void persistOrder()}>{submitting ? "Registrando pedido…" : confirmedCode ? "Reabrir pedido no WhatsApp" : payment === "Pix" ? "Finalizar pedido" : "Enviar pedido no WhatsApp"} <ArrowRight size={18} /></button>}
        {pixReceipt && <PixPayment key={pixReceipt.id} receipt={pixReceipt} />}
        {confirmedCode && <div className="catalog-confirmed-order"><p>Pedido {confirmedCode} registrado. {pixReceipt ? "Guarde o código do pedido para acompanhar a conferência com a loja." : "Ao voltar do WhatsApp, você pode reabrir esse pedido ou começar outro."}</p><button type="button" className="ghost full" disabled={submitting} onClick={() => { setCart([]); setRemoved(null); orderKey.current = null; setConfirmedCode(""); setPixReceipt(null); setOrderError(""); setDraftLocked(false); }}>Começar novo pedido</button></div>}
        {orderError && <p className="catalog-order-error" role="alert">{orderError}</p>}
        {draftLocked && !submitting && !confirmedCode && <p className="fine">Mantenha esta aba aberta: os dados foram preservados para recuperar o mesmo pedido. Se a conexão continuar indisponível, <a href={directWhatsApp} target="_blank" rel="noopener noreferrer">fale com a loja</a>.</p>}
        <p className="fine">Seu pedido será enviado para (84) 99600-8220. A loja confirma disponibilidade e pagamento; o envio não reserva estoque.</p>
      </aside>
    </div>
    {!!count && <a className="catalog-mobile-cart" href="#pedido"><ShoppingBag size={19} /> Ver pedido · {count} peça{count === 1 ? "" : "s"}<strong>{money(total)}</strong></a>}
    {selection && selectedProduct && <div className="catalog-detail-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setSelection(null); }}>
      <section className="catalog-detail" role="dialog" aria-modal="true" aria-label={`Detalhes de ${selectedProduct.name}`}>
        <button className="catalog-detail-back" aria-label="Voltar ao catálogo" onClick={() => setSelection(null)}><ArrowLeft size={18} /> Voltar ao catálogo</button>
        <button className="catalog-detail-close icon-button" aria-label="Fechar produto" onClick={() => setSelection(null)}><X size={22} /></button>
        <div className="catalog-detail-gallery">
          {image ? <button type="button" className="catalog-detail-main-photo" onClick={openLightbox} aria-label="Ampliar imagem e ver todas as fotos"><Image src={image.url} alt={`${selectedProduct.name} · ${genericPhoto ? "imagem geral" : image.color} · ${viewLabels[image.view] ?? "Foto"}`} width={900} height={900} /><span className="catalog-zoom-hint"><Maximize2 size={16} /> Ampliar</span></button> : <div className="catalog-detail-main-photo"><div className="catalog-photo-empty"><ImageOff size={38} /><span>Foto de {selection.color} ainda não disponível</span></div></div>}
          {image && <p className="fine catalog-photo-caption">{genericPhoto ? `Imagem geral; a foto da peça na cor ${selection.color.trim()} ainda não foi identificada.` : `Foto da cor ${image.color.trim()} · ${viewLabels[image.view] ?? "Foto"}${image.color.trim().toLocaleLowerCase("pt-BR") !== selection.color.trim().toLocaleLowerCase("pt-BR") ? `. A cor escolhida é ${selection.color.trim()}.` : ""}`}</p>}
          {!!photos.length && <div className="catalog-thumbnails">{photos.map((photo,index) => <button className={index === selection.imageIndex ? "selected" : ""} key={photo.id} onClick={() => setSelection({ ...selection,imageIndex:index })} aria-label={`${photo.color.trim() || "Imagem geral"} · ${viewLabels[photo.view] ?? "Foto"} ${index+1}`}><Image src={photo.url} alt="" width={96} height={96} /><span>{photo.color.trim() || "Geral"} · {viewLabels[photo.view] ?? "Foto"}</span></button>)}</div>}
          {photos.length > 1 && <div className="catalog-gallery-arrows"><button aria-label="Foto anterior" onClick={() => setSelection({ ...selection,imageIndex:(selection.imageIndex - 1 + photos.length) % photos.length })}><ChevronLeft size={19} /></button><button aria-label="Próxima foto" onClick={() => setSelection({ ...selection,imageIndex:(selection.imageIndex + 1) % photos.length })}><ChevronRight size={19} /></button></div>}
          {!!photos.length && <button type="button" className="ghost catalog-all-photos" onClick={openLightbox}><Maximize2 size={16} /> Ver todas as fotos · {selectedProduct.images.length}</button>}
        </div>
        <div className="catalog-detail-info">
          <small>{selectedProduct.collection || selectedProduct.category || "EXCLUSIV"}</small><h2>{selectedProduct.name}</h2><strong className="catalog-detail-price">{money(selectedProduct.price)}</strong>
          {models.length > 1 && <div className="catalog-option"><h3>Modelo</h3><div className="catalog-option-chips">{models.map((model) => <button key={model} className={model === selection.model ? "selected" : ""} onClick={() => { const first = productVariants.find((variant) => variant.model === model)!; setSelection({ ...selection,model,color:first.color,size:first.size,quantity:1,imageIndex:0 }); }}>{model || "Padrão"}</button>)}</div></div>}
          <div className="catalog-option"><h3>Cor <span>{selection.color}</span></h3><div className="catalog-option-chips">{colors.map((color) => <button key={color} className={color === selection.color ? "selected" : ""} onClick={() => { const first = modelVariants.find((variant) => variant.color === color)!; setSelection({ ...selection,color,size:first.size,quantity:1,imageIndex:0 }); }}>{color}</button>)}</div></div>
          <div className="catalog-option"><h3>Tamanho <span>{selection.size}</span></h3><div className="catalog-option-chips">{sizes.map((size) => { const variant = modelVariants.find((item) => item.color === selection.color && item.size === size); const unavailable = !variant || variant.stock <= 0; return <button key={size} className={`${size === selection.size ? "selected " : ""}${unavailable ? "unavailable" : ""}`} disabled={unavailable} aria-label={`${size}${unavailable ? " · esgotado" : ""}`} onClick={() => setSelection({ ...selection,size,quantity:1 })}>{size}{unavailable && <small>Esgotado</small>}</button>; })}</div></div>
          <p className="fine">{selectedVariant?.stock ?? 0} {selectedVariant?.stock === 1 ? "unidade disponível" : "unidades disponíveis"} nesta opção</p>
          <div className="catalog-detail-buy"><div className="catalog-qty"><button aria-label="Diminuir quantidade" disabled={selection.quantity <= 1} onClick={() => setSelection({ ...selection,quantity:selection.quantity-1 })}><Minus size={18} /></button><span>{selection.quantity}</span><button aria-label="Aumentar quantidade" disabled={selection.quantity >= (selectedVariant?.stock ?? 0)} onClick={() => setSelection({ ...selection,quantity:selection.quantity+1 })}><Plus size={18} /></button></div><button className="primary" onClick={add} disabled={!selectedVariant || selectedVariant.stock <= 0}>Adicionar · {money(selectedProduct.price * selection.quantity)}</button></div>
        </div>
      </section>
    </div>}
    {selection && selectedProduct && lightboxIndex !== null && selectedProduct.images[lightboxIndex] && <div className="catalog-lightbox-overlay" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setLightboxIndex(null); }}>
      <section className="catalog-lightbox" role="dialog" aria-modal="true" aria-label={`Todas as fotos de ${selectedProduct.name}`}>
        <div className="catalog-lightbox-head"><button className="catalog-lightbox-back" onClick={() => setLightboxIndex(null)}><ArrowLeft size={18} /> Voltar ao produto</button><div><strong>{selectedProduct.name}</strong><span>{selectedProduct.images[lightboxIndex].color.trim() || "Imagem geral"} · {viewLabels[selectedProduct.images[lightboxIndex].view] ?? "Foto"} · {lightboxIndex+1}/{selectedProduct.images.length}</span></div></div>
        <div className="catalog-lightbox-stage"><button aria-label="Imagem anterior" disabled={selectedProduct.images.length < 2} onClick={() => setLightboxIndex((lightboxIndex-1+selectedProduct.images.length)%selectedProduct.images.length)}><ChevronLeft size={26} /></button><Image src={selectedProduct.images[lightboxIndex].url} alt={`${selectedProduct.name} · ${selectedProduct.images[lightboxIndex].color.trim() || "Imagem geral"} · ${viewLabels[selectedProduct.images[lightboxIndex].view] ?? "Foto"}`} width={1600} height={1600} /><button aria-label="Próxima imagem" disabled={selectedProduct.images.length < 2} onClick={() => setLightboxIndex((lightboxIndex+1)%selectedProduct.images.length)}><ChevronRight size={26} /></button></div>
        <div className="catalog-lightbox-thumbs">{selectedProduct.images.map((photo,index) => <button key={photo.id} className={index === lightboxIndex ? "selected" : ""} onClick={() => setLightboxIndex(index)} aria-label={`Ver ${photo.color.trim() || "imagem geral"} · ${viewLabels[photo.view] ?? "Foto"}`}><Image src={photo.url} alt="" width={90} height={90} /><span>{photo.color.trim() || "Geral"} · {viewLabels[photo.view] ?? "Foto"}</span></button>)}</div>
      </section>
    </div>}
    {notice && <div className={`toast catalog-toast ${count ? "has-cart" : ""}`} role="status" onClick={() => setNotice("")}>{notice}</div>}
    {removed && <div className={`undo-toast catalog-undo ${count ? "has-cart" : ""}`} role="status"><span>Peça removida.</span><button disabled={draftLocked} onClick={undoCartRemoval}>Desfazer</button></div>}
    <footer className="catalog-footer"><div><strong>EXCLUSIV STREETWEAR</strong><p>Seu estilo. Seu corre.</p></div><a href={instagram} target="_blank" rel="noopener noreferrer"><Instagram size={17} /> Instagram oficial</a><a href={directWhatsApp} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} /> Fale com a loja</a><a href="#inicio">Voltar ao topo ↑</a></footer>
  </main>;
}
