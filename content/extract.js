(() => {
  const clean = (value) => (value || "").replace(/\s+/g, " ").trim();
  const title = clean(document.title);
  const description = clean(document.querySelector('meta[name="description"]')?.content);
  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
  const main = document.querySelector("main, article, [role='main']") || document.body;
  const text = clean(main?.innerText || document.body?.innerText || "").slice(0, 24000);
  const emails = [...new Set((text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).map(v=>v.toLowerCase()))].slice(0,100);
  const phones = [...new Set((text.match(/(?:\+?\d[\d .()/-]{7,}\d)/g) || []).map(clean).filter(v=>v.length>=8&&v.length<=24))].slice(0,100);
  const links = [...(main?.querySelectorAll("a[href]") || [])].filter(a=>clean(a.innerText)).map(a=>({label:clean(a.innerText).slice(0,250),url:a.href})).filter(a=>/^https?:\/\//i.test(a.url)).slice(0,100);
  const lists = [...(main?.querySelectorAll("ul,ol") || [])].map(list=>[...list.querySelectorAll(":scope > li")].map(li=>clean(li.innerText)).filter(Boolean).slice(0,80)).filter(items=>items.length).slice(0,20);
  const prices = [...new Set((text.match(/(?:\d[\d .]*\d|\d)\s?(?:FCFA|XOF|EUR|USD|€|\$)/gi) || []).map(clean))].slice(0,80);
  const jsonLd = [];
  for(const script of document.querySelectorAll('script[type="application/ld+json"]')){try{jsonLd.push(JSON.parse(script.textContent||""))}catch{}if(jsonLd.length>=20)break;}
  return {title,description,url:canonical,host:location.hostname,language:document.documentElement.lang||"unknown",text,wordCount:text?text.split(/\s+/).length:0,signals:{emails,phones,links,lists,prices,jsonLd}};
})()