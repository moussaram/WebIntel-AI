# Politique de confidentialité — WebIntel AI (MVP)

## Accès au contenu
WebIntel AI accède au contenu de l’onglet actif après une action explicite (analyse, récupération de sélection, extraction de tableaux).

## Traitement local
Résumé heuristique, sélection et extraction des tableaux sont effectués localement dans le navigateur. L’historique des cinq dernières analyses et les paramètres sont conservés dans Chrome local storage et peuvent être effacés.

## Fonctions distantes
Lorsque l’utilisateur invoque Chat IA ou Traduction, le texte de la page (avec son titre et son URL) est envoyé à l’endpoint HTTPS du backend qu’il a configuré. L’extension sollicite une permission Chrome limitée au domaine configuré. Les requêtes distantes ne sont pas lancées automatiquement.

Le backend doit expliquer ses propres traitements, durées de conservation et prestataires IA. WebIntel AI ne stocke pas de clé secrète fournisseur dans le code de l’extension.

## Collecte
Aucune télémétrie ou publicité n’est implémentée dans cette version.

## Contact
Une adresse de contact sera publiée avant la distribution publique sur le Chrome Web Store.
## Comptes, bibliothèque et abonnement
L’API conserve email et hash du mot de passe, quota mensuel, analyses sauvegardées, collections et métadonnées d’abonnement dans PostgreSQL. Les entrées sont associées au compte authentifié. Le portail de développement conserve le jeton de session dans localStorage du navigateur; cette approche doit être revue avant production.

## Veille Web de l’extension
Les URL surveillées et empreintes de contenu sont stockées localement dans Chrome. Les vérifications périodiques se produisent environ toutes les heures pendant que Chrome fonctionne, après permission explicite pour le site. Une notification est générée localement en cas de changement détecté. Le texte des pages surveillées n’est pas envoyé au backend par cette fonction.

## Paiement
Le backend est relié au checkout hébergé SasPay dans le code. Lorsqu’un utilisateur demande Pro, l’email de son compte et un nom dérivé de l’email, ainsi que le montant et la description du paiement, sont transmis à SasPay. Le backend consulte ensuite le statut de session SasPay pour accorder 30 jours d’accès après confirmation PAID/SUCCESS. Le webhook SasPay signé est traité et les métadonnées d’événements (type et identifiant) sont journalisées de manière idempotente. Les clés marchand et secrets restent côté serveur. Les credentials et tests sandbox ne sont pas configurés dans cette session; cette intégration n’est pas encore en production.

## Conservation et suppression
Les durées de conservation, la procédure de suppression de compte et le contact responsable restent à définir et à publier avant le lancement commercial. Cette politique est actuellement un document de développement.
