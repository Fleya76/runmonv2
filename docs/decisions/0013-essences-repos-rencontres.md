# 0013 — Essences, bonus de repos, rencontres multiples et rapport de défense

**Statut** : acceptée — 2026-11-14. Première étape (« quick wins ») de l’audit de gameplay.

## Contexte

L’audit de gameplay du 14 novembre 2026 relève plusieurs limites des règles v1 :

- **Lignes bloquées.** Les conditions d’évolution dépendent du climat et du lieu (2 sorties
  sous l’orage, 10 km sous la pluie…). Un joueur d’une région sèche, ou un serveur sans
  fournisseur météo, ne peut jamais faire évoluer certaines lignes.
- **Sorties longues.** Une sortie donne au plus une rencontre : un semi-marathon vaut autant
  qu’un 5 km.
- **Repos ignoré.** Rien ne valorise la récupération.
- **Défense invisible.** Le défenseur d’un siège ne peut pas voir le combat qui a décidé du
  sort de sa zone.

## Décision

Les règles passent en **version 2** (`RULES_VERSION`). Les sorties et combats déjà
enregistrés gardent leur version.

### Essences

- Une sortie donne **5 Essences par km crédité**, pour chaque type qu’elle active
  (`runCategories`).
  - Le calcul part de l’XP créditée : le plafond quotidien de 60 km s’applique aussi aux
    Essences.
- Une évolution peut être **payée en Essences du type** à la place de sa condition de course :
  40 pour la première, 80 pour la seconde (40 × stade de départ).
  - Le niveau reste exigé.
  - Une condition remplie ne coûte rien.
- **Stockage.** Les soldes sont dans la table `player_essences` (joueur, type, montant).
  - Un CHECK interdit tout solde négatif.
  - Un autre CHECK limite le type aux dix types connus.
  - La dépense est un `UPDATE … WHERE amount >= coût`, sous le verrou du joueur.
- **API.**
  - `POST /creatures/{id}/evolve` accepte un corps facultatif `{ useEssences }`. Sans corps,
    seule la condition de course compte : les anciennes versions de l’app se comportent comme
    avant.
  - Un solde insuffisant répond 409 `CREATURE_NOT_ENOUGH_ESSENCES`.

### Bonus de repos

- Chaque jour UTC complet sans sortie avant celle-ci ajoute **+15 % d’XP**, 2 jours au plus.
- Sans sortie connue sur les 10 dernières semaines (nouveau joueur, retour de pause), le
  bonus est maximal.
- Le bonus s’ajoute à l’XP des créatures. `creditedXp` de la sortie reste la distance
  créditée, qui sert au plafond quotidien.

### Rencontres multiples

- Une sortie fait **un tirage, plus un par tranche complète de 5 km, 3 au plus**.
  - Le premier tirage est celui des règles v1, avec la même graine et le même résultat.
  - Les tirages suivants ont la chance d’une sortie de 5 km.
- La contrainte d’unicité `drops.activity_id` est supprimée.
- Le résultat de sortie gagne `drops`. `drop` (le premier) reste pour les anciennes versions.

### Rapport de défense

- Le défenseur d’un siège peut lire le combat **une fois terminé** :
  `GET /battles/{id}` renvoie `perspective: defender`.
- Les camps, les évènements et l’issue sont inversés pour lui : son camp est toujours `a`.
- Il ne peut pas jouer de tour : `POST …/turns` répond 404.
- Un combat en cours reste invisible pour lui.

## Conséquences

- **Rétrocompatibilité.** Tous les changements de contrat sont des ajouts : `drops`,
  `restBonus`, `essences`, `perspective`, `essenceCost`, et le corps facultatif de `evolve`.
- **Sorties en règles v1.** Le résultat stocké d’une sortie porte désormais `rewards` (bonus
  et Essences). Les sorties en règles v1 n’en ont pas : l’API renvoie un bonus nul et aucune
  Essence.
- **Pas encore faits.** Ils sont prévus aux étapes suivantes de l’audit :
  - la revanche gratuite du défenseur ;
  - les notifications push ;
  - le tutoriel de combat.
- **Monnaie de jeu.** Les Essences sont la première monnaie du jeu. Quand d’autres ressources
  arriveront (Foulées, objets), il faudra un registre des mouvements avec clé d’idempotence.
  Aujourd’hui, l’idempotence vient de la sortie elle-même : une sortie renvoyée n’est pas
  recréditée.
