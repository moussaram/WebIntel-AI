const endpoint = document.getElementById("endpoint");
const status = document.getElementById("status");
chrome.storage.local.get({ backendEndpoint: "" }, (settings) => { endpoint.value = settings.backendEndpoint; });
document.getElementById("save").addEventListener("click", () => {
  const value = endpoint.value.trim();
  if (value && !/^https:\\/\\//i.test(value)) { status.textContent = "Please enter a valid HTTPS endpoint."; return; }
  chrome.storage.local.set({ backendEndpoint: value }, () => { status.textContent = "Settings saved on this device."; });
});
