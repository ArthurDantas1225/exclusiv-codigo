import assert from "node:assert/strict";
import test from "node:test";
import { stockSummary } from "../lib/dashboard-summary.ts";

test("dashboard stock counts classify active variants and ignore inactive products", () => {
  assert.deepEqual(stockSummary(
    [{ id: "active", active: true }, { id: "empty", active: true }, { id: "archived", active: false }],
    [
      { product_id: "active", stock: 5, minimum: 2 },
      { product_id: "active", stock: 1, minimum: 2 },
      { product_id: "empty", stock: 0, minimum: 2 },
      { product_id: "archived", stock: 9, minimum: 2 },
    ],
  ), { products: 2, available: 1, low: 1, empty: 1, unconfigured: 0 });
});

test("dashboard counts active products without variants as unconfigured", () => {
  assert.deepEqual(stockSummary([{ id: "missing", active: true }], []), {
    products: 1, available: 0, low: 0, empty: 0, unconfigured: 1,
  });
});
