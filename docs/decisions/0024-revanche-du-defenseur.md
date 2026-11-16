# 0024 — Revanche du défenseur

**Statut** : acceptée — 2026-11-16. Reste de l’étape 2 de l’audit de gameplay (ADR 0013).

## Contexte

Un joueur dont l’équipe de défense tombe perd des points sans pouvoir répondre : son seul
recours est de lancer des duels contre des adversaires tirés au hasard, dans la limite de son
quota du jour. La notification de défense perdue (ADR 0022) appelle une réponse.

## Décision

- **Qui** : le défenseur battu d’un **duel classé**.
- **Quoi** : un duel contre l’équipe de défense de son attaquant
  (`POST /league/duels` avec `revengeOf`), **classé** et **hors quota** du jour.
- **Limites** :
  - une revanche par duel perdu (`duels.revenge_of_id`, unique) ;
  - pendant **24 h** après le duel (`RULES.league.revengeWindowH`) ;
  - **pas de revanche d’une revanche** : sinon deux joueurs enchaîneraient sans fin des duels
    classés hors quota.
- La règle est une fonction pure (`revengeDeadline`), testée. L’API renvoie l’échéance sur
  chaque duel (`revengeUntil`) : le client n’a rien à recalculer.
- **Erreurs** : duel inconnu ou d’un autre joueur → 404 `LEAGUE_DUEL_NOT_FOUND` (on ne révèle
  pas les duels des autres) ; défense tenue, duel non classé, délai passé, revanche déjà prise
  → 409 `LEAGUE_REVENGE_UNAVAILABLE`. `revengeOf` et `opponentId` ensemble → 400.
- La revanche compte comme un duel classé pour le boss d’équipe, la quête du légendaire et les
  missions. Elle ne permet pas d’en enchaîner : le nombre de revanches est borné par les quotas
  des attaquants.
- La notification « défense tombée » annonce la revanche et ouvre la ligue.

## Conséquences

- **Rétrocompatibilité** : `revengeOf` facultatif dans la demande, `isRevenge` et
  `revengeUntil` ajoutés aux duels.
- **Pas de revanche de territoire.** Une zone prise par un siège reçoit un bouclier de 24 h :
  son ancien propriétaire ne peut pas la reprendre tout de suite. Lever le bouclier pour lui
  touche aux règles de la carte (`planRun`) et mérite sa propre décision.
