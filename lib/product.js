// Product data from raw HTML. Pure functions: used by the popup and the service worker.
export function parsePrice(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  // Structured data uses a dot for decimals ("19.999" is a three-decimal price).
  if (/^\s*\d+\.\d+\s*$/.test(String(value))) return Number(value);
  let s = String(value ?? "").replace(/[^\d.,]/g, "").replace(/^[.,]+|[.,]+$/g, "");
  if (!s) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  // 1-2 digits after the last separator = decimals; 3 = thousands separator.
  if (last >= 0 && s.length - last - 1 <= 2) s = s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1);
  else s = s.replace(/[.,]/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function walk(node, visit) {
  if (Array.isArray(node)) node.forEach(n => walk(n, visit));
  else if (node && typeof node === "object") { visit(node); Object.values(node).forEach(n => walk(n, visit)); }
}

export function productFromHtml(html) {
  let found = null;
  const scripts = html.matchAll(/<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const [, body] of scripts) {
    let data;
    try { data = JSON.parse(body.trim()); } catch { continue; }
    walk(data, node => {
      if (found || !String(node["@type"]).includes("Product")) return;
      const offer = [node.offers].flat()[0];
      const price = parsePrice(offer?.price ?? offer?.lowPrice);
      if (price === null) return;
      found = { name: String(node.name || ""), price, currency: offer.priceCurrency || "", availability: String(offer.availability || "").split("/").pop() };
    });
    if (found) return found;
  }
  const meta = key => {
    const tag = html.match(new RegExp(`<meta[^>]*(?:property|itemprop|name)\\s*=\\s*["']${key}["'][^>]*>`, "i"))?.[0];
    return tag?.match(/content\s*=\s*["']([^"']*)["']/i)?.[1] || "";
  };
  const price = parsePrice(meta("product:price:amount") || meta("og:price:amount") || meta("price"));
  if (price === null) return null;
  return { name: meta("og:title"), price, currency: meta("product:price:currency") || meta("og:price:currency") || meta("priceCurrency"), availability: meta("product:availability") || meta("og:availability") };
}
