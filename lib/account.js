// Plan and API calls, using the WebIntel account configured in Settings.
export const FREE = { rows: 50, products: 3, pages: 3 };

export async function api(path, body) {
  const { backendEndpoint = "", authToken = "" } = await chrome.storage.local.get(["backendEndpoint", "authToken"]);
  if (!backendEndpoint || !authToken) throw new Error("Connectez votre compte WebIntel dans les Paramètres.");
  const res = await fetch(backendEndpoint.replace(/\/+$/, "") + path, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + authToken },
    body: body && JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 429 && data.error === "monthly_quota_exceeded") throw new Error(`Quota mensuel atteint (${data.limit}).`);
  if (res.status === 409) throw new Error("Connectez Google Sheets depuis le portail WebIntel.");
  if (!res.ok) throw new Error(data.error || "Erreur serveur " + res.status);
  return data;
}

// The plan always comes from the server; without an account it is the free plan.
export async function isPaid() {
  try { return ["pro", "business"].includes((await api("/v1/account/usage")).plan); }
  catch { return false; }
}
