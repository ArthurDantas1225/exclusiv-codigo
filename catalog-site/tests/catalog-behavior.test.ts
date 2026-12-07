import assert from "node:assert/strict";
import test from "node:test";
import { imageRetryUrl, imagesForAvailableStock, nextAvailablePhotoIndex, shouldAutoPlayCarousel, sizesForSelection } from "../lib/catalog-selection.ts";

test("only photos for stocked colors remain visible and generic photos are retained", () => {
  const images = [
    { id: "black-front", color: "Preta" },
    { id: "white-front", color: "Off White" },
    { id: "generic", color: " " },
  ];
  const variants = [{ color: " preta ", stock: 1 }, { color: "Off White", stock: 0 }];
  assert.deepEqual(imagesForAvailableStock(images, variants).map((image) => image.id), ["black-front", "generic"]);
  assert.deepEqual(imagesForAvailableStock(images, [...variants, { color: "Off White", stock: 2 }]).map((image) => image.id), ["black-front", "white-front", "generic"]);
});

test("product details can show an exhausted size without offering it for purchase", () => {
  const variants = [
    { model: "Padrão", color: "Preta", size: "M", stock: 2 },
    { model: "Padrão", color: "Preta", size: "G", stock: 0 },
    { model: "Padrão", color: "Off White", size: "M", stock: 0 },
  ];
  assert.deepEqual(sizesForSelection(variants, "Padrão", "Preta"), ["M", "G"]);
});

test("carousel navigation skips failed photos, wraps around and stops with one usable photo", () => {
  assert.equal(nextAvailablePhotoIndex(0, new Set([1]), 4), 2);
  assert.equal(nextAvailablePhotoIndex(3, new Set([0]), 4), 1);
  assert.equal(nextAvailablePhotoIndex(1, new Set([0, 2]), 3), null);
  assert.equal(nextAvailablePhotoIndex(0, new Set(), 1), null);
});

test("a bounded image retry bypasses a cached failure without changing non-http sources", () => {
  assert.equal(new URL(imageRetryUrl("https://images.test/item.webp", 1)).searchParams.get("exclusiv_retry"), "1");
  assert.equal(imageRetryUrl("data:image/png;base64,broken", 1), "data:image/png;base64,broken");
  assert.equal(imageRetryUrl("https://images.test/item.webp", 0), "https://images.test/item.webp");
});

test("automatic rotation runs only for visible carousels with at least two working photos", () => {
  assert.equal(shouldAutoPlayCarousel(true, false, 3, 1), true);
  assert.equal(shouldAutoPlayCarousel(false, false, 3, 0), false);
  assert.equal(shouldAutoPlayCarousel(true, true, 3, 0), false);
  assert.equal(shouldAutoPlayCarousel(true, false, 2, 1), false);
});
