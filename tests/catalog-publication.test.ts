import assert from "node:assert/strict";
import test from "node:test";
import { defaultCatalogPublication, normalizeCatalogWhatsApp, parseCatalogPublication } from "../supabase/functions/_shared/catalog-publication.ts";

test("invalid or missing publication settings preserve a live catalog", () => {
  assert.equal(parseCatalogPublication(null).active, true);
  assert.equal(parseCatalogPublication("bad json").active, true);
});

test("publication settings normalize text and keep explicit maintenance state", () => {
  const settings = parseCatalogPublication(JSON.stringify({ active: false, title: "   Pausa   ", message: "\nAviso\n", buttonText: " Falar ", showWhatsApp: false }));
  assert.deepEqual(settings, { active: false, title: "Pausa", message: "Aviso", buttonText: "Falar", showWhatsApp: false });
  assert.equal(parseCatalogPublication("{}").message, defaultCatalogPublication.message);
});

test("custom text is bounded before it is exposed to a public page", () => {
  const settings = parseCatalogPublication(JSON.stringify({ active: false, title: "x".repeat(200), message: "y".repeat(2000), buttonText: "z".repeat(100) }));
  assert.equal(settings.title.length, 120);
  assert.equal(settings.message.length, 1200);
  assert.equal(settings.buttonText.length, 50);
});

test("WhatsApp contact numbers use the configured phone with Brazil's country code when needed", () => {
  assert.equal(normalizeCatalogWhatsApp("(84) 99600-8220"), "5584996008220");
  assert.equal(normalizeCatalogWhatsApp("+55 84 99600-8220"), "5584996008220");
  assert.equal(normalizeCatalogWhatsApp(""), "");
});
