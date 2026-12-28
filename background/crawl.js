// Multi-page scraping in a background tab. Progress is saved in storage.
let stopRequested = false;
let running = false;
export const isCrawling = () => running;
export const stopCrawl = () => { stopRequested = true; };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function loaded(tabId) {
  await sleep(500);
  for (let i = 0; i < 40 && (await chrome.tabs.get(tabId)).status !== "complete"; i++) await sleep(500);
  await sleep(1500); // politeness delay, and time for scripts to render
}

async function inPage(tabId, func, args = []) {
  await chrome.scripting.executeScript({ target: { tabId }, files: ["content/scrape.js"] });
  const [{ result }] = await chrome.scripting.executeScript({ target: { tabId }, func, args });
  return result;
}

export async function crawl({ url, source, maxPages }) {
  if (running) return;
  running = true;
  stopRequested = false;
  const origin = new URL(url).origin;
  let header = null, pages = 0, note = "";
  const seen = new Set(), rows = [];
  const save = done => chrome.storage.local.set({ crawl: { url, done, pages, note, at: Date.now(), rows: header ? [header, ...rows] : [] } });
  await save(false);
  let tab;
  try {
    tab = await chrome.tabs.create({ url, active: false });
    await loaded(tab.id);
    while (pages < maxPages && !stopRequested) {
      if (new URL((await chrome.tabs.get(tab.id)).url).origin !== origin) { note = "Arrêt : la page suivante est sur un autre site."; break; }
      const data = await inPage(tab.id, src => globalThis.__webintel.extract(src), [source]);
      header ||= data[0];
      let added = 0;
      for (const row of data.slice(1)) {
        const key = JSON.stringify(row);
        if (!seen.has(key)) { seen.add(key); rows.push(row); added++; }
      }
      pages++;
      await save(false);
      if (!added) { note = "Arrêt : aucune nouvelle ligne."; break; }
      if (pages >= maxPages || stopRequested) break;
      const next = await inPage(tab.id, () => globalThis.__webintel.goNext());
      if (!next) { note = "Dernière page atteinte."; break; }
      await loaded(tab.id);
    }
  } catch (error) {
    note = "Arrêt : " + error.message;
  } finally {
    if (tab) await chrome.tabs.remove(tab.id).catch(() => {});
    await save(true);
    running = false;
  }
}
