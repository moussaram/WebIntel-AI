import { productFromHtml } from "../lib/product.js";
import { crawl, stopCrawl, isCrawling } from "./crawl.js";

// WebIntel AI MV3 service worker. Monitoring is user-opt-in and stored in Chrome local storage.
chrome.runtime.onInstalled.addListener(()=>{console.info("WebIntel AI installed.");ensureWatchAlarm();});
chrome.runtime.onStartup.addListener(()=>ensureWatchAlarm());
async function ensureWatchAlarm(){const{webintelWatches=[]}=await chrome.storage.local.get({webintelWatches:[]});const existing=await chrome.alarms.get("webintel-page-watch");if(webintelWatches.length&&!existing)chrome.alarms.create("webintel-page-watch",{periodInMinutes:60});}
async function fingerprint(html){const normalized=html.replace(/<script[\s\S]*?<\/script>/gi,"").replace(/<style[\s\S]*?<\/style>/gi,"").replace(/<[^>]+>/g," ").replace(/\s+/g," ").slice(0,500000);const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(normalized));return Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,"0")).join("");}
let watchRunning=false;
chrome.alarms.onAlarm.addListener(async alarm=>{if(alarm.name!=="webintel-page-watch"||watchRunning)return;watchRunning=true;try{
 const data=await chrome.storage.local.get({webintelWatches:[]});const watches=data.webintelWatches||[];const updated=[];
 for(const watch of watches){try{const response=await fetch(watch.url,{credentials:"omit",cache:"no-store",signal:AbortSignal.timeout(20000)});if(!response.ok){updated.push({...watch,lastError:"HTTP "+response.status,checkedAt:new Date().toISOString()});continue}
 const html=await response.text(),hash=await fingerprint(html),changed=hash!==watch.fingerprint;
 if(changed&&watch.fingerprint){chrome.notifications.create("webintel-change-"+Date.now(),{type:"basic",iconUrl:chrome.runtime.getURL("icons/icon128.png"),title:"WebIntel AI — Page modifiée",message:(watch.title||new URL(watch.url).hostname)+" a changé depuis la dernière vérification.",priority:1});}
 updated.push({...watch,fingerprint:hash,checkedAt:new Date().toISOString(),lastError:null});
 }catch(e){updated.push({...watch,lastError:e.message,checkedAt:new Date().toISOString()});}}
 await chrome.storage.local.set({webintelWatches:updated});if(!updated.length)chrome.alarms.clear("webintel-page-watch");
 }catch(e){console.warn("WebIntel page watch check failed",e.message)}finally{watchRunning=false}});

// Price and stock tracking, and multi-page scraping.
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
      if (!(await chrome.permissions.contains({ origins: [new URL(item.url).origin + "/*"] }))) throw new Error("Autorisation manquante");
      const res = await fetch(item.url, { credentials: "omit" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const now = productFromHtml(await res.text());
      if (!now) throw new Error("Prix illisible en arrière-plan");
      const changes = [];
      if (now.price !== item.price) changes.push(`Prix : ${item.price} → ${now.price} ${now.currency}`);
      if (now.availability && item.availability && now.availability !== item.availability) changes.push(`Stock: ${now.availability}`);
      if (changes.length) chrome.notifications.create(item.url, { type: "basic", iconUrl: chrome.runtime.getURL("icons/icon128.png"), title: item.name.slice(0, 80) || "Produit mis à jour", message: changes.join(" · ") });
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
chrome.permissions.onAdded.addListener(async () => {
  const { pendingCrawl } = await chrome.storage.local.get("pendingCrawl");
  if (pendingCrawl && await chrome.permissions.contains({ origins: [new URL(pendingCrawl.url).origin + "/*"] })) {
    await chrome.storage.local.remove("pendingCrawl");
    crawl(pendingCrawl);
  }
});
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (message === "crawl-running") { reply(isCrawling()); return; }
  if (message === "stop-crawl") { stopCrawl(); return; }
  if (message?.type === "crawl") { crawl(message); return; }
  if (message !== "check-prices") return;
  checkProducts().then(() => reply(true));
  return true;
});
