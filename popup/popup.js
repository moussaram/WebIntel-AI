const $ = (id) => document.getElementById(id);
let latestBrief = "";
function summarize(text, title, description) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const meaningful = sentences.map(s => s.trim()).filter(s => s.length > 35);
  const points = [];
  for (const sentence of meaningful) {
    const normalized = sentence.replace(/\s+/g, " ");
    if (!points.some(p => p.toLowerCase() === normalized.toLowerCase())) points.push(normalized);
    if (points.length >= 5) break;
  }
  const excerpt = description || meaningful.slice(0, 2).join(" ") || text.slice(0, 420);
  return { overview: excerpt.slice(0, 700), points: points.slice(0, 5) };
}
$("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
$("analyze").addEventListener("click", async () => {
  const button = $("analyze"); button.disabled = true; $("status").textContent = "Lecture de la page…";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || /^(chrome|chrome-extension|edge|about):/.test(tab.url)) throw new Error("Cette page du navigateur ne peut pas être analysée. Ouvrez un site classique.");
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content/extract.js"] });
    if (!result?.text || result.text.length < 40) throw new Error("Pas assez de texte lisible sur cette page.");
    const config = await chrome.storage.local.get({ backendEndpoint: "" });
    const session = await chrome.storage.session.get({ sessionToken: "" });
    let brief, usage;
    if (config.backendEndpoint && session.sessionToken) {
      $("status").textContent = "Analyse IA côté serveur…";
      const endpoint = config.backendEndpoint.replace(/\/$/, "");
      const response = await fetch(endpoint + "/analyses", { method:"POST", headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.sessionToken}, body:JSON.stringify({url:result.url||tab.url,title:result.title||"",text:result.text}), signal:AbortSignal.timeout(30000) });
      const data = await response.json().catch(()=>({}));
      if (!response.ok) { if (data.code==="QUOTA_EXCEEDED") throw new Error("Quota mensuel atteint ("+data.used+"/"+data.limit+"). Passez à Pro pour continuer."); throw new Error(data.error||"L’API WebIntel a refusé l’analyse."); }
      brief = data.analysis.result; usage = data.usage;
      $("status").textContent = "Analyse terminée · "+usage.remaining+" analyse(s) restante(s) ce mois.";
    } else {
      brief = summarize(result.text, result.title, result.description);
      $("status").textContent = "Analyse locale terminée · connectez votre compte dans Paramètres pour utiliser le quota serveur.";
    }
    const minutes = Math.max(1, Math.ceil(result.wordCount / 220));
    const type = /\b(article|blog|news|story)\b/i.test(result.title + " " + result.text.slice(0, 500)) ? "Article" : "Web page";
    $("page-title").textContent = result.title || result.host; $("type").textContent = type;
    $("words").textContent = result.wordCount.toLocaleString(); $("reading").textContent = minutes + " min";
    $("language").textContent = result.language === "unknown" ? "Unknown" : result.language.toUpperCase();
    $("overview").textContent = brief.overview || brief.summary || "Aucun aperçu fourni.";
    const points = brief.keyPoints || brief.points || [];
    $("points").replaceChildren(...points.map(point => { const li=document.createElement("li");li.textContent=typeof point==="string"?point:JSON.stringify(point);return li;}));
    if (!points.length) { const li=document.createElement("li");li.textContent="Aucun point distinct détecté."; $("points").append(li); }
    latestBrief = [result.title,"Overview: "+$("overview").textContent,"Key points:",...points.map(p=>"• "+(typeof p==="string"?p:JSON.stringify(p)))].join("\n");
    $("results").classList.remove("hidden");
  } catch (error) { $("status").textContent = error?.message || "Impossible d’analyser cette page."; }
  finally { button.disabled = false; }
});
$("copy").addEventListener("click", async () => { if (!latestBrief) return; try { await navigator.clipboard.writeText(latestBrief); $("status").textContent = "Résumé copié."; } catch { $("status").textContent = "Accès au presse-papiers indisponible."; } });