# WebIntel AI

WebIntel AI est une extension Chrome Manifest V3 pour analyser et exploiter le contenu des pages Web, avec traitement local par défaut et contrôle explicite de l’utilisateur.

## MVP 0.3 — Phase 1 extension

- Analyse locale d’une page : titre, URL, langue, nombre de mots, temps de lecture, résumé heuristique et points clés.
- Copie du résumé et exports JSON/CSV.
- Historique local des cinq dernières pages, effaçable.
- Récupération du texte sélectionné dans la page et aperçu local.
- Extraction de tableaux HTML visibles (limites par table) et exports JSON/CSV.
- Extraction IA structurée via `POST /v1/page/extract` : contacts publics, organisations, produits, prix, liens, catégories et records; export CSV/JSON/XLSX depuis le portail et JSON/CSV dans l’extension.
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
- `options/` : configuration backend et compte.
- `backend/` : API Node.js, authentification, quotas, bibliothèque, IA et SasPay.
- `portal/` : dashboard React/Vite, collections, outils avancés et checkout Pro.
- `website/` : site public marketing, présentation, FAQ et tarifs dynamiques Free/Pro/Business.
- `icons/` : icône d’extension/notifications.

## Feuille de route

1. **Extension** — extraction locale, outils de sélection et tableaux, UI des fonctions distantes (cette phase).
2. **Backend** — API Node.js, PostgreSQL, authentification, IA, quotas Free/Pro côté serveur.
3. **Portail Web** — compte, historique complet, collections, workspace d’extraction et abonnement Free/Pro/Business.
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
- `POST /v1/page/extract` — quota-enforced AI extraction to structured JSON (entities, contacts, organizations, products, prices, links and records).
- `POST /v1/page/transform` — AI classification, cleanup/deduplication, and user-requested custom columns.
- `GET /v1/billing/plans` — public Free/Pro/Business quotas and XOF pricing.
- `GET /v1/account/usage` — account plan and current monthly quota usage.
- `GET /health` — health check including database connection.

### Database
Run `backend/sql/schema.sql` against PostgreSQL. Usage quota is reserved atomically in PostgreSQL. Free is configured to **10 monthly AI actions** by default (extraction, page chat, translation, comparison and study); Pro and Business quotas are environment-configurable. Entitlements are resolved from active server-side subscriptions, not trusted from client/JWT payload.

### Run
1. Use Node.js 20+ and PostgreSQL.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`, a long random `JWT_SECRET`, AI provider endpoint/key/model, and allowed CORS origins.
3. Run schema SQL against your database.
4. From `backend/`: `npm install`, then `npm start`.
5. Set backend URL in extension Options, register/login, then test Chat and Translation.

Never expose `AI_API_KEY` or `SASPAY_API_KEY` to the browser or extension. Pro access is activated only after the backend independently verifies the checkout status with SasPay.

GitHub Actions workflow checks JS syntax and runs quota unit tests on pushes/PRs. CI result is pending a workflow execution.


## Phase 3 — Web portal (implementation included; build pending CI)

A React/Vite portal in `portal/` provides account register/login, plan/quota cards, saved analysis library, collections, structured AI extraction from pasted page text, searchable/editable result rows, AI classify/clean/custom-column transformations, CSV/JSON/XLSX export, Google Sheets export after OAuth connection, and subscription status. Free, Pro and Business pricing is loaded from the backend. The protected backend library endpoints are user-scoped:
- `GET/POST /v1/library/analyses`, `DELETE /v1/library/analyses/:id`
- `GET/POST /v1/library/collections`, `POST /v1/library/collections/:id/items`, `DELETE /v1/library/collections/:id`

Run locally: `cd portal && npm install && npm run dev`. Set CORS to the local portal origin. This initial portal stores its JWT in browser localStorage; production hardening should move authentication to secure HttpOnly cookies or use a carefully reviewed token lifecycle.

### Email verification and password recovery
- Registration sends a verification email when SMTP is configured and `EMAIL_VERIFICATION_REQUIRED=true`. The verification token is random, stored as a SHA-256 hash, and expires in 24 hours.
- `POST /v1/auth/resend-verification` sends a new verification link without revealing whether an email address exists; `GET /v1/auth/verify-email?token=...` verifies the address.
- `POST /v1/auth/forgot-password` sends a one-hour reset link; `POST /v1/auth/reset-password` changes the password and increments the account token version to revoke existing JWT sessions.
- Configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, optional `SMTP_USER`/`SMTP_PASS`, `EMAIL_FROM`, `API_PUBLIC_URL`, and `PORTAL_URL`. In production, registration returns a service-unavailable error if verification is required but SMTP is not configured. For local development without SMTP, registration marks the email verified so the developer can test the product; password recovery requires SMTP.
- Passwords use bcrypt; auth tokens are hashed at rest; password reset tokens are single-use; JWT token-version checking invalidates previous sessions after reset.

### Google Sheets export
- Backend endpoints: `GET /v1/integrations/google/status`, `GET /v1/integrations/google/authorize-url`, `GET /v1/integrations/google/callback`, `POST /v1/integrations/google-sheets`, and `POST /v1/integrations/google/disconnect`.
- Enable Google Sheets API in a Google Cloud project, configure the OAuth consent screen, create a Web OAuth client, and add the exact `GOOGLE_OAUTH_REDIRECT_URL` as an authorized redirect URI (for example `https://api.example.com/v1/integrations/google/callback`).
- Configure `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URL`, and `GOOGLE_TOKEN_ENCRYPTION_KEY` in the API environment. Generate the 32-byte encryption key with `openssl rand -hex 32`; the refresh token is encrypted with AES-256-GCM in PostgreSQL.
- In the portal, click « Connecter Google Sheets », approve the Sheets scope, then « Exporter vers Sheets » on extraction records. WebIntel creates a spreadsheet and writes the records; the user opens the returned link. Use « Déconnecter Sheets » to delete the stored token.
- Google credentials are server-only. The integration has not been live-tested without your Google OAuth credentials.

### Site public
Le site marketing indépendant est situé dans `website/` : page d’accueil, fonctionnalités, flux de travail, tarifs chargés via `GET /v1/billing/plans`, FAQ et liens vers le portail. Il contient également des pages de confidentialité et de conditions d’utilisation en brouillon; les champs d’identité légale, coordonnées, conservation et politiques de remboursement doivent être complétés avant commercialisation.

Run locally: `cd website && npm install && npm run dev`. Copier `website/.env.example` vers `website/.env` et définir `VITE_API_URL` et `VITE_PORTAL_URL`. Le site public et le portail sont deux builds statiques séparés à déployer avec leurs URL respectives.

## Phase 4 — Advanced research tools (implemented; AI/live tests pending)

- Multi-page comparison endpoint `POST /v1/page/compare` accepts exactly two page source texts.
- Student material endpoint `POST /v1/page/study` generates flashcards and quiz content from supplied course text.
- Portal UI includes both tools and report print-to-PDF through the browser print dialog.
- Extension opt-in page watch uses Chrome alarms, fetches page HTML approximately hourly, computes local fingerprints and emits a browser notification on detected changes. It requires explicit per-site HTTPS permission and stores watches locally. It works while Chrome is running; it is not a cloud monitor. The monitor compares the fetched public HTML response without cookies (not a rendered JavaScript DOM), so dynamic or login-protected page changes may not be detected.

## Phase 5 — Commercial launch preparation (SasPay checkout implemented; sandbox validation pending)

- SasPay hosted checkout is wired into the backend: `POST /v1/billing/checkout` creates a checkout session on the configured provider sandbox/live endpoint and returns the hosted checkout URL to the portal.
- Pro and Business purchases currently grant 30 days and require manual renewal; automatic recurring subscriptions are not implemented. Prices are configured with `SASPAY_PRO_PRICE_XOF` and `SASPAY_BUSINESS_PRICE_XOF` (decimal strings).
- After return to the portal, the backend independently queries `GET /checkout-sessions/{id}/status/`; entitlement is activated only when SasPay returns `status=PAID` and `transaction_status=SUCCESS`. A redirect query alone never grants Pro.
- Per-user pending checkout reuse is serialized with a PostgreSQL row lock to reduce duplicate sessions.
- SasPay webhook route verifies HMAC SHA-256 over `timestamp + "." + raw body`, constant-time compares signature, and rejects timestamps older/newer than 300 seconds. Event deliveries are recorded idempotently. For `transaction.success`, the handler maps the checkout session from the SasPay paid-session listing, independently verifies the session status and transaction ID, then activates the plan idempotently.
- Official docs reviewed: [SasPay checkout session create](https://docs.saspay.me/api-reference/payments/checkout-create), [checkout session status](https://docs.saspay.me/api-reference/payments/checkout-status), and [webhook signature guide](https://docs.saspay.me/api-reference/webhooks).
- Payment code remains pre-production: SasPay merchant credentials, webhook secret, exact portal URL, selected Pro/Business prices, and sandbox transaction tests are not configured here.

### Launch gate checklist
1. Deploy backend, portal and public website with HTTPS; configure database, CORS, JWT secret, AI provider credentials, SasPay credentials/webhook secret, and Google OAuth client/encryption key.
2. Apply the complete `backend/sql/schema.sql` on PostgreSQL.
3. Confirm provider-specific payment adapter and test sandbox event signatures/idempotency/cancellation/refund.
4. Run GitHub Actions to green, backend API tests, extension functional tests in Chrome, portal and public-site builds, and Google OAuth/Sheets export tests.
5. Conduct security review (auth, rate limiting, OAuth scopes/token encryption, SSRF policy for future server-side URL fetches, data retention, privacy policy, account deletion).
6. Complete contact/support, terms, privacy notice and Chrome Web Store listing before public release.

## Outils de données de l'extension (0.5)
Tableaux et listes, sélection d'un élément, extraction multi-pages, suivi de prix, avis (résumé IA via `/v1/page/reviews`), contacts d'entreprises et audit SEO. Offre gratuite : 50 lignes par export, 3 produits, 3 pages (limites appliquées dans l'extension).

## À régler au déploiement
- `CORS_ORIGINS` doit contenir `chrome-extension://<ID de l'extension>` et l'URL du portail, sinon l'API répond 403.
- `TRUST_PROXY=1` derrière un proxy (Render, Nginx).
- Portail : définir `VITE_API_URL` au build.
- Google : activer le scope `drive.file` sur l'écran de consentement OAuth. Les comptes déjà connectés restent valides.
- Tests d'intégration : `TEST_DATABASE_URL=postgresql://... npm test` dans `backend/`.
