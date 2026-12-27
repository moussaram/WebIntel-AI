# WebIntel AI

**Transformez le Web en données exploitables.** WebIntel AI est un produit composé d’une extension Chrome, d’un backend SaaS et d’un site web/dashboard. Il traite uniquement les pages accessibles à l’utilisateur et à la demande explicite.

## Architecture
- `content/`, `popup/`, `options/`, `background/` : extension Chrome Manifest V3.
- `apps/api/` : API Express, PostgreSQL, authentification, analyses, historique, quotas et SasPay checkout.
- `apps/web/` : site public et dashboard responsive Vite.
- `IMPLEMENTATION_PLAN.md` : feuille de route et critères d’acceptation.

## Fonctionnalités présentes dans cette branche de développement
- Site public et plans Free/Pro/Business.
- Inscription/connexion, hash bcrypt, JWT 7 jours.
- Dashboard quota, analyses et historique.
- Extension : extraction manuelle de texte, emails, téléphones, liens, listes, tableaux, prix et JSON-LD.
- Fournisseur IA configurable via API compatible OpenAI Chat Completions; fallback heuristique si aucune clé IA.
- Quota Free par défaut 10/mois; réservation transactionnelle pour empêcher le dépassement concurrent.
- Export CSV, JSON, XLSX; édition JSON et déduplication de champs.
- SasPay checkout hébergé, vérification session côté serveur, activation abonnement après statut vérifié.
- Webhook SasPay HMAC SHA-256, contrôle timestamp 300 secondes, comparaison signature en temps constant et traitement idempotent.
- Secrets des fournisseurs côté serveur uniquement.

**Cette branche reste en cours.** Les fonctions IA avancées (classification et colonnes personnalisées), Google Sheets OAuth, gestion d’admin des plans, email vérification/récupération, recherche/déduplication étendues, tests E2E et audit production restent à compléter. IA/SasPay exigent des credentials et tests sandbox avant activation réelle.

## Démarrage local
Prérequis : Node.js 20+, npm, PostgreSQL.

1. `npm install`
2. Copier `apps/api/.env.example` vers `apps/api/.env`, configurer `DATABASE_URL` et un `JWT_SECRET` aléatoire de 32+ caractères.
3. Appliquer le schéma : `npm --workspace apps/api run db:migrate`
4. Lancer API : `npm run dev:api` (health : `http://localhost:4000/api/health`)
5. Copier `apps/web/.env.example` vers `apps/web/.env`, puis lancer : `npm --workspace apps/web run dev`.

## Connecter l’extension
1. Ouvrir `chrome://extensions`, mode développeur, charger le dossier du dépôt.
2. S’inscrire/connecter depuis le dashboard.
3. Cliquer « Copier mon jeton de session ».
4. Dans les paramètres de l’extension, renseigner URL API, par ex. `http://localhost:4000/api`, et coller le jeton. Le token est conservé en stockage de session Chrome, expire sous 7 jours.
5. Analyser à la demande une page publique autorisée.

## SasPay
- Sandbox par défaut : `https://sandbox-api.saspay.me/api/v1`.
- Checkout hébergé permet à l’utilisateur de choisir pays, réseau, numéro Mobile Money ou méthode carte offerte par SasPay; WebIntel ne saisit pas de données de carte.
- Configurer `SASPAY_API_KEY`, `SASPAY_API_BASE`, `SASPAY_RETURN_URL` et `SASPAY_WEBHOOK_SECRET` côté API.
- Créer dans le dashboard marchand un webhook vers `https://<domaine-api>/api/webhooks/saspay`, événements de transactions souhaités, puis copier le secret de signature.
- Utiliser uniquement `sk_test_...` durant développement. L’abonnement n’est activé qu’après vérification réelle du statut.
- Quotas et prix restent ajustables via environnement.

## Sécurité
Ne pas contourner login, paywall, CAPTCHA, anti-bot ou restriction technique. L’utilisateur doit être autorisé à analyser. Informer l’utilisateur avant l’envoi du contenu au fournisseur IA. Ne jamais committer des credentials.

## Tests et build
`npm test`
`npm run build:web`

Les tests actuels sont un socle initial, non un remplacement des tests d’intégration/E2E, du scénario SasPay sandbox et de l’audit de sécurité préproduction.
