const $ = (id) => document.getElementById(id);
let latestBrief = "";

function summarize(text, title, description) {
  const sentences = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [];
  const meaningful = sentences.map(s => s.trim()).filter(s => s.length > 35);
  const points = [];
  for (const sentence of meaningful) {
    const normalized = sentence.replace(/\\s+/g, " ");
    if (!points.some(p => p.toLowerCase() === normalized.toLowerCase())) points.push(normalized);
    if (points.length >= 5) break;
  }
  const excerpt = description || meaningful.slice(0, 2).join(" ") || text.slice(0, 420);
  return { overview: excerpt.slice(0, 700), points: points.slice(0, 5) };
}

$("settings").addEventListener("click", () => chrome.runtime.openOptionsPage());
$("analyze").addEventListener("click", async () => {
  const button = $("analyze");
  button.disabled = true;
  $("status").textContent = "Reading this page locally…";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !tab.url || /^(chrome|chrome-extension|edge|about):/.test(tab.url)) {
      throw new Error("This browser page cannot be analyzed. Open a regular website.");
    }
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["content/extract.js"]
    });
    if (!result?.text || result.text.length < 40) throw new Error("Not enough readable text on this page.");
    const brief = summarize(result.text, result.title, result.description);
    const minutes = Math.max(1, Math.ceil(result.wordCount / 220));
    const type = /\\b(article|blog|news|story)\\b/i.test(result.title + " " + result.text.slice(0, 500)) ? "Article" : "Web page";
    $("page-title").textContent = result.title || result.host;
    $("type").textContent = type;
    $("words").textContent = result.wordCount.toLocaleString();
    $("reading").textContent = minutes + " min";
    $("language").textContent = result.language === "unknown" ? "Unknown" : result.language.toUpperCase();
    $("overview").textContent = brief.overview;
    $("points").replaceChildren(...brief.points.map(point => {
      const li = document.createElement("li"); li.textContent = point; return li;
    }));
    if (!brief.points.length) {
      const li = document.createElement("li"); li.textContent = "No distinct key points could be extracted."; $("points").append(li);
    }
    latestBrief = [result.title, "Overview: " + brief.overview, "Key points:", ...brief.points.map(p => "• " + p)].join("\\n");
    $("results").classList.remove("hidden");
    $("status").textContent = "Analysis complete · processed on this device";
  } catch (error) {
    $("status").textContent = error?.message || "Could not analyze this page.";
  } finally { button.disabled = false; }
});
$("copy").addEventListener("click", async () => {
  if (!latestBrief) return;
  try { await navigator.clipboard.writeText(latestBrief); $("status").textContent = "Brief copied to clipboard."; }
  catch { $("status").textContent = "Clipboard access unavailable."; }
});
