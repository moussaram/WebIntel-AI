# Politique de confidentialité — WebIntel AI (brouillon à finaliser)

**Responsable du traitement :** [Nom légal ou entreprise à compléter]  
**Adresse professionnelle :** [Adresse à compléter]  
**Contact confidentialité :** [Email à compléter]  
**Dernière mise à jour :** 27 décembre 2026

Ce document décrit les traitements inclus dans la version de développement. Le responsable, le droit applicable, les délais de conservation généraux et les procédures d’exercice des droits doivent être finalisés avant la mise en ligne commerciale.

## 1. Données de compte et authentification

Le compte traite l’adresse email, le hash bcrypt du mot de passe, le statut de vérification email et la version du jeton de session. Lorsque la vérification email est activée, des jetons aléatoires de vérification (expiration 24 heures) et de réinitialisation (expiration 1 heure) sont conservés sous forme de hash SHA-256. Les liens sont transmis par le serveur SMTP configuré. La réinitialisation du mot de passe invalide les sessions JWT existantes.

Le portail de développement conserve actuellement le JWT dans le localStorage du navigateur. L’extension Chrome conserve ses paramètres et le jeton d’authentification dans Chrome storage. Une évolution vers des cookies HttpOnly sécurisés et un cycle de session renforcé reste requise avant production.

## 2. Accès local aux pages

L’extension lit le texte de la page active après action explicite de l’utilisateur. Le résumé heuristique, la sélection et l’extraction de tableaux HTML sont exécutés localement. L’historique local des cinq dernières analyses et les paramètres sont stockés dans Chrome local storage. L’extraction de données visibles (emails, téléphones affichés, liens, listes, prix, JSON-LD) est déclenchée par l’utilisateur; aucune collecte de page n’est lancée automatiquement.

WebIntel AI ne doit pas contourner les connexions, paywalls, CAPTCHA, protections anti-bot ou restrictions techniques, ni accéder à des données privées.

## 3. Fonctions IA distantes et extraction structurée

Lorsque l’utilisateur déclenche le chat IA, la traduction, la comparaison, le mode étudiant, l’extraction IA structurée, la classification, le nettoyage ou l’ajout de colonnes personnalisées, le texte ou les résultats nécessaires sont envoyés au backend authentifié puis au fournisseur IA configuré. Le contenu des pages est considéré comme non fiable et ne doit pas être interprété comme des instructions à exécuter.

Le fournisseur IA peut recevoir le titre, l’URL, le texte visible et les signaux structurés nécessaires à la tâche. Les résultats peuvent être sauvegardés dans la bibliothèque du compte sur action de l’utilisateur. Free comprend par défaut 10 actions IA par mois; les limites Pro et Business sont configurables.

## 4. Bibliothèque, collections, usage et paiements

Le backend peut conserver les analyses sauvegardées, résumés et résultats structurés, les collections, les compteurs mensuels d’usage IA, les sessions de checkout, les événements de webhook et les métadonnées d’abonnement.

Les achats Pro et Business passent par le checkout hébergé SasPay. Les données nécessaires à la session (email, nom dérivé, plan, montant, description) sont transmises au prestataire. Les données de carte sont saisies chez SasPay et ne sont pas collectées par WebIntel AI. Le backend vérifie le statut du paiement avant activation.

## 5. Intégration Google Sheets

Si l’utilisateur connecte Google via OAuth et déclenche un export, WebIntel AI demande le scope Google Sheets nécessaire à la création et à l’écriture d’un spreadsheet. Le jeton de rafraîchissement OAuth est chiffré côté backend avec AES-256-GCM et conservé dans PostgreSQL. Les lignes d’extraction sont transmises à Google uniquement lors de l’action d’export. La déconnexion tente de révoquer le jeton auprès de Google puis supprime le jeton chiffré stocké.

## 6. Télémétrie, publicité et conservation

Aucune publicité ni télémétrie analytique n’est incluse dans cette version de développement. Les pages surveillées par la veille locale sont conservées dans le stockage de l’extension; les vérifications se produisent lorsque Chrome fonctionne.

Les durées de conservation générales des analyses sauvegardées, comptes, événements de paiement et journaux backend doivent être définies. La suppression complète du compte et la procédure d’exercice des droits ne sont pas encore finalisées dans cette branche.

## 7. Sécurité et droits

Les clés des fournisseurs IA, Google OAuth et SasPay sont conservées côté serveur. Les jetons OAuth Google sont chiffrés; les tokens de vérification et de récupération sont hashés. L’utilisateur peut supprimer des analyses sauvegardées et déconnecter Google via les fonctions prévues. Les procédures d’accès, rectification, suppression, opposition et contact doivent être finalisées selon le droit applicable.

## 8. Responsable et contact

- **Responsable :** [Nom légal ou entreprise à compléter]
- **Adresse :** [Adresse professionnelle à compléter]
- **Email :** [Email de confidentialité à compléter]

Document de travail — ne constitue pas un avis juridique. Adapter cette politique au lieu d’établissement, au droit applicable, aux prestataires réellement utilisés, aux durées de conservation et aux droits des personnes avant le lancement.

## Data tools (0.5)
- Tables, selections, reviews, business contacts and SEO data are read after a click and processed locally. Tracked products, contacts and results are stored on the device.
- Price tracking re-fetches tracked product pages every 6 hours, without cookies. Multi-page scraping opens pages in a background tab, with your normal browser session.
- Data is sent to an Apps Script webhook, Airtable or Google Sheets only when you click the matching export button. The Airtable token is stored unencrypted on the device.
- "AI summary" sends review ratings and texts (no author names) to the WebIntel backend and its AI provider.
- Business contacts: use only directories that allow extraction, and follow applicable data protection law.
