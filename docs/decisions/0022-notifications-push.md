# 0022 — Notifications push

**Statut** : acceptée — 2026-11-16. Reste de l’étape 2 de l’audit de gameplay (ADR 0013).

## Contexte

Le jeu continue sans le joueur : on attaque son équipe de défense, on prend ses cellules, on
entame la garnison de ses zones, un membre de son équipe le défie. Il ne l’apprend qu’en
rouvrant l’app, souvent trop tard pour réagir (repasser courir dans sa zone, prendre sa
revanche).

## Décision

### Ce qui est notifié

| Genre                | Qui           | Quand                                                     | Délai entre deux |
| -------------------- | ------------- | --------------------------------------------------------- | ---------------- |
| `duel-defense`       | Défenseur     | Fin d’un duel **classé** contre son équipe de défense     | 3 h              |
| `friendly-challenge` | Défié         | Fin d’un défi amical (hors classement, entre coéquipiers) | aucun            |
| `territory-lost`     | Ancien maître | Cellules prises par la course d’un rival, ou siège perdu  | 3 h              |
| `siege-held`         | Défenseur     | Siège repoussé (bouclier posé)                            | 3 h              |
| `garrison-hit`       | Propriétaire  | Assaut à distance gagné qui entame la garnison            | 3 h              |

- Un duel hors quota ne notifie pas : il ne change rien pour le défenseur.
- Une cellule délaissée reprise après 30 jours ne notifie pas seule : seules les prises comptent.
- Chaque notification ouvre l’écran utile (`/battle/<id>`, `/zones`). L’app n’ouvre que les
  écrans d’une liste fermée, quelles que soient les données reçues.
- Les textes et délais sont des fonctions pures (`notices`), testées.

### File d’envoi (outbox)

- Une notification est **écrite dans la transaction de l’événement** (`push_notifications`). Si
  la transaction est annulée, rien n’est envoyé ; un événement rejoué n’écrit rien de plus
  (`dedupe_key` unique, `ON CONFLICT DO NOTHING`).
- Rien n’est écrit pour un joueur sans appareil, ni pendant le délai du même genre.
- Un **répartiteur** dans le processus de l’API envoie la file toutes les 10 s
  (`PUSH_DISPATCH_INTERVAL_MS`). Il réserve un lot (`FOR UPDATE SKIP LOCKED`) : plusieurs
  instances de l’API ne se gênent pas. Une réservation de plus de 5 min est reprise (processus
  arrêté en route).
- Service injoignable : réessai au tour suivant, 5 fois au plus, puis `failed`. Les
  notifications traitées sont gardées 30 jours pour le diagnostic.
- C’est la première tâche périodique de l’API. Un `setInterval` suffit tant qu’il n’y a qu’une
  file ; BullMQ (prévu en phase 3, ADR 0011) la remplacera si d’autres travaux arrivent.

### Appareils

- `PUT /notifications/devices` enregistre le jeton Expo de l’appareil. Un jeton n’a qu’un
  propriétaire : le dernier compte connecté sur le téléphone le reprend.
- `DELETE /notifications/devices/{token}` le retire, à la déconnexion. On ne retire que ses
  propres jetons (idempotent, 204).
- Un jeton refusé par Expo (`DeviceNotRegistered`) est supprimé.
- Envoi par le **service d’Expo** (relais APNs et FCM) : pas de clés Apple ou Google à gérer
  côté API. `PUSH_TRANSPORT=expo` est imposé en staging et production.

### Mobile

- L’autorisation est demandée après l’onboarding. Refus, hors ligne, appareil sans service
  push : le jeu continue sans notifications.
- Un projet EAS est nécessaire (`extra.eas.projectId`). Sans lui, l’app n’enregistre rien.

## Conséquences

- **Rétrocompatibilité** : routes ajoutées seulement. Les anciennes versions de l’app
  n’enregistrent pas d’appareil et ne reçoivent rien.
- **Non vérifié sur appareil** : il faut un projet EAS et un build de développement. Expo Go
  Android ne reçoit plus de notifications distantes depuis le SDK 53.
- **Accusés de réception Expo** (seconde étape, `getReceipts`) non lus : un jeton invalidé par
  APNs/FCM n’est repéré qu’à l’envoi suivant.
- **Défi amical** : reconnu comme un duel hors classement entre membres d’une même équipe au
  moment où il se termine.
- **Pas encore faits** : rappel avant l’expiration d’un siège à jouer, rente à collecter, boss
  d’équipe vaincu (ils demandent une tâche planifiée ou un réglage par joueur).
