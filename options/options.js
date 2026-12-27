const endpoint = document.getElementById("endpoint");
const status = document.getElementById("status");
chrome.storage.local.get({ backendEndpoint: "" }, (settings) => { endpoint.value = settings.backendEndpoint; });
document.getElementById("save").addEventListener("click", () => {
  const value = endpoint.value.trim();
  if (value) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "https:") throw new Error("HTTPS required");
    } catch {
      status.textContent = "Please enter a valid HTTPS endpoint.";
      return;
    }
  }
  chrome.storage.local.set({ backendEndpoint: value }, () => { status.textContent = "Settings saved on this device."; });
});

const field = id => document.getElementById(id);
chrome.storage.local.get({ sheetWebhook: "", airtable: {} }, ({ sheetWebhook, airtable }) => {
  field("sheet").value = sheetWebhook;
  field("at-token").value = airtable.token || "";
  field("at-base").value = airtable.base || "";
  field("at-table").value = airtable.table || "";
});
field("save-exports").addEventListener("click", () => {
  const sheetWebhook = field("sheet").value.trim();
  if (sheetWebhook && !/^https:\/\//i.test(sheetWebhook)) { field("export-status").textContent = "The webhook must use HTTPS."; return; }
  const airtable = { token: field("at-token").value.trim(), base: field("at-base").value.trim(), table: field("at-table").value.trim() };
  chrome.storage.local.set({ sheetWebhook, airtable }, () => { field("export-status").textContent = "Saved on this device."; });
});
