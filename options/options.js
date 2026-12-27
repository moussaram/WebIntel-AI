const endpoint = document.getElementById("endpoint");
const token = document.getElementById("token");
const status = document.getElementById("status");
chrome.storage.local.get({ backendEndpoint: "" }, (settings) => { endpoint.value = settings.backendEndpoint; });
chrome.storage.session.get({ sessionToken: "" }, (settings) => { token.value = settings.sessionToken; });
document.getElementById("save").addEventListener("click", async () => {
  const value = endpoint.value.trim().replace(/\/$/, "");
  const secret = token.value.trim();
  if (value) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") throw new Error("HTTPS required");
    } catch {
      status.textContent = "Saisissez une URL HTTPS valide (localhost autorisé en développement).";
      return;
    }
  }
  await chrome.storage.local.set({ backendEndpoint: value });
  await chrome.storage.session.set({ sessionToken: secret });
  status.textContent = "Configuration enregistrée dans le navigateur.";
});