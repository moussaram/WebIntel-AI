export function parseExtractionJSON(raw) {
  if (typeof raw !== "string" || !raw.trim()) throw new TypeError("AI output must be a non-empty string");
  const cleaned = raw.trim().replace(/^\s*```(?:json)?\s*/i, "").replace(/\s*```\s*$/, "");
  const parsed = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new TypeError("Extraction output must be a JSON object");
  return parsed;
}

export function stableSerialize(value) {
  if (Array.isArray(value)) return "[" + value.map(stableSerialize).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map(key => JSON.stringify(key) + ":" + stableSerialize(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}

export function deduplicateRecords(records) {
  if (!Array.isArray(records)) return [];
  const seen = new Set();
  return records.filter(record => {
    const key = stableSerialize(record);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Keeps page signals within a size budget instead of rejecting large pages.
export function trimSignals(signals, budget = 30000) {
  const out = structuredClone(signals ?? {});
  while (JSON.stringify(out).length > budget) {
    const [key, value] = Object.entries(out).sort((a, b) => JSON.stringify(b[1]).length - JSON.stringify(a[1]).length)[0];
    if (Array.isArray(value) && value.length > 1) out[key] = value.slice(0, Math.floor(value.length / 2));
    else delete out[key];
  }
  return out;
}
