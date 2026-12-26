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