(() => {
  const clean = (value) => (value || "").replace(/\\s+/g, " ").trim();
  const title = clean(document.title);
  const description = clean(document.querySelector('meta[name="description"]')?.content);
  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
  const main = document.querySelector("main, article, [role='main']") || document.body;
  const text = clean(main?.innerText || document.body?.innerText || "").slice(0, 24000);
  return {
    title,
    description,
    url: canonical,
    host: location.hostname,
    language: document.documentElement.lang || "unknown",
    text,
    wordCount: text ? text.split(/\\s+/).length : 0
  };
})()
