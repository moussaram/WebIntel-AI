// Injected on demand. Each function returns plain data.
globalThis.__webintel = (() => {
  const clean = v => String(v ?? "").replace(/\s+/g, " ").trim();
  const text = el => clean(el?.innerText || el?.textContent);
  const jsonLd = () => {
    const nodes = [];
    const walk = n => {
      if (Array.isArray(n)) n.forEach(walk);
      else if (n && typeof n === "object") { nodes.push(n); Object.values(n).forEach(walk); }
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try { walk(JSON.parse(s.textContent)); } catch {} });
    return nodes;
  };
  const isType = (n, re) => [n["@type"]].flat().some(t => re.test(String(t)));

  function tables() {
    const out = [];
    document.querySelectorAll("table").forEach(table => {
      const rows = [...table.rows].map(r => [...r.cells].map(text)).filter(r => r.some(Boolean));
      if (rows.length < 2) return;
      const width = Math.max(...rows.map(r => r.length));
      out.push({ label: "Table: " + (text(table.caption) || rows[0].join(" | ").slice(0, 50)), rows: rows.map(r => [...r, ...Array(width - r.length).fill("")]) });
    });
    document.querySelectorAll("ul, ol").forEach(list => {
      if (list.closest("nav, header, footer")) return;
      const items = [...list.children].filter(c => c.tagName === "LI" && text(c));
      if (items.length < 3) return;
      const rows = [["Texte", "Lien"], ...items.map(li => [text(li), li.querySelector("a[href]")?.href || ""])];
      out.push({ label: "List: " + rows[1][0].slice(0, 50), rows });
    });
    // Repeated cards (product grids, search results) built with div/article.
    document.querySelectorAll("body *").forEach(parent => {
      if (parent.children.length < 4 || parent.closest("table, ul, ol, nav, header, footer, select")) return;
      const groups = {};
      [...parent.children].forEach(c => { if (c.className && typeof c.className === "string") (groups[c.tagName + "." + c.classList[0]] ||= []).push(c); });
      for (const items of Object.values(groups)) {
        const cards = items.filter(c => text(c).length > 10 && c.querySelector("a[href], img"));
        if (cards.length < 4) continue;
        const rows = [["Titre", "Texte", "Lien", "Image"], ...cards.map(c => [text(c.querySelector("h1,h2,h3,h4,a")), text(c).slice(0, 500), c.querySelector("a[href]")?.href || "", c.querySelector("img")?.src || ""])];
        out.push({ label: "Cards: " + rows[1][0].slice(0, 50), rows });
      }
    });
    return out.sort((a, b) => b.rows.length - a.rows.length).slice(0, 30);
  }

  function seo() {
    const meta = n => clean(document.querySelector(`meta[name="${n}"], meta[property="${n}"]`)?.content);
    const rows = [["Type", "Valeur", "Détail"]];
    const title = clean(document.title), description = meta("description");
    rows.push(["Title", title, title.length + " characters"]);
    rows.push(["Meta description", description, description.length + " characters"]);
    rows.push(["Canonical", document.querySelector('link[rel="canonical"]')?.href || "", ""]);
    for (const n of ["robots", "og:title", "og:description", "og:image"]) rows.push([n, meta(n), ""]);
    document.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach(h => rows.push([h.tagName, text(h), ""]));
    document.querySelectorAll("a[href]").forEach(a => rows.push([a.hostname === location.hostname ? "Internal link" : "External link", a.href, text(a)]));
    document.querySelectorAll("img").forEach(i => rows.push(["Image", i.currentSrc || i.src, i.hasAttribute("alt") ? i.alt : "MISSING ALT"]));
    const count = t => rows.filter(r => r[0] === t).length;
    const issues = [];
    if (!title || title.length > 60) issues.push(title ? "titre de plus de 60 caractères" : "aucun titre");
    if (!description) issues.push("aucune méta description");
    if (count("H1") !== 1) issues.push(count("H1") + " titres H1");
    const noAlt = rows.filter(r => r[2] === "MISSING ALT").length;
    if (noAlt) issues.push(noAlt + " images sans texte alternatif");
    return { rows, issues };
  }

  function reviews() {
    const found = [];
    const add = (author, rating, body, date) => {
      body = clean(body).slice(0, 2000);
      if (body.length > 10 && !found.some(r => r[2] === body)) found.push([clean(author), rating ?? "", body, clean(date)]);
    };
    jsonLd().filter(n => isType(n, /^Review$/)).forEach(r => add(r.author?.name || r.author, r.reviewRating?.ratingValue, r.reviewBody || r.description, r.datePublished));
    document.querySelectorAll('[itemprop="review"], [data-hook="review"], [data-testid*="review-card"], .review, .review-item, .comment-review').forEach(el => {
      const q = s => el.querySelector(s);
      const ratingEl = q('[itemprop="ratingValue"], [data-hook*="star-rating"], [aria-label*="star"], [aria-label*="étoile"]');
      const rating = clean(ratingEl?.getAttribute("content") || ratingEl?.getAttribute("aria-label") || ratingEl?.textContent).match(/\d([.,]\d)?/)?.[0];
      add(text(q('[itemprop="author"], .a-profile-name, .author, .review-author')), rating?.replace(",", "."), text(q('[itemprop="reviewBody"], [data-hook="review-body"], .review-text, .review-body, .review-content, p')), text(q('[itemprop="datePublished"], [data-hook="review-date"], time, .review-date')));
    });
    return { rows: [["Auteur", "Note", "Avis", "Date"], ...found] };
  }

  // Business data only: published organisation listings, never personal profiles.
  function leads() {
    if (/(^|\.)(linkedin|facebook|instagram|x|twitter|tiktok)\.com$/.test(location.hostname)) return { blocked: true, rows: [] };
    const rows = [];
    const add = (name, site, phone) => {
      name = clean(name); phone = clean(phone).replace(/^tel:/i, ""); site = clean(site);
      if (name && (site || phone) && !rows.some(r => r[0] === name && r[2] === phone)) rows.push([name, site, phone]);
    };
    const business = /Organization|LocalBusiness|Store|Restaurant|Hotel|Corporation|Service|Dentist|Agency/;
    jsonLd().filter(n => isType(n, business)).forEach(n => add(n.name, n.url === location.href ? "" : n.url, n.telephone));
    document.querySelectorAll('a[href^="tel:"]').forEach(tel => {
      const card = tel.closest('article, li, tr, [class*="card"], [class*="listing"], [class*="result"]');
      if (!card) return;
      const site = [...card.querySelectorAll('a[href^="http"]')].find(a => a.hostname !== location.hostname);
      add(text(card.querySelector('h1,h2,h3,h4,[itemprop="name"],[class*="name"], strong')), site?.href, decodeURIComponent(tel.getAttribute("href")));
    });
    return { blocked: false, rows: [["Entreprise", "Site web", "Téléphone"], ...rows] };
  }

  function pickedRows(selector) {
    const rows = [...document.querySelectorAll(selector)].map(el => {
      const link = el.closest("a[href]") || el.querySelector("a[href]");
      const image = el.matches("img") ? el : el.querySelector("img");
      return [text(el).slice(0, 1000), link?.href || "", image?.currentSrc || image?.src || ""];
    }).filter(r => r.some(Boolean));
    return [["Texte", "Lien", "Image"], ...rows];
  }
  const savePick = selector => chrome.storage.local.set({ picked: { selector, url: location.href, at: Date.now(), rows: pickedRows(selector) } });

  // Re-run the same extraction on another page of the same site.
  function extract({ selector, header, label }) {
    if (selector) return pickedRows(selector);
    const all = tables();
    const same = all.find(t => t.label.split(":")[0] === label.split(":")[0] && t.rows[0].join("|") === header.join("|"));
    return same?.rows || [header];
  }

  function goNext() {
    const words = /^(next|next page|suivant|page suivante|›|»|→|>)\s*(›|»|→|>)?$/i;
    const candidates = [...document.querySelectorAll('a[rel~="next"], link[rel="next"], [aria-label*="next" i], [aria-label*="suivant" i]'), ...[...document.querySelectorAll("a, button")].filter(el => words.test(text(el)))];
    const next = candidates.find(el => !el.disabled && el.getAttribute("aria-disabled") !== "true" && !/disabled/i.test(el.className + " " + el.parentElement?.className));
    if (!next) return false;
    // Navigate or click after returning, so the caller receives the result.
    setTimeout(() => (next.href && next.href !== location.href ? location.assign(next.href) : next.click()), 50);
    return true;
  }

  return { extract, goNext, pickedRows, savePick, tables, seo, reviews, leads, html: () => document.documentElement.outerHTML };
})();
