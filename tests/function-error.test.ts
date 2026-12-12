import assert from "node:assert/strict";
import test from "node:test";
import { functionErrorMessage } from "../lib/function-error.ts";

test("shows the validation message returned by a failed edge function", async () => {
  const error = Object.assign(
    new Error("Edge Function returned a non-2xx status code"),
    {
      context: new Response(
        JSON.stringify({ error: "Estoque alterado. Revise o carrinho." }),
        { status: 409 },
      ),
    },
  );

  assert.equal(
    await functionErrorMessage(error),
    "Estoque alterado. Revise o carrinho.",
  );
});

test("shows a useful fallback when a function response is unreadable", async () => {
  const error = Object.assign(
    new Error("Edge Function returned a non-2xx status code"),
    {
      context: new Response("upstream failure", { status: 502 }),
    },
  );

  assert.equal(
    await functionErrorMessage(error),
    "Não foi possível concluir a venda. Confira os dados e tente novamente.",
  );
});

test("keeps a useful message from non-function operations", async () => {
  assert.equal(
    await functionErrorMessage(new Error("Abra o caixa antes de vender")),
    "Abra o caixa antes de vender",
  );
});
