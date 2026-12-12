import assert from "node:assert/strict";
import test from "node:test";
import { hasSellableStock } from "../lib/domain.ts";
import { imagesAvailableInStock } from "../supabase/functions/_shared/catalog-availability.ts";

test("catalog images include only stocked colors and generic photos", () => {
  const images = [
    { product_id: "p1", color: "Preta", id: "black" },
    { product_id: "p1", color: "Off White", id: "white" },
    { product_id: "p2", color: "Preta", id: "other-product" },
    { product_id: "p1", color: "", id: "generic" },
  ];
  const variants = [
    { product_id: "p1", color: "preta", stock: 1 },
    { product_id: "p1", color: "Off White", stock: 0 },
  ];

  assert.deepEqual(imagesAvailableInStock(images, variants).map((image) => image.id), ["black", "generic"]);
  assert.deepEqual(imagesAvailableInStock(images, [...variants, { product_id: "p1", color: "Off White", stock: 2 }]).map((image) => image.id), ["black", "white", "generic"]);
});

test("a product is sellable only while at least one of its variants has stock", () => {
  assert.equal(hasSellableStock([{ stock: 2 }, { stock: 0 }]), true);
  assert.equal(hasSellableStock([{ stock: 0 }, { stock: 0 }]), false);
  assert.equal(hasSellableStock([]), false);
  assert.equal(hasSellableStock([{ stock: 0 }, { stock: 1 }]), true);
});
