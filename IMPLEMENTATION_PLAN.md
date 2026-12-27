# WebIntel AI — Plan d’implémentation complète

Cette feuille de route s’appuie sur l’audit du dépôt `main` et le cahier des charges convenu dans la conversation.

## Cible produit
Une plateforme SaaS complète composée du site public, du dashboard, du backend/API, de l’extension Chrome, du traitement IA, de la gestion des plans et de SasPay. L’extension seule ne constitue pas le produit final.

## Règles incontournables
- Free : 10 analyses par période mensuelle, contrôlées côté serveur.
- Pro/Business : limites et prix configurables côté serveur.
- Aucun secret d’API AI ou SasPay dans le client web ou l’extension.
- SasPay : utiliser ses docs officielles, checkout hébergé et/ou softpay selon les réseaux supportés, idempotence et vérification côté serveur avant activation.
- Collecte à la demande uniquement, sur les pages auxquelles l’utilisateur a droit d’accéder. Ne jamais contourner login, CAPTCHA, paywall ou mécanismes anti-bot.
- Préserver `main`; travailler sur une branche de fonctionnalité, livrer par phases et ne déclarer une fonctionnalité finie qu’après tests.

## Phases
1. **Fondation backend et données** : API, PostgreSQL, migrations, configuration sécurisée, validation, health check, tests.
2. **Auth et plans** : inscription/connexion, sessions JWT, utilisateur, abonnement, quotas Free=10/mois, protection serveur.
3. **Extraction structurée** : noms, entreprises, emails/téléphones publics, URLs, adresses, produits/prix, listes et tableaux; normalisation, recherche, filtre, édition et déduplication.
4. **IA** : provider configurable côté backend, résumé, classification, nettoyage, colonnes personnalisées; traitement d’erreurs/quota.
5. **Exports et historique** : CSV/JSON/XLSX, analyses enregistrées, export Google Sheets optionnel avec OAuth.
6. **SasPay** : checkout, choix du plan, Mobile Money ou carte à travers les méthodes réellement proposées, callback/webhook, vérification API, états pending/success/failure/cancel, activation atomique idempotente.
7. **Site public et dashboard** : landing, pages tarifs, auth, espace analyse, historique, compte, usage, abonnement et paiement.
8. **Extension Chrome** : authentification, API, extraction sûre, résultats structurés, UX responsive, permissions minimales.
9. **Qualité et livraison** : tests unitaires/intégration/E2E, accessibilité, documentation, CI, configuration hébergement et préparation Chrome Web Store.

## Critères d’acceptation
- Les quotas sont impossibles à augmenter en manipulant le client.
- Une transaction SasPay non confirmée par vérification serveur n’active aucun plan payant.
- Les secrets restent en variables d’environnement serveur.
- Les composants site, dashboard, API et extension communiquent réellement; pas de mock en production.
- Les fonctionnalités sont démontrées par tests et instructions reproductibles.

## Configuration à fournir avant production
`DATABASE_URL`, secret de signature JWT fort, credentials du fournisseur IA, credentials SasPay test/live, domaines autorisés et URLs de retour. Ne jamais committer ces valeurs.
