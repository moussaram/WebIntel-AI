# WebIntel AI

WebIntel AI est une extension Chrome Manifest V3 pour analyser et exploiter le contenu des pages Web, avec traitement local par défaut et contrôle explicite de l’utilisateur.

## MVP 0.3 — Phase 1 extension

- Analyse locale d’une page : titre, URL, langue, nombre de mots, temps de lecture, résumé heuristique et points clés.
- Copie du résumé et exports JSON/CSV.
- Historique local des cinq dernières pages, effaçable.
- Récupération du texte sélectionné dans la page et aperçu local.
- Extraction de tableaux HTML visibles (limites par table) et exports JSON/CSV.
- Interface en français, panneaux d’outils et états de fonctionnement.
- Préparation de l’intégration Chat IA et traduction via backend HTTPS configurable.
- Permissions d’hôte HTTPS demandées pour le domaine du backend, plutôt que permission hôte générale permanente.

## Installation locale

1. Ouvrir `chrome://extensions`.
2. Activer le mode développeur.
3. Cliquer sur **Charger l’extension non empaquetée** et choisir le dossier du dépôt.
4. Ouvrir une page Web standard et lancer WebIntel AI.

## Chat IA et traduction — état

L’interface d’appel distant est préparée, avec contrat d’API prévu :
- `POST /v1/page/chat` — corps JSON `{ question, page: { title, url, content } }`; réponse attendue `{ answer }` (ou `{ message }`).
- `POST /v1/page/translate` — corps JSON `{ targetLanguage, title, url, content }`; réponse attendue `{ translation }` (ou `{ text }`).

Les routes sont maintenant présentes dans `backend/` et l’extension les appelle avec un JWT. Leur fonctionnement end-to-end reste à valider avec le backend déployé, la base PostgreSQL et les credentials du fournisseur IA. L’aperçu de sélection actuel n’est pas une explication générée par modèle.

## Structure

- `manifest.json` : manifeste MV3 et permissions.
- `popup/` : interface, analyse, extraction et exports.
- `content/` : extraction du texte de page.
- `background/` : service worker.
- `options/` : configuration backend et compte.\n- `backend/` : API Node.js, authentification, quotas, bibliothèque, IA et SasPay.\n- `portal/` : dashboard React/Vite, collections, outils avancés et checkout Pro.\n- `icons/` : icône d’extension/notifications.

## Feuille de route

1. **Extension** — extraction locale, outils de sélection et tableaux, UI des fonctions distantes (cette phase).
2. **Backend** — API Node.js, PostgreSQL, authentification, IA, quotas Free/Pro côté serveur.
3. **Portail Web** — compte, historique complet, collections et abonnement.
4. **Avancé** — comparateur multi-pages, rapports PDF, mode étudiant, surveillance.
5. **Commercialisation** — SaaSPay, activation Pro après confirmation de paiement, tests de sécurité et publication Chrome Web Store.

## Confidentialité

L’extension lit la page uniquement après une action utilisateur. Les fonctions locales ne transmettent pas le contenu. Chat IA et traduction transmettent le texte de la page à l’endpoint HTTPS configuré lorsqu’ils sont invoqués. Aucun secret fournisseur ne doit être stocké dans l’extension. Voir [PRIVACY.md](PRIVACY.md).

## Limites connues

Le code des comptes, backend IA, PostgreSQL schema, quotas, portail et SasPay checkout existe, mais rien n’est déployé en production. Il reste à configurer les secrets et le prix Pro, appliquer le SQL, effectuer les tests sandbox, obtenir CI verte, tester Chrome réellement et faire une revue sécurité.

## Phase 2 — Backend API (implemented; deployment and live tests pending)

Backend Node.js/Express is located in `backend/`.

### API
- `POST /v1/auth/register` — create Free account, password hash bcrypt, JWT.
- `POST /v1/auth/login` — authenticate and issue JWT.
- `POST /v1/page/chat` — authenticated page Q&A through an OpenAI-compatible AI provider.
- `POST /v1/page/translate` — authenticated translation into French, English, Spanish, Portuguese or German.
- `GET /v1/account/usage` — account plan and current monthly quota usage.
- `GET /health` — health check including database connection.

### Database
Run `backend/sql/schema.sql` against PostgreSQL. Usage quota is reserved atomically in PostgreSQL. The plan is read from the user record, not trusted from the client/JWT payload.

### Run
1. Use Node.js 20+ and PostgreSQL.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, a long random `JWT_SECRET`, AI provider endpoint/key/model, and allowed CORS origins.
3. Run schema SQL against your database.
4. From `backend/`: `npm install`, then `npm start`.
5. Set backend URL in extension Options, register/login, then test Chat and Translation.

Never expose `AI_API_KEY` or `SASPAY_API_KEY` to the browser or extension. Pro access is activated only after the backend independently verifies the checkout status with SasPay.

GitHub Actions workflow checks JS syntax and runs quota unit tests on pushes/PRs. CI result is pending a workflow execution.


## Phase 3 — Web portal (implementation included; build pending CI)

A React/Vite portal in `portal/` provides account register/login, plan and quota cards, saved analysis library, collection creation, adding analyses to collections, deleting records, and subscription status. The protected backend library endpoints are user-scoped:
- `GET/POST /v1/library/analyses`, `DELETE /v1/library/analyses/:id`
- `GET/POST /v1/library/collections`, `POST /v1/library/collections/:id/items`, `DELETE /v1/library/collections/:id`

Run locally: `cd portal && npm install && npm run dev`. Set CORS to the local portal origin. This initial portal stores its JWT in browser localStorage; production hardening should move authentication to secure HttpOnly cookies or use a carefully reviewed token lifecycle.

## Phase 4 — Advanced research tools (implemented; AI/live tests pending)

- Multi-page comparison endpoint `POST /v1/page/compare` accepts exactly two page source texts.
- Student material endpoint `POST /v1/page/study` generates flashcards and quiz content from supplied course text.
- Portal UI includes both tools and report print-to-PDF through the browser print dialog.
- Extension opt-in page watch uses Chrome alarms, fetches page HTML approximately hourly, computes local fingerprints and emits a browser notification on detected changes. It requires explicit per-site HTTPS permission and stores watches locally. It works while Chrome is running; it is not a cloud monitor. The monitor compares the fetched public HTML response without cookies (not a rendered JavaScript DOM), so dynamic or login-protected page changes may not be detected.

## Phase 5 — Commercial launch preparation (SasPay checkout implemented; sandbox validation pending)

- SasPay hosted checkout is wired into the backend: `POST /v1/billing/checkout` creates a checkout session on the configured provider sandbox/live endpoint and returns the hosted checkout URL to the portal.
- The Pro purchase currently grants 30 days and requires manual renewal; automatic recurring subscriptions are not implemented. Price is configured with `SASPAY_PRO_PRICE_XOF` (decimal string).
- After return to the portal, the backend independently queries `GET /checkout-sessions/{id}/status/`; entitlement is activated only when SasPay returns `status=PAID` and `transaction_status=SUCCESS`. A redirect query alone never grants Pro.
- Per-user pending checkout reuse is serialized with a PostgreSQL row lock to reduce duplicate sessions.
- SasPay webhook route verifies HMAC SHA-256 over `timestamp + "." + raw body`, constant-time compares signature, and rejects timestamps older/newer than 300 seconds. Event deliveries are recorded idempotently. It does not grant Pro directly from a webhook event payload; the backend confirms session status with SasPay.
- Official docs reviewed: [SasPay checkout session create](https://docs.saspay.me/api-reference/payments/checkout-create), [checkout session status](https://docs.saspay.me/api-reference/payments/checkout-status), and [webhook signature guide](https://docs.saspay.me/api-reference/webhooks).
- Payment code remains pre-production: SasPay merchant credentials, webhook secret, exact portal URL, selected Pro price, and sandbox transaction tests are not configured here.

### Launch gate checklist
1. Deploy backend and portal with HTTPS, configure database, CORS, JWT secret, provider AI secret/model and billing webhook secret.
2. Apply the complete `backend/sql/schema.sql` on PostgreSQL.
3. Confirm provider-specific payment adapter and test sandbox event signatures/idempotency/cancellation/refund.
4. Run GitHub Actions to green, backend API tests, extension functional tests in Chrome, and portal build.
5. Conduct security review (auth, rate limiting, SSRF policy for future server-side URL fetches, data retention, privacy policy, account deletion).
6. Complete contact/support, terms, privacy notice and Chrome Web Store listing before public release.
