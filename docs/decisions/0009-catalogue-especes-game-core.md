# 0009 — Catalogue des espèces dans `@runmon/game-core`, pas en base

**Statut** : acceptée — 2026-11-13

## Contexte

Les specs (7.2) prévoient des tables `species` et `moves`. Les règles de jeu sont dans
`@runmon/game-core` : XP, stats, drops, combat. Elles sont partagées par l'API, qui fait
autorité, et par l'app, qui affiche et rejoue.

## Décision

Le Bestiaire (89 formes) et les capacités sont des constantes TypeScript versionnées avec les
règles (`RULES_VERSION`). La base ne stocke que des identifiants d'espèce et de capacité
(`creatures.species_id`, actions des `battles`), sans clé étrangère.

- L'app embarque le catalogue : noms, types et capacités s'affichent sans requête réseau.
- Une modification du catalogue est revue comme du code et testée : les tests d'équilibrage
  tournent sur le catalogue réel.
- `GET /species` expose le catalogue de la version courante pour les autres clients.

## Conséquences

- Pas d'édition du catalogue sans déploiement. Une saison ou une créature événementielle passe
  par une nouvelle version de l'API et de l'app.
- Une app plus ancienne que le serveur peut recevoir une espèce qu'elle ne connaît pas : elle
  l'affiche par son identifiant (`speciesInfo`).
- Retirer une espèce casse les créatures qui la portent : on ne retire pas, on ajoute.
