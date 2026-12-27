(() => {
  const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
  const title = clean(document.title);
  const description = clean(document.querySelector('meta[name="description"]')?.content);
  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
  const main = document.querySelector("main, article, [role='main']") || document.body;
  const text = clean(main?.innerText || document.body?.innerText || "").slice(0, 24000);
  const emails = [...new Set((text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map(v=>v.toLowerCase()))].slice(0,100);
  const phones = [...new Set((text.match(/(?:\+?\d[\d .()/-]{7,}\d)/g) || []).map(clean).filter(v=>v.length>=8&&v.length<=24))].slice(0,100);
  const links = [...(main?.querySelectorAll("a[href]") || [])].filter(a=>clean(a.innerText)).map(a=>({label:clean(a.innerText).slice(0,300),url:a.href})).filter(a=>/^https?:\/\//i.test(a.url)).slice(0,150);
  const lists = [...(main?.querySelectorAll("ul,ol") || [])].map(list=>[...list.querySelectorAll(":scope > li")].map(li=>clean(li.innerText)).filter(Boolean).slice(0,100)).filter(items=>items.length).slice(0,40);
  const tables = [...(main?.querySelectorAll("table") || [])].map(table=>[...table.querySelectorAll("tr")].map(row=>[...row.querySelectorAll("th,td")].map(cell=>clean(cell.innerText)).filter(Boolean)).filter(row=>row.length).slice(0,100)).filter(rows=>rows.length).slice(0,30);
  const prices = [...new Set((text.match(/(?:\d[\d .]*\d|\d)\s?(?:FCFA|XOF|EUR|USD|€|\$)/gi) || []).map(clean))].slice(0,100);
  const structuredData = [];
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try { const parsed=JSON.parse(script.textContent||""); structuredData.push(parsed); } catch {}
    if(structuredData.length>=30)break;
  }
  return {title,description,url:canonical,host:location.hostname,language:document.documentElement.lang||"unknown",text,wordCount:text?text.split(/\s+/).length:0,structured:{emails,phones,links,lists,tables,prices,jsonLd:structuredData}};
})()