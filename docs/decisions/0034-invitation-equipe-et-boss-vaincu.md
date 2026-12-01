# 0034 — Invitation d'équipe et notification « boss vaincu »

**Statut** : acceptée — 2026-11-30. Prolonge les ADR 0019 (équipes et raid) et 0022 (notifications).

## Contexte

La stratégie de lancement (§ 3 et § 8) recrute par groupes : clubs, écoles, un ambassadeur par
groupe. Une équipe ne se trouvait que dans une liste publique, sans moyen d'y faire venir ses
membres. Et la coopération ne se voyait pas : rien ne prévenait l'équipe quand le boss de la
semaine tombait.

Ce n'est pas un nouveau système de jeu (règle § 6.1) : l'invitation donne accès à des équipes
existantes, la notification raconte un raid existant.

## Décision

### Code d'invitation

- **Un code par équipe** (`crews.invite_code`, unique), tiré à la création : 6 caractères de
  `CREW_INVITE_ALPHABET` (27 caractères, 27⁶ codes). L'alphabet exclut 0/O, 1/I/L, 5/S et 8/B, que
  la police pixel du jeu confond. Les équipes existantes reçoivent le leur dans la migration.
  Collision à la création : nouveau tirage, trois fois au plus.
- **Visible des seuls membres** (champ `inviteCode` de l'équipe), absent de la liste publique.
- **`GET /crews/invites/{code}`** renvoie l'équipe (espaces et casse ignorés), pour la montrer
  avant de la rejoindre par `POST /crews/{crewId}/join`. Code inconnu : 404
  `CREW_INVITE_NOT_FOUND`. Limite stricte de débit (`@SensitiveRateLimit`).
- **Mobile** : bouton « Inviter des coureurs » (partage natif du code et du lien
  `runmon://join-crew?code=…`), écran `join-crew`, champ « Code d'invitation » sans équipe.

### Boss vaincu

- Notification `crew-raid-done` (catégorie `crew`) à chaque membre, quand une contribution fait
  passer les dégâts de la semaine au niveau des PV du boss : sortie acceptée (imports compris),
  duel classé gagné, assaut gagné.
- Vérifiée **dans la transaction** de la contribution, après son écriture (`CrewRaidWatcher`) :
  seules des lectures et une mise en file sans doublon s'ajoutent. Les sorties y arrivent par un
  point d'extension de `ActivitiesService` (`onRecordedRun`) : le module des sorties ne connaît
  pas les équipes.
- Clé de déduplication `crew:<équipe>:raid:<semaine>:<joueur>` : une fois par membre et par semaine.

## Conséquences

- Le code ne protège rien de secret : une équipe se rejoint déjà depuis la liste publique. Il sert
  à la trouver. Un code partagé trop largement ne se renouvelle pas encore.
- Un lien d'invitation ouvert sans session mène à l'accueil : le code est perdu après la
  connexion. À reprendre si les retours de la bêta le demandent.
- Deux contributions simultanées qui font tomber le boss ensemble ne voient pas l'écriture de
  l'autre : la notification peut manquer, jamais partir deux fois.
