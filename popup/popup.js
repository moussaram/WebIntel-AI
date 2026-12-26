const $ = (id) => document.getElementById(id);
let latest = null;
const HISTORY_KEY = "webintelHistory";
function summarize(text, description) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const meaningful = sentences.map(s => s.trim()).filter(s => s.length > 35);
  const points = [];
  for (const sentence of meaningful) { const normalized = sentence.replace(/\s+/g, " "); if (!points.some(p => p.toLowerCase() === normalized.toLowerCase())) points.push(normalized); if (points.length >= 5) break; }
  return { overview: (description || meaningful.slice(0, 2).join(" ") || text.slice(0, 420)).slice(0, 700), points };
}
function download(filename, content, type) {
  const blob = new Blob([content], {type}); const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = filename; a.click(); URL.revokeObjectURL(url);
}
function safeFilename(name) { return (name || "webintel-analysis").normalize("NFKD").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "webintel-analysis"; }
function csvCell(value) { return '"' + String(value ?? "").replace(/"/g, '""') + '"'; }
function renderHistory(items) {
  const list = $("history-list"); list.replaceChildren();
  items.slice(0,5).forEach(item => { const li=document.createElement("li"); const label=document.createElement("span"); label.textContent=item.title; const date=document.createElement("small"); date.textContent=new Date(item.at).toLocaleString(); li.append(label,date); list.append(li); });
  if (!items.length) { const li=document.createElement("li"); li.textContent="Aucune analyse enregistrée."; list.append(li); }
}
async function loadHistory() { const data=await chrome.storage.local.get({[HISTORY_KEY]:[]}); renderHistory(data[HISTORY_KEY]); }
$("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
$("analyze").addEventListener("click", async () => {
 const button=$("analyze"); button.disabled=true; $("status").textContent="Lecture locale de la page…";
 try {
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true});
  if (!tab?.id || !tab.url || /^(chrome|chrome-extension|edge|about|file):/.test(tab.url)) throw new Error("Cette page du navigateur ne peut pas être analysée. Ouvrez un site web classique.");
  const [{result}]=await chrome.scripting.executeScript({target:{tabId:tab.id},files:["content/extract.js"]});
  if (!result?.text || result.text.length<40) throw new Error("Pas assez de texte lisible sur cette page.");
  const brief=summarize(result.text,result.description); const minutes=Math.max(1,Math.ceil(result.wordCount/220));
  const type=/\b(article|blog|news|story)\b/i.test(result.title+" "+result.text.slice(0,500))?"Article":"Page web";
  latest={title:result.title||result.host,url:result.url,host:result.host,language:result.language,wordCount:result.wordCount,readingMinutes:minutes,type,overview:brief.overview,points:brief.points,extractedText:result.text,analyzedAt:new Date().toISOString()};
  $("page-title").textContent=latest.title; $("page-url").textContent=latest.url; $("type").textContent=type; $("words").textContent=result.wordCount.toLocaleString(); $("reading").textContent=minutes+" min"; $("language").textContent=result.language==="unknown"?"Inconnue":result.language.toUpperCase(); $("overview").textContent=brief.overview;
  $("points").replaceChildren(...brief.points.map(point=>{const li=document.createElement("li");li.textContent=point;return li;}));
  if(!brief.points.length){const li=document.createElement("li");li.textContent="Aucun point clé distinct n'a été extrait."; $("points").append(li);}
  const data=await chrome.storage.local.get({[HISTORY_KEY]:[]}); const history=[{title:latest.title,url:latest.url,at:latest.analyzedAt,wordCount:latest.wordCount},...data[HISTORY_KEY].filter(x=>x.url!==latest.url)].slice(0,5);
  await chrome.storage.local.set({[HISTORY_KEY]:history}); renderHistory(history);
  $("results").classList.remove("hidden"); $("status").textContent="Analyse terminée · traitement sur cet appareil";
 } catch(error){$("status").textContent=error?.message||"Impossible d'analyser cette page.";} finally{button.disabled=false;}
});
$("copy").addEventListener("click",async()=>{if(!latest)return;const text=[latest.title,"URL : "+latest.url,"Résumé : "+latest.overview,"Points clés:",...latest.points.map(p=>"• "+p)].join("\n");try{await navigator.clipboard.writeText(text);$("status").textContent="Résumé copié.";}catch{$("status").textContent="Accès au presse-papiers indisponible.";}});
$("export-json").addEventListener("click",()=>{if(latest)download(safeFilename(latest.title)+".json",JSON.stringify(latest,null,2),"application/json");});
$("export-csv").addEventListener("click",()=>{if(!latest)return;const rows=[["Titre","URL","Résumé","Point clé"],...latest.points.map(p=>[latest.title,latest.url,latest.overview,p])];download(safeFilename(latest.title)+".csv","\uFEFF"+rows.map(row=>row.map(csvCell).join(";")).join("\r\n"),"text/csv;charset=utf-8");});
$("clear-history").addEventListener("click",async()=>{await chrome.storage.local.set({[HISTORY_KEY]:[]});renderHistory([]);$("history-status").textContent="Historique supprimé de cet appareil.";});
loadHistory();