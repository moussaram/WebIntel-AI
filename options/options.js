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
