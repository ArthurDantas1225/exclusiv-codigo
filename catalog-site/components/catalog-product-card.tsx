"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from "react";
import { ArrowRight, ImageOff, Tag } from "lucide-react";
import { money } from "@/lib/format";
import type { CatalogProduct } from "@/lib/catalog-client";
import { categoryForProduct } from "@/lib/catalog-taxonomy";
import { imageRetryUrl, imagesForAvailableStock, nextAvailablePhotoIndex, shouldAutoPlayCarousel, type CatalogImage } from "@/lib/catalog-selection";
import Image from "./catalog-image";

const colorNames: Record<string, string> = {
  branco: "#f7f5ef", branca: "#f7f5ef", white: "#f7f5ef", "off white": "#e9e5dc", offwhite: "#e9e5dc",
  preto: "#151515", preta: "#151515", black: "#151515", "azul marinho": "#172b50", marinho: "#172b50", navy: "#172b50",
  azul: "#2873b9", "azul royal": "#2455cb", vermelho: "#c43838", vermelha: "#c43838", vinho: "#702a3b",
  verde: "#39845c", oliva: "#687346", amarelo: "#e4c431", rosa: "#d783a4", roxo: "#8154a4", cinza: "#8a8a8a",
  bege: "#c9b99a", marrom: "#76513b", laranja: "#e87932",
};

function colorValue(color: string) {
  const normalized = color.trim().toLocaleLowerCase("pt-BR");
  const exact = colorNames[normalized];
  if (exact) return exact;
  const base = Object.keys(colorNames).sort((left, right) => right.length - left.length).find((name) => normalized.includes(name));
  return base ? colorNames[base] : "#77736e";
}

function uniqueValues(values: string[]) {
  const seen = new Set<string>();
  return values.map((value) => value.trim()).filter((value) => {
    const key = value.toLocaleLowerCase("pt-BR");
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function imageAlt(productName: string, image: CatalogImage) {
  const view = image.view === "front" ? "frente" : image.view === "back" ? "costas" : image.view === "detail" ? "detalhe" : "foto";
  return `${productName} · ${image.color.trim() || "imagem geral"} · ${view}`;
}

export function CatalogProductCard({ product, promoted, priority, disabled, onOpen }: {
  product: CatalogProduct;
  promoted: boolean;
  priority: boolean;
  disabled: boolean;
  onOpen: () => void;
}) {
  const photos = useMemo(() => {
    const seen = new Set<string>();
    return imagesForAvailableStock(product.images ?? [], product.variants).filter((image) => {
      const key = image.url.trim() || image.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [product.images, product.variants]);
  const colors = useMemo(() => uniqueValues(product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.color)), [product.variants]);
  const sizes = useMemo(() => uniqueValues(product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.size)), [product.variants]);
  const models = useMemo(() => uniqueValues(product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.model)), [product.variants]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState<number | null>(null);
  const [pendingIndex, setPendingIndex] = useState<number | null>(null);
  const [loaded, setLoaded] = useState<Set<number>>(() => new Set());
  const [failed, setFailed] = useState<Set<number>>(() => new Set());
  const [retryVersions, setRetryVersions] = useState<Record<number, number>>({});
  const [inView, setInView] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const pendingRef = useRef<number | null>(null);
  const retryCounts = useRef(new Map<number, number>());
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    const Observer = typeof IntersectionObserver === "undefined" ? null : IntersectionObserver;
    if (!Observer) {
      const frame = window.requestAnimationFrame(() => setInView(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new Observer(([entry]) => {
      const visible = entry?.isIntersecting ?? false;
      setInView(visible);
      if (!visible) {
        pendingRef.current = null;
        setPendingIndex(null);
      }
    }, { threshold: 0.1 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  const showIndex = useCallback((index: number) => {
    if (index === activeIndex || !photos[index]) return;
    setPreviousIndex(activeIndex);
    setActiveIndex(index);
  }, [activeIndex, photos]);

  const requestIndex = useCallback((index: number) => {
    if (failed.has(index) || !photos[index] || index === activeIndex) return;
    if (loaded.has(index)) {
      pendingRef.current = null;
      setPendingIndex(null);
      showIndex(index);
    } else {
      pendingRef.current = index;
      setPendingIndex(index);
    }
  }, [activeIndex, failed, loaded, photos, showIndex]);

  useEffect(() => {
    if (!shouldAutoPlayCarousel(inView, reducedMotion, photos.length, failed.size)) return;
    const timer = window.setInterval(() => {
      if (pendingRef.current !== null) return;
      const next = nextAvailablePhotoIndex(activeIndex, failed, photos.length);
      if (next !== null) requestIndex(next);
    }, 3000);
    return () => window.clearInterval(timer);
  }, [activeIndex, failed, inView, photos.length, reducedMotion, requestIndex]);

  function onImageLoad(index: number) {
    setLoaded((current) => new Set(current).add(index));
    if (pendingRef.current === index) {
      pendingRef.current = null;
      setPendingIndex(null);
      showIndex(index);
    }
  }

  function onImageError(index: number) {
    const attempts = retryCounts.current.get(index) ?? 0;
    if (attempts < 1) {
      retryCounts.current.set(index, attempts + 1);
      setRetryVersions((current) => ({ ...current, [index]: attempts + 1 }));
      return;
    }
    const nextFailed = new Set(failed).add(index);
    setFailed(nextFailed);
    setLoaded((current) => { const next = new Set(current); next.delete(index); return next; });
    if (pendingRef.current === index) {
      const next = nextAvailablePhotoIndex(index, nextFailed, photos.length);
      pendingRef.current = next;
      setPendingIndex(next);
    }
    if (activeIndex === index) {
      const next = nextAvailablePhotoIndex(index, nextFailed, photos.length);
      if (next !== null) requestIndex(next);
    }
  }

  function move(direction: -1 | 1) {
    const start = activeIndex;
    const next = direction > 0
      ? nextAvailablePhotoIndex(start, failed, photos.length)
      : nextAvailablePhotoIndex(start, failed, photos.length, -1);
    if (next !== null) requestIndex(next);
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (event.pointerType === "mouse") return;
    swipeStart.current = { x: event.clientX, y: event.clientY };
  }

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    if (!swipeStart.current) return;
    const deltaX = event.clientX - swipeStart.current.x;
    const deltaY = event.clientY - swipeStart.current.y;
    swipeStart.current = null;
    if (Math.abs(deltaX) < 42 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
    suppressClick.current = true;
    move(deltaX < 0 ? 1 : -1);
  }

  function handleOpen(event: MouseEvent<HTMLButtonElement>) {
    if (suppressClick.current) {
      suppressClick.current = false;
      event.preventDefault();
      return;
    }
    onOpen();
  }

  const description = models.length > 0
    ? `Modelo${models.length > 1 ? "s" : ""}: ${models.slice(0, 2).join(" · ")}${models.length > 2 ? ` +${models.length - 2}` : ""}`
    : product.subcategory || product.category;

  return <article className="catalog-card" ref={cardRef}>
    <div className="catalog-photo-carousel" aria-label={`Fotos de ${product.name}`}>
      <button className="catalog-photo-stage" type="button" onClick={handleOpen} onPointerDown={handlePointerDown} onPointerUp={handlePointerUp} onPointerCancel={() => { swipeStart.current = null; }} disabled={disabled || !product.variants.some((variant) => variant.stock > 0)} aria-label={`Ver detalhes de ${product.name}`}>
        {photos.length ? <>
          {photos.map((photo, index) => (index === activeIndex || index === previousIndex) && (
            <Image key={`${photo.id}-${retryVersions[index] ?? 0}`} className={`catalog-carousel-image${index === activeIndex ? " is-active" : ""}${index === previousIndex ? " is-previous" : ""}${index === activeIndex && previousIndex !== null ? " is-entering" : ""}`} src={imageRetryUrl(photo.url, retryVersions[index] ?? 0)} alt={imageAlt(product.name, photo)} width={800} height={1000} sizes="(max-width: 850px) 46vw, (max-width: 1100px) 24vw, 21vw" priority={priority && index === activeIndex} loading={priority && index === activeIndex ? "eager" : "lazy"} fetchPriority={priority && index === activeIndex ? "high" : "auto"} onLoad={() => onImageLoad(index)} onError={() => onImageError(index)} />
          ))}
          {!loaded.has(activeIndex) && <span className="catalog-photo-placeholder" aria-hidden="true"><b>E</b>EXCLUSIV</span>}
          {pendingIndex !== null && pendingIndex !== activeIndex && <Image key={`preload-${photos[pendingIndex].id}-${retryVersions[pendingIndex] ?? 0}`} className="catalog-carousel-preload" src={imageRetryUrl(photos[pendingIndex].url, retryVersions[pendingIndex] ?? 0)} alt="" aria-hidden="true" width={800} height={1000} sizes="(max-width: 850px) 46vw, (max-width: 1100px) 24vw, 21vw" loading="eager" onLoad={() => onImageLoad(pendingIndex)} onError={() => onImageError(pendingIndex)} />}
        </> : <ImageOff size={40} aria-label="Imagem indisponível" />}
        {promoted && <span className="catalog-promo-badge"><Tag size={13} /> Em promoção</span>}
      </button>
      {photos.length > 1 && <div className="catalog-carousel-dots" role="group" aria-label={`Escolher foto de ${product.name}`}>
        {photos.map((photo, index) => <button type="button" key={photo.id} className={index === activeIndex ? "selected" : ""} aria-label={`Mostrar foto ${index + 1}: ${photo.color.trim() || "geral"}`} aria-pressed={index === activeIndex} disabled={failed.has(index)} onClick={() => requestIndex(index)} />)}
      </div>}
    </div>
    <button className="catalog-open" onClick={onOpen} disabled={disabled || !product.variants.some((variant) => variant.stock > 0)} aria-label={`Ver detalhes de ${product.name}`}>
      <div className="catalog-card-body">
        <small>{categoryForProduct(product.category, product.name)}{product.subcategory ? ` · ${product.subcategory}` : ""}</small>
        <h2>{product.name}</h2>
        <strong>{money(product.price)}</strong>
        <div className="catalog-card-colors" role="group" aria-label={colors.length ? `${colors.length} ${colors.length === 1 ? "cor" : "cores"} disponíveis` : "Cores não informadas"}>
          <span className="catalog-card-swatches" aria-hidden="true">{colors.slice(0, 3).map((color) => <i key={color} title={color} style={{ "--swatch-color": colorValue(color) } as CSSProperties} />)}</span>
          <span>{colors.length ? `${colors.slice(0, 3).join(" · ")}${colors.length > 3 ? ` +${colors.length - 3}` : ""} · ${colors.length} ${colors.length === 1 ? "cor disponível" : "cores disponíveis"}` : "Cor não informada"}</span>
        </div>
        <p className="catalog-card-sizes">Tamanhos: {sizes.slice(0, 4).join(" · ") || "consulte"}{sizes.length > 4 ? ` +${sizes.length - 4}` : ""}</p>
        <p className="catalog-card-description">{description}</p>
        <span className="catalog-card-details">Ver peça <ArrowRight size={15} /></span>
      </div>
    </button>
  </article>;
}
