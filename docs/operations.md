# Exploitation

## Environnements

|                         | `NODE_ENV`    | Base                   | E-mails        | Cookie `Secure` | Doc API        |
| ----------------------- | ------------- | ---------------------- | -------------- | --------------- | -------------- |
| Développement           | `development` | `runmon_dev` locale    | logs           | non             | oui            |
| Test (intégration, E2E) | `test`        | jetable / `runmon_e2e` | mémoire / logs | non             | oui            |
| Staging                 | `staging`     | dédiée                 | SMTP (imposé)  | oui (imposé)    | oui            |
| Production              | `production`  | dédiée                 | SMTP (imposé)  | oui (imposé)    | non par défaut |

La configuration est validée au démarrage (`apps/api/src/config/env.ts`) : une variable manquante
ou incohérente arrête l'API avec la liste des variables fautives, sans afficher leurs valeurs.

### Données de démonstration (développement)

```sh
pnpm --filter @runmon/api fixture:commune --email <compte> \
  [--commune Saint-Ouen-du-Tilleul] [--postcode 27670] [--runs 12] [--rivals 4] [--rival-runs 8] \
  [--terrain] [--reset]
```

Remplit la base locale autour d'une commune (contour lu dans l'API Géo, `geo.api.gouv.fr`) : des
rivaux fictifs (`fixture-<insee>-<n>@example.com`, dont deux en équipe) et de fausses sorties en
boucle, pour eux et pour `<compte>` (qui doit exister), datées des 28 derniers jours. Les sorties
passent par l'ingestion réelle : XP, rencontres, cellules, zones et sièges suivent les règles du jeu.
Elles sont reçues « maintenant » ; les boucliers des rivaux sont levés avant les sorties du compte,
qui lancent donc des sièges jouables pendant 24 h. Rejouable (tracés tirés d'une graine, identifiants
`fixture:<insee>:…`). `--reset` supprime d'abord les rivaux de la commune ; `--terrain` interroge
Overpass (lent, limité en débit). Les notifications produites ne sont pas envoyées. Refusé en
staging et en production.

## Variables d'environnement de l'API

| Variable                                   | Requis    | Défaut                        | Rôle                                                                                                                                                |
| ------------------------------------------ | --------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                 | oui       | —                             | `development`, `test`, `staging`, `production`                                                                                                      |
| `DATABASE_URL`                             | oui       | —                             | PostgreSQL de l'application (compte aux droits minimaux : pas de `CREATE DATABASE`)                                                                 |
| `WEB_APP_URL`                              | oui       | —                             | URL du web, pour les liens des e-mails                                                                                                              |
| `CORS_ORIGINS`                             | non       | vide                          | Origines web autorisées, séparées par des virgules                                                                                                  |
| `PORT`                                     | non       | `3000`                        |                                                                                                                                                     |
| `LOG_LEVEL`                                | non       | `info`                        | `fatal` … `trace`, `silent`                                                                                                                         |
| `TRUST_PROXY_HOPS`                         | non       | `0`                           | Nombre de proxys devant l'API (IP réelle pour la limitation de débit)                                                                               |
| `SESSION_TTL_DAYS`                         | non       | `30`                          | Durée des sessions                                                                                                                                  |
| `COOKIE_DOMAIN`                            | non       | —                             | Domaine parent si web et API sont sur des sous-domaines distincts                                                                                   |
| `COOKIE_SECURE`                            | non       | `true` hors dev/test          | Interdit à `false` en staging/production                                                                                                            |
| `AUTH_RATE_LIMIT_PER_MINUTE`               | non       | `10`                          | Tentatives par minute et par IP sur les routes d'authentification                                                                                   |
| `MOBILE_MIN_VERSION`                       | non       | —                             | Version mobile minimale (x.y.z) ; en dessous, réponse 426                                                                                           |
| `MAIL_TRANSPORT`                           | non       | `log`                         | `smtp` imposé en staging/production                                                                                                                 |
| `SMTP_URL`                                 | si smtp   | —                             | Envoi des e-mails                                                                                                                                   |
| `MAIL_FROM`                                | non       | `RunMon <no-reply@localhost>` | Expéditeur des e-mails ; à renseigner en staging/production                                                                                         |
| `PUSH_TRANSPORT`                           | non       | `log`                         | Notifications push : `expo` imposé en staging/production (ADR 0022)                                                                                 |
| `EXPO_ACCESS_TOKEN`                        | non       | —                             | Seulement si la « sécurité renforcée des notifications » Expo est activée (secret)                                                                  |
| `PUSH_DISPATCH_INTERVAL_MS`                | non       | `10000`                       | Intervalle d'envoi de la file des notifications ; `0` la coupe                                                                                      |
| `API_PUBLIC_URL`                           | si Strava | —                             | URL publique de l'API (retour OAuth Strava, webhooks)                                                                                               |
| `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET` | non       | —                             | Application Strava (ADR 0026) ; absents, l'import Strava est coupé (secret)                                                                         |
| `STRAVA_TOKEN_KEY`                         | si Strava | —                             | Clé AES-256 (32 octets en base64) des jetons Strava en base (secret)                                                                                |
| `STRAVA_RETURN_URL_PREFIXES`               | non       | `runmon://`                   | Adresses de retour vers l'app acceptées ; `exp://` en plus pour Expo Go                                                                             |
| `STRAVA_WEBHOOK_VERIFY_TOKEN`              | non       | —                             | Jeton choisi à la création de l'abonnement aux webhooks                                                                                             |
| `STRAVA_WEBHOOK_SUBSCRIPTION_ID`           | non       | —                             | Abonnement attendu ; les évènements des autres sont ignorés                                                                                         |
| `STRAVA_IMPORT_INTERVAL_MS`                | non       | `15000`                       | Intervalle de la file d'import Strava ; `0` la coupe                                                                                                |
| `STRAVA_TRANSPORT`                         | non       | `http`                        | `memory` (faux Strava) réservé aux tests                                                                                                            |
| `API_DOCS_ENABLED`                         | non       | `true` hors production        | Documentation interactive                                                                                                                           |
| `REMINDER_INTERVAL_MS`                     | non       | `1800000`                     | Tour des rappels push (ADR 0033) ; `0` le coupe                                                                                                     |
| `WEATHER_PROVIDER`                         | non       | `open-meteo`                  | Météo des sorties (Open-Meteo, gratuit, sans clé) ; `none` la coupe (tests, hors ligne)                                                             |
| `TERRAIN_PROVIDER`                         | non       | `none`                        | `overpass` pour lire les milieux (ADR 0016). **À activer pour la bêta** : sans lui, la moitié des rares et épiques n'apparaissent jamais            |
| `TERRAIN_OVERPASS_URL`                     | non       | `overpass-api.de`             | Instance Overpass ; l'instance publique suffit pour une bêta de quelques dizaines de joueurs                                                        |
| `TERRITORY_PILOT_AREA`                     | non       | vide (partout)                | Zone pilote `minLat,minLon,maxLat,maxLon` (stratégie § 6, règle 4) : hors d'elle, pas de cellule prise ni affichée. Rouen : `49.33,0.95,49.52,1.25` |

Web : `NEXT_PUBLIC_API_URL` (public), `API_INTERNAL_URL` (optionnel, réseau interne).
Mobile : `EXPO_PUBLIC_API_URL` (public, intégré au bundle — aucun secret). Les notifications push
exigent un projet EAS (`extra.eas.projectId` dans `app.json`, posé par `eas init`) et un build de
développement ou de production : Expo Go Android ne reçoit plus de notifications distantes. Sans
projet EAS, l'app fonctionne sans notifications.

Le suivi GPS des sorties continue écran verrouillé et application en fond
(`expo-task-manager`) : mode `location` en arrière-plan sur iOS, service de premier plan avec
notification « Sortie en cours » sur Android. Seule l'autorisation « pendant l'utilisation » est
demandée (pas d'`ACCESS_BACKGROUND_LOCATION`, donc pas de déclaration de localisation en
arrière-plan sur Google Play). Il faut un build de développement ou de production : dans Expo Go
sur iOS, l'app repasse au suivi au premier plan et demande de garder l'écran allumé. À la revue
App Store, justifier le mode `location` par l'enregistrement des sorties.

L'import depuis Apple Santé et Health Connect (ADR 0029) exige aussi un build natif : dans Expo Go,
il est simplement indisponible. iOS demande la capacité HealthKit sur l'identifiant d'app (compte
Apple Developer payant) ; Google Play, une déclaration d'accès aux données de santé.

## Déployer l'API

1. CI verte sur le commit à déployer.
2. `pnpm install --frozen-lockfile && pnpm turbo run build --filter=@runmon/api...`
3. **Migrations avant le démarrage de la nouvelle version** : `pnpm --filter @runmon/api db:deploy`
   (`prisma migrate deploy` : applique uniquement les migrations versionnées, jamais de reset).
4. Démarrer : `node apps/api/dist/main.js` depuis `apps/api`, variables fournies par la plateforme.
5. Sondes : vivacité `GET /api/v1/health` (processus), disponibilité `GET /api/v1/health/ready`
   (base joignable, 503 sinon). Router le trafic seulement quand `ready` répond 200.

Les migrations doivent rester compatibles avec la version précédente de l'API, qui tourne encore
pendant le déploiement : renommage ou suppression de colonne en _expand and contract_
(ajouter → copier les données → basculer le code → supprimer dans un déploiement ultérieur).

### Retour arrière

- Code : redéployer l'artefact précédent. Possible tant que les migrations appliquées sont compatibles
  avec lui, d'où la règle _expand and contract_.
- Base : Prisma ne génère pas de migration inverse. Corriger par une **nouvelle** migration ; en
  dernier recours, restaurer une sauvegarde (perte des écritures postérieures).

## Déployer le web

`NEXT_PUBLIC_API_URL` est figée **au build** : un build par environnement.
`pnpm turbo run build --filter=@runmon/web...` puis `pnpm --filter @runmon/web start`.

## Publier l'application mobile (EAS, sans Mac ni Android Studio)

1. `npx eas-cli@latest login`, puis `npx eas-cli@latest init` dans `apps/mobile` (une fois).
2. Variables : `npx eas-cli@latest env:create --environment preview --name EXPO_PUBLIC_API_URL --value https://…`
   (idem pour `production`).
3. Build de test installable : `npx eas-cli@latest build --profile preview --platform android`.
4. Production : `npx eas-cli@latest build --profile production --platform all`, puis
   `npx eas-cli@latest submit --profile production`. La signature est gérée par EAS.
5. Avant de publier une version qui dépend d'un changement d'API, déployer l'API d'abord.
6. Pour abandonner une ancienne version : `MOBILE_MIN_VERSION` sur l'API (uniquement si nécessaire).

`ios.bundleIdentifier` et `android.package` (`com.example.runmon`) sont à remplacer avant la première publication.

## Brancher Strava

1. Créer l'application sur <https://www.strava.com/settings/api>. **Authorization Callback
   Domain** : le domaine de `API_PUBLIC_URL` (en développement, l'IP du poste, par exemple
   `192.168.1.22`).
   **Le propriétaire de l'application Strava doit avoir un abonnement Strava actif** : sans lui,
   la liaison aboutit mais Strava refuse toute lecture (`403`, `Application Status Inactive` dans
   les logs de l'API ; l'app affiche « Strava ne répond pas »).
2. Renseigner `STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`, `STRAVA_TOKEN_KEY` et `API_PUBLIC_URL`,
   puis redémarrer l'API. La carte « Strava » apparaît dans l'onglet Sorties de l'app.
3. Sans webhooks, les sorties arrivent à la liaison et au bouton « Synchroniser ». Pour qu'elles
   arrivent seules, l'API doit être joignable en HTTPS depuis Internet ; créer alors
   l'abonnement (une fois par application Strava) :

   ```sh
   curl -X POST https://www.strava.com/api/v3/push_subscriptions \
     -F client_id=$STRAVA_CLIENT_ID -F client_secret=$STRAVA_CLIENT_SECRET \
     -F callback_url=$API_PUBLIC_URL/api/v1/strava/webhook \
     -F verify_token=$STRAVA_WEBHOOK_VERIFY_TOKEN
   ```

   Strava appelle aussitôt `GET /api/v1/strava/webhook` pour vérifier le jeton. Reporter l'`id`
   renvoyé dans `STRAVA_WEBHOOK_SUBSCRIPTION_ID`.

4. Limites de Strava : 100 requêtes par 15 minutes et 1 000 par jour par défaut, à faire relever
   chez Strava avant d'ouvrir à beaucoup de joueurs. Une liaison coûte une requête de liste, chaque
   import deux ; une limite atteinte met l'import en pause 15 minutes.
5. **Données personnelles** : un joueur qui délie Strava (ou révoque l'accès chez Strava) voit ses
   jetons effacés ; les sorties déjà importées restent, comme une trace GPX.

## Logs et supervision

- Logs JSON (pino) sur la sortie standard : niveau, horodatage, `correlationId`, requête.
  En développement, sortie lisible (pino-pretty).
- Masqués : en-têtes `authorization` et `cookie`, `set-cookie`, champs `password`, `token`,
  `accessToken`, `refreshToken`.
- Les erreurs 5xx sont journalisées avec leur pile ; le client ne reçoit que le `correlationId`.
- À brancher selon l'hébergeur : collecte des logs, alerte sur le taux de 5xx, alerte si
  `/api/v1/health/ready` échoue, alerte sur les échecs d'envoi d'e-mail.

## Mesure de rétention

```sh
pnpm --filter @runmon/api analytics:retention
```

Rapport en lecture seule des cohortes D1, D7 et D30, sur les seuls joueurs qui ont donné leur
accord (ADR 0031). Le script n'amorce pas l'application (ni import Strava, ni notifications).

## Sauvegardes

- Production : sauvegardes automatiques de l'hébergeur PostgreSQL (point-in-time recovery si disponible).
- Vérification de restauration, à lancer régulièrement et après tout changement de procédure :

  ```sh
  PG_BIN="C:\Program Files\PostgreSQL\18\bin" pnpm --filter @runmon/api db:backup-check
  ```

  Le script sauvegarde `DATABASE_URL` (`pg_dump -Fc`), restaure dans une base temporaire, compare le
  nombre de lignes de chaque table et l'historique des migrations, puis supprime la base temporaire.

## Données personnelles

- Compte : e-mail, nom affiché, empreinte du mot de passe (argon2id), sessions (empreinte du jeton,
  user-agent), jetons de réinitialisation (empreinte).
- Sorties : tracé GPS complet (`activities.polyline`), heures, distance, dénivelé, météo et milieux
  traversés. Les traces importées (GPX, Apple Santé, Health Connect) suivent le même chemin.
- Pas quotidiens (ADR 0028) : nombre de pas par heure, seulement pour le jour et la veille.
- Strava (ADR 0026) : identifiant et nom de l'athlète, jetons chiffrés en AES-256-GCM.
- Notifications (ADR 0022) : jetons Expo des appareils, historique des notifications envoyées.
- Rétention (ADR 0031) : jours d'ouverture de l'app, seulement avec l'accord du joueur.
- Envoyés à des tiers : une position de la sortie arrondie à ~1 km, sans identité, à Open-Meteo
  (`WEATHER_PROVIDER`), tracé à Overpass si `TERRAIN_PROVIDER=overpass`, notifications au service
  push d'Expo.
- Supprimer un utilisateur en base supprime en cascade toutes ses données (contraintes de clé
  étrangère), y compris les duels, sièges et assauts où il était l'adversaire d'un autre joueur.
  **Aucune route ne permet encore de supprimer son compte** (tâche F-003 du backlog).
- À définir avant la production : durée de conservation des sessions expirées et des jetons utilisés
  (tâche de purge), procédure d'export et de suppression sur demande.

## Limites connues

- Limitation de débit en mémoire : par instance. Avec plusieurs instances, prévoir un stockage partagé.
- Les files en base (notifications, imports Strava) tournent dans chaque instance de l'API et
  réservent leurs lignes par `FOR UPDATE SKIP LOCKED` : sûres à plusieurs instances.
- L'e-mail de réinitialisation est envoyé pendant la requête, hors file. Si l'envoi devient lent ou
  peu fiable, le passer par une file en base avec reprise, comme les notifications — voir
  [`boilerplate-engineering-rules.md`](../boilerplate-engineering-rules.md), « Asynchronisme ».
- Pas de vérification d'adresse e-mail à l'inscription.
