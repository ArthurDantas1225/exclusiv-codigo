export type CatalogImage = { id: string; url: string; color: string; view: string; is_primary: boolean };

export function imagesForAvailableStock<T extends { color: string }>(images: T[], variants: { color: string; stock: number }[]) {
  const colors = new Set(variants.filter((variant) => variant.stock > 0)
    .map((variant) => variant.color.trim().toLocaleLowerCase("pt-BR")));
  return images.filter((image) => !image.color.trim() || colors.has(image.color.trim().toLocaleLowerCase("pt-BR")));
}

export function sizesForSelection(variants: { model: string; color: string; size: string }[], model: string, color: string) {
  return [...new Set(variants.filter((variant) => variant.model === model && variant.color === color).map((variant) => variant.size))];
}

export function nextAvailablePhotoIndex(current: number, failed: Set<number>, count: number, direction: 1 | -1 = 1) {
  for (let step = 1; step < count; step++) {
    const index = (current + direction * step + count) % count;
    if (index !== current && !failed.has(index)) return index;
  }
  return null;
}

export function shouldAutoPlayCarousel(inView: boolean, reducedMotion: boolean, photoCount: number, failedCount: number) {
  return inView && !reducedMotion && photoCount - failedCount > 1;
}

export function imageRetryUrl(url: string, attempt: number) {
  if (!attempt) return url;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return url;
    parsed.searchParams.set("exclusiv_retry", String(attempt));
    return parsed.toString();
  } catch {
    return url;
  }
}

export function imagesForColor(images: CatalogImage[], color: string) {
  const exact = images.filter((image) => image.color.trim().toLocaleLowerCase("pt-BR") === color.trim().toLocaleLowerCase("pt-BR"));
  if (exact.length) return exact;
  return images.filter((image) => !image.color.trim());
}

export function galleryForColor(images: CatalogImage[], color: string) {
  const preferred = imagesForColor(images,color);
  return [...preferred,...images.filter((image) => !preferred.some((item) => item.id === image.id))];
}

export function sortedColors(variants: { color: string; stock: number }[]) {
  return [...new Set(variants.filter((variant) => variant.stock > 0).map((variant) => variant.color))];
}
