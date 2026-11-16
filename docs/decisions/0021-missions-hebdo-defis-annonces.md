# 0021 — Missions de la semaine, défis amicaux et annonces vocales

**Statut** : acceptée — 2026-11-15. Compléments des étapes 2 à 4 de l’audit de gameplay.

## Contexte

Trois manques relevés par l’audit restaient ouverts :

- un objectif à l’échelle de la semaine, entre les missions du jour et la saison ;
- jouer avec des proches, et pas seulement contre des inconnus ;
- le jeu est absent pendant la course : tout se passe au retour.

En les traitant, une **faille** est apparue : les duels hors classement, illimités, comptaient
pour le boss d’équipe et la quête du légendaire. On pouvait obtenir le légendaire en
enchaînant des combats automatiques.

## Décision

### Missions de la semaine

- **Quatre par semaine** (lundi UTC) : une de course, trois jouables partout, tirées de façon
  stable pour un joueur et une semaine. Elles rapportent des Foulées, pas d’XP.
- **Coffre** : 150 Foulées, à partir de **3 missions sur 4**. Il reste donc accessible sans
  sortir courir.
- **Rien n’est stocké.** Les missions se déduisent du joueur et de la semaine ; l’avancement,
  de ce qu’il a fait ; « réclamé », d’un mouvement du registre (`weekly:<semaine>:<n>`).

### Défis amicaux

- Un joueur peut **défier un membre de son équipe** : il affronte son équipe de défense, comme
  en ligue (`POST /league/duels` avec `opponentId`).
- **Hors classement et sans récompense** : un défi sert à jouer ensemble, pas à progresser.
- Défier un joueur hors de son équipe répond 409 `LEAGUE_INVALID_OPPONENT`. On ne peut donc
  pas cibler un inconnu.

### Seuls les duels classés comptent

- Le boss d’équipe, la quête du légendaire et les missions de la semaine ne comptent que les
  **duels classés** (5 par jour au plus). Les duels hors quota et les défis amicaux restent
  jouables sans limite, mais ne rapportent rien.
- Le quota quotidien ne compte lui aussi que les duels classés : un défi amical ne l’entame
  pas.

### Annonces vocales pendant la course

- À chaque kilomètre, l’app dit le kilomètre et l’allure moyenne. Elle annonce aussi ce que
  le kilomètre ouvre dans le jeu : la première rencontre possible à 1 km, une de plus à 5 et
  10 km.
- Les phrases sont calculées par une fonction pure (`runCues`), testée ; la synthèse vocale
  passe par `expo-speech` (version du SDK 58, présente dans Expo Go).
- Un bouton coupe les annonces pendant la sortie.

## Conséquences

- **Rétrocompatibilité** : ajouts seulement (`weekly` dans la réponse des missions,
  `opponentId` dans la demande de duel, `playerId` sur les membres d’équipe).
- **Identifiant des membres.** Les membres d’une équipe voient l’identifiant des autres. Il est
  opaque et ne sert qu’au défi.
- **Annonces au premier plan seulement.** Le suivi GPS exige déjà que l’app reste ouverte ;
  les annonces suivent la même limite. Elles ne sont pas vérifiées sur un appareil.
- **Le jeu reste côté serveur.** Les annonces disent qu’une rencontre devient _possible_,
  jamais qu’elle a lieu : le tirage se fait à l’envoi de la sortie.
