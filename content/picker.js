// Point-and-click extraction. Injected on demand; the result is saved for the popup.
(() => {
  if (globalThis.__webintelPicking) return;
  globalThis.__webintelPicking = true;
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = '<div id="box" style="position:fixed;pointer-events:none;border:2px solid #7765ff;background:#7765ff33;z-index:2147483647;display:none"></div><div id="bar" style="position:fixed;top:8px;left:50%;transform:translateX(-50%);background:#111a2e;color:#fff;padding:8px 14px;border-radius:10px;font:13px sans-serif;z-index:2147483647;pointer-events:none"></div>';
  document.documentElement.append(host);
  const box = root.getElementById("box"), bar = root.getElementById("bar");
  bar.textContent = "WebIntel : cliquez sur un élément pour extraire tous les similaires · Échap pour annuler";
  const stable = name => !/\d{3,}|^(active|hover|selected|focus|first|last|odd|even)$/i.test(name);
  const sig = el => el.localName + [...el.classList].filter(stable).slice(0, 2).map(c => "." + CSS.escape(c)).join("");

  function selectorFor(el) {
    const chain = [];
    for (let n = el; n && n !== document.body && chain.length < 4; n = n.parentElement) chain.unshift(sig(n));
    // Most specific first; loosen until the item has siblings.
    while (chain.length > 1 && document.querySelectorAll(chain.join(" > ")).length < 2) chain.shift();
    return chain.join(" > ") || el.localName;
  }

  const move = e => {
    const r = e.target.getBoundingClientRect();
    Object.assign(box.style, { display: "block", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px" });
  };
  const stop = () => {
    removeEventListener("mousemove", move, true);
    removeEventListener("click", pick, true);
    removeEventListener("keydown", key, true);
    globalThis.__webintelPicking = false;
    host.remove();
  };
  const key = e => { if (e.key === "Escape") stop(); };
  async function pick(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    const selector = selectorFor(e.target);
    await globalThis.__webintel.savePick(selector);
    const { picked } = await chrome.storage.local.get("picked");
    stop();
    document.documentElement.append(host);
    box.style.display = "none";
    bar.textContent = `${picked.rows.length - 1} éléments capturés. Rouvrez WebIntel pour exporter.`;
    setTimeout(() => host.remove(), 4000);
  }
  addEventListener("mousemove", move, true);
  addEventListener("click", pick, true);
  addEventListener("keydown", key, true);
})();
