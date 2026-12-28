// Rows are arrays of cells; the first row is the header.
const safe = v => {
  const s = String(v ?? "");
  // Stop spreadsheets from running scraped text as a formula (phone numbers stay intact).
  return /^[=+\-@\t\r]/.test(s) && !/^[+\-]?[\d\s().\-]+$/.test(s) ? "'" + s : s;
};
export const toCsv = rows => rows.map(r => r.map(c => `"${safe(c).replace(/"/g, '""')}"`).join(",")).join("\r\n");
export const toTsv = rows => rows.map(r => r.map(c => safe(c).replace(/[\t\r\n]+/g, " ")).join("\t")).join("\n");

export function download(name, rows) {
  const url = URL.createObjectURL(new Blob(["\ufeff" + toCsv(rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url; a.download = name + ".csv"; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function sendToWebhook(url, name, rows) {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify({ name, rows: rows.map(r => r.map(safe)) }) });
  if (!res.ok) throw new Error("Webhook error " + res.status);
}

export function uniqueHeaders(header) {
  const seen = new Set();
  return header.map((h, i) => {
    const base = String(h || "").trim() || "Column " + (i + 1);
    let name = base, n = 2;
    while (seen.has(name)) name = `${base} ${n++}`;
    seen.add(name);
    return name;
  });
}

export async function sendToAirtable({ token, base, table }, rows) {
  const header = uniqueHeaders(rows[0]);
  const records = rows.slice(1).map(r => ({ fields: Object.fromEntries(header.map((h, i) => [h, String(r[i] ?? "")])) }));
  const url = `https://api.airtable.com/v0/${encodeURIComponent(base)}/${encodeURIComponent(table)}`;
  for (let i = 0; i < records.length; i += 10) { // Airtable accepts 10 records per request
    const res = await fetch(url, { method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" }, body: JSON.stringify({ records: records.slice(i, i + 10), typecast: true }) });
    if (!res.ok) throw new Error(`Airtable error ${res.status} after ${i} rows. Check that column names match your table.`);
    await new Promise(r => setTimeout(r, 220)); // stay under 5 requests/second
  }
}
