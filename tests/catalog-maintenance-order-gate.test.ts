import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const orderId = "11111111-1111-4111-8111-111111111111";

async function invokeOrder(maintenance: boolean, existingOrder: boolean) {
  let handler!: (request: Request) => Promise<Response>;
  let orderRpcCalls = 0;
  let publicationChecks = 0;
  const query = {
    select() { return this; },
    eq() { return this; },
    maybeSingle: async () => ({ data: existingOrder ? {
      id: orderId, code: "EXC-001", subtotal: 100, promotion_discount: 0, promotion_version: 0,
      total: 100, status: "pending", catalog_order_items: [],
    } : null }),
  };
  const source = readFileSync(new URL("../supabase-catalog/functions/create-order/index.ts", import.meta.url), "utf8");
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText.replace(/^import .*;\r?\n/gm, "");
  const context = vm.createContext({
    Request, Response, URL, AbortSignal, Headers, crypto, TextEncoder,
    calculate: () => ({ version: 0, subtotal: 100, discount: 0, campaignIds: [], applied: [] }),
    createWhatsAppMessage: () => "",
    buildPixPayload: () => "",
    createClient: () => ({ from: () => ({ select: () => query }), rpc: async () => { orderRpcCalls++; return { data: { id: orderId }, error: null }; } }),
    fetch: async () => { publicationChecks++; return Response.json({ maintenance }); },
    Deno: { env: { get: (name: string) => name === "SUPABASE_URL" ? "https://catalog.test" : name === "SUPABASE_SERVICE_ROLE_KEY" ? "service-key" : undefined }, serve: (callback: typeof handler) => { handler = callback; } },
  });
  vm.runInContext(compiled, context);
  const response = await handler(new Request("https://catalog.test/functions/v1/create-order", {
    method: "POST", headers: { origin: "https://exclusiv-catalogo.vercel.app", "content-type": "application/json" },
    body: JSON.stringify({ idempotencyKey: orderId, customerName: "Cliente", payment: "Pix", delivery: "Retirada", promotionVersion: 0, items: [{ variantId: orderId, quantity: 1 }] }),
  }));
  return { response, body: await response.json(), orderRpcCalls, publicationChecks };
}

test("maintenance blocks new orders before inventory writes", async () => {
  const result = await invokeOrder(true, false);
  assert.equal(result.response.status, 423);
  assert.equal(result.orderRpcCalls, 0);
  assert.equal(result.publicationChecks, 1);
});

test("a registered idempotent order remains recoverable during maintenance", async () => {
  const result = await invokeOrder(true, true);
  assert.equal(result.response.status, 200);
  assert.equal((result.body as { code: string }).code, "EXC-001");
  assert.equal(result.publicationChecks, 0);
});
