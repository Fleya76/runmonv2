# 0010 — Rencontres sauvages : capture en combat, combat rejoué depuis ses actions

**Statut** : acceptée — 2026-11-13

## Contexte

Jusqu'ici, une rencontre de fin de sortie (drop) se gardait d'un simple bouton. Les specs (4.2
et 4.5) veulent qu'on l'affronte : un combat 1 contre 1, une chance de capture multipliée par
« 1 + (1 − PV restants %) », et une créature qui s'enfuit en cas de défaite. Elles ne fixent
ni la chance de base, ni le niveau de la créature sauvage, ni ce qui se passe quand on la met
K.O.

## Décision

**Règles (game-core).**

- La capture est une action de combat, `{ kind: 'capture' }`, jouée à la place d'une capacité.
  Elle est résolue avant les autres actions du tour. Si elle réussit, le combat s'arrête ; si
  elle échoue, la créature sauvage joue son tour.
- Chance de base selon la rareté : commune 50 %, rare 40 %, épique 30 %, légendaire 20 %.
  Elle est multipliée par 1 + part de PV perdus, avec un plafond à 100 %.
- Créature sauvage mise K.O., ou combat gagné aux PV après 15 tours : dernier essai
  automatique, à ×2 si elle est K.O. Une créature commune K.O. est donc toujours capturée.
- Défaite ou fuite : la créature part (`fled`). L'XP de la sortie reste acquise.
- La créature sauvage a le niveau de la créature active du joueur, sans points d'entraînement
  ni capacité de soutien. Elle joue le profil « Agressif ».
- La créature capturée rejoint l'équipe ou la réserve au niveau 1, comme avant : l'XP vient
  des kilomètres, pas des combats. L'écran l'annonce.

**Stockage (API).** Une seule table `battles`, au lieu de `battle_sessions` + `battles` prévues
par les specs (7.2). Une ligne contient :

- la graine, tirée par le serveur ;
- la version des règles ;
- les équipes de départ ;
- la liste des actions jouées.

L'état n'est pas stocké : chaque requête le recalcule en rejouant les actions, ce qui prend
moins d'un tour de boucle par action. Le journal servi au client et le rejeu d'audit sont donc
identiques par construction.

**Cycle de vie.**

- `step` (nombre d'actions jouées) rend les actions idempotentes : une action déjà jouée est
  ignorée, une étape inconnue répond 409.
- Un combat sans action pendant 5 minutes se termine en combat rapide à la prochaine lecture.
  Il n'y a pas de tâche planifiée tant qu'il n'y a pas de file de travaux.
- Le délai de 30 s par tour n'est pas appliqué en rencontre sauvage, puisque personne n'attend
  le joueur.

**Drops.** Deux nouveaux statuts :

- `captured` : capturée, à placer en équipe ou en réserve ; le drop reste ouvert ;
- `fled` : la créature est partie.

`POST /drops/:id/claim` avec `team` ou `reserve` exige `captured` (`DROP_NOT_CAPTURED`).
`release` reste possible sans combattre.

## Conséquences

- **Changement d'API incompatible** : un client qui gardait un drop directement reçoit
  maintenant 409. Acceptable tant qu'aucune version de l'app n'est publiée. Après publication,
  un tel changement demanderait une nouvelle version de route.
- Rejouer un combat d'une autre `RULES_VERSION` est impossible tant que les anciennes règles ne
  sont pas conservées. Un combat en cours lors d'un changement de règles devra être terminé ou
  annulé par une migration.
- Les drops existants en `pending` deviennent des rencontres à affronter.
