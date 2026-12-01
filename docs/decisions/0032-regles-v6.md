# 0032 — Règles v6 : premier jour, évolutions débloquées, boutique, pauses, ligue égalisée, anti-triche

**Statut** : acceptée — 2026-11-27. Suite de l'audit de game design de novembre 2026.
`RULES_VERSION` passe à 6. Les combats stockent leurs stats : les anciens se rejouent à l'identique.

## Décisions

1. **Première rencontre garantie** : la première sortie acceptée (500 m au moins, import compris)
   donne toujours une rencontre, commune, pour une première capture à portée. Un combat tutoriel
   _avant_ la première sortie demanderait une rencontre sans sortie (`Drop.activityId` nullable) et
   casserait le contrat des apps installées : non retenu. L'invitation du Camp à importer ses
   30 derniers jours joue ce rôle.
2. **Essences d'affinité** : chaque km crédité donne 1 Essence du type de la créature active. Aucune
   évolution n'est bloquée par le climat (Feu à Rouen en hiver) ou le milieu (Plante sans terrain) :
   40 km pour un premier stade, 80 pour le second. La condition de course reste la voie gratuite.
3. **Boutique de Foulées** (`/shop`) : 10 Foulées l'Essence, de tout type. Les Foulées se gagnent en
   jouant, jamais avec de l'argent : conforme à « jamais de puissance payante ». Achat idempotent
   (`clientId`), proposé sur la fiche d'évolution pour les Essences manquantes.
4. **Pauses et sauvegarde** : champ `pauses` optionnel de `POST /activities` (compatible avec les
   apps installées). Leur durée est retirée, le segment qui les enjambe ne compte pas, une pause qui
   contient des points est ignorée (elle gonflerait l'allure). L'app recopie la sortie en cours dans
   un fichier (toutes les 15 s au plus) et la retrouve si le système l'a tuée.
5. **Missions à la mesure du joueur** : mission de course entre 30 % et 120 % de sa sortie médiane
   (4 semaines, 3 sorties au moins), 1 km sans historique. Missions de distance de la semaine
   limitées à 130 % de sa moyenne des 4 semaines _précédentes_ : elles ne changent pas en cours de
   semaine.
6. **Ligue égalisée** : en duel, stats de base ramenées au même total (390) quel que soit le stade,
   budget fixe de 40 points d'entraînement réparti selon le profil, toutes les capacités du type.
   Restent : espèce, type, stat forte, rôle, composition et tactique.
7. **Anti-triche** :
   - allure soutenue : au-delà de 20 km/h de moyenne sur 5 min, segments rejetés (vélo sous le
     plafond de 25 km/h par segment), pour l'XP comme pour la carte. Compromis assumé : l'élite
     mondiale court plus vite ;
   - traces importées d'un fichier ou de la santé (`source: gpx`) : 30 km d'XP par jour au plus.

## Limites connues

- Le vélo lent (15 à 20 km/h) reste indétectable au GPS seul : il faudrait la cadence (podomètre)
  pendant la sortie.
- Une Essence achetée remplace la condition de course : elle accélère l'évolution d'un joueur riche
  en Foulées, jamais son niveau.
- Le terrain (ADR 0016) reste coupé par défaut : à activer pour la bêta (`TERRAIN_PROVIDER`).
