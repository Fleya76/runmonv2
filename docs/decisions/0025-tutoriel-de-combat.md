# 0025 — Tutoriel de combat : conseils du tour

**Statut** : acceptée — 2026-11-16. Reste de l’étape 2 de l’audit de gameplay (ADR 0013).

## Contexte

Le combat a gagné en profondeur (types, Souffle, rôles et changements de créature, capture),
mais il ne s’apprend que par l’aide-mémoire repliable de l’écran de combat. Un joueur qui ne
l’ouvre pas joue « Auto » et ne découvre jamais les décisions qui comptent.

## Décision

- **Un conseil par tour**, calculé à partir de l’état du combat que l’app a déjà
  (`coachTip`, fonction pure testée) : le plus utile seulement, ou rien.
- **Ordre de priorité** :
  1. remplaçant à choisir après un K.O. : celui dont le type est efficace ;
  2. créature sauvage affaiblie : tenter la capture ;
  3. créature à bout de forces, coéquipier en forme : changer ;
  4. capacité efficace contre le type adverse, la plus puissante que le Souffle permet ;
  5. type résisté, coéquipier efficace sur le banc : changer ;
  6. capacité forte trop chère en début de combat : expliquer le Souffle ;
  7. premier tour : le rôle de l’adversaire et son passif.
- **Côté client seulement** : aucune donnée nouvelle, aucun appel réseau. Les règles viennent de
  `@runmon/game-core`, comme sur le serveur.
- **Actif par défaut**, masquable d’un toucher et réactivable depuis l’aide. Le choix reste sur
  l’appareil (SecureStore) : c’est un confort d’affichage, pas une donnée de jeu.
- Affiché seulement au propriétaire du combat, jamais au défenseur qui revoit un combat.

## Conséquences

- Pas de suivi de progression du tutoriel côté serveur : un joueur qui change d’appareil revoit
  les conseils. Acceptable tant que le conseil reste discret.
- Une règle de combat modifiée (types, Souffle, rôles) doit être reflétée dans `coachTip` et
  ses tests, sinon le conseil devient faux.
