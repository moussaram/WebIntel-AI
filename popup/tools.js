import { FREE, api, isPaid } from "../lib/account.js";
import { productFromHtml } from "../lib/product.js";
import { download, toTsv, sendToWebhook, sendToAirtable, uniqueHeaders } from "../lib/export.js";

const $ = id => document.getElementById(id);
const say = message => { $("tool-status").textContent = message; };
let current = null; // { name, rows }
let source = null; // what multi-page scraping repeats: { url, selector } or { url, header, label }
let found = [];

async function activeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !/^https?:/.test(tab.url || "")) throw new Error("Ouvrez d'abord un site web.");
  return tab;
}

async function scrape(tabId, method) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content/scrape.js"] });
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func: m => globalThis.__webintel[m](), args: [method] });
  return result;
}

function show(name, rows) {
  current = rows.length > 1 ? { name, rows } : null;
  $("export").classList.toggle("hidden", !current);
  $("preview").replaceChildren(...(current ? rows.slice(0, 6) : []).map(r => {
    const tr = document.createElement("tr");
    tr.append(...r.map(c => { const td = document.createElement("td"); td.textContent = String(c).slice(0, 80); return td; }));
    return tr;
  }));
  $("multi").classList.toggle("hidden", !(source && (name === "table" || name === "selection")));
  if (current) say(`${rows.length - 1} lignes trouvées.`);
}

function run(id, task) {
  $(id).addEventListener("click", async () => {
    $(id).disabled = true;
    say("En cours…");
    try { await task(); } catch (error) { say(error.message || "Une erreur est survenue."); }
    finally { $(id).disabled = false; }
  });
}

run("scan-tables", async () => {
  const tab = await activeTab();
  found = await scrape(tab.id, "tables");
  source = found.length ? { url: tab.url, header: found[0].rows[0], label: found[0].label } : null;
  $("picker").replaceChildren(...found.map((t, i) => new Option(`${t.label} (${t.rows.length - 1})`, i)));
  $("picker").classList.toggle("hidden", !found.length);
  show("table", found[0]?.rows || []);
  if (!found.length) say("Aucun tableau ni liste trouvé.");
});
$("picker").addEventListener("change", () => {
  const table = found[$("picker").value];
  source = { url: source.url, header: table.rows[0], label: table.label };
  show("table", table.rows);
});

run("pick", async () => {
  const tabId = (await activeTab()).id;
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content/scrape.js", "content/picker.js"] });
  window.close(); // lets the user click in the page
});

run("scan-seo", async () => {
  const { rows, issues } = await scrape((await activeTab()).id, "seo");
  show("seo", rows);
  say(`${rows.length - 1} lignes. ${issues.length ? "À corriger : " + issues.join(", ") + "." : "Aucun problème majeur."}`);
});

// Reviews: current page, or a pasted link opened in a background tab.
async function openLink(link) {
  const url = new URL(link);
  if (!/^https?:$/.test(url.protocol)) throw new Error("Saisissez un lien http(s).");
  if (!(await chrome.permissions.request({ origins: [url.origin + "/*"] }))) throw new Error("Autorisation refusée.");
  const tab = await chrome.tabs.create({ url: url.href, active: false });
  try {
    for (let i = 0; i < 40 && (await chrome.tabs.get(tab.id)).status !== "complete"; i++) await new Promise(r => setTimeout(r, 500));
    await new Promise(r => setTimeout(r, 1500)); // let scripts render reviews
    return await scrape(tab.id, "reviews");
  } finally { chrome.tabs.remove(tab.id); }
}

function summarize(rows) {
  const reviews = rows.slice(1);
  const ratings = reviews.map(r => parseFloat(r[1])).filter(Number.isFinite);
  const stop = new Set("the and for with this that was are but not you have very from they its les des une est pas pour avec que qui sur mais très dans plus ce cette".split(" "));
  const top = list => {
    const count = {};
    list.forEach(r => new Set(String(r[2]).toLowerCase().match(/\p{L}{3,}/gu) || []).forEach(w => { if (!stop.has(w)) count[w] = (count[w] || 0) + 1; }));
    return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 6).map(e => e[0]).join(", ") || "—";
  };
  const average = ratings.length ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1) : "inconnue";
  return `${reviews.length} avis · note moyenne ${average}\nMots fréquents 4-5★ : ${top(reviews.filter(r => r[1] >= 4))}\nMots fréquents 1-2★ : ${top(reviews.filter(r => r[1] && r[1] <= 2))}`;
}

run("scan-reviews", async () => {
  const link = $("review-link").value.trim();
  const { rows } = link ? await openLink(link) : await scrape((await activeTab()).id, "reviews");
  show("reviews", rows);
  $("summary").textContent = rows.length > 1 ? summarize(rows) : "";
  $("ai-summary").classList.toggle("hidden", rows.length < 2);
  if (rows.length < 2) say("Aucun avis détecté sur cette page.");
});

// Only ratings and review texts are sent: no author names. Uses one AI credit.
run("ai-summary", async () => {
  if (current?.name !== "reviews") throw new Error("Extrayez d'abord les avis.");
  const reviews = current.rows.slice(1, 81).map(r => ({ rating: r[1], text: String(r[2]).slice(0, 500) })).filter(r => r.text);
  const { summary, usage } = await api("/v1/page/reviews", { reviews, language: "fr" });
  $("summary").textContent = summary;
  say(`Résumé IA prêt · quota ${usage.used}/${usage.limit}`);
});

// Leads accumulate across directory pages.
run("scan-leads", async () => {
  if (!$("consent").checked) throw new Error("Confirmez que l'annuaire autorise l'extraction.");
  const { blocked, rows } = await scrape((await activeTab()).id, "leads");
  if (blocked) throw new Error("Les réseaux sociaux ne sont pas pris en charge.");
  const { leads = [] } = await chrome.storage.local.get("leads");
  rows.slice(1).forEach(r => { if (!leads.some(l => l[0] === r[0] && l[2] === r[2])) leads.push(r); });
  await chrome.storage.local.set({ leads });
  show("leads", [["Entreprise", "Site web", "Téléphone"], ...leads]);
  if (!leads.length) say("Aucun contact d'entreprise détecté.");
});
run("clear-leads", async () => { await chrome.storage.local.remove("leads"); show("leads", []); say("Liste vidée."); });

async function renderProducts() {
  const { products = [] } = await chrome.storage.local.get("products");
  $("products").replaceChildren(...products.map(p => {
    const li = document.createElement("li");
    const label = document.createElement("span");
    label.textContent = `${p.name.slice(0, 50)} — ${p.price} ${p.currency} ${p.availability || ""}${p.error ? " ⚠ " + p.error : ""}`;
    const remove = document.createElement("button");
    remove.textContent = "✕"; remove.title = "Ne plus suivre";
    remove.onclick = async () => {
      const latest = (await chrome.storage.local.get("products")).products || [];
      await chrome.storage.local.set({ products: latest.filter(x => x.url !== p.url) });
      renderProducts();
    };
    li.append(label, remove);
    return li;
  }));
}

run("track", async () => {
  const tab = await activeTab();
  const product = productFromHtml(await scrape(tab.id, "html"));
  if (!product) throw new Error("Aucun prix lisible sur cette page.");
  const { products = [] } = await chrome.storage.local.get("products");
  if (!(await isPaid()) && !products.some(p => p.url === tab.url) && products.length >= FREE.products) throw new Error(`Offre gratuite : ${FREE.products} produits suivis. Passez en Pro.`);
  const entry = { ...product, name: product.name || tab.title, url: tab.url, checkedAt: Date.now() };
  // Saved before the permission prompt, which can close the popup.
  await chrome.storage.local.set({ products: [...products.filter(p => p.url !== tab.url), entry] });
  await renderProducts();
  const ok = await chrome.permissions.request({ origins: [new URL(tab.url).origin + "/*"] });
  say(ok ? "Suivi activé. Vérification toutes les 6 heures." : "Enregistré, mais les alertes exigent l'autorisation du site.");
});
run("check-now", async () => { await chrome.runtime.sendMessage("check-prices"); await renderProducts(); say("Vérification terminée."); });
run("show-products", async () => {
  const { products = [] } = await chrome.storage.local.get("products");
  show("prices", [["Produit", "Prix", "Devise", "Stock", "URL"], ...products.map(p => [p.name, p.price, p.currency, p.availability, p.url])]);
});

// Free plan: exports are limited to the first rows.
async function exportRows() {
  if (await isPaid() || current.rows.length - 1 <= FREE.rows) return { rows: current.rows, note: "" };
  return { rows: current.rows.slice(0, FREE.rows + 1), note: ` Offre gratuite : ${FREE.rows} premières lignes.` };
}

run("csv", async () => { const { rows, note } = await exportRows(); download(current.name, rows); say("CSV téléchargé." + note); });
run("copy-tsv", async () => { const { rows, note } = await exportRows(); await navigator.clipboard.writeText(toTsv(rows)); say("Copié. Collez dans Google Sheets ou Airtable." + note); });
// A personal Apps Script webhook wins; otherwise the Google account connected in the portal.
run("webhook", async () => {
  const { sheetWebhook } = await chrome.storage.local.get("sheetWebhook");
  const { rows, note } = await exportRows();
  if (sheetWebhook) {
    if (!(await chrome.permissions.request({ origins: [new URL(sheetWebhook).origin + "/*"] }))) throw new Error("Autorisation refusée.");
    await sendToWebhook(sheetWebhook, current.name, rows);
    return say("Envoyé à Google Sheets / webhook." + note);
  }
  const header = uniqueHeaders(rows[0]);
  const records = rows.slice(1, 1001).map(r => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])));
  const { spreadsheetUrl } = await api("/v1/integrations/google-sheets", { title: "WebIntel — " + current.name, records });
  say("Google Sheets créé." + note);
  chrome.tabs.create({ url: spreadsheetUrl, active: false });
});
run("airtable", async () => {
  const { airtable } = await chrome.storage.local.get("airtable");
  if (!airtable?.token || !airtable.base || !airtable.table) throw new Error("Configurez Airtable dans les Paramètres.");
  if (!(await chrome.permissions.request({ origins: ["https://api.airtable.com/*"] }))) throw new Error("Autorisation refusée.");
  const { rows, note } = await exportRows();
  await sendToAirtable(airtable, rows);
  say("Envoyé à Airtable." + note);
});

document.querySelectorAll("[data-tab]").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll("[data-tab]").forEach(b => b.classList.toggle("active", b === button));
  document.querySelectorAll("[data-panel]").forEach(p => p.classList.toggle("hidden", p.dataset.panel !== button.dataset.tab));
  $("picker").classList.add("hidden");
  $("multi").classList.add("hidden");
  source = null;
  $("summary").textContent = "";
  $("ai-summary").classList.add("hidden");
  show("", []);
  say("");
}));
renderProducts();

// On reopening, show the most recent result: a new selection or a multi-page run.
(async () => {
  const [{ picked, crawl }, [tab]] = await Promise.all([chrome.storage.local.get(["picked", "crawl"]), chrome.tabs.query({ active: true, currentWindow: true })]);
  if (picked && tab?.url === picked.url && (picked.at || 0) > (crawl?.at || 0)) {
    source = { url: picked.url, selector: picked.selector };
    show("selection", picked.rows);
    return;
  }
  if (crawl && !crawl.done && !(await chrome.runtime.sendMessage("crawl-running").catch(() => false))) {
    Object.assign(crawl, { done: true, note: "Extraction interrompue." });
  }
  renderCrawl(crawl);
})();

function renderCrawl(crawl) {
  if (!crawl?.rows?.length) return;
  show("pages", crawl.rows);
  say(`${crawl.rows.length - 1} lignes sur ${crawl.pages} pages. ${crawl.done ? crawl.note : "En cours…"}`);
}
chrome.storage.onChanged.addListener(changes => { if (changes.crawl) renderCrawl(changes.crawl.newValue); });

run("crawl", async () => {
  if (!source) throw new Error("Trouvez d'abord un tableau ou choisissez un élément.");
  const maxPages = Math.min((await isPaid()) ? 50 : FREE.pages, Math.max(2, Number($("max-pages").value) || 5));
  const origins = [new URL(source.url).origin + "/*"];
  const message = { type: "crawl", url: source.url, source, maxPages };
  if (await chrome.permissions.contains({ origins })) await chrome.runtime.sendMessage(message).catch(() => {});
  else {
    // The background starts it when access is granted, even if this popup closes.
    await chrome.storage.local.set({ pendingCrawl: message });
    if (!(await chrome.permissions.request({ origins }))) {
      await chrome.storage.local.remove("pendingCrawl");
      throw new Error("Autorisation refusée.");
    }
  }
  say("Extraction en arrière-plan. Vous pouvez fermer cette fenêtre.");
});
$("stop-crawl").addEventListener("click", () => chrome.runtime.sendMessage("stop-crawl").catch(() => {}));
