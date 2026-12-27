import { callBackend } from "../lib/license.js";

const $ = id => document.getElementById(id);
const say = message => { $("license-status").textContent = message; };
const active = expires => `Pro active until ${new Date(expires).toLocaleDateString()}.`;

chrome.storage.local.get("license", ({ license }) => {
  if (!license) return say("Free plan.");
  $("license-key").value = license.key;
  say(license.expires > Date.now() ? active(license.expires) : "License expired.");
});

$("activate").addEventListener("click", async () => {
  try {
    const key = $("license-key").value.trim();
    const { backendEndpoint } = await chrome.storage.local.get("backendEndpoint");
    if (!key || !backendEndpoint) throw new Error("Save the backend endpoint and enter a key first.");
    if (!(await chrome.permissions.request({ origins: [new URL(backendEndpoint).origin + "/*"] }))) throw new Error("Permission refused.");
    const { expires } = await callBackend("/license", { key });
    await chrome.storage.local.set({ license: { key, expires } });
    say(active(expires));
  } catch (error) { say(error.message); }
});
