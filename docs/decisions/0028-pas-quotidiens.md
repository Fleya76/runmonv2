# 0028 — Pas quotidiens

**Statut** : acceptée — 2026-11-18 (API livrée ; app mobile à venir). Prolonge l’ADR 0014 (« le jeu se joue partout, la course
accélère »).

## Contexte

Hors des sorties enregistrées (app, GPX, Strava), le téléphone compte déjà les pas du joueur.
Les récompenser donne une raison d’ouvrir l’app chaque jour et fait progresser ceux qui
marchent sans encore courir.

Trois contraintes :

- **Équilibre.** 10 000 pas font environ 7 km. Payés comme la course, ils feraient progresser
  un marcheur plus vite qu’un coureur, à l’inverse de l’ADR 0014.
- **Confiance.** Le nombre de pas vient du téléphone : le serveur ne peut pas le vérifier. Il
  se gonfle en secouant l’appareil ou par une saisie manuelle dans Santé / Health Connect.
- **Donnée de santé.** Le nombre de pas relève des règles d’Apple, de Google et du RGPD sur
  les données de santé.

## Décision

Les règles passent en **version 5** (`RULES_VERSION`).

### Les pas remplissent l’XP « Partout », sans la relever

- **Taux** : 1 XP pour 5 pas (`RULES.steps.stepsPerXp = 5`).
- **Sous-plafond** : 2 000 XP par jour au titre des pas (10 000 pas), à l’intérieur du plafond
  « Partout » de 3 000 XP, partagé avec les duels et les missions. Le plafond global ne bouge
  pas : l’écart entre coureurs et non-coureurs reste celui de l’ADR 0014, et les duels et les
  missions gardent de l’intérêt.
- L’XP va à la créature active, par `EconomyService.grantHomeXp` (registre `home_xp`).
- **Pas de Foulées ni de rencontres** pour les pas : ils restent un appoint, la course reste la
  source principale de gains.

### Données reçues : des tranches horaires

- L’app envoie le nombre de pas **par heure** (`hourStart` UTC, à l’heure pile ; `count`),
  jamais le détail minute par minute ni la position.
- **Fenêtre** : seules les heures du jour UTC courant et de la veille sont acceptées, comme les
  récompenses de missions (réclamables le jour même et le lendemain). Les heures plus anciennes
  ou futures sont ignorées sans erreur.
- **Plausibilité** : une heure est ramenée à 12 000 pas au plus (`RULES.steps.maxPerHour`),
  au-dessus d’une heure de course soutenue.
- **Le total d’une heure ne fait que monter** : une synchronisation qui renvoie moins garde la
  valeur déjà reçue (`GREATEST`). Une même heure renvoyée n’est donc jamais comptée deux fois.
- **Saisies manuelles exclues côté app** : sur iOS, les échantillons HealthKit marqués
  `HKWasUserEntered` ; sur Android, les enregistrements Health Connect dont la méthode est
  `RECORDING_METHOD_MANUAL_ENTRY`. C’est un confort, pas une barrière : la vraie protection est
  le plafond.

### Pas de double comptage avec les sorties

- Une heure qui chevauche une sortie acceptée (toute source) ne compte pas. Le serveur connaît
  les sorties : la règle s’applique à la lecture, sans que l’app ait à découper les heures.
- Une sortie arrivée après coup (import Strava) retire les heures concernées des pas à
  créditer ensuite. L’XP déjà accordée reste acquise : le sous-plafond borne l’écart.

### Crédit

- À chaque synchronisation, sous le verrou du joueur : pas éligibles du jour → XP due
  (bornée par le sous-plafond) → différence avec l’XP déjà accordée pour ce jour → `grantHomeXp`
  avec la clé `steps:<jour>:<xp déjà accordée pour ce jour>`. Chaque crédit augmente cette
  valeur : deux crédits n’ont jamais la même clé. Une requête rejouée ne doit plus rien et
  n’écrit rien. (Une clé fondée sur l’XP cumulée _après_ crédit entrerait en collision quand le
  plafond « Partout » rogne un crédit.)
- L’XP accordée pour un jour se lit dans le registre (raison `steps`, clé préfixée
  `steps:<jour>:`) : pas de compteur séparé, comme pour `home_xp`.
- Les pas de la veille, synchronisés aujourd’hui, entrent dans le plafond « Partout »
  d’aujourd’hui (celui de `grantHomeXp`). On ne réécrit pas un plafond passé.

### Mission « pas »

- Deux missions jouables partout s’ajoutent au catalogue : `steps-5k` (5 000 pas) et
  `steps-10k` (10 000 pas), métrique `steps` dans `DayStats`, calculée à la lecture.
- Elles ne sont tirées **que pour un joueur qui a activé les pas avant le début du jour UTC** :
  sinon on lui proposerait une mission impossible, et le tirage du jour changerait en cours de
  journée.

### Activation et données personnelles

- **Désactivé par défaut.** Le joueur l’active dans l’app ; l’app demande alors la permission
  système. `players.steps_enabled_at` garde la date d’activation.
- **Désactivation** : l’app cesse d’envoyer, et l’API supprime les tranches horaires du joueur.
  L’XP déjà accordée reste acquise.
- **Conservation** : à chaque synchronisation, les heures d’avant la veille sont supprimées
  (elles ne rapportent plus rien). Un joueur qui cesse de synchroniser garde au plus deux jours
  d’heures, supprimées avec son compte.
- La politique de confidentialité et les déclarations des stores (App Store : HealthKit ou
  Mouvement et forme ; Play Console : permission santé `READ_STEPS`) sont mises à jour avant
  la publication.

### Lecture sur le téléphone

- **iOS** : `Pedometer.getStepCountAsync(début, fin)` d’`expo-sensors` (CoreMotion), une
  requête par heure, 7 jours d’historique. Pas de HealthKit, donc pas de filtrage des saisies
  manuelles (CoreMotion n’en contient pas) ; permission « Mouvement et forme ».
- **Android** : `expo-sensors` ne donne pas d’historique. On passe par Health Connect
  (`react-native-health-connect` + son plugin de configuration), ce qui demande un build de
  développement. À livrer **après** iOS.
- **Quand** : à l’ouverture de l’app et au retour au premier plan, au plus une fois toutes les
  15 minutes. Pas de tâche en arrière-plan.

## Conséquences

- **Contrat (ajout seul)** : `GET /steps` (activation, pas éligibles du jour, XP accordée et
  sous-plafond), `PUT /steps/settings` et `POST /steps/sync` (48 heures au plus par envoi). Le
  profil (`Player`) ne change pas. Les anciennes versions de l’app n’envoient rien et ne voient
  rien changer.
- **Base** : table `step_hours` (joueur, heure, pas ; clé primaire joueur + heure ; CHECK
  `count BETWEEN 0 AND 12000` et heure pile, en SQL dans la migration), colonne
  `players.steps_enabled_at`. Le CHECK de `ledger_entries.resource` ne change pas.
- **Dépendances** : `expo-sensors` (iOS, présent dans Expo Go) ; plus tard
  `react-native-health-connect` (Android). Versions exactes à vérifier contre Expo SDK 58.
- **Triche** : un joueur peut gonfler ses pas. Le gain maximal est de 2 000 XP par jour, déjà
  accessible par les duels et les missions : multiplier les comptes ou les fausses données
  n’apporte pas plus que jouer.
- **Non vérifié** : le comportement réel de `getStepCountAsync` sur appareil (latence,
  permissions refusées puis accordées) et l’intégration Health Connect restent à essayer sur
  téléphone.

## Plan d’implémentation

1. **game-core** : `RULES.steps` (`stepsPerXp`, `dailyXpCap`, `maxPerHour`), `RULES_VERSION = 5` ;
   fonction pure `stepsXpDue(eligibleSteps)` ; métrique `steps` dans `DayStats` et missions
   `steps-5k` / `steps-10k`, tirage conditionné à l’activation. Tests unitaires.
2. **contracts** : schémas `StepHour`, `StepsStatus`, `UpdateStepsSettingsRequest`,
   `StepsSyncRequest`, `StepsSyncResponse`, code `STEPS_DISABLED` ; `registerStepsPaths` ;
   `openapi.json` régénéré.
3. **API** : migration (`--create-only` pour les CHECK) ; module `steps`
   (`domain` : éligibilité des heures face aux sorties ; `application` : sync sous verrou,
   crédit via `EconomyService` ; `infrastructure` : dépôt filtré par joueur ; `presentation` :
   contrôleur). Missions : lecture des pas éligibles du jour. Purge à chaque synchronisation.
   Tests d’intégration : rejeu idempotent, sous-plafond, plafond partagé avec un
   duel, heure chevauchant une sortie, fenêtre de deux jours, désactivation qui purge, autre
   compte jamais touché.
4. **Mobile (iOS)** : `features/steps` (hook `useStepsSync`, écran d’activation avec
   explication et permission, carte « Pas du jour » au camp) ; synchronisation au premier plan.
5. **Mobile (Android)** : Health Connect, dans un second temps.
6. **Docs** : politique de confidentialité, déclarations des stores.
