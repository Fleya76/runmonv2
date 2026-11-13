# 0005 — Sessions PostgreSQL forcées en UTC

**Statut** : acceptée — 2026-10-14

## Contexte

Avec un serveur PostgreSQL réglé sur `Europe/Paris` (réglage par défaut de l'installeur Windows),
l'adaptateur `@prisma/adapter-pg` relisait les colonnes `timestamptz` décalées du fuseau local :
une session expirée depuis une seconde (selon `now()` de PostgreSQL) restait valide deux heures.
Le défaut a été trouvé par le test d'intégration « refuse une session expirée ».

## Décision

Chaque connexion de l'API ouvre sa session en UTC (`options: '-c TimeZone=UTC'` dans `PrismaService`),
quel que soit le réglage du serveur.

## Conséquences

- Deux tests de non-régression : expiration fixée par `now()` côté base, et `createdAt` relu proche
  de l'heure réelle.
- La CI (PostgreSQL en UTC) ne pouvait pas détecter ce défaut ; les tests locaux sur une base en
  heure de Paris le couvrent.
