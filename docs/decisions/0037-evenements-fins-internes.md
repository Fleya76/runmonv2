# 0037 — Événements fins internes, avec consentement

**Statut** : proposée — 2026-12-09. À valider avant toute implémentation. Complète
[0031](0031-mesure-de-retention.md), qui reste en vigueur pour les jours d'ouverture. Répond à la
ligne « Analytics produit » de la checklist « Avant la bêta » ([stratégie § 6](../strategie/strategie-de-lancement.md)).

## Contexte

L'ADR 0031 mesure D1, D7 et D30 mais exclut les événements fins. Or la décision de fin de bêta
s'appuie aussi sur des mesures qu'elle ne donne pas (stratégie § 5) : sorties par joueur et par
semaine, part des sorties au tracé complet, distance perdue par le suivi GPS (critère < 2 %),
joueurs qui courent au moins une fois, usage de la ligue, des territoires et des missions. Le
chantier « onboarding de 60 secondes » (F-002) a aussi besoin de savoir où les nouveaux joueurs
décrochent.

Deux constats orientent la décision :

1. **Le serveur sait déjà beaucoup.** Une sortie terminée est une ligne de `activities`, un combat
   une ligne de `battles` (avec son mode et son issue), une mission une ligne de `daily_missions`,
   un duel une ligne de `duels`, le starter une ligne de `players`. Les recopier dans une table
   d'événements doublerait la donnée sans rien apprendre de plus.
2. **Seul le téléphone sait le reste.** Une sortie démarrée puis abandonnée n'arrive jamais au
   serveur ; une sortie récupérée après l'arrêt de l'app (`restore`, `continueRecovered` dans
   `run-tracking-store.ts`) ou un trou dans le tracé (GPS coupé, tâche de fond tuée) ne se voient
   qu'en local. C'est précisément ce que le critère « tracé perdu » demande de mesurer.

Le texte d'accord actuel promet « seulement les jours où vous ouvrez l'app […] Ni position, ni
sortie ». Mesurer davantage est une **nouvelle finalité** : l'accord déjà donné ne la couvre pas.

## Décision

### Ce qu'on mesure, et où

| Mesure                                             | Source                                                       | Nouvelle donnée ?       |
| -------------------------------------------------- | ------------------------------------------------------------ | ----------------------- |
| Compte créé, starter choisi                        | `users`, `players` (déjà dans le rapport 0031, en compteurs) | Non                     |
| Sortie terminée, distance, source                  | `activities`                                                 | Non                     |
| Combat (mode, issue), duel, mission                | `battles`, `duels`, `daily_missions`                         | Non                     |
| Sortie démarrée                                    | Téléphone                                                    | Oui : `run_started`     |
| Sortie abandonnée sans envoi                       | Téléphone                                                    | Oui : `run_discarded`   |
| Sortie récupérée après arrêt de l'app              | Téléphone                                                    | Oui : `run_recovered`   |
| Trou dans le tracé (tracé perdu)                   | Téléphone                                                    | Oui : `track_gap`       |
| Étapes d'onboarding après l'accord (voir plus bas) | Téléphone                                                    | Oui : `onboarding_step` |

Les mesures « serveur » sont calculées par le rapport, **en ne lisant que les joueurs qui ont
accepté**, sans nouvelle écriture. Seuls les cinq événements « téléphone » sont stockés.

### Accord

- La question reste unique (« Oui » / « Non merci » sur le Camp, interrupteur dans le profil), avec
  un texte élargi : jours d'ouverture, **usage du jeu** (sorties, combats, missions) et **qualité
  du suivi GPS** (trous du tracé, en durée et distance, sans position). Toujours sans outil tiers ni
  revente. Le texte passe par `design:ux-copy` dans les trois langues.
- Nouvelle colonne `players.analytics_consent_version` (entier). Le texte actuel est la version 1,
  le texte élargi la version 2. Un joueur qui a dit « Oui » à la version 1 voit la question une
  seconde fois ; tant qu'il n'a pas répondu, seuls les jours d'ouverture continuent d'être notés,
  comme aujourd'hui. Un « Non » reste un « Non » : on ne redemande pas à qui a refusé.
- Retirer son accord efface les jours **et** les événements notés, dans la même transaction que
  l'ADR 0031. La suppression du compte efface tout (cascade).

### Stockage

- Table `player_events` : `id` (UUID v7), `player_id` (cascade sur `players`), `name` (enum
  PostgreSQL des cinq noms), `occurred_at` (horodatage du téléphone, borné : ni dans le futur, ni
  plus de 7 jours avant la réception), `received_at`, `client_event_id` (UUID du téléphone,
  unique par joueur : un lot renvoyé après un échec réseau ne compte qu'une fois), `app_version`,
  `platform` (`ios` / `android`), `props` (JSON).
- **`props` est fermé** : un schéma Zod par événement dans `@runmon/contracts`, sans texte libre ni
  coordonnées. Par exemple `track_gap` : `{ durationS, distanceM, appState: 'foreground' |
'background' }`, la distance étant la ligne droite entre les deux points qui bordent le trou ;
  `run_discarded` : `{ elapsedS, distanceM, reason: 'user' | 'too_short' | 'too_fast' }` ;
  `onboarding_step` : `{ step }` parmi une liste fermée.
- Conservation : 13 mois, puis purge par une tâche de fond de l'API (minuterie dans un service,
  comme `reminders.ts` ou `push-dispatcher.ts`). Les jours d'ouverture de l'ADR 0031 ne changent pas.

### Envoi

- `POST /analytics/events`, protégé par la session, lot de 50 événements au plus, corps validé par
  le contrat. Réponse `204` dans tous les cas où le lot est bien formé : sans accord version 2, le
  serveur jette le lot sans rien écrire (le téléphone n'a pas à savoir pourquoi, et ne renvoie
  pas). Limite de débit comme les autres routes sensibles.
- Le téléphone **ne met rien en file sans accord version 2** (lu dans `GET /player`). La file vit
  dans le stockage local, plafonnée (200 événements, les plus anciens tombent), vidée à
  l'ouverture de l'app et à la fin d'une sortie, jamais pendant une sortie (batterie, réseau).
  Retirer son accord vide aussi la file locale.

### Onboarding

L'accord est demandé sur le Camp, donc **après** le choix du starter. Les étapes d'avant
(bienvenue, inscription, starter) ne sont pas suivies événement par événement : leur entonnoir se
lit déjà en compteurs (comptes créés, starters choisis). `onboarding_step` couvre ce qui suit
l'accord jusqu'à la première récompense : premier écran de sortie ouvert, tutoriel de combat
([0025](0025-tutoriel-de-combat.md)) commencé et fini, première sortie envoyée, première capture.
La liste exacte des étapes sort de la spec F-002 ; elle s'ajoute au contrat sans nouvelle ADR.

### Rapport

`pnpm --filter @runmon/api analytics:events`, en lecture seule, sur le modèle de
`analytics:retention` (client Prisma seul, sans amorcer l'application). Par semaine : sorties par
joueur actif, part des joueurs qui ont couru, part des sorties démarrées puis abandonnées ou
récupérées, **distance perdue** (somme des `track_gap.distanceM` sur la distance des sorties), usage
de la ligue, des territoires, des missions et des duels, entonnoir d'onboarding. Aucun tableau de
bord ni outil tiers : la sortie texte suffit pour une bêta d'une centaine de joueurs.

## Conséquences

- Une migration (colonne de version, table, enum) et un nouvel endpoint : rétrocompatibles, les
  apps installées ne l'appellent pas et gardent la question version 1.
- Les taux ne portent que sur les joueurs qui ont accepté la version 2 ; le rapport affiche leur
  nombre à côté de chaque mesure, comme le fait déjà le rapport de rétention.
- Les joueurs qui avaient dit « Oui » revoient la question une fois. C'est voulu : un accord ne
  s'étend pas en silence.
- Le critère « < 2 % de distance perdue » devient mesurable pendant la bêta, au lieu de reposer
  seulement sur les 10 sorties de validation sur appareils (F-007).
- La politique de confidentialité (F-003) doit décrire les deux versions de l'accord, les données
  de chaque événement et la durée de conservation.
- Pas d'événement par écran ni de temps passé par écran : on reste sur des questions posées par la
  stratégie. Ajouter un événement demande d'abord une question de la stratégie à laquelle il
  répond, puis une entrée dans le contrat.

## Ordre de mise en œuvre (après validation)

1. Contrats (schémas des événements et de l'endpoint), migration, endpoint et purge, avec tests
   d'intégration : accord absent, version 1, version 2, retrait, doublons, bornes de date,
   isolation entre comptes.
2. Mobile : texte et question version 2, file locale, émission de `run_started`, `run_discarded`,
   `run_recovered` et `track_gap` depuis la logique de sortie (testée hors React Native).
3. Rapport `analytics:events`.
4. `onboarding_step`, une fois la spec F-002 validée.
