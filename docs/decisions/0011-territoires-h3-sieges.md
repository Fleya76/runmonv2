# 0011 — Territoires H3 et sièges

**Statut** : acceptée — 2026-11-13. Versions mobiles mises à jour par [0012](0012-expo-sdk-58.md)

## Contexte

Les specs (5.1 et 5.2) remplacent les territoires en polygones par une grille d'hexagones H3 en
résolution 9 :

- une sortie capture une cellule si elle y parcourt au moins 150 m ;
- une zone est un groupe de cellules contiguës d'un même joueur, défendu par une créature ;
- une sortie qui traverse au moins 30 % d'une zone ennemie déclenche un siège, à jouer sous 24 h,
  sinon il se règle en combat rapide ;
- boucliers : 6 h après une défense réussie, 24 h pour une zone neuve ;
- un siège par zone et par attaquant toutes les 24 h ;
- une cellule délaissée 30 jours redevient neutre.

## Décision

**Dépendances.**

- `h3-js` 4.5.0, dans l'API seulement. Les règles de carte ne servent qu'au serveur, qui fait
  autorité, et l'app reçoit les contours des hexagones tout prêts. Le moteur JS de `h3-js` n'est
  donc pas embarqué dans l'app.
- `react-native-maps` 1.27.2 dans l'app : la version attendue par le SDK Expo 57, compatible
  avec Expo Go.

**Calcul.**

- **Cellules capturées** : la distance des segments valides (mêmes règles anti-triche que l'XP)
  est découpée en morceaux de 20 m au plus, attribués à la cellule de leur milieu.
- **Zones** : recalculées après chaque changement de cellules, par composantes connexes (voisins
  H3).
  - Chaque groupe reprend la zone qui y a le plus de cellules ; à égalité, la plus ancienne.
  - Un morceau détaché d'une zone garde son défenseur et son bouclier.
  - Une zone neuve est défendue par la créature active de son joueur et protégée 24 h.
- **Siège gagné** : l'attaquant prend les cellules traversées encore tenues par le défenseur ;
  la zone de celui-ci se scinde si besoin. Une égalité aux PV ne prend rien.
- **Zone sans défenseur** : les cellules traversées sont prises sans combat, au même seuil de
  30 %.

**Stockage.**

- Tables `cells` (clé : l'index H3), `zones` et `sieges`.
- Une cellule délaissée n'est pas supprimée : elle est ignorée (`last_run_at` de plus de 30
  jours) et la sortie suivante qui la traverse la reprend.
- Les combats de siège réutilisent la table `battles` (mode `siege`, `siege_id`, profil d'IA de
  l'adversaire).

**Concurrence.** Un verrou consultatif PostgreSQL (`runmon:territory`) sérialise toutes les
écritures de carte. Il est pris après le verrou du joueur, toujours dans cet ordre. C'est simple
et suffisant au volume actuel ; à revoir (verrou par cellule ou par zone) si la carte devient un
goulet.

**Découplage des modules.** Les sorties et les combats ne connaissent pas la carte. Ils exposent
des points d'extension, `ActivitiesService.onAcceptedRun` et `BattlesService.onFinished`, que le
module territoires branche au démarrage (`TerritoryHooks`). On évite ainsi un cycle sorties →
territoires → combats → sorties.

**Confidentialité.** La carte n'indique que « à moi » ou « rival », jamais le nom du propriétaire :
une carte des cellules d'un joueur dessine ses parcours habituels, et donc à peu près où il habite.

**Lecture de la carte.** La zone affichée (côté de 0,2° au plus) est convertie en cellules H3
(`polygonToCells`), puis lue par identifiant, à 3 000 cellules au plus. Il n'y a ni colonne
géographique ni PostGIS.

## Conséquences

- **Sans file de travaux**, un siège expiré se règle quand l'attaquant revient : liste des
  sièges, sortie suivante, ou ouverture du siège. Le défenseur peut donc voir un siège « en
  attente » au-delà de 24 h. Une tâche planifiée (BullMQ, prévue en phase 3) le réglera à
  l'heure.
- **Pas encore faits** :
  - les récompenses de combat (XP de défense, Foulées) ;
  - la notification au défenseur et la revanche gratuite ;
  - la consultation du combat par le défenseur (l'API filtre les combats par attaquant) ;
  - les postures en combat rapide.
- **Android** : une version de production a besoin d'une clé Google Maps
  (`android.config.googleMaps.apiKey` dans `app.json`, ou variable d'environnement EAS). Expo Go
  et iOS (Apple Plans) n'en demandent pas.
- Un parcours aller-retour capture les mêmes cellules qu'un aller simple : la distance
  s'additionne par cellule.
