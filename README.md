# WebIntel AI

WebIntel AI is a privacy-conscious Chrome extension (Manifest V3) that helps users inspect, summarize, and understand the currently open webpage.

## Current MVP (0.2 — branch work in progress)
- One-click page analysis after explicit user action.
- Local extraction of readable page text, title, canonical URL, language and word count.
- Heuristic overview, key points, content type and estimated reading time.
- Copyable summary and export of analysis as JSON or CSV.
- Local history of the five most recent analyzed pages, with a clear-history action.
- Settings page prepared for a future secure backend endpoint.
- No analytics or provider API secret embedded in the extension.

## Install locally
1. Open Chrome and visit `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. Open a regular website, click the WebIntel AI extension, then click **Analyser la page**.

## Project structure
- `manifest.json`: MV3 extension definition.
- `popup/`: extension interface, summary, exports and local history.
- `content/`: page extraction script.
- `background/`: service worker.
- `options/`: settings.

## Product roadmap aligned with the product flow document
1. **Extension MVP:** safe local extraction, summaries, copy/export, history.
2. **Backend foundation:** Node.js API, PostgreSQL, account registration/login and server-side session/token handling.
3. **Free/Pro entitlements:** quotas and plan status enforced by the backend (not trusted from the extension).
4. **Remote AI:** backend-mediated AI summaries/classification; explain before sending page content and never expose provider secrets in client code.
5. **SaaSPay/Mobile Money:** server-created payment requests, provider callback verification, idempotent transaction handling and Pro activation only after confirmed payment.
6. **User portal and product website:** account, subscription, usage/quota, payment history, help and privacy disclosure.
7. **Release readiness:** automated checks, permission minimization, production build/package, privacy review, Chrome Web Store listing and staged releases.

## Current limitations
This branch is still an extension-only MVP. User accounts, online PostgreSQL, remote AI, Free/Pro quota enforcement, SaaSPay checkout, and production hosting are **not implemented yet**. Do not present Pro as purchasable until the server and payment verification flow are completed.

## Privacy
Page contents are accessed only after the user presses Analyze. Analysis is currently local. The extension stores a small recent-analysis history in Chrome local storage on the user's device; it can be cleared from the popup. See [PRIVACY.md](PRIVACY.md).
