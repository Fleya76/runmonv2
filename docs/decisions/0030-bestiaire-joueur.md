# 0030 — Bestiaire du joueur : espèces vues et capturées

**Statut** : acceptée — 2026-11-24. Prolonge l’ADR 0009 (catalogue dans game-core) et la
direction artistique (§ 4.2, « futur bestiaire »).

## Contexte

Le catalogue compte 89 formes, mais le joueur ne voit que ses créatures. Rien ne lui montre ce
qui lui reste à découvrir, ni où le chercher. Le gel des nouveaux systèmes de jeu (stratégie,
§ 6) interdit d’ajouter une mécanique : le Bestiaire doit seulement rendre lisible ce qui existe.

## Décision

- **Écran** : l’onglet Créatures a deux vues, **Collection** et **Bestiaire**. Le Bestiaire
  montre tout le catalogue, numéroté (#001 à #089, dans l’ordre du catalogue), en trois états :
  - **inconnue** : silhouette, « ??? », type et indice « Où la trouver » ;
  - **vue** : en plus, nom, rareté et animal d’inspiration ;
  - **capturée** : sprite, cadre de rareté, stats de base, ligne évolutive et créatures possédées.
- **Indice visible même pour une espèce inconnue** : l’habitat (« Pluie, le long d’une
  rivière »), la quête d’un légendaire, ou la forme précédente pour une forme évoluée (nommée
  seulement si elle est déjà vue). Le Bestiaire devient un guide qui donne envie d’aller courir.
- **Calcul sans nouvelle table ni migration** (`bestiaryProgress`, `@runmon/game-core`) :
  - **capturée** : l’espèce d’une créature possédée et les formes précédentes de sa ligne.
    L’évolution change l’espèce sur place et les rencontres ne donnent que des formes de base :
    posséder une forme évoluée prouve qu’on a eu les précédentes. Aucune route ne supprime une
    créature, donc rien ne se perd ;
  - **vue** : les capturées et l’espèce de chaque rencontre (`drops`), quelle que soit son issue.
  - Le calcul est rétroactif : les joueurs existants retrouvent tout leur historique.
- **API** : `GET /api/v1/bestiary` renvoie `{ rulesVersion, seen, caught }` (identifiants
  d’espèces). Deux `GROUP BY species_id` filtrés par propriétaire ; la réponse est bornée par la
  taille du catalogue. Les fiches viennent du catalogue embarqué dans l’app.
- **Hors périmètre** : récompense de complétion (ce serait un système de jeu), adversaires de
  ligue comptés comme « vus » (« vue » signifie rencontrée en course).

## Conséquences

- Nouvel endpoint seulement : les versions installées de l’app ne sont pas touchées.
- Une espèce ajoutée par des règles plus récentes que l’app est ignorée des compteurs de l’app.
- Si une route de suppression ou d’échange de créatures apparaît un jour, l’état « capturée »
  devra être historisé (table dédiée remplie avant la suppression).
