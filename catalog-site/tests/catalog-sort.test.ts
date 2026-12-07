import assert from "node:assert/strict";
import test from "node:test";
import { sortCatalogProducts } from "../lib/catalog-sort.ts";

test("default catalog sort uses the original publication date, not later edits", () => {
  const products = [
    { id: "b", name: "Camisa antiga", price: 90, publishedAt: "2026-11-20T12:00:00Z", updatedAt: "2026-12-07T12:00:00Z" },
    { id: "c", name: "Produto novo", price: 40, publishedAt: "2026-12-07T12:00:00Z", updatedAt: "2026-12-07T12:00:00Z" },
    { id: "a", name: "Camisa antiga 2", price: 50, publishedAt: "2026-11-20T12:00:00Z", updatedAt: "2026-11-22T12:00:00Z" },
  ];
  assert.deepEqual(sortCatalogProducts(products, "recentes").map((product) => product.id), ["c", "a", "b"]);
});

test("existing price and name sort choices remain stable with deterministic ties", () => {
  const products = [
    { id: "b", name: "Camisa", price: 40, publishedAt: "2026-11-20T12:00:00Z" },
    { id: "a", name: "Camisa", price: 40, publishedAt: "2026-12-07T12:00:00Z" },
  ];
  assert.deepEqual(sortCatalogProducts(products, "menor-preco").map((product) => product.id), ["a", "b"]);
  assert.deepEqual(sortCatalogProducts(products, "nome").map((product) => product.id), ["a", "b"]);
});
