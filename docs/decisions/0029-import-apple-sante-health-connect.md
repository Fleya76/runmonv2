# 0029 — Import depuis Apple Santé et Health Connect

**Statut** : acceptée — 2026-11-23. Prolonge l’ADR 0015 (import GPX).

## Contexte

Beaucoup de montres et d’applications écrivent leurs sorties dans Apple Santé ou Health Connect.
Lire ces magasins évite l’export manuel d’un fichier GPX et ne dépend pas de l’accord d’un
partenaire (l’import Strava, lui, s’arrête si l’application Strava est inactive).

## Décision

- **Lecture sur le téléphone, à la demande.** Le joueur ouvre la liste de ses séances des
  30 derniers jours (course, marche, randonnée) et en choisit une. Rien n’est lu en arrière-plan
  et rien n’est écrit dans le magasin de santé.
- **Même chemin que le GPX.** Seuls les points du parcours sont envoyés à `POST /activities`, avec
  `source: gpx`. Mêmes règles (ADR 0015) : anti-triche, doublons par recouvrement, fenêtre de
  30 jours, **pas de territoire**. Aucun changement d’API ni de base : une nouvelle valeur de
  `source` serait renvoyée aux applications déjà installées, qui ne la connaissent pas.
- **Idempotence.** `clientId` est un UUID dérivé du SHA-256 de l’identifiant de la séance :
  réimporter ne compte qu’une fois, et cet identifiant n’est pas transmis au serveur.
- **Dépendances** (versions exactes) : `@kingstinct/react-native-healthkit` et
  `react-native-nitro-modules` pour iOS, `react-native-health-connect` pour Android. Expo ne fournit
  pas d’accès à ces magasins. `expo-build-properties` fixe le `minSdkVersion` Android à 26, requis
  par Health Connect.
- **Chargement à la demande** des modules natifs : l’app reste utilisable dans Expo Go, où l’import
  de santé est simplement indisponible.

## Conséquences

- Il faut un **build natif** (développement ou production) pour utiliser cette fonction.
- **Android 7 n’est plus pris en charge** (`minSdkVersion` 24 → 26).
- iOS demande la capacité HealthKit sur l’identifiant d’app, donc un compte Apple Developer payant.
- Google Play demande une déclaration d’accès aux données de santé, et les deux stores une
  politique de confidentialité couvrant ces données.
- iOS ne signale pas un refus de lecture : une liste vide peut signifier « aucune séance » ou
  « accès refusé », et l’écran indique où vérifier l’accès.
- Une séance sans GPS (tapis de course, par exemple) ne peut pas être importée.
- Les sorties importées sont étiquetées « Trace importée », sans distinguer leur origine.
