export const FREE = { rows: 50, products: 3, pages: 3 };

export async function isPro() {
  const { license } = await chrome.storage.local.get("license");
  return Boolean(license && license.expires > Date.now());
}

export async function callBackend(path, payload) {
  const { backendEndpoint } = await chrome.storage.local.get("backendEndpoint");
  if (!backendEndpoint) throw new Error("Set the backend endpoint in Settings.");
  const res = await fetch(backendEndpoint.replace(/\/+$/, "") + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Server error " + res.status);
  return data;
}
