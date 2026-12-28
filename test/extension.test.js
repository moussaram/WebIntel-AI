import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parsePrice, productFromHtml } from "../lib/product.js";
import { toCsv } from "../lib/export.js";

test("prices are read in structured and local formats", () => {
  assert.equal(parsePrice("19.999"), 19.999);
  assert.equal(parsePrice("1 299,99 €"), 1299.99);
  assert.equal(parsePrice("12,500"), 12500);
});

test("a product is read from JSON-LD", () => {
  const html = '<script type="application/ld+json">{"@type":"Product","name":"A","offers":{"price":"49.90","priceCurrency":"XOF"}}</script>';
  assert.equal(productFromHtml(html).price, 49.9);
});

test("CSV neutralises formulas but keeps phone numbers", () => {
  assert.equal(toCsv([["=1+1", "+229 90 00 00 00"]]), "\"'=1+1\",\"+229 90 00 00 00\"");
});

test("every file named in the manifest exists", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8"));
  for (const file of [manifest.background.service_worker, manifest.action.default_popup, manifest.options_page, ...Object.values(manifest.icons)]) {
    await readFile(new URL("../" + file, import.meta.url));
  }
});
