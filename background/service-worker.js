import { productFromHtml } from "../lib/product.js";
import { crawl, stopCrawl } from "./crawl.js";

const ALARM = "price-check";
const ensureAlarm = async () => {
  if (!(await chrome.alarms.get(ALARM))) chrome.alarms.create(ALARM, { periodInMinutes: 360, delayInMinutes: 1 });
};
chrome.runtime.onInstalled.addListener(ensureAlarm);
chrome.runtime.onStartup.addListener(ensureAlarm);

async function checkProducts() {
  const { products = [] } = await chrome.storage.local.get("products");
  const updates = new Map();
  for (const item of products) {
    try {
      if (!(await chrome.permissions.contains({ origins: [new URL(item.url).origin + "/*"] }))) throw new Error("Permission missing");
      const res = await fetch(item.url, { credentials: "omit" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const now = productFromHtml(await res.text());
      if (!now) throw new Error("Price not readable in the background");
      const changes = [];
      if (now.price !== item.price) changes.push(`Price: ${item.price} → ${now.price} ${now.currency}`);
      if (now.availability && item.availability && now.availability !== item.availability) changes.push(`Stock: ${now.availability}`);
      if (changes.length) chrome.notifications.create(item.url, { type: "basic", iconUrl: chrome.runtime.getURL("icons/icon128.png"), title: item.name.slice(0, 80) || "Product update", message: changes.join(" · ") });
      updates.set(item.url, { price: now.price, availability: now.availability || item.availability, checkedAt: Date.now(), error: "" });
    } catch (error) {
      updates.set(item.url, { error: error.message, checkedAt: Date.now() });
    }
  }
  // Re-read so products added or removed during the check are respected.
  const latest = (await chrome.storage.local.get("products")).products || [];
  await chrome.storage.local.set({ products: latest.map(p => ({ ...p, ...updates.get(p.url) })) });
}

chrome.alarms.onAlarm.addListener(alarm => { if (alarm.name === ALARM) checkProducts(); });
chrome.notifications.onClicked.addListener(url => { if (/^https?:/.test(url)) chrome.tabs.create({ url }); });
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message === "stop-crawl") { stopCrawl(); return; }
  if (message?.type === "crawl") { crawl(message); return; }
  if (message !== "check-prices") return;
  checkProducts().then(() => reply(true));
  return true;
});
