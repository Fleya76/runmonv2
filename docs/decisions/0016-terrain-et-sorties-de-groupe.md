# 0016 — Terrain réel et sorties de groupe

**Statut** : acceptée — 2026-11-14. Étape 2 de l’audit de gameplay.

## Contexte

L’audit de gameplay a relevé du contenu mort : le milieu d’une sortie et la taille du groupe
n’étaient jamais renseignés. Les types Plante et Sociable ne pouvaient donc ni apparaître ni
évoluer, comme toute créature qui exige un milieu (étang, forêt, ville…).

## Décision

### Terrain

- **Fournisseur de terrain**, sur le modèle de la météo : `TerrainProvider`, avec une
  implémentation OpenStreetMap par l’API Overpass et une implémentation vide.
- **Une requête par sortie**, avant la transaction : les objets à moins de 75 m du tracé
  (bois, parcs, eau, sentiers, haies, occupation du sol), traduits en milieux du jeu
  (`terrainFromOsm`).
  - Ville, campagne, périurbain : selon que le tracé longe des zones bâties, agricoles, ou
    les deux.
- **Jamais bloquant** : délai de 4 s. En cas de panne, la sortie est enregistrée sans milieu.
- **Vie privée** : seul un tracé échantillonné (30 points au plus) et arrondi à environ 10 m
  est envoyé, sans identité du joueur.
- **Coupé par défaut** (`TERRAIN_PROVIDER=none`). Le service public Overpass est limité en
  débit et lent aux heures de pointe : en production, pointer `TERRAIN_OVERPASS_URL` vers
  une instance dédiée.
- Les milieux sont stockés sur la sortie (`activities.terrain`) et affichés dans l’app.

### Sorties de groupe

- **Règle** (`ranTogether`, dans `game-core`) : deux sorties se recouvrent d’au moins 60 % dans
  le temps, et chacun fait au moins 60 % de son parcours à moins de 60 m de celui de
  l’autre. La règle vaut dans les deux sens : croiser quelqu’un 500 m ne suffit pas.
- **À l’envoi** : les sorties déjà enregistrées des autres joueurs sont comparées. S’il y en
  a, la sortie active le type Sociable (rencontres, Essences, compteur d’évolution).
- **Après coup** : le premier à envoyer ne peut pas encore connaître son partenaire. Quand le
  second envoie la sienne, la sortie du premier reçoit le type Sociable, son compteur de
  sorties de groupe et ses Essences. L’opération est idempotente.
  - Le premier ne tire donc pas de créature Sociable pour cette sortie-là.
- **Traces importées exclues** : un fichier GPX se fabrique.
- **Rien n’est révélé** sur l’autre joueur : chacun voit seulement que sa sortie est « de
  groupe ».

## Conséquences

- **Non vérifié en conditions réelles.** Au moment du développement, aucune instance Overpass
  publique ne répondait depuis le poste de travail. La traduction des étiquettes est testée
  sur une réponse enregistrée ; la requête elle-même reste à valider sur une instance qui
  répond, avant d’activer le fournisseur.
- **Coût** : un appel réseau de plus par sortie quand le terrain est activé. Une table de
  milieux par cellule H3, calculée hors ligne, le supprimerait ; à faire si le volume le
  justifie.
- **Abus possible** : deux téléphones portés par la même personne forment un « groupe ». Le
  gain est modeste (un type de plus), on l’accepte.
- La détection compare au plus 30 sorties simultanées d’autres joueurs. À revoir (index
  géographique) si beaucoup de joueurs courent au même moment.
