# WebIntel AI

WebIntel AI is a privacy-conscious Chrome extension (Manifest V3) that helps users inspect, summarize, and understand the currently open webpage.

## Current MVP
- Modern popup UI with one-click page analysis.
- Reads page text only after the user clicks Analyze (via `activeTab`).
- Local heuristic analysis: page overview, key points, reading estimate, and content type.
- Options page for configuring a future AI endpoint.
- No analytics, no automatic page collection, and no API key embedded in the extension.

## Data tools (0.2)
- Tables, lists and repeated cards: CSV, copy, Google Sheets (see `google-apps-script.gs`), Airtable.
- Price and stock tracking with notifications (every 6 hours; needs JSON-LD or price meta tags).
- Reviews from the current page or a link, with a local summary.
- Business leads (name, website, phone) from directories that allow extraction.
- SEO audit: title, meta, headings, links, images.

French and English interface. Server setup for licenses and AI: `server/README.md`. Store texts: `store/`. Landing page: `docs/`.

## Install locally
1. Open Chrome and visit `chrome://extensions`.
2. Enable **Developer mode**.
3. Click **Load unpacked** and select this repository folder.
4. Open a webpage, click the WebIntel AI extension, then click **Analyze page**.

## Project structure
- `manifest.json`: MV3 extension definition.
- `popup/`: popup interface.
- `content/`: page extraction script.
- `background/`: service worker.
- `options/`: settings.

## Roadmap
1. MVP popup and safe page extraction.
2. AI provider integration via a secure backend (never ship provider secrets in the extension).
3. Usage limits and user accounts.
4. SaaSPay billing integration, subject to backend and provider configuration.
5. Chrome Web Store readiness: privacy disclosures, tests, and accessibility review.

## Privacy
The extension does not send page contents to a remote service in this MVP. Page text is read locally after explicit user action. See [PRIVACY.md](PRIVACY.md).
