import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("catalog uses the normal background and preserves fixed product overlays", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  assert.doesNotMatch(css, /\.catalog-page\s*::before/);
  assert.doesNotMatch(css, /\.catalog-page\s*>\s*\*\s*\{/);
  assert.match(css, /\.catalog-detail-overlay\s*\{[^}]*position:\s*fixed/);
  assert.match(css, /\.catalog-lightbox-overlay\s*\{[^}]*position:\s*fixed/);
});

test("catalog photo changes crossfade over the previous photo", () => {
  const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
  const card = readFileSync(new URL("../components/catalog-product-card.tsx", import.meta.url), "utf8");
  assert.match(card, /is-entering/);
  assert.match(card, /is-previous/);
  assert.match(css, /\.catalog-carousel-image\.is-previous\s*\{[^}]*animation:\s*catalog-photo-fade-out/);
  assert.match(css, /@keyframes\s+catalog-photo-fade-out/);
  assert.match(css, /\.catalog-carousel-image\.is-entering\s*\{[^}]*animation:\s*catalog-photo-fade-in/);
  assert.match(css, /@keyframes\s+catalog-photo-fade-in/);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});
