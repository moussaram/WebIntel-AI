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

Ces routes backend ne sont pas encore livrées dans cette phase. Chat IA et traduction ne doivent donc pas être présentés comme entièrement opérationnels avant la Phase 2 et des tests de bout en bout. L’aperçu de sélection actuel n’est pas une explication générée par modèle.

## Structure

- `manifest.json` : manifeste MV3 et permissions.
- `popup/` : interface, analyse, extraction et exports.
- `content/` : extraction du texte de page.
- `background/` : service worker.
- `options/` : configuration backend.

## Feuille de route

1. **Extension** — extraction locale, outils de sélection et tableaux, UI des fonctions distantes (cette phase).
2. **Backend** — API Node.js, PostgreSQL, authentification, IA, quotas Free/Pro côté serveur.
3. **Portail Web** — compte, historique complet, collections et abonnement.
4. **Avancé** — comparateur multi-pages, rapports PDF, mode étudiant, surveillance.
5. **Commercialisation** — SaaSPay, activation Pro après confirmation de paiement, tests de sécurité et publication Chrome Web Store.

## Confidentialité

L’extension lit la page uniquement après une action utilisateur. Les fonctions locales ne transmettent pas le contenu. Chat IA et traduction transmettent le texte de la page à l’endpoint HTTPS configuré lorsqu’ils sont invoqués. Aucun secret fournisseur ne doit être stocké dans l’extension. Voir [PRIVACY.md](PRIVACY.md).

## Limites connues

Pas de compte utilisateur, backend IA déployé, PostgreSQL, quota Free/Pro, paiement SaaSPay ni portail de production à ce stade.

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

Never expose `AI_API_KEY` to the browser or extension. Pro role must only be activated after server-side verification of a payment webhook; the payment provider webhook is not implemented yet.

GitHub Actions workflow checks JS syntax and runs quota unit tests on pushes/PRs. CI result is pending a workflow execution.
