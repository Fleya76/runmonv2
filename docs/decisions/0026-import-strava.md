# 0026 — Import des sorties Strava

**Statut** : acceptée — 2026-11-16. Complète l’ADR 0015 (import GPX), qui laissait Strava de
côté.

## Contexte

L’import GPX demande d’exporter un fichier à chaque sortie. Beaucoup de coureurs enregistrent
avec une montre qui envoie déjà tout sur Strava : relier Strava une fois suffit à ce que chaque
sortie arrive dans le jeu.

## Décision

### Liaison (OAuth 2.0)

- L’app demande une adresse d’autorisation (`POST /strava/authorize`), l’ouvre dans un
  navigateur intégré (`expo-web-browser`), et Strava renvoie le navigateur vers
  `GET /strava/callback` sur l’API. L’API échange le code contre les jetons, puis redirige
  vers l’app (`runmon://strava?status=…`).
- Le paramètre `state` est aléatoire (32 octets), à usage unique, valable 10 minutes ; seule
  son empreinte SHA-256 est en base. Il remplace la session, que le navigateur n’a pas.
- **Adresses de retour** limitées aux préfixes configurés (`runmon://`, `exp://` en
  développement) : l’API n’est pas une redirection ouverte.
- Portée demandée : `activity:read_all` (beaucoup de coureurs gardent leurs sorties privées).
  Une portée sans lecture des activités est refusée (`missing-scope`).
- **Un compte Strava, un joueur** (`athlete_id` unique) : sinon une même sortie rapporterait
  à plusieurs comptes. Le second joueur reçoit `already-linked`.
- **Jetons chiffrés** en base (AES-256-GCM, clé `STRAVA_TOKEN_KEY` hors de la base),
  rafraîchis à la demande 5 minutes avant expiration.

### Import

- **File d’import** (`strava_imports`), alimentée par la liaison (30 derniers jours), le
  bouton « Synchroniser » et les webhooks ; vidée par un répartiteur dans l’API, comme les
  notifications (ADR 0022) : `SKIP LOCKED`, reprise des réservations abandonnées, 5 essais.
- Chaque activité passe par **l’ingestion commune** (`ActivitiesService.ingest`), avec
  `source: strava` et l’identifiant Strava comme `externalId` : anti-triche, plafonds, doublons
  par recouvrement. Une sortie enregistrée dans l’app **et** sur la montre ne compte qu’une fois.
- **Mêmes limites qu’un GPX** : 30 jours, pas de territoire. Un fichier envoyé sur Strava se
  fabrique aussi facilement qu’un GPX.
- Sports importés : `Run`, `TrailRun` (course), `Walk`, `Hike` (marche). Saisies manuelles et
  tapis ignorés (pas de trace).
- Limite de débit Strava (429) : l’import attend 15 minutes. Activité introuvable, trop
  ancienne, accès révoqué : écartée, sans réessai.
- Une sortie importée en arrière-plan est annoncée par une notification push (`strava-import`).

### Webhooks

- `GET /strava/webhook` répond au défi de Strava si le jeton de vérification correspond ;
  `POST /strava/webhook` met en file les nouvelles activités.
- Les webhooks Strava **ne sont pas signés**. Un évènement ne fait donc que provoquer une
  lecture chez Strava avec le jeton du joueur : un faux évènement ne crée aucune sortie. Une
  révocation annoncée n’est appliquée que si Strava refuse effectivement le jeton.
- Activité modifiée ou supprimée sur Strava : la sortie RunMon reste telle quelle.

### Tests

- `STRAVA_TRANSPORT=memory` remplace Strava par un faux en mémoire (interdit en staging et
  production), comme le transport `memory` des e-mails.

## Conséquences

- **Nouvelles dépendances** : aucune côté API (`fetch`, `node:crypto`) ; `expo-web-browser`
  (SDK 58, présent dans Expo Go) côté mobile.
- **Configuration** : sans `STRAVA_CLIENT_ID`, rien ne change pour les joueurs (la carte
  Strava ne s’affiche pas). Voir `docs/operations.md`.
- **Non vérifié contre le vrai Strava** : le client HTTP est testé sur des réponses simulées,
  la liaison et l’import de bout en bout sur le faux Strava. Un premier essai avec une
  application Strava réelle reste à faire.
- **Webhooks** : il faut une API joignable en HTTPS depuis Internet. Sans eux, l’import se
  fait à la liaison et à la synchronisation manuelle.
- **Refacto** : `ActivitiesService.submit` délègue désormais à `ingest`, ouvert aux sources
  serveur. Le contrat de `POST /activities` ne change pas (`source` reste `app` ou `gpx`).
