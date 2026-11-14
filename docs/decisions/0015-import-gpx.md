# 0015 — Import de traces GPX

**Statut** : acceptée — 2026-11-14. Étape 2 de l’audit de gameplay.

## Contexte

Beaucoup de coureurs enregistrent leurs sorties avec une montre ou une autre application. Les
obliger à lancer aussi l’enregistrement de RunMon revient à leur demander de courir avec deux
outils. Les specs prévoient la synchronisation Strava et l’import GPX.

## Décision

- **Lecture sur le téléphone.** L’app lit le fichier GPX (`parseGpx`, dans `game-core`) et
  n’envoie que les points de la trace, par la route existante `POST /activities`, avec
  `source: gpx`.
  - Le serveur ne reçoit jamais de XML : pas d’analyseur à durcir, pas de fichier de
    plusieurs mégaoctets à accepter.
  - Une trace de plus de 20 000 points est allégée (`thinTrack`) avant l’envoi.
- **Mêmes règles que le GPS de l’app** : anti-triche (vitesse, sauts), plafond de 60 km par
  jour, doublons par recouvrement dans le temps. Une sortie enregistrée dans l’app puis
  importée ne compte donc qu’une fois.
- **Fenêtre de 30 jours.** Une trace plus ancienne, ou datée dans le futur, répond 409
  `ACTIVITY_IMPORT_OUT_OF_RANGE`. On n’importe pas dix ans d’historique d’un coup.
- **Pas de territoire.** Une trace importée donne XP, Essences, Foulées et rencontres, mais
  ne capture aucune cellule et ne déclenche aucun siège.
  - Un fichier GPX se fabrique en quelques secondes. Tricher sur son propre XP ne lèse que
    soi ; tricher sur la carte lèse les autres joueurs.
- **Dépendances mobiles** : `expo-document-picker` et `expo-file-system`, aux versions du
  SDK 58, toutes deux présentes dans Expo Go.

## Conséquences

- `source` est déclaré par le client : un client modifié peut envoyer une fausse trace en
  la disant enregistrée par l’app. C’était déjà vrai avant l’import. La vraie réponse est
  une attestation d’appareil (Play Integrity, App Attest), prévue plus tard.
- **Strava n’est pas fait.** Il demande une application Strava enregistrée (identifiant et
  secret), une page de consentement OAuth et un point d’entrée public pour les webhooks.
  L’import GPX couvre en attendant l’export de Strava, Garmin et des montres.
- La valeur `gpx` est ajoutée à l’énumération `activity_source` (migration).
